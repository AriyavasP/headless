// Package mock serves an in-process fake of the WooCommerce Store API from embedded fixtures.
package mock

import (
	"embed"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"

	"headless/backend/internal/cache"
	"headless/backend/internal/config"
	"headless/backend/internal/woo"
)

// Mock mode: when WOOCOMMERCE_BASE_URL is empty the backend serves an in-process fake of the
// WooCommerce Store API from the embedded fixtures. Everything above it (slug resolution,
// caching, envelopes, auth) runs exactly as it does against a real shop.

//go:embed data/*.json
var mockFS embed.FS

const (
	mockSlowCategoryID      = 25
	mockErrorCategoryID     = 26
	mockMalformedCategoryID = 27
	mockSlowDelay           = 1500 * time.Millisecond
	mockSlowCount           = 3
)

type mockCategoryRef struct {
	ID   int    `json:"id"`
	Slug string `json:"slug"`
}

type mockProduct struct {
	ID         int               `json:"id"`
	Slug       string            `json:"slug"`
	Name       string            `json:"name"`
	Categories []mockCategoryRef `json:"categories"`
	Prices     struct {
		Price string `json:"price"`
	} `json:"prices"`
	raw json.RawMessage
}

func (p mockProduct) price() int {
	n, err := strconv.Atoi(p.Prices.Price)
	if err != nil {
		return 0
	}
	return n
}

type mockBrand struct {
	ID        int    `json:"id"`
	Name      string `json:"name"`
	Slug      string `json:"slug"`
	Positions []int  `json:"-"` // catalogue positions (1-30) in display order, product id = 100 + position
}

// Positions in the catalogue, in display order, with the counts the live shop shows per brand.
var mockBrands = []mockBrand{
	{ID: 301, Name: "แบรนด์ตัวอย่าง", Slug: "sample-brand", Positions: seq(1, 30)},
	{ID: 302, Name: "Trylagina", Slug: "trylagina", Positions: seq(1, 10)},
	{ID: 303, Name: "Minus20", Slug: "minus20", Positions: seq(11, 20)},
	{ID: 304, Name: "Trylagina HYA", Slug: "trylagina-hya", Positions: seq(21, 30)},
	{ID: 305, Name: "Trylagina Bright", Slug: "trylagina-bright", Positions: desc(10, 1)},
	{ID: 306, Name: "Collakenko", Slug: "collakenko", Positions: desc(20, 13)},
	{ID: 307, Name: "Laura", Slug: "laura", Positions: desc(30, 27)},
}

type mockShop struct {
	products    []mockProduct
	categories  json.RawMessage
	malformed   json.RawMessage
	bestSellers []int
}

func NewUpstream(cfg config.Config, store cache.Store) *woo.Upstream {
	shop := loadMockShop()
	cfg.WooBaseURL = "http://mock.invalid"
	u := woo.New(cfg, handlerTransport{shop}, store)
	// the slow category exists to exercise loading states, so it must be slow on every request
	u.NoCache = func(_ string, q url.Values) bool {
		return q.Get("slug") == "mock-slow" || q.Get("category") == strconv.Itoa(mockSlowCategoryID)
	}
	return u
}

func loadMockShop() *mockShop {
	read := func(name string) []byte {
		b, err := mockFS.ReadFile("data/" + name)
		if err != nil {
			panic(err)
		}
		return b
	}
	var raws []json.RawMessage
	must(json.Unmarshal(read("products.json"), &raws))
	s := &mockShop{categories: read("categories.json"), malformed: read("malformed.json")}
	must(json.Unmarshal(read("best_sellers.json"), &s.bestSellers))
	for _, r := range raws {
		var p mockProduct
		must(json.Unmarshal(r, &p))
		p.raw = r
		s.products = append(s.products, p)
	}
	return s
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

// handlerTransport lets the Upstream call the fake in-process, with no socket.
type handlerTransport struct{ h http.Handler }

func (t handlerTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	rec := httptest.NewRecorder()
	t.h.ServeHTTP(rec, r)
	resp := rec.Result()
	resp.Request = r
	return resp, nil
}

func (s *mockShop) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == "/wp-json/rea/v1/coupons" {
		s.serveCoupons(w)
		return
	}
	if r.URL.Path == "/wp-json/wp/v2/posts" {
		s.servePosts(w, r)
		return
	}
	if r.URL.Path == "/wp-json/rea/v1/settings" {
		w.Header().Set("Content-Type", "application/json")
		// popup: a sample so the storefront popup can be tried without WordPress; the owner sets the real one in WooCommerce > Settings.
		json.NewEncoder(w).Encode(map[string]any{
			"redeemMinAmount": 2000,
			"popup": map[string]any{
				"id": "mock-1", "imageUrl": "/mock/popup.webp", "width": 1376, "height": 768,
				"alt": "1577 Shop.co.th ส่งฟรี เก็บเงินปลายทาง ของแท้จากบริษัท", "link": "/products/",
			},
		})
		return
	}
	path := strings.TrimPrefix(r.URL.Path, woo.StoreAPI)
	q := r.URL.Query()
	if path == "/cart" || strings.HasPrefix(path, "/cart/") || path == "/checkout" {
		s.serveCart(w, r, path)
		return
	}
	switch path {
	case "/products/categories":
		s.writeList(w, q, jsonItems(s.categories))
	case "/products/brands":
		items := make([]json.RawMessage, len(mockBrands))
		for i, b := range mockBrands {
			items[i], _ = json.Marshal(b)
		}
		s.writeList(w, q, items)
	case "/products":
		s.listProducts(w, q)
	default:
		http.NotFound(w, r)
	}
}

func (s *mockShop) listProducts(w http.ResponseWriter, q map[string][]string) {
	get := func(k string) string {
		if v := q[k]; len(v) > 0 {
			return v[0]
		}
		return ""
	}
	if slug := get("slug"); slug != "" {
		switch slug {
		case "mock-error":
			http.Error(w, "mock upstream failure", http.StatusInternalServerError)
			return
		case "mock-malformed":
			s.writeList(w, q, []json.RawMessage{s.malformed})
			return
		case "mock-slow":
			time.Sleep(mockSlowDelay)
			s.writeList(w, q, []json.RawMessage{s.products[0].raw})
			return
		}
		var out []json.RawMessage
		for _, p := range s.products {
			if p.Slug == slug {
				out = append(out, p.raw)
			}
		}
		s.writeList(w, q, out)
		return
	}

	matching := s.products
	if b := get("brand"); b != "" {
		ids := parseIDs(b)
		if len(ids) == 1 {
			matching = nil
			for _, br := range mockBrands {
				if br.ID == ids[0] {
					for _, pos := range br.Positions {
						matching = append(matching, s.products[pos-1])
					}
				}
			}
		} else {
			selected := map[int]bool{}
			for _, id := range ids {
				for _, br := range mockBrands {
					if br.ID == id {
						for _, pos := range br.Positions {
							selected[s.products[pos-1].ID] = true
						}
					}
				}
			}
			matching = slices.DeleteFunc(slices.Clone(matching), func(p mockProduct) bool {
				return !selected[p.ID]
			})
		}
	}
	if c := get("category"); c != "" {
		ids := parseIDs(c)
		if len(ids) == 1 {
			switch ids[0] {
			case mockErrorCategoryID:
				http.Error(w, "mock upstream failure", http.StatusInternalServerError)
				return
			case mockMalformedCategoryID:
				s.writeList(w, q, []json.RawMessage{s.malformed})
				return
			case mockSlowCategoryID:
				time.Sleep(mockSlowDelay)
				matching = s.firstInCategory("skincare", mockSlowCount)
			default:
				matching = slices.DeleteFunc(slices.Clone(matching), func(p mockProduct) bool {
					return !matchesAnyCategory(p, ids)
				})
			}
		} else {
			matching = slices.DeleteFunc(slices.Clone(matching), func(p mockProduct) bool {
				return !matchesAnyCategory(p, ids)
			})
		}
	}
	if inc := get("include"); inc != "" {
		ids := parseIDs(inc)
		matching = slices.DeleteFunc(slices.Clone(matching), func(p mockProduct) bool {
			return !slices.Contains(ids, p.ID)
		})
	}
	if search := get("search"); search != "" {
		needle := strings.ToLower(search)
		matching = slices.DeleteFunc(slices.Clone(matching), func(p mockProduct) bool {
			return !strings.Contains(strings.ToLower(p.Name), needle)
		})
	}
	orderby, order := get("orderby"), get("order")
	switch orderby {
	case "popularity":
		rank := func(p mockProduct) int {
			if i := slices.Index(s.bestSellers, p.ID); i >= 0 {
				return i
			}
			return len(s.bestSellers)
		}
		matching = slices.Clone(matching)
		slices.SortStableFunc(matching, func(a, b mockProduct) int { return rank(a) - rank(b) })
	case "price":
		matching = slices.Clone(matching)
		slices.SortStableFunc(matching, func(a, b mockProduct) int {
			if order == "asc" {
				return a.price() - b.price()
			}
			return b.price() - a.price()
		})
	case "date":
		if order == "asc" {
			matching = slices.Clone(matching)
			slices.Reverse(matching)
		}
	}
	items := make([]json.RawMessage, len(matching))
	for i, p := range matching {
		items[i] = p.raw
	}
	s.writeList(w, q, items)
}

func matchesAnyCategory(p mockProduct, ids []int) bool {
	return slices.ContainsFunc(p.Categories, func(c mockCategoryRef) bool {
		return slices.Contains(ids, c.ID)
	})
}

func parseIDs(v string) []int {
	var ids []int
	for _, part := range strings.Split(v, ",") {
		id, err := strconv.Atoi(strings.TrimSpace(part))
		if err != nil {
			continue
		}
		ids = append(ids, id)
	}
	return ids
}

func (s *mockShop) firstInCategory(slug string, n int) []mockProduct {
	var out []mockProduct
	for _, p := range s.products {
		if len(p.Categories) > 0 && p.Categories[0].Slug == slug && len(out) < n {
			out = append(out, p)
		}
	}
	return out
}

// writeList paginates like WordPress does and sets the X-WP-Total headers.
func (s *mockShop) writeList(w http.ResponseWriter, q map[string][]string, items []json.RawMessage) {
	num := func(k string, def int) int {
		if v := q[k]; len(v) > 0 {
			if n, err := strconv.Atoi(v[0]); err == nil && n > 0 {
				return n
			}
		}
		return def
	}
	page, per := num("page", 1), num("per_page", 10)
	start := min((page-1)*per, len(items))
	end := min(start+per, len(items))
	out := items[start:end]
	if out == nil {
		out = []json.RawMessage{}
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("X-WP-Total", strconv.Itoa(len(items)))
	w.Header().Set("X-WP-TotalPages", strconv.Itoa((len(items)+per-1)/per))
	json.NewEncoder(w).Encode(out)
}

func jsonItems(b json.RawMessage) []json.RawMessage {
	var items []json.RawMessage
	must(json.Unmarshal(b, &items))
	return items
}

func seq(from, to int) []int {
	var out []int
	for i := from; i <= to; i++ {
		out = append(out, i)
	}
	return out
}

func desc(from, to int) []int {
	var out []int
	for i := from; i >= to; i-- {
		out = append(out, i)
	}
	return out
}

// serveCoupons mimics the rea-auth plugin. Expiry is relative to now so the mock never goes stale.
func (s *mockShop) serveCoupons(w http.ResponseWriter) {
	expires := time.Now().AddDate(0, 0, 30).UTC().Format(time.RFC3339)
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{"items": []map[string]any{
		{"id": 1, "code": "MOCK-OLD", "name": "คูปองลูกค้าเก่า", "discountType": "fixed_cart", "amount": 300, "minSpend": 2500, "expiresAt": expires},
		{"id": 2, "code": "MOCK-NEW", "name": "คูปองลูกค้าใหม่", "discountType": "fixed_cart", "amount": 150, "minSpend": 2500, "expiresAt": expires},
		{"id": 3, "code": "MOCK10", "name": "คูปอง 1577shop", "discountType": "fixed_cart", "amount": 99, "minSpend": 0, "expiresAt": expires},
	}})
}
