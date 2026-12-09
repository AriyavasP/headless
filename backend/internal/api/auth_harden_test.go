package api

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"testing"
	"time"

	"headless/backend/internal/authprov"
	"headless/backend/internal/linker"
	"headless/backend/internal/ratelimit"
	"headless/backend/internal/session"
	"headless/backend/internal/wpauth"
)

type roundBSessionStore struct {
	*session.Memory
	createCalls int
}

func (s *roundBSessionStore) Create(ctx context.Context, wpUserID int64) (string, error) {
	s.createCalls++
	return s.Memory.Create(ctx, wpUserID)
}

type roundBEnv struct {
	mux      *http.ServeMux
	wp       *wpauth.Mock
	ids      linker.Identities
	sessions *roundBSessionStore
}

func newRoundBEnv(t *testing.T) *roundBEnv {
	t.Helper()
	now := time.Date(2024, 1, 1, 12, 0, 0, 0, time.UTC)
	clock := func() time.Time { return now }
	wp := wpauth.NewMock()
	ids := linker.NewMemoryIdentities()
	sessions := &roundBSessionStore{Memory: session.NewMemory(time.Hour, clock)}
	l := linker.New(ids, wp, nil).WithOnRevoke(func(ctx context.Context, uid int64) error {
		return sessions.DeleteByUser(ctx, uid)
	})
	deps := AuthDeps{
		Sessions:     sessions,
		WP:           wp,
		Providers:    authprov.NewRegistry(authprov.NewMock()),
		States:       session.NewStates(10*time.Minute, clock),
		Linker:       l,
		Limiter:      ratelimit.New(clock, 1000),
		RedirectBase: "http://localhost",
	}
	s := New(fakeFetcher{}, "", slog.New(slog.NewTextHandler(io.Discard, nil)))
	s.WithAuth(deps)
	mux := http.NewServeMux()
	s.authRoutes(mux)
	return &roundBEnv{mux: mux, wp: wp, ids: ids, sessions: sessions}
}

func TestAuthHardenOAuthCallbackMissingWordPressUser(t *testing.T) {
	env := newRoundBEnv(t)
	ctx := context.Background()
	if err := env.ids.Save(ctx, "mock", "ghost", 999); err != nil {
		t.Fatalf("save identity: %v", err)
	}

	rr := pwPost(t, env.mux, "/api/auth/oauth/start", pwJSONBody(t, map[string]string{
		"provider": "mock",
		"redirect": "/",
	}), nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("start status = %d, body = %s", rr.Code, rr.Body.String())
	}
	var start struct {
		State string `json:"state"`
	}
	pwDecodeJSON(t, rr, &start)
	if start.State == "" {
		t.Fatal("empty state")
	}

	rr = pwPost(t, env.mux, "/api/auth/oauth/callback", pwJSONBody(t, map[string]string{
		"state": start.State,
		"code":  "ok:ghost:ghost@example.com:true",
	}), nil)
	if rr.Code != http.StatusBadRequest {
		t.Fatalf("callback status = %d, body = %s", rr.Code, rr.Body.String())
	}
	var resp struct {
		Token string `json:"token"`
		Error string `json:"error"`
	}
	pwDecodeJSON(t, rr, &resp)
	if resp.Error != "login failed" {
		t.Fatalf("error = %q, body = %s", resp.Error, rr.Body.String())
	}
	if resp.Token != "" {
		t.Fatal("callback returned a session token")
	}
	if env.sessions.createCalls != 0 {
		t.Fatalf("session Create called %d times, want 0", env.sessions.createCalls)
	}
}

func TestAuthHardenPasswordLoginRevokesUnprovenIdentityAndSessions(t *testing.T) {
	env := newRoundBEnv(t)
	ctx := context.Background()
	email := "alice@example.com"
	password := "password123"
	uid := int64(env.wp.Add(email, password, "Alice", false))

	if err := env.ids.SaveUnproven(ctx, "line", "line-subject", uid); err != nil {
		t.Fatalf("save unproven identity: %v", err)
	}
	oldToken, err := env.sessions.Create(ctx, uid)
	if err != nil {
		t.Fatalf("create old session: %v", err)
	}

	rr := pwLogin(t, env.mux, email, password, "1.2.3.4")
	if rr.Code != http.StatusOK {
		t.Fatalf("login status = %d, body = %s", rr.Code, rr.Body.String())
	}
	var resp struct {
		Token string `json:"token"`
	}
	pwDecodeJSON(t, rr, &resp)
	if resp.Token == "" {
		t.Fatal("login returned an empty token")
	}

	if _, ok, err := env.ids.Find(ctx, "line", "line-subject"); err != nil {
		t.Fatalf("find identity: %v", err)
	} else if ok {
		t.Fatal("unproven identity still exists after password login")
	}
	if _, ok, err := env.sessions.Lookup(ctx, oldToken); err != nil {
		t.Fatalf("lookup old session: %v", err)
	} else if ok {
		t.Fatal("old session still exists after password login")
	}
	if gotUID, ok, err := env.sessions.Lookup(ctx, resp.Token); err != nil {
		t.Fatalf("lookup new session: %v", err)
	} else if !ok || gotUID != uid {
		t.Fatalf("new session uid = %d, ok = %v, want %d, true", gotUID, ok, uid)
	}
}

func TestAuthHardenPasswordLoginWithoutUnprovenKeepsSessions(t *testing.T) {
	env := newRoundBEnv(t)
	ctx := context.Background()
	email := "bob@example.com"
	password := "password123"
	uid := int64(env.wp.Add(email, password, "Bob", false))

	if err := env.ids.Save(ctx, "line", "proven-subject", uid); err != nil {
		t.Fatalf("save proven identity: %v", err)
	}
	oldToken, err := env.sessions.Create(ctx, uid)
	if err != nil {
		t.Fatalf("create old session: %v", err)
	}

	rr := pwLogin(t, env.mux, email, password, "1.2.3.4")
	if rr.Code != http.StatusOK {
		t.Fatalf("login status = %d, body = %s", rr.Code, rr.Body.String())
	}

	if _, ok, err := env.ids.Find(ctx, "line", "proven-subject"); err != nil {
		t.Fatalf("find identity: %v", err)
	} else if !ok {
		t.Fatal("proven identity was removed")
	}
	if gotUID, ok, err := env.sessions.Lookup(ctx, oldToken); err != nil {
		t.Fatalf("lookup old session: %v", err)
	} else if !ok || gotUID != uid {
		t.Fatalf("old session uid = %d, ok = %v, want %d, true", gotUID, ok, uid)
	}
}
