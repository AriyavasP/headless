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

	"headless/backend/internal/session"
	"headless/backend/internal/wishlist"
)

type wishlistTestEnv struct {
	mux      *http.ServeMux
	sessions *session.Memory
}

func newWishlistTestEnv(t *testing.T) *wishlistTestEnv {
	t.Helper()
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := New(fakeFetcher{}, "", logger)
	sessions := session.NewMemory(time.Hour, nil)
	srv.WithAuth(AuthDeps{Sessions: sessions})
	srv.WithWishlist(wishlist.NewMemory())
	mux := http.NewServeMux()
	srv.wishlistRoutes(mux)
	return &wishlistTestEnv{mux: mux, sessions: sessions}
}

func (e *wishlistTestEnv) token(t *testing.T, userID int64) string {
	t.Helper()
	token, err := e.sessions.Create(context.Background(), userID)
	if err != nil {
		t.Fatal(err)
	}
	return token
}

func decodeWishlistIDs(t *testing.T, rec *httptest.ResponseRecorder) []int64 {
	t.Helper()
	var body struct {
		IDs []int64 `json:"ids"`
	}
	decodeJSON(t, rec, &body)
	return body.IDs
}

type wishlistResponse struct {
	IDs   []int64 `json:"ids"`
	Items []struct {
		ID      int64  `json:"id"`
		AddedAt string `json:"addedAt"`
	} `json:"items"`
}

func decodeWishlistResponse(t *testing.T, rec *httptest.ResponseRecorder) wishlistResponse {
	t.Helper()
	var body wishlistResponse
	decodeJSON(t, rec, &body)
	return body
}

func TestWishlistUnauthorized(t *testing.T) {
	env := newWishlistTestEnv(t)
	rec := doJSON(t, env.mux, http.MethodGet, "/api/wishlist", nil, nil)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status %d body %s", rec.Code, rec.Body.String())
	}
	if rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("Cache-Control = %q", rec.Header().Get("Cache-Control"))
	}
}

func TestWishlistAddListRemove(t *testing.T) {
	env := newWishlistTestEnv(t)
	token := env.token(t, 7)
	headers := map[string]string{"Session-Token": token}

	rec := doJSON(t, env.mux, http.MethodPost, "/api/wishlist/add", map[string]any{
		"ids": []int64{1, 2, 3},
	}, headers)
	if rec.Code != http.StatusOK {
		t.Fatalf("add status %d body %s", rec.Code, rec.Body.String())
	}
	if got, want := decodeWishlistIDs(t, rec), []int64{3, 2, 1}; !reflect.DeepEqual(got, want) {
		t.Fatalf("add ids = %v, want %v", got, want)
	}
	if rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("Cache-Control = %q", rec.Header().Get("Cache-Control"))
	}

	rec = doJSON(t, env.mux, http.MethodGet, "/api/wishlist", nil, headers)
	if rec.Code != http.StatusOK {
		t.Fatalf("list status %d body %s", rec.Code, rec.Body.String())
	}
	if got, want := decodeWishlistIDs(t, rec), []int64{3, 2, 1}; !reflect.DeepEqual(got, want) {
		t.Fatalf("list ids = %v, want %v", got, want)
	}

	rec = doJSON(t, env.mux, http.MethodPost, "/api/wishlist/remove", map[string]any{
		"id": 2,
	}, headers)
	if rec.Code != http.StatusOK {
		t.Fatalf("remove status %d body %s", rec.Code, rec.Body.String())
	}
	if got, want := decodeWishlistIDs(t, rec), []int64{3, 1}; !reflect.DeepEqual(got, want) {
		t.Fatalf("remove ids = %v, want %v", got, want)
	}

	rec = doJSON(t, env.mux, http.MethodGet, "/api/wishlist", nil, headers)
	if rec.Code != http.StatusOK {
		t.Fatalf("list after remove status %d body %s", rec.Code, rec.Body.String())
	}
	if got, want := decodeWishlistIDs(t, rec), []int64{3, 1}; !reflect.DeepEqual(got, want) {
		t.Fatalf("list after remove ids = %v, want %v", got, want)
	}
}

func TestWishlistItemsResponse(t *testing.T) {
	env := newWishlistTestEnv(t)
	token := env.token(t, 8)
	headers := map[string]string{"Session-Token": token}

	rec := doJSON(t, env.mux, http.MethodPost, "/api/wishlist/add", map[string]any{
		"ids": []int64{1, 2, 3},
	}, headers)
	if rec.Code != http.StatusOK {
		t.Fatalf("add status %d body %s", rec.Code, rec.Body.String())
	}

	body := decodeWishlistResponse(t, rec)
	if !reflect.DeepEqual(body.IDs, []int64{3, 2, 1}) {
		t.Fatalf("ids = %v, want [3 2 1]", body.IDs)
	}
	if len(body.Items) != 3 {
		t.Fatalf("items length = %d, want 3", len(body.Items))
	}
	for i, item := range body.Items {
		if item.ID != body.IDs[i] {
			t.Fatalf("item[%d].id = %d, want %d", i, item.ID, body.IDs[i])
		}
		if _, err := time.Parse(time.RFC3339, item.AddedAt); err != nil {
			t.Fatalf("item[%d].addedAt %q is not RFC3339: %v", i, item.AddedAt, err)
		}
	}
}

func TestWishlistTwoUsersIsolated(t *testing.T) {
	env := newWishlistTestEnv(t)
	tokenA := env.token(t, 1)
	tokenB := env.token(t, 2)
	headersA := map[string]string{"Session-Token": tokenA}
	headersB := map[string]string{"Session-Token": tokenB}

	rec := doJSON(t, env.mux, http.MethodPost, "/api/wishlist/add", map[string]any{
		"ids": []int64{1},
	}, headersA)
	if rec.Code != http.StatusOK {
		t.Fatalf("add A status %d body %s", rec.Code, rec.Body.String())
	}

	rec = doJSON(t, env.mux, http.MethodPost, "/api/wishlist/add", map[string]any{
		"ids": []int64{2},
	}, headersB)
	if rec.Code != http.StatusOK {
		t.Fatalf("add B status %d body %s", rec.Code, rec.Body.String())
	}

	rec = doJSON(t, env.mux, http.MethodGet, "/api/wishlist", nil, headersA)
	if rec.Code != http.StatusOK {
		t.Fatalf("list A status %d body %s", rec.Code, rec.Body.String())
	}
	if got, want := decodeWishlistIDs(t, rec), []int64{1}; !reflect.DeepEqual(got, want) {
		t.Fatalf("A ids = %v, want %v", got, want)
	}

	rec = doJSON(t, env.mux, http.MethodGet, "/api/wishlist", nil, headersB)
	if rec.Code != http.StatusOK {
		t.Fatalf("list B status %d body %s", rec.Code, rec.Body.String())
	}
	if got, want := decodeWishlistIDs(t, rec), []int64{2}; !reflect.DeepEqual(got, want) {
		t.Fatalf("B ids = %v, want %v", got, want)
	}
}

func TestWishlistBadBody(t *testing.T) {
	env := newWishlistTestEnv(t)
	token := env.token(t, 3)
	headers := map[string]string{"Session-Token": token}

	cases := []struct {
		path string
		body any
	}{
		{"/api/wishlist/add", map[string]any{"ids": []int64{0}}},
		{"/api/wishlist/add", map[string]any{"ids": []string{"x"}}},
		{"/api/wishlist/add", map[string]any{"ids": make([]int64, wishlist.MaxItems+1)}},
		{"/api/wishlist/remove", map[string]any{"id": 0}},
	}

	for _, tc := range cases {
		rec := doJSON(t, env.mux, http.MethodPost, tc.path, tc.body, headers)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("%s status %d body %s", tc.path, rec.Code, rec.Body.String())
		}
	}
}
