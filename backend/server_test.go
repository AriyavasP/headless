package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"
)

// fakeWoo mimics the Store API routes the backend calls.
func fakeWoo(t *testing.T, hits *atomic.Int32, fail *atomic.Bool) *httptest.Server {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc("/wp-json/wc/store/v1/products/categories", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(`[{"id":21,"slug":"skincare","name":"Skincare","parent":0,"count":3}]`))
	})
	mux.HandleFunc("/wp-json/wc/store/v1/products/brands", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(`[{"id":7,"slug":"laura","name":"Laura"}]`))
	})
	mux.HandleFunc("/wp-json/wc/store/v1/products", func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		if fail.Load() {
			http.Error(w, "boom", http.StatusInternalServerError)
			return
		}
		q := r.URL.Query()
		if s := q.Get("slug"); s != "" && s != "serum" {
			w.Write([]byte(`[]`))
			return
		}
		w.Header().Set("X-WP-Total", "25")
		w.Header().Set("X-WP-TotalPages", "3")
		w.Write([]byte(`[{"id":1,"slug":"serum","query":"` + r.URL.RawQuery + `"}]`))
	})
	return httptest.NewServer(mux)
}

func newTestServer(t *testing.T, apiKey string) (*httptest.Server, *Upstream, *atomic.Int32, *atomic.Bool) {
	t.Helper()
	var hits atomic.Int32
	var fail atomic.Bool
	woo := fakeWoo(t, &hits, &fail)
	t.Cleanup(woo.Close)
	up := NewUpstream(Config{WooBaseURL: woo.URL, CacheTTL: time.Minute, StaleTTL: time.Hour, Timeout: 2 * time.Second, MaxCacheKeys: 100})
	api := httptest.NewServer((&Server{up: up, apiKey: apiKey}).Routes())
	t.Cleanup(api.Close)
	return api, up, &hits, &fail
}

func get(t *testing.T, url, token string) (int, []byte) {
	t.Helper()
	req, _ := http.NewRequest("GET", url, nil)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var buf [1 << 16]byte
	n, _ := resp.Body.Read(buf[:])
	return resp.StatusCode, buf[:n]
}

func TestListProductsResolvesSlugsAndReturnsEnvelope(t *testing.T) {
	api, _, _, _ := newTestServer(t, "")
	code, body := get(t, api.URL+"/api/products?category=skincare&brand=laura&per_page=500&page=2&orderby=price", "")
	if code != 200 {
		t.Fatalf("status %d: %s", code, body)
	}
	var env struct {
		Items      []map[string]any `json:"items"`
		Total      int              `json:"total"`
		TotalPages int              `json:"totalPages"`
	}
	if err := json.Unmarshal(body, &env); err != nil {
		t.Fatal(err)
	}
	if env.Total != 25 || env.TotalPages != 3 || len(env.Items) != 1 {
		t.Fatalf("envelope %+v", env)
	}
	// ids, clamped per_page and allow-listed orderby reached upstream
	q := env.Items[0]["query"].(string)
	for _, want := range []string{"category=21", "brand=7", "per_page=100", "page=2", "orderby=price"} {
		if !contains(q, want) {
			t.Errorf("upstream query %q missing %q", q, want)
		}
	}
}

func contains(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}

func TestUnknownCategoryIsEmptyListing(t *testing.T) {
	api, _, _, _ := newTestServer(t, "")
	code, body := get(t, api.URL+"/api/products?category=nope", "")
	if code != 200 || string(body) == "" {
		t.Fatalf("status %d", code)
	}
	var env struct{ Items []any }
	json.Unmarshal(body, &env)
	if len(env.Items) != 0 {
		t.Fatalf("expected empty, got %s", body)
	}
}

func TestProductAndCategoryNotFound(t *testing.T) {
	api, _, _, _ := newTestServer(t, "")
	if code, _ := get(t, api.URL+"/api/products/serum", ""); code != 200 {
		t.Errorf("serum: %d", code)
	}
	if code, _ := get(t, api.URL+"/api/products/missing", ""); code != 404 {
		t.Errorf("missing product: %d", code)
	}
	if code, _ := get(t, api.URL+"/api/categories/skincare", ""); code != 200 {
		t.Errorf("category: %d", code)
	}
	if code, _ := get(t, api.URL+"/api/categories/missing", ""); code != 404 {
		t.Errorf("missing category: %d", code)
	}
}

func TestCacheAndStaleOnError(t *testing.T) {
	api, up, hits, fail := newTestServer(t, "")
	now := time.Now()
	up.now = func() time.Time { return now }

	get(t, api.URL+"/api/best-sellers?limit=5", "")
	get(t, api.URL+"/api/best-sellers?limit=5", "")
	if hits.Load() != 1 {
		t.Fatalf("second call should hit cache, upstream hits=%d", hits.Load())
	}

	now = now.Add(2 * time.Minute) // fresh window over, stale window open
	fail.Store(true)
	if code, _ := get(t, api.URL+"/api/best-sellers?limit=5", ""); code != 200 {
		t.Fatalf("expected stale fallback, got %d", code)
	}

	now = now.Add(2 * time.Hour) // stale window over too
	if code, _ := get(t, api.URL+"/api/best-sellers?limit=5", ""); code != 502 {
		t.Fatalf("expected 502, got %d", code)
	}
}

func TestAPIKey(t *testing.T) {
	api, _, _, _ := newTestServer(t, "secret")
	if code, _ := get(t, api.URL+"/api/categories", ""); code != 401 {
		t.Errorf("no token: %d", code)
	}
	if code, _ := get(t, api.URL+"/api/categories", "secret"); code != 200 {
		t.Errorf("token: %d", code)
	}
	if code, _ := get(t, api.URL+"/healthz", ""); code != 200 {
		t.Errorf("healthz: %d", code)
	}
}
