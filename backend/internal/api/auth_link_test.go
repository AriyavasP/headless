package api

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"headless/backend/internal/authprov"
	"headless/backend/internal/linker"
	"headless/backend/internal/ratelimit"
	"headless/backend/internal/session"
	"headless/backend/internal/wpauth"
)

type linkProvider struct{}

func (linkProvider) Name() string { return "mock" }
func (linkProvider) AuthURL(state, challenge, nonce, redirectURI string) string {
	return "http://example.com/auth"
}
func (linkProvider) Exchange(ctx context.Context, code, verifier, nonce, redirectURI string) (authprov.Identity, error) {
	if !strings.HasPrefix(code, "ok:") {
		return authprov.Identity{}, authprov.ErrExchange
	}
	parts := strings.SplitN(strings.TrimPrefix(code, "ok:"), ":", 3)
	if len(parts) != 3 {
		return authprov.Identity{}, authprov.ErrExchange
	}
	return authprov.Identity{
		Subject:       parts[0],
		Email:         parts[1],
		EmailVerified: parts[2] == "true",
	}, nil
}

type linkEnv struct {
	ts      *httptest.Server
	wp      *wpauth.Mock
	ids     linker.Identities
	l       *linker.Linker
	pending *linker.Pending
	clock   time.Time
}

func newLinkEnv(t *testing.T) *linkEnv {
	t.Helper()
	e := &linkEnv{}
	e.clock = time.Now()
	wp := wpauth.NewMock()
	ids := linker.NewMemoryIdentities()
	l := linker.New(ids, wp, map[string]bool{})
	pending := linker.NewPending(10*time.Minute, func() time.Time { return e.clock })
	reg := authprov.NewRegistry(linkProvider{})
	clock := func() time.Time { return e.clock }
	sess := session.NewMemory(30*24*time.Hour, clock)
	states := session.NewStates(10*time.Minute, clock)
	deps := AuthDeps{
		Sessions:     sess,
		WP:           wp,
		Providers:    reg,
		States:       states,
		Linker:       l,
		Pending:      pending,
		Limiter:      ratelimit.New(clock, 1000),
		RedirectBase: "http://localhost",
	}
	s := New(fakeFetcher{}, "", slog.New(slog.NewTextHandler(io.Discard, nil)))
	s.WithAuth(deps)
	mux := http.NewServeMux()
	s.authRoutes(mux)
	e.ts = httptest.NewServer(mux)
	t.Cleanup(e.ts.Close)
	e.wp = wp
	e.ids = ids
	e.l = l
	e.pending = pending
	return e
}

func (e *linkEnv) advance(d time.Duration) {
	e.clock = e.clock.Add(d)
}

func (e *linkEnv) postJSON(t *testing.T, path string, body any) *http.Response {
	t.Helper()
	b, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	req, err := http.NewRequest(http.MethodPost, e.ts.URL+path, bytes.NewReader(b))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	return resp
}

func (e *linkEnv) getJSON(t *testing.T, path, token string) *http.Response {
	t.Helper()
	req, err := http.NewRequest(http.MethodGet, e.ts.URL+path, nil)
	if err != nil {
		t.Fatal(err)
	}
	if token != "" {
		req.Header.Set("Session-Token", token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	return resp
}

func linkDecode(t *testing.T, resp *http.Response, v any) {
	t.Helper()
	defer resp.Body.Close()
	if err := json.NewDecoder(resp.Body).Decode(v); err != nil {
		t.Fatalf("linkDecode: %v", err)
	}
}

func TestAuthLinkFlow(t *testing.T) {
	e := newLinkEnv(t)
	uid := e.wp.Add("user@example.com", "password123", "User", false)

	start := func() string {
		resp := e.postJSON(t, "/api/auth/oauth/start", map[string]string{"provider": "mock", "redirect": "/"})
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("start status: %d", resp.StatusCode)
		}
		var sr struct{ State string }
		linkDecode(t, resp, &sr)
		return sr.State
	}

	callback := func(state, code string) *http.Response {
		return e.postJSON(t, "/api/auth/oauth/callback", map[string]string{"state": state, "code": code})
	}

	state := start()
	resp := callback(state, "ok:sub1:user@example.com:true")
	if resp.StatusCode != http.StatusConflict {
		t.Fatalf("expected 409, got %d", resp.StatusCode)
	}
	var cb struct{ Error, Pending string }
	linkDecode(t, resp, &cb)
	if cb.Error != "password required" || cb.Pending == "" {
		t.Fatalf("bad callback: %+v", cb)
	}
	pending := cb.Pending

	resp = e.postJSON(t, "/api/auth/oauth/link", map[string]string{"pending": pending, "password": "wrong"})
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("wrong password: expected 401, got %d", resp.StatusCode)
	}
	resp.Body.Close()

	resp = e.postJSON(t, "/api/auth/oauth/link", map[string]string{"pending": pending, "password": "password123"})
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("reuse: expected 400, got %d", resp.StatusCode)
	}
	resp.Body.Close()

	state = start()
	resp = callback(state, "ok:sub1:user@example.com:true")
	if resp.StatusCode != http.StatusConflict {
		t.Fatalf("expected 409, got %d", resp.StatusCode)
	}
	linkDecode(t, resp, &cb)
	pending = cb.Pending
	if pending == "" {
		t.Fatal("no pending")
	}

	resp = e.postJSON(t, "/api/auth/oauth/link", map[string]string{"pending": pending, "password": "password123"})
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("link: expected 200, got %d", resp.StatusCode)
	}
	var lr struct{ Token, Redirect string }
	linkDecode(t, resp, &lr)
	if lr.Token == "" || lr.Redirect != "/" {
		t.Fatalf("bad link response: %+v", lr)
	}

	resp = e.getJSON(t, "/api/auth/me", lr.Token)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("me: expected 200, got %d", resp.StatusCode)
	}
	var me struct {
		ID          int
		DisplayName string
	}
	linkDecode(t, resp, &me)
	if me.ID != uid {
		t.Fatalf("me id: %d, want %d", me.ID, uid)
	}

	state = start()
	resp = callback(state, "ok:sub1:user@example.com:true")
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("second login: expected 200, got %d", resp.StatusCode)
	}
	var lr2 struct{ Token, Redirect string }
	linkDecode(t, resp, &lr2)
	if lr2.Token == "" {
		t.Fatal("second login missing token")
	}
}

func TestAuthLinkPendingExpired(t *testing.T) {
	e := newLinkEnv(t)
	e.wp.Add("user@example.com", "password123", "User", false)

	resp := e.postJSON(t, "/api/auth/oauth/start", map[string]string{"provider": "mock", "redirect": "/"})
	var sr struct{ State string }
	linkDecode(t, resp, &sr)

	resp = e.postJSON(t, "/api/auth/oauth/callback", map[string]string{"state": sr.State, "code": "ok:sub1:user@example.com:true"})
	if resp.StatusCode != http.StatusConflict {
		t.Fatalf("expected 409, got %d", resp.StatusCode)
	}
	var cb struct{ Pending string }
	linkDecode(t, resp, &cb)
	if cb.Pending == "" {
		t.Fatal("no pending")
	}

	e.advance(11 * time.Minute)

	resp = e.postJSON(t, "/api/auth/oauth/link", map[string]string{"pending": cb.Pending, "password": "password123"})
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("expired: expected 400, got %d", resp.StatusCode)
	}
	resp.Body.Close()
}

// Guessing the password through the link path must be limited per account, like the login form.
func TestAuthLinkWrongPasswordIsRateLimited(t *testing.T) {
	e := newLinkEnv(t)
	e.wp.Add("victim@example.com", "correct-password", "Victim", false)

	attempt := func(password string) int {
		resp := e.postJSON(t, "/api/auth/oauth/start", map[string]string{"provider": "mock", "redirect": "/"})
		var sr struct{ State string }
		linkDecode(t, resp, &sr)
		resp = e.postJSON(t, "/api/auth/oauth/callback", map[string]string{"state": sr.State, "code": "ok:attacker:victim@example.com:true"})
		var cb struct{ Pending string }
		linkDecode(t, resp, &cb)
		if cb.Pending == "" {
			t.Fatal("no pending token")
		}
		resp = e.postJSON(t, "/api/auth/oauth/link", map[string]string{"pending": cb.Pending, "password": password})
		resp.Body.Close()
		return resp.StatusCode
	}

	for i := 0; i < 8; i++ {
		if got := attempt("guess"); got != http.StatusUnauthorized {
			t.Fatalf("attempt %d: status %d, want 401", i+1, got)
		}
	}
	if got := attempt("correct-password"); got != http.StatusTooManyRequests {
		t.Fatalf("after 8 failures: status %d, want 429 even with the right password", got)
	}
	e.advance(16 * time.Minute)
	if got := attempt("correct-password"); got != http.StatusOK {
		t.Fatalf("after the window: status %d, want 200", got)
	}
}
