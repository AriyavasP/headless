package authprov

import (
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"math/big"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func signGoogleToken(t *testing.T, key *rsa.PrivateKey, kid string, claims map[string]interface{}) string {
	t.Helper()

	header := map[string]interface{}{"alg": "RS256", "kid": kid, "typ": "JWT"}
	hb, err := json.Marshal(header)
	if err != nil {
		t.Fatal(err)
	}
	cb, err := json.Marshal(claims)
	if err != nil {
		t.Fatal(err)
	}

	signingInput := base64.RawURLEncoding.EncodeToString(hb) + "." + base64.RawURLEncoding.EncodeToString(cb)
	sum := sha256.Sum256([]byte(signingInput))
	sig, err := rsa.SignPKCS1v15(rand.Reader, key, crypto.SHA256, sum[:])
	if err != nil {
		t.Fatal(err)
	}
	return signingInput + "." + base64.RawURLEncoding.EncodeToString(sig)
}

func unsignedGoogleToken(t *testing.T, header, claims map[string]interface{}) string {
	t.Helper()

	hb, err := json.Marshal(header)
	if err != nil {
		t.Fatal(err)
	}
	cb, err := json.Marshal(claims)
	if err != nil {
		t.Fatal(err)
	}
	return base64.RawURLEncoding.EncodeToString(hb) + "." + base64.RawURLEncoding.EncodeToString(cb) + "."
}

func googleJWKS(t *testing.T, pub *rsa.PublicKey, kid string) []byte {
	t.Helper()

	n := base64.RawURLEncoding.EncodeToString(pub.N.Bytes())
	e := base64.RawURLEncoding.EncodeToString(big.NewInt(int64(pub.E)).Bytes())
	body, err := json.Marshal(map[string]interface{}{
		"keys": []map[string]string{{
			"kty": "RSA",
			"alg": "RS256",
			"use": "sig",
			"kid": kid,
			"n":   n,
			"e":   e,
		}},
	})
	if err != nil {
		t.Fatal(err)
	}
	return body
}

func googleClaims(now time.Time, overrides map[string]interface{}) map[string]interface{} {
	claims := map[string]interface{}{
		"iss":            "https://accounts.google.com",
		"aud":            "client-id",
		"exp":            now.Add(time.Hour).Unix(),
		"nonce":          "nonce",
		"sub":            "subject-1",
		"email":          "user@example.com",
		"email_verified": true,
	}
	for k, v := range overrides {
		claims[k] = v
	}
	return claims
}

type googleEnv struct {
	provider *Google
	key      *rsa.PrivateKey
	kid      string
	now      time.Time

	tokenStatus int
	tokenBody   []byte
	jwksStatus  int
	jwksBody    []byte

	tokenHits int
	jwksHits  int
}

func newGoogleEnv(t *testing.T, now time.Time) *googleEnv {
	t.Helper()

	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	kid := "test-kid"

	env := &googleEnv{
		key:         key,
		kid:         kid,
		now:         now,
		tokenStatus: http.StatusOK,
		jwksStatus:  http.StatusOK,
		jwksBody:    googleJWKS(t, &key.PublicKey, kid),
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/token", func(w http.ResponseWriter, r *http.Request) {
		env.tokenHits++
		if env.tokenStatus != http.StatusOK {
			w.WriteHeader(env.tokenStatus)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(env.tokenBody)
	})
	mux.HandleFunc("/certs", func(w http.ResponseWriter, r *http.Request) {
		env.jwksHits++
		if env.jwksStatus != http.StatusOK {
			w.WriteHeader(env.jwksStatus)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(env.jwksBody)
	})

	ts := httptest.NewServer(mux)
	t.Cleanup(ts.Close)

	p := NewGoogle("client-id", "client-secret")
	p.TokenEndpoint = ts.URL + "/token"
	p.JWKSEndpoint = ts.URL + "/certs"
	p.HTTP = ts.Client()
	p.Now = func() time.Time { return env.now }

	env.provider = p
	return env
}

func (e *googleEnv) setToken(t *testing.T, claims map[string]interface{}) {
	t.Helper()
	e.setRawIDToken(t, signGoogleToken(t, e.key, e.kid, claims))
}

func (e *googleEnv) setRawIDToken(t *testing.T, tok string) {
	t.Helper()

	body, err := json.Marshal(map[string]string{"id_token": tok})
	if err != nil {
		t.Fatal(err)
	}
	e.tokenBody = body
}

func googleExchange(env *googleEnv) (Identity, error) {
	return env.provider.Exchange(
		context.Background(),
		"code",
		"verifier",
		"nonce",
		"https://app.example/callback",
	)
}

func TestGoogleExchangeValid(t *testing.T) {
	now := time.Unix(1700000000, 0)
	env := newGoogleEnv(t, now)
	env.setToken(t, googleClaims(now, map[string]interface{}{
		"aud":            []string{"other-client", "client-id"},
		"email_verified": "true",
	}))

	id, err := googleExchange(env)
	if err != nil {
		t.Fatalf("Exchange: %v", err)
	}
	if id.Subject != "subject-1" {
		t.Fatalf("Subject = %q, want subject-1", id.Subject)
	}
	if id.Email != "user@example.com" {
		t.Fatalf("Email = %q, want user@example.com", id.Email)
	}
	if !id.EmailVerified {
		t.Fatal("EmailVerified = false, want true")
	}
}

func TestGoogleExchangeWrongSignature(t *testing.T) {
	now := time.Unix(1700000000, 0)
	env := newGoogleEnv(t, now)

	other, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	env.setRawIDToken(t, signGoogleToken(t, other, env.kid, googleClaims(now, nil)))

	if _, err := googleExchange(env); err != ErrExchange {
		t.Fatalf("got %v want ErrExchange", err)
	}
}

func TestGoogleExchangeRejectsAlgNone(t *testing.T) {
	now := time.Unix(1700000000, 0)
	env := newGoogleEnv(t, now)

	tok := unsignedGoogleToken(t, map[string]interface{}{
		"alg": "none",
		"kid": env.kid,
	}, googleClaims(now, nil))
	env.setRawIDToken(t, tok)

	if _, err := googleExchange(env); err != ErrExchange {
		t.Fatalf("got %v want ErrExchange", err)
	}
}

func TestGoogleExchangeRejectsBadClaims(t *testing.T) {
	now := time.Unix(1700000000, 0)
	cases := []struct {
		name      string
		overrides map[string]interface{}
	}{
		{"wrong issuer", map[string]interface{}{"iss": "https://evil.example"}},
		{"wrong audience", map[string]interface{}{"aud": "other-client"}},
		{"expired", map[string]interface{}{"exp": now.Add(-time.Minute).Unix()}},
		{"wrong nonce", map[string]interface{}{"nonce": "other-nonce"}},
	}

	for _, tc := range cases {
		tc := tc
		t.Run(tc.name, func(t *testing.T) {
			env := newGoogleEnv(t, now)
			env.setToken(t, googleClaims(now, tc.overrides))
			if _, err := googleExchange(env); err != ErrExchange {
				t.Fatalf("got %v want ErrExchange", err)
			}
		})
	}
}

func TestGoogleExchangeUnknownKID(t *testing.T) {
	now := time.Unix(1700000000, 0)
	env := newGoogleEnv(t, now)
	env.setRawIDToken(t, signGoogleToken(t, env.key, "unknown-kid", googleClaims(now, nil)))

	if _, err := googleExchange(env); err != ErrExchange {
		t.Fatalf("got %v want ErrExchange", err)
	}
}

func TestGoogleExchangeUnverifiedEmail(t *testing.T) {
	now := time.Unix(1700000000, 0)
	env := newGoogleEnv(t, now)
	env.setToken(t, googleClaims(now, map[string]interface{}{"email_verified": false}))

	id, err := googleExchange(env)
	if err != nil {
		t.Fatalf("Exchange: %v", err)
	}
	if id.EmailVerified {
		t.Fatal("EmailVerified = true, want false")
	}
}

func TestGoogleExchangeTokenEndpointError(t *testing.T) {
	now := time.Unix(1700000000, 0)
	env := newGoogleEnv(t, now)
	env.tokenStatus = http.StatusInternalServerError

	if _, err := googleExchange(env); err != ErrExchange {
		t.Fatalf("got %v want ErrExchange", err)
	}
}
