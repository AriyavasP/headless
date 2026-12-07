package authprov

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

type lineEnv struct {
	provider *LINE
	idToken  string

	tokenStatus  int
	verifyStatus int
	verifyResp   map[string]interface{}
}

func newLINEEnv(t *testing.T) *lineEnv {
	t.Helper()

	env := &lineEnv{
		idToken:      "fake-id-token",
		tokenStatus:  http.StatusOK,
		verifyStatus: http.StatusOK,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/token", func(w http.ResponseWriter, r *http.Request) {
		if env.tokenStatus != http.StatusOK {
			w.WriteHeader(env.tokenStatus)
			return
		}
		if r.Method != http.MethodPost ||
			r.FormValue("client_id") != "channel-id" ||
			r.FormValue("client_secret") != "channel-secret" {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"id_token": env.idToken})
	})
	mux.HandleFunc("/verify", func(w http.ResponseWriter, r *http.Request) {
		if env.verifyStatus != http.StatusOK {
			w.WriteHeader(env.verifyStatus)
			return
		}
		if r.Method != http.MethodPost ||
			r.FormValue("id_token") != env.idToken ||
			r.FormValue("client_id") != "channel-id" {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(env.verifyResp)
	})

	ts := httptest.NewServer(mux)
	t.Cleanup(ts.Close)

	p := NewLINE("channel-id", "channel-secret")
	p.TokenEndpoint = ts.URL + "/token"
	p.VerifyEndpoint = ts.URL + "/verify"
	p.HTTP = ts.Client()

	env.provider = p
	return env
}

func lineClaims(now time.Time, overrides map[string]interface{}) map[string]interface{} {
	claims := map[string]interface{}{
		"iss":   "https://access.line.me",
		"sub":   "line-sub",
		"aud":   "channel-id",
		"exp":   now.Add(time.Hour).Unix(),
		"nonce": "nonce",
		"email": "user@example.com",
	}
	for k, v := range overrides {
		claims[k] = v
	}
	return claims
}

func lineExchange(env *lineEnv) (Identity, error) {
	return env.provider.Exchange(
		context.Background(),
		"code",
		"verifier",
		"nonce",
		"https://app.example/callback",
	)
}

func TestLINEExchangeSuccess(t *testing.T) {
	now := time.Now()
	env := newLINEEnv(t)
	env.verifyResp = lineClaims(now, nil)

	id, err := lineExchange(env)
	if err != nil {
		t.Fatalf("Exchange: %v", err)
	}
	if id.Subject != "line-sub" {
		t.Fatalf("Subject = %q, want line-sub", id.Subject)
	}
	if id.Email != "user@example.com" {
		t.Fatalf("Email = %q, want user@example.com", id.Email)
	}
	if id.EmailVerified {
		t.Fatal("EmailVerified = true, want false")
	}
}

func TestLINEExchangeNoEmail(t *testing.T) {
	now := time.Now()
	env := newLINEEnv(t)
	env.verifyResp = lineClaims(now, nil)
	delete(env.verifyResp, "email")

	id, err := lineExchange(env)
	if err != nil {
		t.Fatalf("Exchange: %v", err)
	}
	if id.Email != "" {
		t.Fatalf("Email = %q, want empty", id.Email)
	}
	if id.EmailVerified {
		t.Fatal("EmailVerified = true, want false")
	}
}

func TestLINEExchangeWrongNonce(t *testing.T) {
	now := time.Now()
	env := newLINEEnv(t)
	env.verifyResp = lineClaims(now, map[string]interface{}{"nonce": "other-nonce"})

	if _, err := lineExchange(env); err != ErrExchange {
		t.Fatalf("got %v want ErrExchange", err)
	}
}

func TestLINEExchangeWrongAudience(t *testing.T) {
	now := time.Now()
	env := newLINEEnv(t)
	env.verifyResp = lineClaims(now, map[string]interface{}{"aud": "other-channel"})

	if _, err := lineExchange(env); err != ErrExchange {
		t.Fatalf("got %v want ErrExchange", err)
	}
}

func TestLINEVerifyEndpointError(t *testing.T) {
	now := time.Now()
	env := newLINEEnv(t)
	env.verifyStatus = http.StatusBadRequest
	env.verifyResp = lineClaims(now, nil)

	if _, err := lineExchange(env); err != ErrExchange {
		t.Fatalf("got %v want ErrExchange", err)
	}
}
