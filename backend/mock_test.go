package main

import (
	"encoding/json"
	"net/http/httptest"
	"testing"
	"time"
)

func newMockAPI(t *testing.T) *httptest.Server {
	t.Helper()
	cfg := Config{CacheTTL: time.Minute, StaleTTL: time.Hour, Timeout: 5 * time.Second, MaxCacheKeys: 100}
	api := httptest.NewServer((&Server{up: newMockUpstream(cfg)}).Routes())
	t.Cleanup(api.Close)
	return api
}

type envelope struct {
	Items []struct {
		ID   int    `json:"id"`
		Slug string `json:"slug"`
	} `json:"items"`
	Total      int `json:"total"`
	TotalPages int `json:"totalPages"`
}

func fetchEnvelope(t *testing.T, url string) envelope {
	t.Helper()
	code, body := get(t, url, "")
	if code != 200 {
		t.Fatalf("%s: status %d", url, code)
	}
	var e envelope
	if err := json.Unmarshal(body, &e); err != nil {
		t.Fatal(err)
	}
	return e
}

func TestMockCatalogue(t *testing.T) {
	api := newMockAPI(t)

	all := fetchEnvelope(t, api.URL+"/api/products?per_page=12&page=3")
	if all.Total != 30 || all.TotalPages != 3 || len(all.Items) != 6 {
		t.Errorf("paging: %+v", all)
	}

	skincare := fetchEnvelope(t, api.URL+"/api/products?category=skincare&per_page=100")
	if skincare.Total != 15 {
		t.Errorf("skincare total %d, want 15", skincare.Total)
	}

	// brand rows keep their display order: Bright runs 10 down to 1
	bright := fetchEnvelope(t, api.URL+"/api/products?brand=trylagina-bright&per_page=3")
	if bright.Total != 10 || bright.Items[0].ID != 110 || bright.Items[2].ID != 108 {
		t.Errorf("bright order: %+v", bright)
	}

	best := fetchEnvelope(t, api.URL+"/api/best-sellers?limit=3")
	if len(best.Items) != 3 || best.Items[0].ID != 107 || best.Items[1].ID != 102 || best.Items[2].ID != 112 {
		t.Errorf("best sellers: %+v", best)
	}

	if code, _ := get(t, api.URL+"/api/products/sample-001", ""); code != 200 {
		t.Errorf("sample-001: %d", code)
	}
	if code, _ := get(t, api.URL+"/api/products/nope", ""); code != 404 {
		t.Errorf("unknown product: %d", code)
	}
	if e := fetchEnvelope(t, api.URL+"/api/products?category=coming-soon"); len(e.Items) != 0 {
		t.Errorf("coming-soon should be empty: %+v", e)
	}
}

func TestMockErrorStates(t *testing.T) {
	api := newMockAPI(t)
	if code, _ := get(t, api.URL+"/api/products?category=mock-error", ""); code != 502 {
		t.Errorf("mock-error category: %d, want 502", code)
	}
	if code, _ := get(t, api.URL+"/api/products/mock-error", ""); code != 502 {
		t.Errorf("mock-error product: %d, want 502", code)
	}

	start := time.Now()
	slow := fetchEnvelope(t, api.URL+"/api/products?category=mock-slow")
	if time.Since(start) < mockSlowDelay || slow.Total != mockSlowCount {
		t.Errorf("mock-slow: took %v, %+v", time.Since(start), slow)
	}

	// malformed passes through untouched: the Next.js mapper is what must reject it
	mal := fetchEnvelope(t, api.URL+"/api/products?category=mock-malformed")
	if len(mal.Items) != 1 || mal.Items[0].Slug != "malformed-sample" {
		t.Errorf("mock-malformed: %+v", mal)
	}
}
