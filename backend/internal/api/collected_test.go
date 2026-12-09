package api

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
	"time"

	"headless/backend/internal/collected"
	"headless/backend/internal/session"
)

type collectedTestEnv struct {
	mux      *http.ServeMux
	sessions *session.Memory
}

func newCollectedTestEnv(t *testing.T) *collectedTestEnv {
	t.Helper()
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := New(fakeFetcher{}, "", logger)
	sessions := session.NewMemory(time.Hour, nil)
	srv.WithAuth(AuthDeps{Sessions: sessions})
	srv.WithCollected(collected.NewMemory())
	mux := http.NewServeMux()
	srv.collectedRoutes(mux)
	return &collectedTestEnv{mux: mux, sessions: sessions}
}

func (e *collectedTestEnv) token(t *testing.T, userID int64) string {
	t.Helper()
	token, err := e.sessions.Create(context.Background(), userID)
	if err != nil {
		t.Fatal(err)
	}
	return token
}

func decodeCollectedCodes(t *testing.T, rec *httptest.ResponseRecorder) []string {
	t.Helper()
	var body struct {
		Codes []string `json:"codes"`
	}
	decodeJSON(t, rec, &body)
	return body.Codes
}

func TestCollectedUnauthorized(t *testing.T) {
	env := newCollectedTestEnv(t)
	rec := doJSON(t, env.mux, http.MethodGet, "/api/collected-coupons", nil, nil)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status %d body %s", rec.Code, rec.Body.String())
	}
	if rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("Cache-Control = %q", rec.Header().Get("Cache-Control"))
	}
}

func TestCollectedAddList(t *testing.T) {
	env := newCollectedTestEnv(t)
	token := env.token(t, 7)
	headers := map[string]string{"Session-Token": token}

	rec := doJSON(t, env.mux, http.MethodPost, "/api/collected-coupons/add", map[string]any{
		"codes": []string{"A", "B", "C"},
	}, headers)
	if rec.Code != http.StatusOK {
		t.Fatalf("add status %d body %s", rec.Code, rec.Body.String())
	}
	if got, want := decodeCollectedCodes(t, rec), []string{"C", "B", "A"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("add codes = %v, want %v", got, want)
	}
	if rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("Cache-Control = %q", rec.Header().Get("Cache-Control"))
	}

	rec = doJSON(t, env.mux, http.MethodGet, "/api/collected-coupons", nil, headers)
	if rec.Code != http.StatusOK {
		t.Fatalf("list status %d body %s", rec.Code, rec.Body.String())
	}
	if got, want := decodeCollectedCodes(t, rec), []string{"C", "B", "A"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("list codes = %v, want %v", got, want)
	}
}

func TestCollectedTwoUsersIsolated(t *testing.T) {
	env := newCollectedTestEnv(t)
	tokenA := env.token(t, 1)
	tokenB := env.token(t, 2)
	headersA := map[string]string{"Session-Token": tokenA}
	headersB := map[string]string{"Session-Token": tokenB}

	rec := doJSON(t, env.mux, http.MethodPost, "/api/collected-coupons/add", map[string]any{
		"codes": []string{"A1"},
	}, headersA)
	if rec.Code != http.StatusOK {
		t.Fatalf("add A status %d body %s", rec.Code, rec.Body.String())
	}

	rec = doJSON(t, env.mux, http.MethodPost, "/api/collected-coupons/add", map[string]any{
		"codes": []string{"B1"},
	}, headersB)
	if rec.Code != http.StatusOK {
		t.Fatalf("add B status %d body %s", rec.Code, rec.Body.String())
	}

	rec = doJSON(t, env.mux, http.MethodGet, "/api/collected-coupons", nil, headersA)
	if rec.Code != http.StatusOK {
		t.Fatalf("list A status %d body %s", rec.Code, rec.Body.String())
	}
	if got, want := decodeCollectedCodes(t, rec), []string{"A1"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("A codes = %v, want %v", got, want)
	}

	rec = doJSON(t, env.mux, http.MethodGet, "/api/collected-coupons", nil, headersB)
	if rec.Code != http.StatusOK {
		t.Fatalf("list B status %d body %s", rec.Code, rec.Body.String())
	}
	if got, want := decodeCollectedCodes(t, rec), []string{"B1"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("B codes = %v, want %v", got, want)
	}
}

func TestCollectedBadBody(t *testing.T) {
	env := newCollectedTestEnv(t)
	token := env.token(t, 3)
	headers := map[string]string{"Session-Token": token}

	cases := []struct {
		path string
		body any
	}{
		{"/api/collected-coupons/add", map[string]any{"codes": []string{"bad\ncode"}}},
		{"/api/collected-coupons/add", map[string]any{"codes": []int{1, 2}}},
		{"/api/collected-coupons/add", map[string]any{"codes": make([]string, collected.MaxItems+1)}},
	}

	for _, tc := range cases {
		rec := doJSON(t, env.mux, http.MethodPost, tc.path, tc.body, headers)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("%s status %d body %s", tc.path, rec.Code, rec.Body.String())
		}
	}
}
