package api

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"headless/backend/internal/authprov"
	"headless/backend/internal/cache"
	"headless/backend/internal/linker"
	"headless/backend/internal/session"
	"headless/backend/internal/wpauth"
)

type countingWP struct {
	wpauth.Client
	mu    sync.Mutex
	calls int
	err   error
}

func (c *countingWP) User(ctx context.Context, id int) (wpauth.User, error) {
	c.mu.Lock()
	c.calls++
	err := c.err
	c.mu.Unlock()
	if err != nil {
		return wpauth.User{}, err
	}
	return c.Client.User(ctx, id)
}

func (c *countingWP) setErr(err error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.err = err
}

func (c *countingWP) count() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.calls
}

type meCacheEnv struct {
	srv      *Server
	mux      *http.ServeMux
	wp       *countingWP
	mock     *wpauth.Mock
	sessions *session.Memory
	meCache  *cache.Memory
}

func newMeCacheEnv(t *testing.T) *meCacheEnv {
	t.Helper()
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := New(fakeFetcher{}, "", logger)
	mock := wpauth.NewMock()
	wp := &countingWP{Client: mock}
	ids := linker.NewMemoryIdentities()
	l := linker.New(ids, wp, map[string]bool{"mock": true})
	prov := authprov.NewMock()
	reg := authprov.NewRegistry(prov)
	clock := time.Now
	states := session.NewStates(5*time.Minute, clock)
	sessions := session.NewMemory(time.Hour, clock)
	meCache := cache.NewMemory(100)
	srv.WithAuth(AuthDeps{
		Sessions:     sessions,
		WP:           wp,
		MeCache:      meCache,
		Providers:    reg,
		States:       states,
		Linker:       l,
		RedirectBase: "http://localhost",
	})
	mux := http.NewServeMux()
	srv.authRoutes(mux)
	return &meCacheEnv{
		srv:      srv,
		mux:      mux,
		wp:       wp,
		mock:     mock,
		sessions: sessions,
		meCache:  meCache,
	}
}

func (e *meCacheEnv) addUserAndSession(t *testing.T, email, displayName string) (int64, string) {
	t.Helper()
	id := e.mock.Add(email, "pw", displayName, true)
	token, err := e.sessions.Create(context.Background(), int64(id))
	if err != nil {
		t.Fatalf("create session: %v", err)
	}
	return int64(id), token
}

func (e *meCacheEnv) getMe(t *testing.T, token string) *httptest.ResponseRecorder {
	t.Helper()
	return doJSON(t, e.mux, http.MethodGet, "/api/auth/me", nil, map[string]string{"Session-Token": token})
}

type meCacheResponse struct {
	ID          int64  `json:"id"`
	DisplayName string `json:"display_name"`
}

func decodeMeCacheResponse(t *testing.T, rec *httptest.ResponseRecorder) meCacheResponse {
	t.Helper()
	var got meCacheResponse
	decodeJSON(t, rec, &got)
	return got
}

func TestMeCacheTwoCallsHitWPOnce(t *testing.T) {
	env := newMeCacheEnv(t)
	uid, token := env.addUserAndSession(t, "me-cache-a@example.com", "Alice")

	rec1 := env.getMe(t, token)
	if rec1.Code != http.StatusOK {
		t.Fatalf("first me status %d body %s", rec1.Code, rec1.Body.String())
	}
	rec2 := env.getMe(t, token)
	if rec2.Code != http.StatusOK {
		t.Fatalf("second me status %d body %s", rec2.Code, rec2.Body.String())
	}
	if env.wp.count() != 1 {
		t.Fatalf("wp calls = %d, want 1", env.wp.count())
	}
	if rec1.Body.String() != rec2.Body.String() {
		t.Fatalf("bodies differ: %q vs %q", rec1.Body.String(), rec2.Body.String())
	}
	if got := rec1.Header().Get("Cache-Control"); got != "no-store" {
		t.Fatalf("Cache-Control = %q", got)
	}
	got := decodeMeCacheResponse(t, rec1)
	if got.ID != uid || got.DisplayName != "Alice" {
		t.Fatalf("me = %+v", got)
	}
}

func TestMeCacheDeletedSessionStillUnauthorized(t *testing.T) {
	env := newMeCacheEnv(t)
	_, token := env.addUserAndSession(t, "me-cache-b@example.com", "Bob")

	rec := env.getMe(t, token)
	if rec.Code != http.StatusOK {
		t.Fatalf("warm me status %d body %s", rec.Code, rec.Body.String())
	}
	if err := env.sessions.Delete(context.Background(), token); err != nil {
		t.Fatalf("delete session: %v", err)
	}
	rec = env.getMe(t, token)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("deleted session me status %d body %s", rec.Code, rec.Body.String())
	}
	if env.wp.count() != 1 {
		t.Fatalf("wp calls = %d, want 1", env.wp.count())
	}
}

func TestMeCacheDoesNotCacheUpstreamError(t *testing.T) {
	env := newMeCacheEnv(t)
	_, token := env.addUserAndSession(t, "me-cache-c@example.com", "Carol")

	env.wp.setErr(wpauth.ErrUnavailable)
	rec := env.getMe(t, token)
	if rec.Code != http.StatusBadGateway {
		t.Fatalf("error me status %d body %s", rec.Code, rec.Body.String())
	}
	env.wp.setErr(nil)
	rec = env.getMe(t, token)
	if rec.Code != http.StatusOK {
		t.Fatalf("recovered me status %d body %s", rec.Code, rec.Body.String())
	}
	rec = env.getMe(t, token)
	if rec.Code != http.StatusOK {
		t.Fatalf("cached me status %d body %s", rec.Code, rec.Body.String())
	}
	if env.wp.count() != 2 {
		t.Fatalf("wp calls = %d, want 2", env.wp.count())
	}
}

func TestMeCacheRefreshMe(t *testing.T) {
	env := newMeCacheEnv(t)
	uid, token := env.addUserAndSession(t, "me-cache-d@example.com", "Dave")

	rec := env.getMe(t, token)
	if rec.Code != http.StatusOK {
		t.Fatalf("warm me status %d body %s", rec.Code, rec.Body.String())
	}
	env.srv.refreshMe(context.Background(), uid, "Dave Updated")
	rec = env.getMe(t, token)
	if rec.Code != http.StatusOK {
		t.Fatalf("refreshed me status %d body %s", rec.Code, rec.Body.String())
	}
	got := decodeMeCacheResponse(t, rec)
	if got.DisplayName != "Dave Updated" {
		t.Fatalf("display_name = %q", got.DisplayName)
	}
	if env.wp.count() != 1 {
		t.Fatalf("wp calls = %d, want 1", env.wp.count())
	}
}

func TestMeCacheExpiredEntryRefetched(t *testing.T) {
	env := newMeCacheEnv(t)
	uid, token := env.addUserAndSession(t, "me-cache-e@example.com", "Eve")

	body, err := json.Marshal(meCacheValue{ID: uid, DisplayName: "Stale"})
	if err != nil {
		t.Fatal(err)
	}
	past := time.Now().Add(-time.Minute)
	env.meCache.Set(context.Background(), meCacheKey(uid), cache.Entry{
		Body:    body,
		Fresh:   past,
		Expires: past,
	})

	rec := env.getMe(t, token)
	if rec.Code != http.StatusOK {
		t.Fatalf("me status %d body %s", rec.Code, rec.Body.String())
	}
	got := decodeMeCacheResponse(t, rec)
	if got.DisplayName != "Eve" {
		t.Fatalf("display_name = %q", got.DisplayName)
	}
	if env.wp.count() != 1 {
		t.Fatalf("wp calls = %d, want 1", env.wp.count())
	}
}

func TestMeCachePerUser(t *testing.T) {
	env := newMeCacheEnv(t)
	uid1, token1 := env.addUserAndSession(t, "me-cache-f1@example.com", "Frank")
	uid2, token2 := env.addUserAndSession(t, "me-cache-f2@example.com", "Grace")

	rec1 := env.getMe(t, token1)
	rec2 := env.getMe(t, token2)
	if rec1.Code != http.StatusOK || rec2.Code != http.StatusOK {
		t.Fatalf("me statuses %d %d", rec1.Code, rec2.Code)
	}
	got1 := decodeMeCacheResponse(t, rec1)
	got2 := decodeMeCacheResponse(t, rec2)
	if got1.ID != uid1 || got1.DisplayName != "Frank" {
		t.Fatalf("first me = %+v", got1)
	}
	if got2.ID != uid2 || got2.DisplayName != "Grace" {
		t.Fatalf("second me = %+v", got2)
	}

	rec1b := env.getMe(t, token1)
	rec2b := env.getMe(t, token2)
	if rec1b.Code != http.StatusOK || rec2b.Code != http.StatusOK {
		t.Fatalf("cached me statuses %d %d", rec1b.Code, rec2b.Code)
	}
	if rec1b.Body.String() != rec1.Body.String() || rec2b.Body.String() != rec2.Body.String() {
		t.Fatalf("cached bodies differ")
	}
	if env.wp.count() != 2 {
		t.Fatalf("wp calls = %d, want 2", env.wp.count())
	}
}
