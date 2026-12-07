package woo

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"headless/backend/internal/cache"
	"headless/backend/internal/config"
)

func TestCacheAndStaleOnError(t *testing.T) {
	var hits atomic.Int32
	var fail atomic.Bool
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		if fail.Load() {
			http.Error(w, "boom", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=UTF-8")
		w.Header().Set("X-WP-Total", "25")
		w.Header().Set("X-WP-TotalPages", "3")
		w.Write([]byte(`[]`))
	}))
	defer srv.Close()

	u := New(config.Config{WooBaseURL: srv.URL, CacheTTL: time.Minute, StaleTTL: time.Hour, Timeout: 2 * time.Second, MaxCacheKeys: 10}, nil, nil)
	now := time.Now()
	u.now = func() time.Time { return now }
	ctx := t.Context()

	res, err := u.Get(ctx, "/products", nil)
	if err != nil || res.Total != 25 || res.TotalPages != 3 {
		t.Fatalf("first: %+v %v", res, err)
	}
	if _, err := u.Get(ctx, "/products", nil); err != nil || hits.Load() != 1 {
		t.Fatalf("second call should hit the cache, upstream hits=%d err=%v", hits.Load(), err)
	}

	now = now.Add(2 * time.Minute) // fresh window over, stale window open
	fail.Store(true)
	if _, err := u.Get(ctx, "/products", nil); err != nil {
		t.Fatalf("expected stale fallback, got %v", err)
	}

	now = now.Add(2 * time.Hour) // stale window over too
	if _, err := u.Get(ctx, "/products", nil); err == nil {
		t.Fatal("expected an error once the stale window is over")
	}
}

func TestCacheStaysBounded(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`[]`))
	}))
	defer srv.Close()
	mem := cache.NewMemory(5)
	u := New(config.Config{WooBaseURL: srv.URL, CacheTTL: time.Minute, StaleTTL: time.Hour, Timeout: 2 * time.Second}, nil, mem)
	for i := range 20 {
		if _, err := u.Get(t.Context(), "/p"+string(rune('a'+i)), nil); err != nil {
			t.Fatal(err)
		}
	}
	if n := mem.Len(); n > 5 {
		t.Fatalf("cache grew to %d keys, limit 5", n)
	}
}

func TestHTMLFromUpstreamIsAnError(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=UTF-8")
		w.Write([]byte("<!DOCTYPE html><html></html>"))
	}))
	defer srv.Close()
	u := New(config.Config{WooBaseURL: srv.URL, CacheTTL: time.Minute, StaleTTL: time.Hour, Timeout: 2 * time.Second, MaxCacheKeys: 10}, nil, nil)
	if _, err := u.Get(context.Background(), "/products", nil); err == nil {
		t.Fatal("an HTML page must not be served as product data")
	}
}
