package api

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"headless/backend/internal/config"
	"headless/backend/internal/woo"
)

// fakeWoo mimics the Store API routes the backend calls.
func fakeWoo(t *testing.T) *httptest.Server {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc(woo.StoreAPI+"/products/categories", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(`[{"id":21,"slug":"skincare","name":"Skincare","parent":0,"count":3}]`))
	})
	mux.HandleFunc(woo.StoreAPI+"/products/brands", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(`[{"id":7,"slug":"laura","name":"Laura"}]`))
	})
	mux.HandleFunc(woo.StoreAPI+"/products", func(w http.ResponseWriter, r *http.Request) {
		if s := r.URL.Query().Get("slug"); s != "" && s != "serum" {
			w.Write([]byte(`[]`))
			return
		}
		w.Header().Set("X-WP-Total", "25")
		w.Header().Set("X-WP-TotalPages", "3")
		w.Write([]byte(`[{"id":1,"slug":"serum","query":"` + r.URL.RawQuery + `"}]`))
	})
	srv := httptest.NewServer(asJSON(mux))
	t.Cleanup(srv.Close)
	return srv
}

func newTestServer(t *testing.T, apiKey string) *httptest.Server {
	t.Helper()
	cfg := config.Config{WooBaseURL: fakeWoo(t).URL, CacheTTL: time.Minute, StaleTTL: time.Hour, Timeout: 2 * time.Second, MaxCacheKeys: 100}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	api := httptest.NewServer(New(woo.New(cfg, nil, nil), apiKey, log).Routes())
	t.Cleanup(api.Close)
	return api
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
	body, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, body
}

func TestListProductsResolvesSlugsAndReturnsEnvelope(t *testing.T) {
	api := newTestServer(t, "")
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
		if !strings.Contains(q, want) {
			t.Errorf("upstream query %q missing %q", q, want)
		}
	}
}

func TestBrandsList(t *testing.T) {
	api := newTestServer(t, "")
	code, body := get(t, api.URL+"/api/brands", "")
	if code != 200 {
		t.Fatalf("status %d: %s", code, body)
	}
	var items []struct {
		ID   int    `json:"id"`
		Slug string `json:"slug"`
		Name string `json:"name"`
	}
	if err := json.Unmarshal(body, &items); err != nil {
		t.Fatal(err)
	}
	if len(items) != 1 || items[0].ID != 7 || items[0].Slug != "laura" {
		t.Fatalf("brands %+v", items)
	}
}

func TestUnknownCategoryIsEmptyListing(t *testing.T) {
	api := newTestServer(t, "")
	code, body := get(t, api.URL+"/api/products?category=nope", "")
	if code != 200 {
		t.Fatalf("status %d", code)
	}
	var env struct{ Items []any }
	json.Unmarshal(body, &env)
	if len(env.Items) != 0 {
		t.Fatalf("expected empty, got %s", body)
	}
}

func TestProductAndCategoryNotFound(t *testing.T) {
	api := newTestServer(t, "")
	for url, want := range map[string]int{
		"/api/products/serum":        200,
		"/api/products/missing":      404,
		"/api/categories/skincare":   200,
		"/api/categories/missing":    404,
		"/api/best-sellers?limit=3":  200,
		"/api/best-sellers?limit=-1": 200, // clamped, not an error
	} {
		if code, _ := get(t, api.URL+url, ""); code != want {
			t.Errorf("%s: %d, want %d", url, code, want)
		}
	}
}

func TestUpstreamFailureIs502(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, "boom", http.StatusInternalServerError)
	}))
	defer srv.Close()
	cfg := config.Config{WooBaseURL: srv.URL, CacheTTL: time.Minute, StaleTTL: time.Hour, Timeout: 2 * time.Second, MaxCacheKeys: 10}
	api := httptest.NewServer(New(woo.New(cfg, nil, nil), "", slog.New(slog.NewTextHandler(io.Discard, nil))).Routes())
	defer api.Close()
	if code, body := get(t, api.URL+"/api/products", ""); code != 502 || strings.Contains(string(body), "boom") {
		t.Errorf("got %d %s", code, body)
	}
}

func TestReadyz(t *testing.T) {
	down := func(context.Context) error { return errors.New("connection refused to 10.0.0.5") }
	up := func(context.Context) error { return nil }
	serve := func(checks ...Check) *httptest.Server {
		log := slog.New(slog.NewTextHandler(io.Discard, nil))
		srv := httptest.NewServer(New(nil, "secret", log).WithChecks(checks...).Routes())
		t.Cleanup(srv.Close)
		return srv
	}

	if code, body := get(t, serve(Check{"redis", false, up}, Check{"postgres", true, up}).URL+"/readyz", ""); code != 200 || !strings.Contains(string(body), `"postgres":"ok"`) {
		t.Errorf("all up: %d %s", code, body) // also proves /readyz needs no API key
	}
	if code, body := get(t, serve(Check{"redis", false, down}).URL+"/readyz", ""); code != 200 || !strings.Contains(string(body), "degraded") {
		t.Errorf("redis down should only degrade: %d %s", code, body)
	}
	code, body := get(t, serve(Check{"postgres", true, down}).URL+"/readyz", "")
	if code != 503 || strings.Contains(string(body), "10.0.0.5") {
		t.Errorf("postgres down should be 503 without leaking details: %d %s", code, body)
	}
}

func TestAPIKeyAndRequestID(t *testing.T) {
	api := newTestServer(t, "secret")
	if code, _ := get(t, api.URL+"/api/categories", ""); code != 401 {
		t.Errorf("no token: %d", code)
	}
	if code, _ := get(t, api.URL+"/api/categories", "secret"); code != 200 {
		t.Errorf("token: %d", code)
	}
	if code, _ := get(t, api.URL+"/healthz", ""); code != 200 {
		t.Errorf("healthz: %d", code)
	}
	resp, err := http.Get(api.URL + "/healthz")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.Header.Get("X-Request-Id") == "" {
		t.Error("missing X-Request-Id")
	}
}

// asJSON labels the fake upstream's answers the way WordPress does.
func asJSON(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=UTF-8")
		next.ServeHTTP(w, r)
	})
}

// A shop without the rea-auth plugin answers 404 for /settings: that means "use the defaults", not an error.
func TestSettingsWithoutPluginIsEmptyObject(t *testing.T) {
	api := newTestServer(t, "")
	code, body := get(t, api.URL+"/api/settings", "")
	if code != 200 || strings.TrimSpace(string(body)) != "{}" {
		t.Fatalf("status %d body %s", code, body)
	}
}
