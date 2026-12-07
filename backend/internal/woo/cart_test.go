package woo

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"headless/backend/internal/config"
)

// A write without a token must first fetch one, because WooCommerce answers 401 otherwise.
func TestCartWriteWithoutTokenFetchesOneFirst(t *testing.T) {
	var mu sync.Mutex
	var calls []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		calls = append(calls, r.Method+" "+r.URL.Path+" token="+r.Header.Get("Cart-Token"))
		mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.Method == http.MethodGet:
			w.Header().Set("Cart-Token", "fresh-token")
			w.Write([]byte(`{"items":[]}`))
		case r.Header.Get("Cart-Token") == "":
			w.WriteHeader(http.StatusUnauthorized)
			w.Write([]byte(`{"code":"woocommerce_rest_missing_nonce"}`))
		default:
			w.Header().Set("Cart-Token", "fresh-token")
			w.Write([]byte(`{"items_count":2}`))
		}
	}))
	defer srv.Close()

	c := NewCartClient(config.Config{WooBaseURL: srv.URL, Timeout: 2 * time.Second}, nil)
	res, err := c.Do(context.Background(), http.MethodPost, "/cart/add-item", "", []byte(`{"id":1,"quantity":1}`))
	if err != nil || res.Status != http.StatusOK || res.Token != "fresh-token" {
		t.Fatalf("got %+v, %v", res, err)
	}
	want := []string{
		"GET /wp-json/wc/store/v1/cart token=",
		"POST /wp-json/wc/store/v1/cart/add-item token=fresh-token",
	}
	if len(calls) != len(want) || calls[0] != want[0] || calls[1] != want[1] {
		t.Fatalf("calls = %v, want %v", calls, want)
	}

	// With a token the request goes straight through.
	calls = nil
	if _, err := c.Do(context.Background(), http.MethodPost, "/cart/add-item", "mine", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	if len(calls) != 1 || calls[0] != "POST /wp-json/wc/store/v1/cart/add-item token=mine" {
		t.Fatalf("calls = %v", calls)
	}
}
