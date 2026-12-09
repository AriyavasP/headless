package authprov

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type facebookEnv struct {
	provider    *Facebook
	accessToken string

	tokenStatus int
	meStatus    int
	meResp      map[string]interface{}

	lastProof string
	lastAuth  string
}

func newFacebookEnv(t *testing.T) *facebookEnv {
	t.Helper()

	env := &facebookEnv{
		accessToken: "access-token",
		tokenStatus: http.StatusOK,
		meStatus:    http.StatusOK,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/v-test/oauth/access_token", func(w http.ResponseWriter, r *http.Request) {
		if env.tokenStatus != http.StatusOK {
			w.WriteHeader(env.tokenStatus)
			return
		}
		if r.Method != http.MethodPost || r.URL.RawQuery != "" {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if err := r.ParseForm(); err != nil {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if r.PostForm.Get("client_id") != "app-id" ||
			r.PostForm.Get("client_secret") != "app-secret" ||
			r.PostForm.Get("redirect_uri") != "https://app.example/callback" ||
			r.PostForm.Get("code") != "code" {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"access_token": env.accessToken})
	})
	mux.HandleFunc("/v-test/me", func(w http.ResponseWriter, r *http.Request) {
		if env.meStatus != http.StatusOK {
			w.WriteHeader(env.meStatus)
			return
		}

		env.lastAuth = r.Header.Get("Authorization")
		env.lastProof = r.URL.Query().Get("appsecret_proof")
		expected := facebookProof(env.accessToken, "app-secret")
		if r.Method != http.MethodGet ||
			env.lastAuth != "Bearer "+env.accessToken ||
			r.URL.Query().Get("fields") != "id,email" ||
			env.lastProof != expected {
			w.WriteHeader(http.StatusBadRequest)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(env.meResp)
	})

	ts := httptest.NewServer(mux)
	t.Cleanup(ts.Close)

	p := NewFacebook("app-id", "app-secret", "v-test")
	p.GraphEndpoint = ts.URL
	p.HTTP = ts.Client()

	env.provider = p
	return env
}

func facebookProof(accessToken, appSecret string) string {
	mac := hmac.New(sha256.New, []byte(appSecret))
	_, _ = mac.Write([]byte(accessToken))
	return hex.EncodeToString(mac.Sum(nil))
}

func facebookExchange(env *facebookEnv) (Identity, error) {
	return env.provider.Exchange(
		context.Background(),
		"code",
		"",
		"",
		"https://app.example/callback",
	)
}

func TestFacebookExchangeSuccessAndAppSecretProof(t *testing.T) {
	env := newFacebookEnv(t)
	env.meResp = map[string]interface{}{
		"id":    "fb-id",
		"email": "user@example.com",
	}

	id, err := facebookExchange(env)
	if err != nil {
		t.Fatalf("Exchange: %v", err)
	}
	if id.Subject != "fb-id" {
		t.Fatalf("Subject = %q, want fb-id", id.Subject)
	}
	if id.Email != "user@example.com" {
		t.Fatalf("Email = %q, want user@example.com", id.Email)
	}
	if id.EmailVerified {
		t.Fatal("EmailVerified = true, want false")
	}

	wantProof := facebookProof(env.accessToken, "app-secret")
	if env.lastProof != wantProof {
		t.Fatalf("appsecret_proof = %q, want %q", env.lastProof, wantProof)
	}
	if env.lastAuth != "Bearer "+env.accessToken {
		t.Fatalf("Authorization = %q, want Bearer token", env.lastAuth)
	}
}

func TestFacebookExchangeNoEmail(t *testing.T) {
	env := newFacebookEnv(t)
	env.meResp = map[string]interface{}{"id": "fb-id"}

	id, err := facebookExchange(env)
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

func TestFacebookTokenError(t *testing.T) {
	env := newFacebookEnv(t)
	env.tokenStatus = http.StatusInternalServerError

	_, err := facebookExchange(env)
	if err != ErrExchange {
		t.Fatalf("got %v want ErrExchange", err)
	}
	if strings.Contains(err.Error(), "app-secret") {
		t.Fatal("error leaked app secret")
	}
}

func TestFacebookMeError(t *testing.T) {
	env := newFacebookEnv(t)
	env.meResp = map[string]interface{}{"id": "fb-id"}
	env.meStatus = http.StatusInternalServerError

	if _, err := facebookExchange(env); err != ErrExchange {
		t.Fatalf("got %v want ErrExchange", err)
	}
}

func TestFacebookMissingID(t *testing.T) {
	env := newFacebookEnv(t)
	env.meResp = map[string]interface{}{"email": "user@example.com"}

	if _, err := facebookExchange(env); err != ErrExchange {
		t.Fatalf("got %v want ErrExchange", err)
	}
}
