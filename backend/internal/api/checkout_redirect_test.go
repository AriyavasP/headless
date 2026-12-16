package api

import (
	"encoding/json"
	"net/http"
	"testing"

	"headless/backend/internal/woo"
)

func TestCheckoutStorefrontRedirectURL(t *testing.T) {
	cases := []struct {
		name string
		raw  string
		base string
		want string
	}{
		{"pretty permalink", "http://woo.example/checkout/order-received/31231/?key=wc_order_x", "http://woo.example", ""},
		{"subdirectory install", "http://woo.example/shop/checkout/order-received/31231/?key=wc_order_x", "http://woo.example/shop", ""},
		{"query form", "http://woo.example/?page_id=5&order-received=31231&key=wc_order_x", "http://woo.example", ""},
		{"order received path without id kept", "http://woo.example/order-received", "http://woo.example", "http://woo.example/order-received"},
		{"order received path non-digit id kept", "http://woo.example/order-received/abc/?key=wc_order_x", "http://woo.example", "http://woo.example/order-received/abc/?key=wc_order_x"},
		{"order received query non-digit kept", "http://woo.example/?order-received=abc", "http://woo.example", "http://woo.example/?order-received=abc"},
		{"same host other path kept", "http://woo.example/checkout/order-confirmation/?key=wc_order_x", "http://woo.example", "http://woo.example/checkout/order-confirmation/?key=wc_order_x"},
		{"other https host with order-received kept", "https://pay.example/checkout/order-received/31231/", "http://woo.example", "https://pay.example/checkout/order-received/31231/"},
		{"unsafe url dropped", "http://evil.example/checkout/order-received/31231/", "http://woo.example", ""},
		{"empty", "", "http://woo.example", ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := checkoutStorefrontRedirectURL(tc.raw, tc.base); got != tc.want {
				t.Fatalf("redirect_url %q, want %q", got, tc.want)
			}
		})
	}
}

func TestCheckoutBacsDropsOrderReceivedRedirect(t *testing.T) {
	upstreamBody, err := json.Marshal(map[string]any{
		"order_id":       31231,
		"order_number":   "31231",
		"status":         "on-hold",
		"payment_method": "bacs",
		"order_key":      "wc_order_x",
		"payment_result": map[string]any{
			"payment_status": "pending",
			"redirect_url":   "http://woo.example/checkout/order-received/31231/?key=wc_order_x",
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart":      {Status: http.StatusOK, Body: []byte(`{"items":[{"quantity":1,"categories":[],"totals":{"line_total":"1000"}}],"totals":{"currency_minor_unit":2}}`)},
		"POST /checkout": {Status: http.StatusOK, Body: upstreamBody},
	}}
	srv := checkoutNewServer(t, cart, nil)
	body := checkoutJSON(t, func(m map[string]any) {
		m["payment_method"] = "bacs"
	})
	code, resp, _ := checkoutDo(t, srv, "token", body)
	if code != http.StatusOK {
		t.Fatalf("status %d, want 200: %s", code, resp)
	}
	var out checkoutOrderResponse
	if err := json.Unmarshal(resp, &out); err != nil {
		t.Fatal(err)
	}
	if out.PaymentResult.RedirectURL != "" {
		t.Fatalf("redirect_url %q, want empty", out.PaymentResult.RedirectURL)
	}
}
