package api

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"

	"headless/backend/internal/woo"
)

type checkoutFakeCarter struct {
	mu        sync.Mutex
	responses map[string]woo.CartResponse
	errs      map[string]error
	calls     []string
	forwarded []byte
}

func (f *checkoutFakeCarter) Do(ctx context.Context, method, path, token string, body []byte) (woo.CartResponse, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	key := method + " " + path
	f.calls = append(f.calls, key)
	if method == http.MethodPost && path == "/checkout" {
		f.forwarded = append([]byte(nil), body...)
	}
	if f.errs != nil {
		if err := f.errs[key]; err != nil {
			return woo.CartResponse{}, err
		}
	}
	if f.responses != nil {
		if res, ok := f.responses[key]; ok {
			return res, nil
		}
	}
	return woo.CartResponse{}, fmt.Errorf("unexpected cart call %s", key)
}

func (f *checkoutFakeCarter) callCount(key string) int {
	f.mu.Lock()
	defer f.mu.Unlock()
	n := 0
	for _, c := range f.calls {
		if c == key {
			n++
		}
	}
	return n
}

func (f *checkoutFakeCarter) forwardedBody(t *testing.T) []byte {
	t.Helper()
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]byte(nil), f.forwarded...)
}

type checkoutFakeFetcher struct {
	mu     sync.Mutex
	bodies map[string][]byte
	errs   map[string]error
	calls  []string
}

func (f *checkoutFakeFetcher) Get(ctx context.Context, path string, q url.Values) (woo.Result, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.calls = append(f.calls, path)
	if f.errs != nil {
		if err := f.errs[path]; err != nil {
			return woo.Result{}, err
		}
	}
	if f.bodies != nil {
		if body, ok := f.bodies[path]; ok {
			return woo.Result{Body: body}, nil
		}
	}
	return woo.Result{}, fmt.Errorf("unexpected fetcher call %s", path)
}

func checkoutNewServer(t *testing.T, cart Carter, fetcher Fetcher) *httptest.Server {
	t.Helper()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	s := New(fetcher, "", log).WithCart(cart).WithWooBaseURL("http://woo.example")
	mux := http.NewServeMux()
	s.checkoutRoutes(mux)
	mux.Handle("/", s.Routes())
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	return srv
}

func checkoutDo(t *testing.T, srv *httptest.Server, token string, body []byte) (int, []byte, http.Header) {
	t.Helper()
	req, err := http.NewRequest(http.MethodPost, srv.URL+"/api/checkout", bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	if token != "" {
		req.Header.Set("Cart-Token", token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, b, resp.Header.Clone()
}

func checkoutValidRequest() map[string]any {
	return map[string]any{
		"email":          "buyer@example.com",
		"phone":          "081-234-5678",
		"first_name":     "Somchai",
		"last_name":      "Dee",
		"address_1":      "1 Main Rd",
		"address_2":      "",
		"city":           "Bangkok",
		"state":          "TH-10",
		"postcode":       "10110",
		"payment_method": "cod",
		"customer_note":  "",
	}
}

func checkoutJSON(t *testing.T, mutate func(map[string]any)) []byte {
	t.Helper()
	m := checkoutValidRequest()
	if mutate != nil {
		mutate(m)
	}
	b, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestCheckoutValidation(t *testing.T) {
	cart := &checkoutFakeCarter{}
	srv := checkoutNewServer(t, cart, nil)
	cases := []struct {
		name   string
		mutate func(map[string]any)
		want   string
	}{
		{"email", func(m map[string]any) { m["email"] = "bad" }, "invalid email"},
		{"phone", func(m map[string]any) { m["phone"] = "12345" }, "invalid phone"},
		{"first_name", func(m map[string]any) { m["first_name"] = "" }, "invalid first_name"},
		{"last_name", func(m map[string]any) { m["last_name"] = strings.Repeat("a", 101) }, "invalid last_name"},
		{"address_1", func(m map[string]any) { m["address_1"] = strings.Repeat("a", 201) }, "invalid address_1"},
		{"address_2", func(m map[string]any) { m["address_2"] = strings.Repeat("a", 101) }, "invalid address_2"},
		{"city", func(m map[string]any) { m["city"] = "" }, "invalid city"},
		{"state", func(m map[string]any) { m["state"] = "" }, "invalid state"},
		{"state format", func(m map[string]any) { m["state"] = "Bangkok" }, "invalid state"},
		{"postcode", func(m map[string]any) { m["postcode"] = "1234" }, "invalid postcode"},
		{"payment_method", func(m map[string]any) { m["payment_method"] = "paypal" }, "invalid payment_method"},
		{"omise token required", func(m map[string]any) { m["payment_method"] = "omise" }, "invalid omise_token"},
		{"omise token format", func(m map[string]any) {
			m["payment_method"] = "omise"
			m["omise_token"] = "tokn_short"
		}, "invalid omise_token"},
		{"omise token characters", func(m map[string]any) {
			m["payment_method"] = "omise"
			m["omise_token"] = "tokn_abc-12"
		}, "invalid omise_token"},
		{"bank transfer is not offered", func(m map[string]any) { m["payment_method"] = "bacs" }, "invalid payment_method"},
		{"mobile banking is not offered", func(m map[string]any) {
			m["payment_method"] = "omise_mobilebanking"
			m["bank"] = "mobile_banking_kbank"
		}, "invalid payment_method"},
		{"rabbit linepay is not offered", func(m map[string]any) { m["payment_method"] = "omise_rabbit_linepay" }, "invalid payment_method"},
		{"truemoney phone required", func(m map[string]any) { m["payment_method"] = "omise_truemoney" }, "invalid truemoney_phone"},
		{"truemoney phone format", func(m map[string]any) {
			m["payment_method"] = "omise_truemoney"
			m["truemoney_phone"] = "081-234-5678"
		}, "invalid truemoney_phone"},
		{"truemoney phone on another method", func(m map[string]any) { m["truemoney_phone"] = "0812345678" }, "invalid request"},
		{"bacs token", func(m map[string]any) {
			m["payment_method"] = "cod"
			m["omise_token"] = "tokn_abc123"
		}, "invalid request"},
		{"promptpay token", func(m map[string]any) {
			m["payment_method"] = "omise_promptpay"
			m["omise_token"] = "tokn_abc123"
		}, "invalid request"},
		{"cod bank", func(m map[string]any) {
			m["bank"] = "mobile_banking_kbank"
		}, "invalid request"},
		{"customer_note", func(m map[string]any) { m["customer_note"] = strings.Repeat("a", 501) }, "invalid customer_note"},
		{"unknown field", func(m map[string]any) { m["x"] = 1 }, "invalid request"},
		{"too large", func(m map[string]any) { m["pad"] = strings.Repeat("a", 9000) }, "invalid request"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			body := checkoutJSON(t, tc.mutate)
			code, resp, hdr := checkoutDo(t, srv, "token", body)
			if code != http.StatusBadRequest {
				t.Fatalf("status %d, want 400: %s", code, resp)
			}
			if hdr.Get("Cache-Control") != "no-store" {
				t.Errorf("cache-control %q", hdr.Get("Cache-Control"))
			}
			if !strings.Contains(string(resp), tc.want) {
				t.Fatalf("body %s, want %q", resp, tc.want)
			}
		})
	}
	if cart.callCount("GET /cart") != 0 {
		t.Fatalf("invalid requests reached cart")
	}
}

func TestCheckoutOmiseRequiresConfiguration(t *testing.T) {
	cases := []struct {
		name   string
		mutate func(map[string]any)
	}{
		{
			name: "card",
			mutate: func(m map[string]any) {
				m["payment_method"] = "omise"
				m["omise_token"] = "tokn_abc123"
			},
		},
		{
			name: "promptpay",
			mutate: func(m map[string]any) {
				m["payment_method"] = "omise_promptpay"
			},
		},
		{
			name: "truemoney",
			mutate: func(m map[string]any) {
				m["payment_method"] = "omise_truemoney"
				m["truemoney_phone"] = "0812345678"
			},
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			cart := &checkoutFakeCarter{}
			srv := checkoutNewServer(t, cart, nil)
			code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, tc.mutate))
			if code != http.StatusServiceUnavailable {
				t.Fatalf("status %d, want 503: %s", code, resp)
			}
			var e struct {
				Error string `json:"error"`
			}
			if err := json.Unmarshal(resp, &e); err != nil {
				t.Fatal(err)
			}
			if e.Error != "payment_unavailable" {
				t.Fatalf("error %q body %s", e.Error, resp)
			}
			if cart.callCount("GET /cart") != 0 || cart.callCount("POST /checkout") != 0 {
				t.Fatal("unconfigured Omise request reached WooCommerce")
			}
		})
	}
}

func TestCheckoutRedirectURL(t *testing.T) {
	cases := []struct {
		name     string
		redirect string
		want     string
	}{
		{"untrusted http host", "http://evil.example/steal", ""},
		{"http same host", "http://woo.example/order-received", "http://woo.example/order-received"},
		{"omise https", "https://pay.omise.co/authorize", "https://pay.omise.co/authorize"},
		{"relative", "/order-received", ""},
		{"non http scheme", "javascript:alert(1)", ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			upstreamBody, err := json.Marshal(map[string]any{
				"order_id":       42,
				"order_number":   "42",
				"status":         "processing",
				"payment_method": "omise",
				"order_key":      "wc_order_42",
				"payment_result": map[string]any{
					"payment_status": "pending",
					"redirect_url":   tc.redirect,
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
			code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, nil))
			if code != http.StatusOK {
				t.Fatalf("status %d, want 200", code)
			}
			var out checkoutOrderResponse
			if err := json.Unmarshal(resp, &out); err != nil {
				t.Fatal(err)
			}
			if out.PaymentResult.RedirectURL != tc.want {
				t.Fatalf("redirect_url %q, want %q", out.PaymentResult.RedirectURL, tc.want)
			}
			if out.PaymentResult.PaymentStatus != "pending" {
				t.Fatalf("payment_status %q", out.PaymentResult.PaymentStatus)
			}
			var fields map[string]json.RawMessage
			if err := json.Unmarshal(resp, &fields); err != nil {
				t.Fatal(err)
			}
			if _, ok := fields["redirect_url"]; ok {
				t.Fatal("top-level redirect_url")
			}
		})
	}
}

func TestCheckoutSafeRedirectURL(t *testing.T) {
	cases := []struct {
		name string
		raw  string
		base string
		want string
	}{
		{"https any host", "https://pay.omise.co/authorize", "", "https://pay.omise.co/authorize"},
		{"http same host", "http://woo.example/order-received", "http://woo.example/shop", "http://woo.example/order-received"},
		{"http same host and port", "http://woo.example:8080/order", "http://woo.example:8080", "http://woo.example:8080/order"},
		{"http other host", "http://evil.example/order", "http://woo.example", ""},
		{"http no base", "http://woo.example/order", "", ""},
		{"relative", "/order", "http://woo.example", ""},
		{"ftp", "ftp://woo.example/order", "http://woo.example", ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := checkoutSafeRedirectURL(tc.raw, tc.base); got != tc.want {
				t.Fatalf("redirect_url %q, want %q", got, tc.want)
			}
		})
	}
}

func TestCheckoutPaymentFailure(t *testing.T) {
	cases := []struct {
		name       string
		body       string
		wantStatus int
		wantError  string
		notWant    string
	}{
		{
			"store api payment code",
			`{"code":"woocommerce_rest_checkout_payment_error","message":"secret"}`,
			http.StatusPaymentRequired,
			"payment_failed",
			"secret",
		},
		{
			"checkout payment failure code",
			`{"code":"woocommerce_rest_checkout_payment_failed"}`,
			http.StatusPaymentRequired,
			"payment_failed",
			"",
		},
		{
			"other upstream error",
			`{"code":"unknown","message":"secret"}`,
			http.StatusBadGateway,
			"upstream failure",
			"secret",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
				"GET /cart":      {Status: http.StatusOK, Body: []byte(`{"items":[{"quantity":1,"categories":[],"totals":{"line_total":"1000"}}],"totals":{"currency_minor_unit":2}}`)},
				"POST /checkout": {Status: http.StatusBadRequest, Body: []byte(tc.body)},
			}}
			srv := checkoutNewServer(t, cart, nil)
			code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, nil))
			if code != tc.wantStatus {
				t.Fatalf("status %d, want %d", code, tc.wantStatus)
			}
			if !strings.Contains(string(resp), tc.wantError) {
				t.Fatalf("body %s, want %q", resp, tc.wantError)
			}
			if tc.notWant != "" && strings.Contains(string(resp), tc.notWant) {
				t.Fatalf("upstream detail leaked: %s", resp)
			}
		})
	}
}

func TestCheckoutMissingToken(t *testing.T) {
	cart := &checkoutFakeCarter{}
	srv := checkoutNewServer(t, cart, nil)
	code, resp, hdr := checkoutDo(t, srv, "", checkoutJSON(t, nil))
	if code != http.StatusBadRequest || !strings.Contains(string(resp), "invalid cart token") {
		t.Fatalf("status %d body %s", code, resp)
	}
	if hdr.Get("Cache-Control") != "no-store" {
		t.Errorf("cache-control %q", hdr.Get("Cache-Control"))
	}
	if cart.callCount("GET /cart") != 0 {
		t.Fatal("missing token reached cart")
	}
}

func TestCheckoutEmptyCart(t *testing.T) {
	cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart": {Status: http.StatusOK, Body: []byte(`{"items":[],"totals":{"currency_minor_unit":2}}`)},
	}}
	srv := checkoutNewServer(t, cart, nil)
	code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, nil))
	if code != http.StatusBadRequest || !strings.Contains(string(resp), "empty cart") {
		t.Fatalf("status %d body %s", code, resp)
	}
	if cart.callCount("POST /checkout") != 0 {
		t.Fatal("empty cart was forwarded")
	}
}

func TestCheckoutRedeemBelowThreshold(t *testing.T) {
	cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart": {Status: http.StatusOK, Body: []byte(`{"items":[{"quantity":1,"categories":[],"totals":{"line_total":"300000"}},{"quantity":1,"categories":[{"slug":"redeem"}],"totals":{"line_total":"0"}}],"totals":{"currency_minor_unit":2}}`)},
	}}
	fetcher := &checkoutFakeFetcher{bodies: map[string][]byte{
		"/products/categories": []byte(`[{"id":5,"slug":"redeem"}]`),
		"/products":            []byte(`[{"id":123}]`),
		SettingsPath:           []byte(`{"redeemMinAmount":5000}`),
	}}
	srv := checkoutNewServer(t, cart, fetcher)
	code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, nil))
	if code != http.StatusUnprocessableEntity || !strings.Contains(string(resp), "redeem_threshold_not_met") {
		t.Fatalf("status %d body %s", code, resp)
	}
	if cart.callCount("POST /checkout") != 0 {
		t.Fatal("below-threshold redeem was forwarded")
	}
}

func TestCheckoutRedeemOKForwarded(t *testing.T) {
	cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart":      {Status: http.StatusOK, Body: []byte(`{"items":[{"quantity":1,"categories":[],"totals":{"line_total":"250000"}},{"quantity":1,"categories":[{"slug":"redeem"}],"totals":{"line_total":"0"}}],"totals":{"currency_minor_unit":2}}`)},
		"POST /checkout": {Status: http.StatusOK, Body: []byte(`{"order_id":7,"order_number":"7","status":"processing","payment_method":"cod","order_key":"wc_order_7","payment_result":{"payment_status":"pending","redirect_url":"https://example.test/pay"}}`), Token: "newtoken"},
	}}
	fetcher := &checkoutFakeFetcher{bodies: map[string][]byte{
		"/products/categories": []byte(`[{"id":5,"slug":"redeem"}]`),
		"/products":            []byte(`[{"id":123}]`),
		SettingsPath:           []byte(`{"redeemMinAmount":2000}`),
	}}
	srv := checkoutNewServer(t, cart, fetcher)
	code, resp, hdr := checkoutDo(t, srv, "token", checkoutJSON(t, nil))
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	if hdr.Get("Cart-Token") != "newtoken" {
		t.Fatalf("cart token %q", hdr.Get("Cart-Token"))
	}
	var sent struct {
		BillingAddress struct {
			FirstName string `json:"first_name"`
			Country   string `json:"country"`
			Email     string `json:"email"`
			Phone     string `json:"phone"`
		} `json:"billing_address"`
		ShippingAddress struct {
			Country string `json:"country"`
			Email   string `json:"email"`
			Phone   string `json:"phone"`
		} `json:"shipping_address"`
		PaymentMethod string `json:"payment_method"`
		CustomerNote  string `json:"customer_note"`
		CreateAccount bool   `json:"create_account"`
	}
	if err := json.Unmarshal(cart.forwardedBody(t), &sent); err != nil {
		t.Fatal(err)
	}
	if sent.BillingAddress.Country != "TH" {
		t.Fatalf("billing country %q", sent.BillingAddress.Country)
	}
	if sent.ShippingAddress.Country != "TH" {
		t.Fatalf("shipping country %q", sent.ShippingAddress.Country)
	}
	if sent.BillingAddress.Email != "buyer@example.com" {
		t.Fatalf("billing email %q", sent.BillingAddress.Email)
	}
	if sent.ShippingAddress.Email != "" {
		t.Fatalf("shipping email %q", sent.ShippingAddress.Email)
	}
	if sent.BillingAddress.Phone != "081-234-5678" || sent.ShippingAddress.Phone != "081-234-5678" {
		t.Fatalf("phone %q %q", sent.BillingAddress.Phone, sent.ShippingAddress.Phone)
	}
	if sent.PaymentMethod != "cod" {
		t.Fatalf("payment method %q", sent.PaymentMethod)
	}
	if sent.CreateAccount {
		t.Fatal("create_account should be false")
	}
}

func TestCheckoutBillingAddressForwarded(t *testing.T) {
	cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart":      {Status: http.StatusOK, Body: []byte(`{"items":[{"quantity":1,"categories":[],"totals":{"line_total":"1000"}}],"totals":{"currency_minor_unit":2}}`)},
		"POST /checkout": {Status: http.StatusOK, Body: []byte(`{"order_id":7,"order_number":"7","status":"processing","payment_method":"cod","order_key":"wc_order_7","payment_result":{"payment_status":"pending","redirect_url":"https://example.test/pay"}}`)},
	}}
	srv := checkoutNewServer(t, cart, nil)
	body := checkoutJSON(t, func(m map[string]any) {
		m["billing"] = map[string]any{
			"first_name": "Billing",
			"last_name":  "Person",
			"phone":      "089-111-2222",
			"address_1":  "2 Billing Rd",
			"address_2":  "Suite 3",
			"city":       "Chiang Mai",
			"state":      "TH-50",
			"postcode":   "50000",
		}
	})
	code, resp, _ := checkoutDo(t, srv, "token", body)
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	var sent checkoutForwardRequest
	if err := json.Unmarshal(cart.forwardedBody(t), &sent); err != nil {
		t.Fatal(err)
	}
	if sent.BillingAddress.FirstName != "Billing" ||
		sent.BillingAddress.LastName != "Person" ||
		sent.BillingAddress.Phone != "089-111-2222" ||
		sent.BillingAddress.Address1 != "2 Billing Rd" ||
		sent.BillingAddress.Address2 != "Suite 3" ||
		sent.BillingAddress.City != "Chiang Mai" ||
		sent.BillingAddress.State != "TH-50" ||
		sent.BillingAddress.Postcode != "50000" {
		t.Fatalf("billing address %+v", sent.BillingAddress)
	}
	if sent.BillingAddress.Country != "TH" || sent.BillingAddress.Email != "buyer@example.com" {
		t.Fatalf("billing country/email %+v", sent.BillingAddress)
	}
	if sent.ShippingAddress.FirstName != "Somchai" ||
		sent.ShippingAddress.LastName != "Dee" ||
		sent.ShippingAddress.Phone != "081-234-5678" ||
		sent.ShippingAddress.Address1 != "1 Main Rd" ||
		sent.ShippingAddress.City != "Bangkok" ||
		sent.ShippingAddress.State != "TH-10" ||
		sent.ShippingAddress.Postcode != "10110" {
		t.Fatalf("shipping address %+v", sent.ShippingAddress)
	}
	if sent.ShippingAddress.Email != "" {
		t.Fatalf("shipping email %q", sent.ShippingAddress.Email)
	}
}

func TestCheckoutBillingInvalid(t *testing.T) {
	cart := &checkoutFakeCarter{}
	srv := checkoutNewServer(t, cart, nil)
	body := checkoutJSON(t, func(m map[string]any) {
		m["billing"] = map[string]any{
			"first_name": "Billing",
			"last_name":  "Person",
			"phone":      "089-111-2222",
			"address_1":  "",
			"address_2":  "Suite 3",
			"city":       "Chiang Mai",
			"state":      "TH-50",
			"postcode":   "50000",
		}
	})
	code, resp, _ := checkoutDo(t, srv, "token", body)
	if code != http.StatusBadRequest {
		t.Fatalf("status %d, want 400: %s", code, resp)
	}
	if !strings.Contains(string(resp), "invalid billing") {
		t.Fatalf("body %s, want invalid billing", resp)
	}
	if cart.callCount("GET /cart") != 0 {
		t.Fatal("invalid billing reached cart")
	}
}

func TestCheckoutRedeemByIDBelowThreshold(t *testing.T) {
	cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart": {Status: http.StatusOK, Body: []byte(`{"items":[{"id":1,"quantity":1,"categories":[],"totals":{"line_total":"300000"}},{"id":123,"quantity":1,"categories":[],"totals":{"line_total":"0"}}],"totals":{"currency_minor_unit":2}}`)},
	}}
	fetcher := &checkoutFakeFetcher{bodies: map[string][]byte{
		"/products/categories": []byte(`[{"id":5,"slug":"redeem"}]`),
		"/products":            []byte(`[{"id":123}]`),
		SettingsPath:           []byte(`{"redeemMinAmount":5000}`),
	}}
	srv := checkoutNewServer(t, cart, fetcher)
	code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, nil))
	if code != http.StatusUnprocessableEntity || !strings.Contains(string(resp), "redeem_threshold_not_met") {
		t.Fatalf("status %d body %s", code, resp)
	}
	if cart.callCount("POST /checkout") != 0 {
		t.Fatal("below-threshold redeem was forwarded")
	}
}

func TestCheckoutRedeemLookupFail(t *testing.T) {
	cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart": {Status: http.StatusOK, Body: []byte(`{"items":[{"id":1,"quantity":1,"categories":[],"totals":{"line_total":"300000"}}],"totals":{"currency_minor_unit":2}}`)},
	}}
	fetcher := &checkoutFakeFetcher{
		bodies: map[string][]byte{
			"/products/categories": []byte(`[{"id":5,"slug":"redeem"}]`),
		},
		errs: map[string]error{
			"/products": fmt.Errorf("boom"),
		},
	}
	srv := checkoutNewServer(t, cart, fetcher)
	code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, nil))
	if code != http.StatusBadGateway || !strings.Contains(string(resp), "upstream failure") {
		t.Fatalf("status %d body %s", code, resp)
	}
	if cart.callCount("POST /checkout") != 0 {
		t.Fatal("lookup failure was forwarded")
	}
}

func TestCheckoutSuccessSubset(t *testing.T) {
	cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart":      {Status: http.StatusOK, Body: []byte(`{"items":[{"quantity":1,"categories":[],"totals":{"line_total":"1000"}}],"totals":{"currency_minor_unit":2}}`)},
		"POST /checkout": {Status: http.StatusOK, Body: []byte(`{"order_id":42,"order_number":"42","status":"processing","payment_method":"cod","order_key":"wc_order_42","payment_result":{"payment_status":"pending","redirect_url":"https://pay.example","extra":"leak"},"billing_address":{"email":"secret"},"leak":"secret"}`), Token: "tok"},
	}}
	srv := checkoutNewServer(t, cart, nil)
	code, resp, hdr := checkoutDo(t, srv, "token", checkoutJSON(t, nil))
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	if hdr.Get("Cart-Token") != "tok" {
		t.Fatalf("cart token %q", hdr.Get("Cart-Token"))
	}
	if hdr.Get("Cache-Control") != "no-store" {
		t.Errorf("cache-control %q", hdr.Get("Cache-Control"))
	}
	var got map[string]json.RawMessage
	if err := json.Unmarshal(resp, &got); err != nil {
		t.Fatal(err)
	}
	allowed := map[string]bool{
		"order_id": true, "order_number": true, "status": true, "payment_method": true,
		"order_key": true, "payment_result": true,
	}
	for k := range got {
		if !allowed[k] {
			t.Fatalf("leaked field %q in %s", k, resp)
		}
	}
	var pr map[string]json.RawMessage
	if err := json.Unmarshal(got["payment_result"], &pr); err != nil {
		t.Fatal(err)
	}
	allowedPR := map[string]bool{"payment_status": true, "redirect_url": true}
	for k := range pr {
		if !allowedPR[k] {
			t.Fatalf("leaked payment_result field %q in %s", k, resp)
		}
	}
	if string(got["order_id"]) != "42" {
		t.Fatalf("order_id %s", got["order_id"])
	}
	if string(got["order_number"]) != `"42"` {
		t.Fatalf("order_number %s", got["order_number"])
	}
}

func TestCheckoutAllowedErrorPassthrough(t *testing.T) {
	codes := []string{
		"woocommerce_rest_checkout_missing_payment_method",
		"woocommerce_rest_cart_invalid_key",
	}
	for _, code := range codes {
		t.Run(code, func(t *testing.T) {
			cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
				"GET /cart":      {Status: http.StatusOK, Body: []byte(`{"items":[{"quantity":1,"categories":[],"totals":{"line_total":"1000"}}],"totals":{"currency_minor_unit":2}}`)},
				"POST /checkout": {Status: http.StatusBadRequest, Body: []byte(`{"code":"` + code + `","message":"leak"}`)},
			}}
			srv := checkoutNewServer(t, cart, nil)
			status, resp, hdr := checkoutDo(t, srv, "token", checkoutJSON(t, nil))
			if status != http.StatusBadRequest {
				t.Fatalf("status %d body %s", status, resp)
			}
			if hdr.Get("Cache-Control") != "no-store" {
				t.Errorf("cache-control %q", hdr.Get("Cache-Control"))
			}
			var e struct {
				Error string `json:"error"`
			}
			if err := json.Unmarshal(resp, &e); err != nil {
				t.Fatal(err)
			}
			if e.Error != code {
				t.Fatalf("error %q body %s", e.Error, resp)
			}
			if strings.Contains(string(resp), "leak") {
				t.Fatalf("upstream message leaked: %s", resp)
			}
		})
	}
}
