package api

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"headless/backend/internal/woo"
)

type categoryFetcher struct {
	productQuery url.Values
}

func (f *categoryFetcher) Get(_ context.Context, path string, q url.Values) (woo.Result, error) {
	if path == "/products/categories" {
		return woo.Result{Body: []byte(`[{"id":1,"slug":"skincare"},{"id":2,"slug":"redeem"},{"id":3,"slug":"health"}]`)}, nil
	}
	f.productQuery = cloneValues(q)
	return woo.Result{Body: []byte("[]")}, nil
}

func productsQuery(t *testing.T, rawQuery string) url.Values {
	t.Helper()
	f := &categoryFetcher{}
	srv := httptest.NewServer(New(f, "", slog.New(slog.NewTextHandler(io.Discard, nil))).Routes())
	t.Cleanup(srv.Close)
	resp, err := http.Get(srv.URL + "/api/products" + rawQuery)
	if err != nil {
		t.Fatal(err)
	}
	io.Copy(io.Discard, resp.Body)
	resp.Body.Close()
	return f.productQuery
}

func TestListProductsHidesRedeemByDefault(t *testing.T) {
	if got := productsQuery(t, "")["category"]; len(got) != 1 || got[0] != "1,3" {
		t.Fatalf("category = %v, want [1,3]", got)
	}
}

func TestListProductsKeepsExplicitCategory(t *testing.T) {
	if got := productsQuery(t, "?category=redeem")["category"]; len(got) != 1 || got[0] != "2" {
		t.Fatalf("category = %v, want [2]", got)
	}
}

func TestListProductsByIDsNotFiltered(t *testing.T) {
	if got := productsQuery(t, "?include=5,6")["category"]; len(got) != 0 {
		t.Fatalf("category = %v, want none", got)
	}
}
