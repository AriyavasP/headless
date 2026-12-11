package api

import (
	"bytes"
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
	"headless/backend/internal/mock"
	"headless/backend/internal/woo"
)

type cartTestResponse struct {
	Items []struct {
		Key      string `json:"key"`
		ID       int    `json:"id"`
		Quantity int    `json:"quantity"`
	} `json:"items"`
	Coupons []struct {
		Code string `json:"code"`
	} `json:"coupons"`
	ItemsCount int `json:"items_count"`
	Totals     struct {
		TotalItems    string `json:"total_items"`
		TotalDiscount string `json:"total_discount"`
		TotalPrice    string `json:"total_price"`
	} `json:"totals"`
}

func cartNewMockAPI(t *testing.T, apiKey string) *httptest.Server {
	t.Helper()
	cfg := config.Config{WooBaseURL: "http://mock.invalid", Timeout: 2 * time.Second}
	client := mock.NewCartClient(cfg)
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := httptest.NewServer(New(nil, apiKey, log).WithCart(client).Routes())
	t.Cleanup(srv.Close)
	return srv
}

func cartDo(t *testing.T, srv *httptest.Server, method, path, token, apiKey string, body []byte) (int, []byte, http.Header) {
	t.Helper()
	req, err := http.NewRequest(method, srv.URL+path, bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	if token != "" {
		req.Header.Set("Cart-Token", token)
	}
	if apiKey != "" {
		req.Header.Set("Authorization", "Bearer "+apiKey)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, b, resp.Header.Clone()
}

func TestCartTwoTokensDoNotMixAndNoCache(t *testing.T) {
	api := cartNewMockAPI(t, "")

	code, body, hdr := cartDo(t, api, http.MethodGet, "/api/cart", "", "", nil)
	if code != http.StatusOK {
		t.Fatalf("new cart: %d %s", code, body)
	}
	if got := hdr.Get("Cache-Control"); got != "no-store" {
		t.Fatalf("cache-control %q", got)
	}
	if !strings.Contains(string(body), `"items":[]`) {
		t.Fatalf("empty items should be []: %s", body)
	}
	token1 := hdr.Get("Cart-Token")
	if token1 == "" {
		t.Fatal("missing cart token")
	}
	var cart cartTestResponse
	if err := json.Unmarshal(body, &cart); err != nil {
		t.Fatal(err)
	}
	if len(cart.Items) != 0 || cart.ItemsCount != 0 {
		t.Fatalf("new cart not empty: %+v", cart)
	}

	code, body, hdr = cartDo(t, api, http.MethodPost, "/api/cart/add-item", token1, "", []byte(`{"id":101,"quantity":1}`))
	if code != http.StatusOK {
		t.Fatalf("add item: %d %s", code, body)
	}
	if hdr.Get("Cart-Token") == "" {
		t.Fatal("add response missing cart token")
	}
	if err := json.Unmarshal(body, &cart); err != nil {
		t.Fatal(err)
	}
	if len(cart.Items) != 1 || cart.Items[0].ID != 101 || cart.Items[0].Quantity != 1 {
		t.Fatalf("unexpected cart after add: %+v", cart)
	}
	key := cart.Items[0].Key
	if key == "" {
		t.Fatal("missing item key")
	}

	code, body, hdr = cartDo(t, api, http.MethodGet, "/api/cart", token1, "", nil)
	if code != http.StatusOK || hdr.Get("Cache-Control") != "no-store" {
		t.Fatalf("get token1: %d %s", code, body)
	}
	if err := json.Unmarshal(body, &cart); err != nil {
		t.Fatal(err)
	}
	if len(cart.Items) != 1 || cart.Items[0].Quantity != 1 {
		t.Fatalf("token1 not reflected: %+v", cart)
	}

	code, body, hdr = cartDo(t, api, http.MethodGet, "/api/cart", "", "", nil)
	if code != http.StatusOK {
		t.Fatalf("new cart 2: %d %s", code, body)
	}
	token2 := hdr.Get("Cart-Token")
	if token2 == "" || token2 == token1 {
		t.Fatalf("bad token2 %q token1 %q", token2, token1)
	}
	if err := json.Unmarshal(body, &cart); err != nil {
		t.Fatal(err)
	}
	if len(cart.Items) != 0 {
		t.Fatalf("token2 should be empty: %+v", cart)
	}

	code, body, _ = cartDo(t, api, http.MethodPost, "/api/cart/add-item", token2, "", []byte(`{"id":102,"quantity":2}`))
	if code != http.StatusOK {
		t.Fatalf("add token2: %d %s", code, body)
	}

	code, body, _ = cartDo(t, api, http.MethodGet, "/api/cart", token1, "", nil)
	if code != http.StatusOK {
		t.Fatalf("get token1 again: %d %s", code, body)
	}
	if err := json.Unmarshal(body, &cart); err != nil {
		t.Fatal(err)
	}
	if len(cart.Items) != 1 || cart.Items[0].ID != 101 || cart.Items[0].Quantity != 1 {
		t.Fatalf("token1 mixed with token2: %+v", cart)
	}

	code, body, _ = cartDo(t, api, http.MethodPost, "/api/cart/update-item", token1, "", []byte(`{"key":"`+key+`","quantity":3}`))
	if code != http.StatusOK {
		t.Fatalf("update: %d %s", code, body)
	}
	code, body, hdr = cartDo(t, api, http.MethodGet, "/api/cart", token1, "", nil)
	if code != http.StatusOK || hdr.Get("Cache-Control") != "no-store" {
		t.Fatalf("get after update: %d %s", code, body)
	}
	if err := json.Unmarshal(body, &cart); err != nil {
		t.Fatal(err)
	}
	if len(cart.Items) != 1 || cart.Items[0].Quantity != 3 {
		t.Fatalf("GET did not reflect update (cached?): %+v", cart)
	}
}

func TestCartValidation(t *testing.T) {
	api := cartNewMockAPI(t, "")
	large := []byte(`{"id":101,"quantity":1,"pad":"` + strings.Repeat("a", 5000) + `"}`)
	cases := []struct {
		name  string
		path  string
		token string
		body  []byte
	}{
		{"bad token", "/api/cart/add-item", "bad token!", []byte(`{"id":101,"quantity":1}`)},
		{"unknown field", "/api/cart/add-item", "", []byte(`{"id":101,"quantity":1,"x":2}`)},
		{"zero id", "/api/cart/add-item", "", []byte(`{"id":0,"quantity":1}`)},
		{"zero quantity", "/api/cart/add-item", "", []byte(`{"id":101,"quantity":0}`)},
		{"too many quantity", "/api/cart/add-item", "", []byte(`{"id":101,"quantity":10000}`)},
		{"empty key", "/api/cart/update-item", "", []byte(`{"key":"","quantity":1}`)},
		{"empty code", "/api/cart/apply-coupon", "", []byte(`{"code":""}`)},
		{"too large", "/api/cart/add-item", "", large},
		{"trailing data", "/api/cart/add-item", "", []byte(`{"id":101,"quantity":1}{}`)},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			code, body, hdr := cartDo(t, api, http.MethodPost, tc.path, tc.token, "", tc.body)
			if code != http.StatusBadRequest {
				t.Fatalf("status %d, want 400: %s", code, body)
			}
			if hdr.Get("Cache-Control") != "no-store" {
				t.Errorf("cache-control %q", hdr.Get("Cache-Control"))
			}
		})
	}
}

func TestCartAllowListedErrorPassthrough(t *testing.T) {
	api := cartNewMockAPI(t, "")
	code, body, hdr := cartDo(t, api, http.MethodPost, "/api/cart/add-item", "", "", []byte(`{"id":999999,"quantity":1}`))
	if code != http.StatusBadRequest {
		t.Fatalf("status %d: %s", code, body)
	}
	if hdr.Get("Cache-Control") != "no-store" {
		t.Errorf("cache-control %q", hdr.Get("Cache-Control"))
	}
	if hdr.Get("Cart-Token") == "" {
		t.Error("missing cart token on allow-listed error")
	}
	var e struct {
		Error   string `json:"error"`
		Message string `json:"message"`
	}
	if err := json.Unmarshal(body, &e); err != nil {
		t.Fatal(err)
	}
	if e.Error != "woocommerce_rest_cart_invalid_product" {
		t.Fatalf("error %q body %s", e.Error, body)
	}
	if e.Message != "" || strings.Contains(string(body), "Invalid product") {
		t.Fatalf("upstream message leaked: %s", body)
	}
}

type cartFailingCarter struct {
	res woo.CartResponse
	err error
}

func (f cartFailingCarter) Do(ctx context.Context, method, path, token string, body []byte) (woo.CartResponse, error) {
	return f.res, f.err
}

func TestCartUnknownUpstreamErrorIs502(t *testing.T) {
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	cases := []struct {
		name string
		c    Carter
	}{
		{"transport", cartFailingCarter{err: errors.New("boom")}},
		{"status", cartFailingCarter{res: woo.CartResponse{Status: http.StatusInternalServerError, Body: []byte(`{"code":"woocommerce_rest_cart_invalid_product"}`), Token: "tok"}}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			srv := httptest.NewServer(New(nil, "", log).WithCart(tc.c).Routes())
			defer srv.Close()
			code, body, hdr := cartDo(t, srv, http.MethodPost, "/api/cart/add-item", "", "", []byte(`{"id":101,"quantity":1}`))
			if code != http.StatusBadGateway {
				t.Fatalf("status %d: %s", code, body)
			}
			if strings.Contains(string(body), "boom") {
				t.Fatalf("transport error leaked: %s", body)
			}
			if hdr.Get("Cache-Control") != "no-store" {
				t.Errorf("cache-control %q", hdr.Get("Cache-Control"))
			}
		})
	}
}

func TestCartAPIKeyStillRequired(t *testing.T) {
	api := cartNewMockAPI(t, "secret")
	code, body, _ := cartDo(t, api, http.MethodGet, "/api/cart", "", "", nil)
	if code != http.StatusUnauthorized {
		t.Fatalf("no auth GET: %d %s", code, body)
	}
	code, body, hdr := cartDo(t, api, http.MethodGet, "/api/cart", "", "secret", nil)
	if code != http.StatusOK {
		t.Fatalf("auth GET: %d %s", code, body)
	}
	if hdr.Get("Cart-Token") == "" {
		t.Error("missing cart token")
	}
	code, body, _ = cartDo(t, api, http.MethodPost, "/api/cart/add-item", "", "", []byte(`{"id":101,"quantity":1}`))
	if code != http.StatusUnauthorized {
		t.Fatalf("no auth POST: %d %s", code, body)
	}
}

func TestCartLinesKeepInsertionOrder(t *testing.T) {
	api := cartNewMockAPI(t, "")
	_, _, hdr := cartDo(t, api, http.MethodGet, "/api/cart", "", "", nil)
	token := hdr.Get("Cart-Token")
	want := []int{105, 101, 103, 102}
	var body []byte
	for _, id := range want {
		raw, _ := json.Marshal(map[string]int{"id": id, "quantity": 1})
		code, b, _ := cartDo(t, api, http.MethodPost, "/api/cart/add-item", token, "", raw)
		if code != http.StatusOK {
			t.Fatalf("add %d: %d %s", id, code, b)
		}
		body = b
	}
	var cart cartTestResponse
	if err := json.Unmarshal(body, &cart); err != nil {
		t.Fatal(err)
	}
	for i, id := range want {
		if cart.Items[i].ID != id {
			t.Fatalf("position %d: got %d, want %d", i, cart.Items[i].ID, id)
		}
	}
}

func TestCartUnreadableTokenIsReportedAsInvalidToken(t *testing.T) {
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	c := cartFailingCarter{res: woo.CartResponse{Status: http.StatusUnauthorized, Body: []byte(`{"code":"woocommerce_rest_missing_nonce"}`)}}
	srv := httptest.NewServer(New(nil, "", log).WithCart(c).Routes())
	defer srv.Close()
	code, body, _ := cartDo(t, srv, http.MethodPost, "/api/cart/add-item", "stale.token", "", []byte(`{"id":101,"quantity":1}`))
	if code != http.StatusBadRequest || !strings.Contains(string(body), "invalid cart token") {
		t.Fatalf("status %d: %s", code, body)
	}
}

type cartCapturedCall struct {
	method string
	path   string
	body   []byte
}

type cartCaptureCarter struct {
	calls []cartCapturedCall
}

func (c *cartCaptureCarter) Do(ctx context.Context, method, path, token string, body []byte) (woo.CartResponse, error) {
	c.calls = append(c.calls, cartCapturedCall{
		method: method,
		path:   path,
		body:   append([]byte(nil), body...),
	})
	return woo.CartResponse{Status: http.StatusOK, Body: []byte(`{"items":[]}`)}, nil
}

func cartNewCaptureAPI(t *testing.T, c Carter) *httptest.Server {
	t.Helper()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := httptest.NewServer(New(nil, "", log).WithCart(c).Routes())
	t.Cleanup(srv.Close)
	return srv
}

func TestCartUpdateCustomerForwardsCleanAddress(t *testing.T) {
	c := &cartCaptureCarter{}
	api := cartNewCaptureAPI(t, c)
	req := []byte(`{"shipping_address":{"country":"US","state":"CA","postcode":"90210-1234","city":"Los Angeles"}}`)
	code, body, hdr := cartDo(t, api, http.MethodPost, "/api/cart/update-customer", "", "", req)
	if code != http.StatusOK {
		t.Fatalf("status %d: %s", code, body)
	}
	if got := hdr.Get("Cache-Control"); got != "no-store" {
		t.Fatalf("cache-control %q", got)
	}
	if len(c.calls) != 1 {
		t.Fatalf("calls %d", len(c.calls))
	}
	call := c.calls[0]
	if call.method != http.MethodPost || call.path != "/cart/update-customer" {
		t.Fatalf("forwarded %s %s", call.method, call.path)
	}
	want := `{"shipping_address":{"country":"US","state":"CA","postcode":"90210-1234","city":"Los Angeles"},"billing_address":{"country":"US","state":"CA","postcode":"90210-1234","city":"Los Angeles"}}`
	if string(call.body) != want {
		t.Fatalf("body %s, want %s", call.body, want)
	}
}

func TestCartUpdateCustomerValidation(t *testing.T) {
	api := cartNewMockAPI(t, "")
	cases := []struct {
		name string
		body []byte
	}{
		{"lowercase country", []byte(`{"shipping_address":{"country":"us","state":"CA","postcode":"90210","city":"Los Angeles"}}`)},
		{"short country", []byte(`{"shipping_address":{"country":"U","state":"CA","postcode":"90210","city":"Los Angeles"}}`)},
		{"bad postcode character", []byte(`{"shipping_address":{"country":"US","state":"CA","postcode":"90210!","city":"Los Angeles"}}`)},
		{"long postcode", []byte(`{"shipping_address":{"country":"US","state":"CA","postcode":"` + strings.Repeat("1", 21) + `","city":"Los Angeles"}}`)},
		{"long state", []byte(`{"shipping_address":{"country":"US","state":"` + strings.Repeat("s", 101) + `","postcode":"90210","city":"Los Angeles"}}`)},
		{"long city", []byte(`{"shipping_address":{"country":"US","state":"CA","postcode":"90210","city":"` + strings.Repeat("c", 101) + `"}}`)},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			code, body, hdr := cartDo(t, api, http.MethodPost, "/api/cart/update-customer", "", "", tc.body)
			if code != http.StatusBadRequest {
				t.Fatalf("status %d, want 400: %s", code, body)
			}
			if !strings.Contains(string(body), "invalid address") {
				t.Fatalf("error %s", body)
			}
			if hdr.Get("Cache-Control") != "no-store" {
				t.Errorf("cache-control %q", hdr.Get("Cache-Control"))
			}
		})
	}
}

func TestCartUpdateCustomerRejectsUnknownField(t *testing.T) {
	api := cartNewMockAPI(t, "")
	req := []byte(`{"shipping_address":{"country":"US","state":"CA","postcode":"90210","city":"Los Angeles","address_1":"1 Main St"}}`)
	code, body, _ := cartDo(t, api, http.MethodPost, "/api/cart/update-customer", "", "", req)
	if code != http.StatusBadRequest {
		t.Fatalf("status %d, want 400: %s", code, body)
	}
}

func TestCartSelectShippingRateForwards(t *testing.T) {
	c := &cartCaptureCarter{}
	api := cartNewCaptureAPI(t, c)
	req := []byte(`{"package_id":1,"rate_id":"flat_rate:1"}`)
	code, body, hdr := cartDo(t, api, http.MethodPost, "/api/cart/select-shipping-rate", "", "", req)
	if code != http.StatusOK {
		t.Fatalf("status %d: %s", code, body)
	}
	if got := hdr.Get("Cache-Control"); got != "no-store" {
		t.Fatalf("cache-control %q", got)
	}
	if len(c.calls) != 1 {
		t.Fatalf("calls %d", len(c.calls))
	}
	call := c.calls[0]
	if call.method != http.MethodPost || call.path != "/cart/select-shipping-rate" {
		t.Fatalf("forwarded %s %s", call.method, call.path)
	}
	if string(call.body) != string(req) {
		t.Fatalf("body %s, want %s", call.body, req)
	}
}

func TestCartSelectShippingRateValidation(t *testing.T) {
	api := cartNewMockAPI(t, "")
	cases := []struct {
		name string
		body []byte
	}{
		{"missing package id", []byte(`{"rate_id":"flat_rate:1"}`)},
		{"negative package id", []byte(`{"package_id":-1,"rate_id":"flat_rate:1"}`)},
		{"large package id", []byte(`{"package_id":101,"rate_id":"flat_rate:1"}`)},
		{"empty rate id", []byte(`{"package_id":1,"rate_id":""}`)},
		{"bad rate id", []byte(`{"package_id":1,"rate_id":"flat/rate:1"}`)},
		{"long rate id", []byte(`{"package_id":1,"rate_id":"` + strings.Repeat("r", 129) + `"}`)},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			code, body, hdr := cartDo(t, api, http.MethodPost, "/api/cart/select-shipping-rate", "", "", tc.body)
			if code != http.StatusBadRequest {
				t.Fatalf("status %d, want 400: %s", code, body)
			}
			if !strings.Contains(string(body), "invalid rate") {
				t.Fatalf("error %s", body)
			}
			if hdr.Get("Cache-Control") != "no-store" {
				t.Errorf("cache-control %q", hdr.Get("Cache-Control"))
			}
		})
	}
}

func TestCartShippingMockEndpoints(t *testing.T) {
	api := cartNewMockAPI(t, "")
	req := []byte(`{"shipping_address":{"country":"US","state":"CA","postcode":"90210","city":"Los Angeles"}}`)
	code, body, hdr := cartDo(t, api, http.MethodPost, "/api/cart/update-customer", "", "", req)
	if code != http.StatusOK {
		t.Fatalf("update customer: %d %s", code, body)
	}
	token := hdr.Get("Cart-Token")
	if token == "" {
		t.Fatal("missing cart token")
	}
	code, body, _ = cartDo(t, api, http.MethodPost, "/api/cart/select-shipping-rate", token, "", []byte(`{"package_id":0,"rate_id":"flat_rate:1"}`))
	if code != http.StatusOK {
		t.Fatalf("select shipping rate: %d %s", code, body)
	}
	var cart cartTestResponse
	if err := json.Unmarshal(body, &cart); err != nil {
		t.Fatal(err)
	}
}
