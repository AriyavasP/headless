package api

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"headless/backend/internal/searchmiss"
	"headless/backend/internal/woo"
)

type synTestFetchFunc func(context.Context, string, url.Values) (woo.Result, error)

func (f synTestFetchFunc) Get(ctx context.Context, path string, q url.Values) (woo.Result, error) {
	return f(ctx, path, q)
}

type synFailRecorder struct{}

func (synFailRecorder) Record(context.Context, string) error { return errors.New("record failed") }
func (synFailRecorder) Top(context.Context, int) ([]searchmiss.Miss, error) {
	return []searchmiss.Miss{}, nil
}

func TestSearchSynonymMergeSortAndPage(t *testing.T) {
	var calls []url.Values
	fetch := synTestFetchFunc(func(_ context.Context, path string, q url.Values) (woo.Result, error) {
		if path == "/products/categories" {
			return woo.Result{Body: []byte("[]")}, nil
		}
		if path != "/products" {
			t.Fatalf("unexpected path %s", path)
			return woo.Result{}, nil
		}
		if q.Get("search") == "Free Gift" { // the gift-exclusion lookup, not a synonym term
			return woo.Result{Body: []byte("[]")}, nil
		}
		cp := url.Values{}
		for k, vals := range q {
			cp[k] = append([]string(nil), vals...)
		}
		calls = append(calls, cp)
		switch q.Get("search") {
		case "ฝ้า":
			return woo.Result{Body: []byte(`[{"id":1,"prices":{"price":"100"}},{"id":2,"prices":{"price":"50"}}]`)}, nil
		case "จุดด่างดำ":
			return woo.Result{Body: []byte(`[{"id":2,"prices":{"price":"999"}},{"id":3,"prices":{"price":"200"}}]`)}, nil
		case "กระ":
			return woo.Result{Body: []byte(`[{"id":4,"prices":{"price":"20"}}]`)}, nil
		}
		t.Fatalf("unexpected term %q", q.Get("search"))
		return woo.Result{}, nil
	})

	srv := New(fetch, "", slog.New(slog.NewTextHandler(io.Discard, nil)))
	query := url.Values{
		"search":    {"ฝ้า"},
		"orderby":   {"price-desc"},
		"page":      {"1"},
		"per_page":  {"2"},
		"min_price": {"10"},
	}
	rec := httptest.NewRecorder()
	srv.Routes().ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/products?"+query.Encode(), nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", rec.Code, rec.Body.String())
	}

	var got struct {
		Items []struct {
			ID int `json:"id"`
		} `json:"items"`
		Total      int `json:"total"`
		TotalPages int `json:"totalPages"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.Total != 4 || got.TotalPages != 2 {
		t.Fatalf("total/totalPages = %d/%d, want 4/2", got.Total, got.TotalPages)
	}
	if len(got.Items) != 2 || got.Items[0].ID != 3 || got.Items[1].ID != 1 {
		t.Fatalf("items = %+v, want IDs 3 then 1", got.Items)
	}
	if len(calls) != 3 {
		t.Fatalf("upstream calls = %d, want 3", len(calls))
	}
	wantTerms := []string{"ฝ้า", "จุดด่างดำ", "กระ"}
	for i, want := range wantTerms {
		if calls[i].Get("search") != want {
			t.Fatalf("call %d search = %q, want %q", i, calls[i].Get("search"), want)
		}
		if calls[i].Get("page") != "1" || calls[i].Get("per_page") != "100" {
			t.Fatalf("call %d page/per_page = %q/%q", i, calls[i].Get("page"), calls[i].Get("per_page"))
		}
		if calls[i].Get("min_price") != "10" || calls[i].Get("orderby") != "price" || calls[i].Get("order") != "desc" {
			t.Fatalf("call %d filters changed: %v", i, calls[i])
		}
	}
}

func TestSearchMissRecordedOnlyWhenEligible(t *testing.T) {
	ctx := context.Background()
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	emptyFetch := synTestFetchFunc(func(_ context.Context, path string, _ url.Values) (woo.Result, error) {
		if path == "/products/categories" {
			return woo.Result{Body: []byte("[]")}, nil
		}
		return woo.Result{Body: []byte("[]"), Total: 0, TotalPages: 0}, nil
	})
	serve := func(s *Server, query url.Values) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		s.Routes().ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/products?"+query.Encode(), nil))
		return rec
	}

	m := searchmiss.NewMemory()
	srv := New(emptyFetch, "", logger).WithSearchMisses(m)
	rec := serve(srv, url.Values{"search": {"NoSuch"}, "log_miss": {"1"}})
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	items, err := m.Top(ctx, 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(items) != 1 || items[0].Term != "nosuch" || items[0].Hits != 1 {
		t.Fatalf("misses = %+v", items)
	}

	for name, extra := range map[string]url.Values{
		"min price": {"min_price": {"10"}},
		"include":   {"include": {"123"}},
		"group":     {"group": {"sale"}},
		"page 2":    {"page": {"2"}},
	} {
		m := searchmiss.NewMemory()
		srv := New(emptyFetch, "", logger).WithSearchMisses(m)
		query := url.Values{"search": {"NoSuch"}, "log_miss": {"1"}}
		for k, vals := range extra {
			query[k] = vals
		}
		rec := serve(srv, query)
		if rec.Code != http.StatusOK {
			t.Fatalf("%s status = %d", name, rec.Code)
		}
		items, err := m.Top(ctx, 10)
		if err != nil {
			t.Fatal(err)
		}
		if len(items) != 0 {
			t.Fatalf("%s recorded misses: %+v", name, items)
		}
	}

	mSyn := searchmiss.NewMemory()
	srvSyn := New(emptyFetch, "", logger).WithSearchMisses(mSyn)
	rec = serve(srvSyn, url.Values{"search": {"ฝ้า"}, "log_miss": {"1"}})
	if rec.Code != http.StatusOK {
		t.Fatalf("synonym status = %d", rec.Code)
	}
	items, err = mSyn.Top(ctx, 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(items) != 1 || items[0].Term != "ฝ้า" {
		t.Fatalf("synonym misses = %+v", items)
	}

	srvFail := New(emptyFetch, "", logger).WithSearchMisses(synFailRecorder{})
	rec = serve(srvFail, url.Values{"search": {"NoSuch"}, "log_miss": {"1"}})
	if rec.Code != http.StatusOK {
		t.Fatalf("failing recorder status = %d", rec.Code)
	}
}

func TestSearchMissesRoute(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	fetch := synTestFetchFunc(func(context.Context, string, url.Values) (woo.Result, error) {
		return woo.Result{Body: []byte("[]")}, nil
	})
	m := searchmiss.NewMemory()
	if err := m.Record(context.Background(), "  Hello   World "); err != nil {
		t.Fatal(err)
	}

	srvNoKey := New(fetch, "", logger).WithSearchMisses(m)
	rec := httptest.NewRecorder()
	srvNoKey.Routes().ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/search/misses", nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("no key status = %d, want 404", rec.Code)
	}

	srv := New(fetch, "secret", logger).WithSearchMisses(m)
	rec = httptest.NewRecorder()
	srv.Routes().ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/search/misses", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("unauthorized status = %d, want 401", rec.Code)
	}

	req := httptest.NewRequest(http.MethodGet, "/api/search/misses?limit=10", nil)
	req.Header.Set("Authorization", "Bearer secret")
	rec = httptest.NewRecorder()
	srv.Routes().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", rec.Code, rec.Body.String())
	}
	var got struct {
		Items []searchmiss.Miss `json:"items"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if len(got.Items) != 1 || got.Items[0].Term != "hello world" || got.Items[0].Hits != 1 {
		t.Fatalf("items = %+v", got.Items)
	}
}
