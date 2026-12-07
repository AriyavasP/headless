package api

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"headless/backend/internal/authprov"
	"headless/backend/internal/linker"
	"headless/backend/internal/session"
	"headless/backend/internal/woo"
	"headless/backend/internal/wpauth"
)

type fakeFetcher struct{}

func (fakeFetcher) Get(ctx context.Context, path string, q url.Values) (woo.Result, error) {
	return woo.Result{}, nil
}

type testEnv struct {
	mux     *http.ServeMux
	addUser func(email, password, displayName string, autoLink bool) int
	linker  *linker.Linker
}

func newTestEnv(t *testing.T, clock func() time.Time, sessionsTTL, statesTTL time.Duration) *testEnv {
	t.Helper()
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := New(fakeFetcher{}, "", logger)
	wp := wpauth.NewMock()
	ids := linker.NewMemoryIdentities()
	l := linker.New(ids, wp, map[string]bool{"mock": true})
	prov := authprov.NewMock()
	reg := authprov.NewRegistry(prov)
	states := session.NewStates(statesTTL, clock)
	sessions := session.NewMemory(sessionsTTL, clock)
	srv.WithAuth(AuthDeps{
		Sessions:     sessions,
		WP:           wp,
		Providers:    reg,
		States:       states,
		Linker:       l,
		RedirectBase: "http://localhost",
	})
	mux := http.NewServeMux()
	srv.authRoutes(mux)
	return &testEnv{
		mux:     mux,
		addUser: wp.Add,
		linker:  l,
	}
}

func doJSON(t *testing.T, mux *http.ServeMux, method, path string, body any, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			t.Fatal(err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	return rec
}

func decodeJSON(t *testing.T, rec *httptest.ResponseRecorder, dst any) {
	t.Helper()
	if err := json.Unmarshal(rec.Body.Bytes(), dst); err != nil {
		t.Fatalf("decode %q: %v", rec.Body.String(), err)
	}
}

func TestAuthOAuthHappyPathAndMeAndLogout(t *testing.T) {
	now := time.Now()
	clock := func() time.Time { return now }
	env := newTestEnv(t, clock, time.Hour, 5*time.Minute)
	userID := env.addUser("alice@example.com", "pw", "Alice", true)

	rec := doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/start", map[string]string{
		"provider": "mock",
		"redirect": "/dashboard",
	}, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("start status %d body %s", rec.Code, rec.Body.String())
	}
	var start struct{ URL, State string }
	decodeJSON(t, rec, &start)
	if start.State == "" {
		t.Fatal("empty state")
	}
	if !strings.Contains(start.URL, "state="+start.State) {
		t.Fatalf("url %s", start.URL)
	}

	rec = doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/callback", map[string]string{
		"state": start.State,
		"code":  "ok:sub1:alice@example.com:true",
	}, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("callback status %d body %s", rec.Code, rec.Body.String())
	}
	var cb struct{ Token, Redirect string }
	decodeJSON(t, rec, &cb)
	if cb.Token == "" {
		t.Fatal("empty token")
	}
	if cb.Redirect != "/dashboard" {
		t.Fatalf("redirect %q", cb.Redirect)
	}

	rec = doJSON(t, env.mux, http.MethodGet, "/api/auth/me", nil, map[string]string{"Session-Token": cb.Token})
	if rec.Code != http.StatusOK {
		t.Fatalf("me status %d body %s", rec.Code, rec.Body.String())
	}
	var me struct {
		ID          int
		DisplayName string `json:"display_name"`
	}
	decodeJSON(t, rec, &me)
	if me.ID != userID || me.DisplayName != "Alice" {
		t.Fatalf("me = %+v", me)
	}

	rec = doJSON(t, env.mux, http.MethodPost, "/api/auth/logout", nil, map[string]string{"Session-Token": cb.Token})
	if rec.Code != http.StatusNoContent {
		t.Fatalf("logout status %d", rec.Code)
	}

	rec = doJSON(t, env.mux, http.MethodGet, "/api/auth/me", nil, map[string]string{"Session-Token": cb.Token})
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("me after logout status %d", rec.Code)
	}
}

func TestAuthOAuthInvalidStateAndReplay(t *testing.T) {
	now := time.Now()
	env := newTestEnv(t, func() time.Time { return now }, time.Hour, 5*time.Minute)
	env.addUser("bob@example.com", "pw", "Bob", true)

	rec := doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/callback", map[string]string{
		"state": "bad",
		"code":  "ok:sub2:bob@example.com:true",
	}, nil)
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "invalid state") {
		t.Fatalf("wrong state: %d %s", rec.Code, rec.Body.String())
	}

	rec = doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/start", map[string]string{
		"provider": "mock",
		"redirect": "/",
	}, nil)
	var start struct{ State string }
	decodeJSON(t, rec, &start)

	rec = doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/callback", map[string]string{
		"state": start.State,
		"code":  "ok:sub2:bob@example.com:true",
	}, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("callback status %d body %s", rec.Code, rec.Body.String())
	}

	rec = doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/callback", map[string]string{
		"state": start.State,
		"code":  "ok:sub2:bob@example.com:true",
	}, nil)
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "invalid state") {
		t.Fatalf("replay: %d %s", rec.Code, rec.Body.String())
	}
}

func TestAuthOAuthExpiredState(t *testing.T) {
	now := time.Now()
	clock := func() time.Time { return now }
	env := newTestEnv(t, clock, time.Hour, time.Minute)
	env.addUser("carol@example.com", "pw", "Carol", true)

	rec := doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/start", map[string]string{
		"provider": "mock",
		"redirect": "/",
	}, nil)
	var start struct{ State string }
	decodeJSON(t, rec, &start)

	now = now.Add(2 * time.Minute)

	rec = doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/callback", map[string]string{
		"state": start.State,
		"code":  "ok:sub3:carol@example.com:true",
	}, nil)
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "invalid state") {
		t.Fatalf("expired state: %d %s", rec.Code, rec.Body.String())
	}
}

func TestAuthOAuthCancelled(t *testing.T) {
	now := time.Now()
	env := newTestEnv(t, func() time.Time { return now }, time.Hour, 5*time.Minute)

	rec := doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/start", map[string]string{
		"provider": "mock",
		"redirect": "/",
	}, nil)
	var start struct{ State string }
	decodeJSON(t, rec, &start)

	rec = doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/callback", map[string]string{
		"state": start.State,
		"error": "access_denied",
	}, nil)
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "login cancelled") {
		t.Fatalf("cancelled: %d %s", rec.Code, rec.Body.String())
	}
}

func TestAuthOAuthMaliciousRedirect(t *testing.T) {
	now := time.Now()
	env := newTestEnv(t, func() time.Time { return now }, time.Hour, 5*time.Minute)
	env.addUser("dave@example.com", "pw", "Dave", true)

	rec := doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/start", map[string]string{
		"provider": "mock",
		"redirect": "//evil.com",
	}, nil)
	var start struct{ State string }
	decodeJSON(t, rec, &start)

	rec = doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/callback", map[string]string{
		"state": start.State,
		"code":  "ok:sub4:dave@example.com:true",
	}, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("callback: %d %s", rec.Code, rec.Body.String())
	}
	var cb struct{ Redirect string }
	decodeJSON(t, rec, &cb)
	if cb.Redirect != "/" {
		t.Fatalf("redirect = %q, want /", cb.Redirect)
	}
}

func TestAuthMeWithoutHeader(t *testing.T) {
	now := time.Now()
	env := newTestEnv(t, func() time.Time { return now }, time.Hour, 5*time.Minute)
	rec := doJSON(t, env.mux, http.MethodGet, "/api/auth/me", nil, nil)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status %d", rec.Code)
	}
}

func TestSessionExpiry(t *testing.T) {
	now := time.Now()
	clock := func() time.Time { return now }
	env := newTestEnv(t, clock, time.Minute, 5*time.Minute)
	env.addUser("eve@example.com", "pw", "Eve", true)

	rec := doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/start", map[string]string{
		"provider": "mock",
		"redirect": "/",
	}, nil)
	var start struct{ State string }
	decodeJSON(t, rec, &start)

	rec = doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/callback", map[string]string{
		"state": start.State,
		"code":  "ok:sub5:eve@example.com:true",
	}, nil)
	var cb struct{ Token string }
	decodeJSON(t, rec, &cb)

	now = now.Add(2 * time.Minute)

	rec = doJSON(t, env.mux, http.MethodGet, "/api/auth/me", nil, map[string]string{"Session-Token": cb.Token})
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expired session status %d body %s", rec.Code, rec.Body.String())
	}
}

func TestTwoLoginsDifferentTokens(t *testing.T) {
	now := time.Now()
	env := newTestEnv(t, func() time.Time { return now }, time.Hour, 5*time.Minute)
	env.addUser("frank@example.com", "pw", "Frank", true)

	login := func() string {
		rec := doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/start", map[string]string{
			"provider": "mock",
			"redirect": "/",
		}, nil)
		var start struct{ State string }
		decodeJSON(t, rec, &start)
		rec = doJSON(t, env.mux, http.MethodPost, "/api/auth/oauth/callback", map[string]string{
			"state": start.State,
			"code":  "ok:sub6:frank@example.com:true",
		}, nil)
		var cb struct{ Token string }
		decodeJSON(t, rec, &cb)
		return cb.Token
	}

	t1 := login()
	t2 := login()
	if t1 == "" || t2 == "" {
		t.Fatal("empty token")
	}
	if t1 == t2 {
		t.Fatal("tokens are same")
	}
}
