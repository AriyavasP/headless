package mock_test

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strconv"
	"strings"
	"testing"
	"time"

	"headless/backend/internal/api"
	"headless/backend/internal/config"
	"headless/backend/internal/mock"
)

const slowDelay = 1500 * time.Millisecond

func newMockAPI(t *testing.T) *httptest.Server {
	t.Helper()
	cfg := config.Config{CacheTTL: time.Minute, StaleTTL: time.Hour, Timeout: 5 * time.Second, MaxCacheKeys: 100}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := httptest.NewServer(api.New(mock.NewUpstream(cfg, nil), "", log).Routes())
	t.Cleanup(srv.Close)
	return srv
}

func status(t *testing.T, url string) (int, []byte) {
	t.Helper()
	resp, err := http.Get(url)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, body
}

type envelope struct {
	Items []struct {
		ID     int    `json:"id"`
		Slug   string `json:"slug"`
		Prices struct {
			Price string `json:"price"`
		} `json:"prices"`
	} `json:"items"`
	Total      int `json:"total"`
	TotalPages int `json:"totalPages"`
}

func fetchEnvelope(t *testing.T, url string) envelope {
	t.Helper()
	code, body := status(t, url)
	if code != 200 {
		t.Fatalf("%s: status %d", url, code)
	}
	var e envelope
	if err := json.Unmarshal(body, &e); err != nil {
		t.Fatal(err)
	}
	return e
}

func parsePrice(s string) int {
	n, _ := strconv.Atoi(s)
	return n
}

func TestCatalogue(t *testing.T) {
	srv := newMockAPI(t)

	all := fetchEnvelope(t, srv.URL+"/api/products?per_page=12&page=3")
	if all.Total != 30 || all.TotalPages != 3 || len(all.Items) != 6 {
		t.Errorf("paging: %+v", all)
	}

	if skincare := fetchEnvelope(t, srv.URL+"/api/products?category=skincare&per_page=100"); skincare.Total != 15 {
		t.Errorf("skincare total %d, want 15", skincare.Total)
	}

	// brand rows keep their display order: Bright runs 10 down to 1
	bright := fetchEnvelope(t, srv.URL+"/api/products?brand=trylagina-bright&per_page=3")
	if bright.Total != 10 || bright.Items[0].ID != 110 || bright.Items[2].ID != 108 {
		t.Errorf("bright order: %+v", bright)
	}

	best := fetchEnvelope(t, srv.URL+"/api/best-sellers?limit=3")
	if len(best.Items) != 3 || best.Items[0].ID != 107 || best.Items[1].ID != 102 || best.Items[2].ID != 112 {
		t.Errorf("best sellers: %+v", best)
	}

	if code, _ := status(t, srv.URL+"/api/products/sample-001"); code != 200 {
		t.Errorf("sample-001: %d", code)
	}
	if code, _ := status(t, srv.URL+"/api/products/nope"); code != 404 {
		t.Errorf("unknown product: %d", code)
	}
	if e := fetchEnvelope(t, srv.URL+"/api/products?category=coming-soon"); len(e.Items) != 0 {
		t.Errorf("coming-soon should be empty: %+v", e)
	}
}

func TestMultiCategoryListing(t *testing.T) {
	srv := newMockAPI(t)
	code, body := status(t, srv.URL+"/api/categories")
	if code != 200 {
		t.Fatalf("categories: status %d", code)
	}
	var cats []struct {
		Slug string `json:"slug"`
	}
	if err := json.Unmarshal(body, &cats); err != nil {
		t.Fatal(err)
	}
	var slugs []string
	union := map[int]struct{}{}
	for _, c := range cats {
		if c.Slug == "" || strings.HasPrefix(c.Slug, "mock-") {
			continue
		}
		code, body := status(t, srv.URL+"/api/products?category="+url.QueryEscape(c.Slug)+"&per_page=100")
		if code != 200 {
			continue
		}
		var e envelope
		if json.Unmarshal(body, &e) != nil || len(e.Items) == 0 {
			continue
		}
		slugs = append(slugs, c.Slug)
		for _, it := range e.Items {
			union[it.ID] = struct{}{}
		}
		if len(slugs) == 2 {
			break
		}
	}
	if len(slugs) < 2 {
		t.Fatalf("need two non-empty categories, got %v", slugs)
	}
	multi := fetchEnvelope(t, srv.URL+"/api/products?category="+strings.Join(slugs, ",")+"&per_page=100")
	if multi.Total != len(union) {
		t.Fatalf("multi total %d, want union %d", multi.Total, len(union))
	}
	seen := map[int]bool{}
	for _, it := range multi.Items {
		if _, ok := union[it.ID]; !ok {
			t.Errorf("id %d not in single categories", it.ID)
		}
		seen[it.ID] = true
	}
	if len(seen) != len(union) {
		t.Errorf("multi returned %d ids, want %d", len(seen), len(union))
	}
}

func TestPriceOrdering(t *testing.T) {
	srv := newMockAPI(t)
	asc := fetchEnvelope(t, srv.URL+"/api/products?orderby=price&per_page=100")
	desc := fetchEnvelope(t, srv.URL+"/api/products?orderby=price-desc&per_page=100")
	if asc.Total != 30 || desc.Total != 30 {
		t.Fatalf("totals asc=%d desc=%d", asc.Total, desc.Total)
	}
	for i := 1; i < len(asc.Items); i++ {
		if parsePrice(asc.Items[i-1].Prices.Price) > parsePrice(asc.Items[i].Prices.Price) {
			t.Fatalf("price asc: %q then %q", asc.Items[i-1].Prices.Price, asc.Items[i].Prices.Price)
		}
	}
	for i := 1; i < len(desc.Items); i++ {
		if parsePrice(desc.Items[i-1].Prices.Price) < parsePrice(desc.Items[i].Prices.Price) {
			t.Fatalf("price desc: %q then %q", desc.Items[i-1].Prices.Price, desc.Items[i].Prices.Price)
		}
	}
}

func TestErrorStates(t *testing.T) {
	srv := newMockAPI(t)
	if code, _ := status(t, srv.URL+"/api/products?category=mock-error"); code != 502 {
		t.Errorf("mock-error category: %d, want 502", code)
	}
	if code, _ := status(t, srv.URL+"/api/products/mock-error"); code != 502 {
		t.Errorf("mock-error product: %d, want 502", code)
	}

	start := time.Now()
	slow := fetchEnvelope(t, srv.URL+"/api/products?category=mock-slow")
	if time.Since(start) < slowDelay || slow.Total != 3 {
		t.Errorf("mock-slow: took %v, %+v", time.Since(start), slow)
	}

	// malformed passes through untouched: the Next.js mapper is what must reject it
	mal := fetchEnvelope(t, srv.URL+"/api/products?category=mock-malformed")
	if len(mal.Items) != 1 || mal.Items[0].Slug != "malformed-sample" {
		t.Errorf("mock-malformed: %+v", mal)
	}
}

func TestSlowCategoryIsNeverCached(t *testing.T) {
	srv := newMockAPI(t)
	for i := 0; i < 2; i++ {
		start := time.Now()
		slow := fetchEnvelope(t, srv.URL+"/api/products?category=mock-slow")
		if time.Since(start) < slowDelay || slow.Total != 3 {
			t.Fatalf("request %d: took %v, %+v", i+1, time.Since(start), slow)
		}
	}
}

func TestCoupons(t *testing.T) {
	srv := newMockAPI(t)
	code, body := status(t, srv.URL+"/api/coupons")
	if code != 200 {
		t.Fatalf("status %d", code)
	}
	var got struct {
		Items []struct {
			Name      string `json:"name"`
			ExpiresAt string `json:"expiresAt"`
		} `json:"items"`
	}
	if err := json.Unmarshal(body, &got); err != nil || len(got.Items) != 3 || got.Items[0].Name == "" {
		t.Fatalf("bad body %s (%v)", body, err)
	}
}

func TestSettings(t *testing.T) {
	srv := newMockAPI(t)
	code, body := status(t, srv.URL+"/api/settings")
	var got struct {
		RedeemMinAmount float64 `json:"redeemMinAmount"`
		Popup           struct {
			ID       string `json:"id"`
			ImageURL string `json:"imageUrl"`
			Link     string `json:"link"`
		} `json:"popup"`
	}
	if code != 200 || json.Unmarshal(body, &got) != nil || got.RedeemMinAmount != 2000 {
		t.Fatalf("status %d body %s", code, body)
	}
	if got.Popup.ID == "" || got.Popup.ImageURL == "" || got.Popup.Link != "/products/" {
		t.Fatalf("the settings should carry the sample popup: %s", body)
	}
}
