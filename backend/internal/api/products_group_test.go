package api

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"reflect"
	"testing"

	"headless/backend/internal/woo"
)

type recordingFetcher struct {
	path string
	q    url.Values
}

func (f *recordingFetcher) Get(_ context.Context, path string, q url.Values) (woo.Result, error) {
	f.path = path
	f.q = cloneValues(q)
	return woo.Result{Body: []byte("[]")}, nil
}

func cloneValues(v url.Values) url.Values {
	out := url.Values{}
	for k, vals := range v {
		out[k] = append([]string(nil), vals...)
	}
	return out
}

func productsGroupQuery(t *testing.T, group string) url.Values {
	t.Helper()
	f := &recordingFetcher{}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := httptest.NewServer(New(f, "", log).Routes())
	t.Cleanup(srv.Close)
	target := srv.URL + "/api/products"
	if group != "" {
		target += "?group=" + url.QueryEscape(group)
	}
	resp, err := http.Get(target)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("status %d: %s", resp.StatusCode, body)
	}
	if f.path != "/products" {
		t.Fatalf("upstream path = %q, want /products", f.path)
	}
	return f.q
}

func TestListProductsGroup(t *testing.T) {
	cases := []struct {
		name  string
		group string
		want  url.Values
	}{
		{
			name:  "sale",
			group: "sale",
			want: url.Values{
				"page":     {"1"},
				"per_page": {"12"},
				"orderby":  {"menu_order"},
				"order":    {"asc"},
				"on_sale":  {"true"},
			},
		},
		{
			name:  "featured",
			group: "featured",
			want: url.Values{
				"page":     {"1"},
				"per_page": {"12"},
				"orderby":  {"menu_order"},
				"order":    {"asc"},
				"featured": {"true"},
			},
		},
		{
			name:  "best sellers",
			group: "best_sellers",
			want: url.Values{
				"page":     {"1"},
				"per_page": {"12"},
				"orderby":  {"popularity"},
				"order":    {"desc"},
			},
		},
		{
			name:  "new",
			group: "new",
			want: url.Values{
				"page":     {"1"},
				"per_page": {"12"},
				"orderby":  {"date"},
				"order":    {"desc"},
			},
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := productsGroupQuery(t, tc.group)
			if !reflect.DeepEqual(got, tc.want) {
				t.Fatalf("query = %#v, want %#v", got, tc.want)
			}
		})
	}
}

func TestListProductsGroupUnknownIgnored(t *testing.T) {
	got := productsGroupQuery(t, "unknown")
	want := url.Values{
		"page":     {"1"},
		"per_page": {"12"},
		"orderby":  {"menu_order"},
		"order":    {"asc"},
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("query = %#v, want %#v", got, want)
	}
	if got.Get("on_sale") != "" || got.Get("featured") != "" {
		t.Fatalf("unknown group set on_sale/featured: %#v", got)
	}
}
