package authprov

import (
	"context"
	"crypto"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"io"
	"math/big"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
)

const maxAuthResponseBytes = 1 << 20

func authHTTPClient(c *http.Client) *http.Client {
	base := c
	if base == nil {
		base = &http.Client{}
	}
	cp := *base
	cp.Timeout = 8 * time.Second
	cp.CheckRedirect = func(req *http.Request, via []*http.Request) error {
		return http.ErrUseLastResponse
	}
	return &cp
}

func authDo(ctx context.Context, c *http.Client, req *http.Request) ([]byte, int, error) {
	resp, err := authHTTPClient(c).Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxAuthResponseBytes))
	if err != nil {
		return nil, resp.StatusCode, err
	}
	return body, resp.StatusCode, nil
}

func authPostForm(ctx context.Context, c *http.Client, endpoint string, form url.Values) ([]byte, int, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	return authDo(ctx, c, req)
}

type Google struct {
	ClientID     string
	ClientSecret string

	AuthEndpoint  string
	TokenEndpoint string
	JWKSEndpoint  string

	HTTP *http.Client
	Now  func() time.Time

	mu      sync.Mutex
	keys    map[string]*rsa.PublicKey
	keysExp time.Time
}

func NewGoogle(clientID, clientSecret string) *Google {
	return &Google{
		ClientID:      clientID,
		ClientSecret:  clientSecret,
		AuthEndpoint:  "https://accounts.google.com/o/oauth2/v2/auth",
		TokenEndpoint: "https://oauth2.googleapis.com/token",
		JWKSEndpoint:  "https://www.googleapis.com/oauth2/v3/certs",
		Now:           time.Now,
	}
}

func (g *Google) Name() string {
	return "google"
}

func (g *Google) AuthURL(state, challenge, nonce, redirectURI string) string {
	q := url.Values{}
	q.Set("response_type", "code")
	q.Set("client_id", g.ClientID)
	q.Set("redirect_uri", redirectURI)
	q.Set("scope", "openid email")
	q.Set("state", state)
	q.Set("nonce", nonce)
	q.Set("code_challenge", challenge)
	q.Set("code_challenge_method", "S256")
	return g.AuthEndpoint + "?" + q.Encode()
}

func (g *Google) Exchange(ctx context.Context, code, verifier, nonce, redirectURI string) (Identity, error) {
	form := url.Values{}
	form.Set("code", code)
	form.Set("client_id", g.ClientID)
	form.Set("client_secret", g.ClientSecret)
	form.Set("redirect_uri", redirectURI)
	form.Set("grant_type", "authorization_code")
	form.Set("code_verifier", verifier)

	body, status, err := authPostForm(ctx, g.HTTP, g.TokenEndpoint, form)
	if err != nil || status < 200 || status >= 300 {
		return Identity{}, ErrExchange
	}

	var tokenResp struct {
		IDToken string `json:"id_token"`
	}
	if json.Unmarshal(body, &tokenResp) != nil || tokenResp.IDToken == "" {
		return Identity{}, ErrExchange
	}

	return g.verifyIDToken(ctx, tokenResp.IDToken, nonce)
}

func (g *Google) verifyIDToken(ctx context.Context, token, expectedNonce string) (Identity, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return Identity{}, ErrExchange
	}

	headerBytes, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return Identity{}, ErrExchange
	}
	var header struct {
		Alg string `json:"alg"`
		Kid string `json:"kid"`
	}
	if json.Unmarshal(headerBytes, &header) != nil || header.Alg != "RS256" {
		return Identity{}, ErrExchange
	}

	key, err := g.key(ctx, header.Kid)
	if err != nil {
		return Identity{}, ErrExchange
	}

	sig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return Identity{}, ErrExchange
	}
	hashed := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	if rsa.VerifyPKCS1v15(key, crypto.SHA256, hashed[:], sig) != nil {
		return Identity{}, ErrExchange
	}

	payloadBytes, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return Identity{}, ErrExchange
	}
	var claims struct {
		Iss           string          `json:"iss"`
		Aud           json.RawMessage `json:"aud"`
		Exp           int64           `json:"exp"`
		Nonce         string          `json:"nonce"`
		Sub           string          `json:"sub"`
		Email         string          `json:"email"`
		EmailVerified interface{}     `json:"email_verified"`
	}
	if json.Unmarshal(payloadBytes, &claims) != nil {
		return Identity{}, ErrExchange
	}

	if claims.Iss != "https://accounts.google.com" && claims.Iss != "accounts.google.com" {
		return Identity{}, ErrExchange
	}
	if !googleAudienceMatches(claims.Aud, g.ClientID) {
		return Identity{}, ErrExchange
	}
	expiry := time.Unix(claims.Exp, 0).Add(30 * time.Second)
	if !g.now().Before(expiry) {
		return Identity{}, ErrExchange
	}
	if subtle.ConstantTimeCompare([]byte(claims.Nonce), []byte(expectedNonce)) != 1 {
		return Identity{}, ErrExchange
	}
	if claims.Sub == "" {
		return Identity{}, ErrExchange
	}

	return Identity{
		Subject:       claims.Sub,
		Email:         claims.Email,
		EmailVerified: googleEmailVerified(claims.EmailVerified),
	}, nil
}

func (g *Google) now() time.Time {
	if g.Now != nil {
		return g.Now()
	}
	return time.Now()
}

func googleAudienceMatches(raw json.RawMessage, clientID string) bool {
	if clientID == "" || len(raw) == 0 {
		return false
	}

	var single string
	if json.Unmarshal(raw, &single) == nil {
		return single == clientID
	}

	var many []string
	if json.Unmarshal(raw, &many) == nil {
		for _, aud := range many {
			if aud == clientID {
				return true
			}
		}
	}
	return false
}

func googleEmailVerified(v interface{}) bool {
	switch x := v.(type) {
	case bool:
		return x
	case string:
		return strings.EqualFold(x, "true")
	default:
		return false
	}
}

func (g *Google) key(ctx context.Context, kid string) (*rsa.PublicKey, error) {
	g.mu.Lock()
	if g.keys != nil && time.Now().Before(g.keysExp) {
		if k := g.keys[kid]; k != nil {
			g.mu.Unlock()
			return k, nil
		}
	}
	g.mu.Unlock()

	if err := g.fetchKeys(ctx); err != nil {
		return nil, err
	}

	g.mu.Lock()
	k := g.keys[kid]
	g.mu.Unlock()
	if k == nil {
		return nil, ErrExchange
	}
	return k, nil
}

func (g *Google) fetchKeys(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, g.JWKSEndpoint, nil)
	if err != nil {
		return err
	}
	body, status, err := authDo(ctx, g.HTTP, req)
	if err != nil || status < 200 || status >= 300 {
		return ErrExchange
	}

	var jwks struct {
		Keys []struct {
			Kty string `json:"kty"`
			Kid string `json:"kid"`
			N   string `json:"n"`
			E   string `json:"e"`
		} `json:"keys"`
	}
	if json.Unmarshal(body, &jwks) != nil {
		return ErrExchange
	}

	keys := make(map[string]*rsa.PublicKey)
	for _, k := range jwks.Keys {
		if k.Kty != "RSA" || k.Kid == "" || k.N == "" || k.E == "" {
			continue
		}
		nBytes, err := base64.RawURLEncoding.DecodeString(k.N)
		if err != nil {
			continue
		}
		eBytes, err := base64.RawURLEncoding.DecodeString(k.E)
		if err != nil {
			continue
		}
		e := new(big.Int).SetBytes(eBytes)
		if e.BitLen() > 31 {
			continue
		}
		eInt := int(e.Int64())
		if eInt <= 1 {
			continue
		}
		keys[k.Kid] = &rsa.PublicKey{
			N: new(big.Int).SetBytes(nBytes),
			E: eInt,
		}
	}

	if len(keys) == 0 {
		return ErrExchange
	}

	g.mu.Lock()
	g.keys = keys
	g.keysExp = time.Now().Add(time.Hour)
	g.mu.Unlock()
	return nil
}
