package api

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"headless/backend/internal/config"
	"headless/backend/internal/woo"
)

func TestServeEncodedSlugProduct(t *testing.T) {
	thai := "ครีม"
	unknownThai := "ไม่มีสินค้านี้"
	mixed := "trylagina-ครีม"
	failThai := "ครีม500"

	lowerDouble := url.PathEscape(strings.ToLower(url.PathEscape(thai)))
	upperDouble := url.PathEscape(url.PathEscape(thai))

	cases := []struct {
		name           string
		requestPath    string
		upstreamStatus int
		wantStatus     int
		wantCalls      int
		wantPath       string
	}{
		{
			name:           "raw Thai slug sent escaped once",
			requestPath:    url.PathEscape(thai),
			upstreamStatus: http.StatusOK,
			wantStatus:     http.StatusOK,
			wantCalls:      1,
			wantPath:       woo.StoreAPI + "/products/" + thai,
		},
		{
			name:           "lowercase percent encoded slug double escaped",
			requestPath:    lowerDouble,
			upstreamStatus: http.StatusOK,
			wantStatus:     http.StatusOK,
			wantCalls:      1,
			wantPath:       woo.StoreAPI + "/products/" + thai,
		},
		{
			name:           "uppercase percent encoded slug double escaped",
			requestPath:    upperDouble,
			upstreamStatus: http.StatusOK,
			wantStatus:     http.StatusOK,
			wantCalls:      1,
			wantPath:       woo.StoreAPI + "/products/" + thai,
		},
		{
			name:           "mixed slug sent escaped once",
			requestPath:    url.PathEscape(mixed),
			upstreamStatus: http.StatusOK,
			wantStatus:     http.StatusOK,
			wantCalls:      1,
			wantPath:       woo.StoreAPI + "/products/" + mixed,
		},
		{
			name:           "unknown Thai slug",
			requestPath:    url.PathEscape(unknownThai),
			upstreamStatus: http.StatusNotFound,
			wantStatus:     http.StatusNotFound,
			wantCalls:      1,
			wantPath:       woo.StoreAPI + "/products/" + unknownThai,
		},
		{
			name:           "upstream 500",
			requestPath:    url.PathEscape(failThai),
			upstreamStatus: http.StatusInternalServerError,
			wantStatus:     http.StatusBadGateway,
			wantCalls:      1,
			wantPath:       woo.StoreAPI + "/products/" + failThai,
		},
		{
			name:        "double escaped dot dot",
			requestPath: "%252e%252e",
			wantStatus:  http.StatusNotFound,
			wantCalls:   0,
		},
		{
			name:        "double escaped slash",
			requestPath: "a%252fb",
			wantStatus:  http.StatusNotFound,
			wantCalls:   0,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			var calls int
			var paths []string
			var gotSlug bool
			var rawQuery string

			upstream := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls++
				paths = append(paths, r.URL.Path)
				if r.URL.Query().Has("slug") {
					gotSlug = true
				}
				rawQuery = r.URL.RawQuery

				status := tc.upstreamStatus
				if status == 0 {
					status = http.StatusNotFound
				}
				w.WriteHeader(status)
				if status == http.StatusOK {
					_, _ = w.Write([]byte(`{"id":1,"slug":"product"}`))
				}
			})

			api := newProductSlugTestServer(t, upstream)
			code, body := get(t, api.URL+"/api/products/"+tc.requestPath, "")
			if code != tc.wantStatus {
				t.Fatalf("status %d: %s", code, body)
			}
			if calls != tc.wantCalls {
				t.Fatalf("upstream calls %d, want %d", calls, tc.wantCalls)
			}
			if gotSlug {
				t.Error("upstream received a slug query param")
			}
			if rawQuery != "" {
				t.Errorf("upstream received query %q", rawQuery)
			}
			if tc.wantCalls > 0 {
				if len(paths) != 1 {
					t.Fatalf("upstream paths %v", paths)
				}
				if paths[0] != tc.wantPath {
					t.Errorf("upstream path %q, want %q", paths[0], tc.wantPath)
				}
			}
		})
	}
}

func newProductSlugTestServer(t *testing.T, h http.Handler) *httptest.Server {
	t.Helper()
	upstream := httptest.NewServer(asJSON(h))
	t.Cleanup(upstream.Close)

	cfg := config.Config{
		WooBaseURL:   upstream.URL,
		CacheTTL:     time.Minute,
		StaleTTL:     time.Hour,
		Timeout:      2 * time.Second,
		MaxCacheKeys: 100,
	}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	api := httptest.NewServer(New(woo.New(cfg, nil, nil), "", log).Routes())
	t.Cleanup(api.Close)
	return api
}
