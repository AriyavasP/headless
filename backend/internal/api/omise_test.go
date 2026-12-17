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
	"strings"
	"testing"
	"time"

	"headless/backend/internal/omise"
	"headless/backend/internal/woo"
	"headless/backend/internal/wporder"
)

const (
	p2cOrderKey = "wc_order_abc123"
	p2cCartBody = `{"items":[{"id":1,"quantity":1,"categories":[],"totals":{"line_total":"5000"}}],"totals":{"currency_minor_unit":2}}`
)

type p2cRecordingOmise struct {
	*omise.Mock
	requests []omise.ChargeRequest
}

func (r *p2cRecordingOmise) CreateCharge(ctx context.Context, req omise.ChargeRequest) (omise.Charge, error) {
	r.requests = append(r.requests, req)
	return r.Mock.CreateCharge(ctx, req)
}

type p2cStubOmise struct {
	create func(context.Context, omise.ChargeRequest) (omise.Charge, error)
	get    func(context.Context, string) (omise.Charge, error)
}

func (s *p2cStubOmise) CreateCharge(ctx context.Context, req omise.ChargeRequest) (omise.Charge, error) {
	if s.create != nil {
		return s.create(ctx, req)
	}
	return omise.Charge{}, omise.ErrUnavailable
}

func (s *p2cStubOmise) GetCharge(ctx context.Context, id string) (omise.Charge, error) {
	if s.get != nil {
		return s.get(ctx, id)
	}
	return omise.Charge{}, omise.ErrNotFound
}

func p2cStoreOrder(id int, number, key string) []byte {
	body, _ := json.Marshal(map[string]any{
		"order_id":       id,
		"order_number":   number,
		"status":         "pending",
		"payment_method": "rea_omise",
		"order_key":      key,
		"payment_result": map[string]any{
			"payment_status": "pending",
			"redirect_url":   "",
		},
	})
	return body
}

func p2cCheckoutCart(id int, number, key string) *checkoutFakeCarter {
	return &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart":      {Status: http.StatusOK, Body: []byte(p2cCartBody)},
		"POST /checkout": {Status: http.StatusOK, Body: p2cStoreOrder(id, number, key), Token: "next-cart"},
	}}
}

func p2cServer(t *testing.T, cart Carter, client omise.Client, orders wporder.Client, apiKey string) *httptest.Server {
	t.Helper()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	s := New(nil, apiKey, log).WithCart(cart).WithWooBaseURL("https://woo.example")
	s.WithOmise(OmiseDeps{
		Client:     client,
		Orders:     orders,
		ReturnBase: "https://shop.example",
		Log:        log,
	})
	srv := httptest.NewServer(s.Routes())
	t.Cleanup(srv.Close)
	return srv
}

func p2cPost(t *testing.T, url string, body []byte, apiKey string) (int, []byte) {
	t.Helper()
	req, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	if apiKey != "" {
		req.Header.Set("Authorization", "Bearer "+apiKey)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, data
}

func p2cAddOrder(orders *wporder.Mock, status string, total int, chargeID string, paymentMethod ...string) {
	order := wporder.Order{
		ID:         42,
		Number:     "1042",
		Status:     status,
		Currency:   "THB",
		TotalMinor: total,
		ChargeID:   chargeID,
		Detail: wporder.OrderDetail{
			Date: "2026-01-02T03:04:05+00:00",
			Items: []wporder.OrderItem{
				{
					Name:       "PromptPay product",
					Quantity:   2,
					TotalMinor: total - 100,
					Image:      "https://woo.example/product.jpg",
				},
			},
			SubtotalMinor: total - 100,
			ShippingMinor: 100,
			ShippingTitle: "Flat rate",
			Billing: wporder.OrderParty{
				Name:  "Test Buyer",
				Lines: []string{"1 Test Road", "Bangkok", "10110"},
				Phone: "0812345678",
				Email: "buyer@example.com",
			},
			Shipping: wporder.OrderParty{
				Name:  "Test Buyer",
				Lines: []string{"1 Test Road", "Bangkok", "10110"},
				Phone: "0812345678",
				Email: "buyer@example.com",
			},
		},
	}
	if len(paymentMethod) > 0 {
		order.PaymentMethod = paymentMethod[0]
	}
	orders.Add(order, p2cOrderKey)
}

func p2cCreateCharge(t *testing.T, client *omise.Mock, amount int, card, source string) omise.Charge {
	t.Helper()
	req := omise.ChargeRequest{
		Amount:      amount,
		Currency:    "thb",
		Description: "Order #1042",
		Metadata: map[string]string{
			"order_id":  "42",
			"order_key": p2cOrderKey,
		},
	}
	if card != "" {
		req.Card = card
	} else {
		req.SourceType = source
	}
	charge, err := client.CreateCharge(context.Background(), req)
	if err != nil {
		t.Fatal(err)
	}
	return charge
}

func TestP2cOmiseCheckoutCardSuccess(t *testing.T) {
	om := &p2cRecordingOmise{Mock: omise.NewMock()}
	orders := wporder.NewMock()
	p2cAddOrder(orders, "pending", 12345, "")
	cart := p2cCheckoutCart(42, "1042", p2cOrderKey)
	srv := p2cServer(t, cart, om, orders, "")

	code, resp, hdr := checkoutDo(t, srv, "token", checkoutJSON(t, func(m map[string]any) {
		m["payment_method"] = "omise"
		m["omise_token"] = "tokn_test_success1234"
	}))
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	if hdr.Get("Cart-Token") != "next-cart" {
		t.Fatalf("cart token %q", hdr.Get("Cart-Token"))
	}
	var out checkoutOrderResponse
	if err := json.Unmarshal(resp, &out); err != nil {
		t.Fatal(err)
	}
	if out.OrderID != 42 || out.OrderKey != p2cOrderKey {
		t.Fatalf("order identity %d %q", out.OrderID, out.OrderKey)
	}
	if out.OrderNumber == nil || *out.OrderNumber != "1042" {
		t.Fatalf("order_number %v", out.OrderNumber)
	}
	if out.Status != "processing" {
		t.Fatalf("status %q", out.Status)
	}
	if out.PaymentMethod != "omise" {
		t.Fatalf("payment_method %q", out.PaymentMethod)
	}
	if out.PaymentResult.PaymentStatus != "success" {
		t.Fatalf("payment_status %q", out.PaymentResult.PaymentStatus)
	}
	if out.PaymentResult.RedirectURL != "" || out.PaymentResult.QRURL != "" {
		t.Fatalf("unexpected payment URLs %+v", out.PaymentResult)
	}
	if len(om.requests) != 1 {
		t.Fatalf("charge requests %d", len(om.requests))
	}
	req := om.requests[0]
	if req.Amount != 12345 || req.Currency != "thb" {
		t.Fatalf("amount/currency %d %q", req.Amount, req.Currency)
	}
	if req.Description != "Order #1042" {
		t.Fatalf("description %q", req.Description)
	}
	if req.Card != "tokn_test_success1234" || req.SourceType != "" {
		t.Fatalf("card/source %q %q", req.Card, req.SourceType)
	}
	if !strings.HasPrefix(req.IdempotencyKey, "rea-42-") || len(req.IdempotencyKey) != len("rea-42-")+12 {
		t.Fatalf("idempotency key %q", req.IdempotencyKey)
	}
	if req.ReturnURI != "https://shop.example/checkout/return/?order=42&key=wc_order_abc123&pm=omise" {
		t.Fatalf("return URI %q", req.ReturnURI)
	}
	if req.Metadata["order_id"] != "42" || req.Metadata["order_key"] != p2cOrderKey {
		t.Fatalf("metadata %#v", req.Metadata)
	}
	var forwarded map[string]json.RawMessage
	if err := json.Unmarshal(cart.forwardedBody(t), &forwarded); err != nil {
		t.Fatal(err)
	}
	if string(forwarded["payment_method"]) != `"rea_omise"` {
		t.Fatalf("forwarded payment_method %s", forwarded["payment_method"])
	}
	if _, ok := forwarded["payment_data"]; ok {
		t.Fatal("forwarded payment_data")
	}
	if _, ok := forwarded["omise_token"]; ok {
		t.Fatal("forwarded omise_token")
	}
	if _, ok := forwarded["bank"]; ok {
		t.Fatal("forwarded bank")
	}
	order, err := orders.Order(context.Background(), 42, p2cOrderKey)
	if err != nil {
		t.Fatal(err)
	}
	if order.Status != "processing" || order.ChargeID == "" {
		t.Fatalf("order after payment %+v", order)
	}
}

func TestP2cOmiseCheckoutDeclined(t *testing.T) {
	om := omise.NewMock()
	orders := wporder.NewMock()
	p2cAddOrder(orders, "pending", 5000, "")
	cart := p2cCheckoutCart(42, "1042", p2cOrderKey)
	srv := p2cServer(t, cart, om, orders, "")

	code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, func(m map[string]any) {
		m["payment_method"] = "omise"
		m["omise_token"] = "tokn_test_fail12345"
	}))
	if code != http.StatusPaymentRequired {
		t.Fatalf("status %d body %s", code, resp)
	}
	var e struct {
		Error string `json:"error"`
	}
	if err := json.Unmarshal(resp, &e); err != nil {
		t.Fatal(err)
	}
	if e.Error != "payment_failed" {
		t.Fatalf("error %q body %s", e.Error, resp)
	}
	if strings.Contains(string(resp), "insufficient_fund") {
		t.Fatalf("failure detail leaked: %s", resp)
	}
	order, err := orders.Order(context.Background(), 42, p2cOrderKey)
	if err != nil {
		t.Fatal(err)
	}
	if order.Status != "failed" {
		t.Fatalf("order status %q", order.Status)
	}
}

func TestP2cOmiseCheckoutPendingMethods(t *testing.T) {
	cases := []struct {
		name       string
		method     string
		token      string
		phone      string
		wantSource string
		wantURL    string
		wantQR     string
	}{
		{
			name:    "card 3ds",
			method:  "omise",
			token:   "tokn_test_3ds123456",
			wantURL: "https://example.test/authorize/",
		},
		{
			name:       "promptpay",
			method:     "omise_promptpay",
			wantSource: "promptpay",
			wantQR:     "https://example.test/qr/",
		},
		{
			name:       "truemoney",
			method:     "omise_truemoney",
			phone:      "0812345678",
			wantSource: "truemoney",
			wantURL:    "https://example.test/authorize/",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			om := &p2cRecordingOmise{Mock: omise.NewMock()}
			orders := wporder.NewMock()
			p2cAddOrder(orders, "pending", 5000, "")
			cart := p2cCheckoutCart(42, "1042", p2cOrderKey)
			srv := p2cServer(t, cart, om, orders, "")

			code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, func(m map[string]any) {
				m["payment_method"] = tc.method
				if tc.token != "" {
					m["omise_token"] = tc.token
				}
				if tc.phone != "" {
					m["truemoney_phone"] = tc.phone
				}
			}))
			if code != http.StatusOK {
				t.Fatalf("status %d body %s", code, resp)
			}
			var out checkoutOrderResponse
			if err := json.Unmarshal(resp, &out); err != nil {
				t.Fatal(err)
			}
			if out.Status != "pending" || out.PaymentResult.PaymentStatus != "pending" {
				t.Fatalf("status %q payment_status %q", out.Status, out.PaymentResult.PaymentStatus)
			}
			if tc.wantURL == "" {
				if out.PaymentResult.RedirectURL != "" {
					t.Fatalf("redirect_url %q", out.PaymentResult.RedirectURL)
				}
			} else if !strings.HasPrefix(out.PaymentResult.RedirectURL, tc.wantURL) {
				t.Fatalf("redirect_url %q", out.PaymentResult.RedirectURL)
			}
			if tc.wantQR == "" {
				if out.PaymentResult.QRURL != "" {
					t.Fatalf("qr_url %q", out.PaymentResult.QRURL)
				}
			} else if !strings.HasPrefix(out.PaymentResult.QRURL, tc.wantQR) {
				t.Fatalf("qr_url %q", out.PaymentResult.QRURL)
			}
			if len(om.requests) != 1 {
				t.Fatalf("charge requests %d", len(om.requests))
			}
			req := om.requests[0]
			if req.SourceType != tc.wantSource {
				t.Fatalf("source type %q, want %q", req.SourceType, tc.wantSource)
			}
			if req.SourcePhone != tc.phone {
				t.Fatalf("source phone %q, want %q", req.SourcePhone, tc.phone)
			}
			if req.Card != tc.token {
				t.Fatalf("card %q, want %q", req.Card, tc.token)
			}
			order, err := orders.Order(context.Background(), 42, p2cOrderKey)
			if err != nil {
				t.Fatal(err)
			}
			if order.Status != "pending" {
				t.Fatalf("order status %q", order.Status)
			}
		})
	}
}

func TestP2cOmiseCheckoutNotConfigured(t *testing.T) {
	cart := &checkoutFakeCarter{}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	s := New(nil, "", log).WithCart(cart).WithWooBaseURL("https://woo.example")
	srv := httptest.NewServer(s.Routes())
	t.Cleanup(srv.Close)

	code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, func(m map[string]any) {
		m["payment_method"] = "omise"
		m["omise_token"] = "tokn_test_success1234"
	}))
	if code != http.StatusServiceUnavailable {
		t.Fatalf("status %d body %s", code, resp)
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
}

func TestP2cOmiseCheckoutCreateErrors(t *testing.T) {
	cases := []struct {
		name       string
		err        error
		wantStatus int
		wantOrder  string
		wantError  string
	}{
		{
			name:       "rejected",
			err:        fmt.Errorf("wrapped: %w", omise.ErrRejected),
			wantStatus: http.StatusPaymentRequired,
			wantOrder:  "failed",
			wantError:  "payment_failed",
		},
		{
			name:       "unavailable",
			err:        fmt.Errorf("wrapped: %w", omise.ErrUnavailable),
			wantStatus: http.StatusBadGateway,
			wantOrder:  "pending",
			wantError:  "upstream failure",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			client := &p2cStubOmise{
				create: func(context.Context, omise.ChargeRequest) (omise.Charge, error) {
					return omise.Charge{}, tc.err
				},
			}
			orders := wporder.NewMock()
			p2cAddOrder(orders, "pending", 5000, "")
			cart := p2cCheckoutCart(42, "1042", p2cOrderKey)
			srv := p2cServer(t, cart, client, orders, "")

			code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, func(m map[string]any) {
				m["payment_method"] = "omise"
				m["omise_token"] = "tokn_test_success1234"
			}))
			if code != tc.wantStatus {
				t.Fatalf("status %d, want %d: %s", code, tc.wantStatus, resp)
			}
			if !strings.Contains(string(resp), tc.wantError) {
				t.Fatalf("body %s, want %q", resp, tc.wantError)
			}
			order, err := orders.Order(context.Background(), 42, p2cOrderKey)
			if err != nil {
				t.Fatal(err)
			}
			if order.Status != tc.wantOrder {
				t.Fatalf("order status %q, want %q", order.Status, tc.wantOrder)
			}
		})
	}
}

func TestP2cOmiseCheckoutInvalidOrderState(t *testing.T) {
	om := &p2cRecordingOmise{Mock: omise.NewMock()}
	orders := wporder.NewMock()
	p2cAddOrder(orders, "processing", 5000, "")
	cart := p2cCheckoutCart(42, "1042", p2cOrderKey)
	srv := p2cServer(t, cart, om, orders, "")

	code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, func(m map[string]any) {
		m["payment_method"] = "omise"
		m["omise_token"] = "tokn_test_success1234"
	}))
	if code != http.StatusConflict || !strings.Contains(string(resp), "invalid order state") {
		t.Fatalf("status %d body %s", code, resp)
	}
	if len(om.requests) != 0 {
		t.Fatal("charge created for non-pending order")
	}
}

func TestP2cOmiseCheckoutIdempotencyKeyIncludesToken(t *testing.T) {
	om := &p2cRecordingOmise{Mock: omise.NewMock()}
	orders := wporder.NewMock()
	p2cAddOrder(orders, "pending", 5000, "")
	cart := p2cCheckoutCart(42, "1042", p2cOrderKey)
	srv := p2cServer(t, cart, om, orders, "")

	tokens := []string{"tokn_test_3ds11111111", "tokn_test_3ds22222222"}
	for _, token := range tokens {
		code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, func(m map[string]any) {
			m["payment_method"] = "omise"
			m["omise_token"] = token
		}))
		if code != http.StatusOK {
			t.Fatalf("status %d body %s", code, resp)
		}
	}
	if len(om.requests) != 2 {
		t.Fatalf("charge requests %d", len(om.requests))
	}
	first := om.requests[0].IdempotencyKey
	second := om.requests[1].IdempotencyKey
	if first == second {
		t.Fatalf("idempotency keys equal: %q", first)
	}
	if !strings.HasPrefix(first, "rea-42-") || !strings.HasPrefix(second, "rea-42-") {
		t.Fatalf("idempotency keys %q %q", first, second)
	}
}

func TestP2cOmiseConfirmTransitions(t *testing.T) {
	cases := []struct {
		name       string
		setStatus  string
		wantStatus string
		wantOrder  string
	}{
		{name: "paid", setStatus: "successful", wantStatus: "paid", wantOrder: "processing"},
		{name: "failed", setStatus: "failed", wantStatus: "failed", wantOrder: "failed"},
		{name: "pending", wantStatus: "pending", wantOrder: "pending"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			om := omise.NewMock()
			charge := p2cCreateCharge(t, om, 5000, "tokn_test_3ds123456", "")
			if tc.setStatus != "" {
				om.SetStatus(charge.ID, tc.setStatus)
			}
			orders := wporder.NewMock()
			p2cAddOrder(orders, "pending", 5000, charge.ID)
			srv := p2cServer(t, nil, om, orders, "")

			code, resp := p2cPost(t, srv.URL+"/api/omise/confirm", []byte(`{"order":42,"key":"wc_order_abc123"}`), "")
			if code != http.StatusOK {
				t.Fatalf("status %d body %s", code, resp)
			}
			var out struct {
				Status      string `json:"status"`
				OrderNumber string `json:"order_number"`
			}
			if err := json.Unmarshal(resp, &out); err != nil {
				t.Fatal(err)
			}
			if out.Status != tc.wantStatus || out.OrderNumber != "1042" {
				t.Fatalf("response %+v", out)
			}
			order, err := orders.Order(context.Background(), 42, p2cOrderKey)
			if err != nil {
				t.Fatal(err)
			}
			if order.Status != tc.wantOrder {
				t.Fatalf("order status %q, want %q", order.Status, tc.wantOrder)
			}
		})
	}
}

func TestP2cOmiseConfirmPendingPromptPayQR(t *testing.T) {
	om := omise.NewMock()
	charge := p2cCreateCharge(t, om, 5000, "", "promptpay")
	orders := wporder.NewMock()
	p2cAddOrder(orders, "pending", 5000, charge.ID)
	srv := p2cServer(t, nil, om, orders, "")

	code, resp := p2cPost(t, srv.URL+"/api/omise/confirm", []byte(`{"order":42,"key":"wc_order_abc123"}`), "")
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	var pending map[string]any
	if err := json.Unmarshal(resp, &pending); err != nil {
		t.Fatal(err)
	}
	if pending["status"] != "pending" {
		t.Fatalf("status %v", pending["status"])
	}
	qr, ok := pending["qr_url"].(string)
	if !ok || !strings.HasPrefix(qr, "https://example.test/qr/") {
		t.Fatalf("qr_url %v", pending["qr_url"])
	}
	total, ok := pending["total_minor"].(float64)
	if !ok || total != 5000 {
		t.Fatalf("total_minor %v", pending["total_minor"])
	}
	expiresAt, ok := pending["expires_at"].(string)
	if !ok || expiresAt == "" {
		t.Fatalf("expires_at %v", pending["expires_at"])
	}
	if expiresAt != charge.ExpiresAt {
		t.Fatalf("expires_at %q, want %q", expiresAt, charge.ExpiresAt)
	}
	expires, err := time.Parse(time.RFC3339, expiresAt)
	if err != nil {
		t.Fatalf("expires_at %q: %v", expiresAt, err)
	}
	if !expires.After(time.Now()) {
		t.Fatalf("expires_at %q is not in the future", expiresAt)
	}

	orderWire, ok := pending["order"].(map[string]any)
	if !ok {
		t.Fatalf("order missing: %v", pending["order"])
	}
	items, ok := orderWire["items"].([]any)
	if !ok || len(items) != 1 {
		t.Fatalf("order.items %v", orderWire["items"])
	}
	item, ok := items[0].(map[string]any)
	if !ok {
		t.Fatalf("order item %v", items[0])
	}
	if item["name"] != "PromptPay product" || item["quantity"] != float64(2) || item["total_minor"] != float64(4900) {
		t.Fatalf("order item %+v", item)
	}
	if item["image"] != "https://woo.example/product.jpg" {
		t.Fatalf("order item image %v", item["image"])
	}
	if orderWire["subtotal_minor"] != float64(4900) || orderWire["discount_minor"] != float64(0) || orderWire["shipping_minor"] != float64(100) {
		t.Fatalf("order totals %+v", orderWire)
	}
	if orderWire["shipping_title"] != "Flat rate" {
		t.Fatalf("shipping_title %v", orderWire["shipping_title"])
	}

	om.SetStatus(charge.ID, "successful")
	code, resp = p2cPost(t, srv.URL+"/api/omise/confirm", []byte(`{"order":42,"key":"wc_order_abc123"}`), "")
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	var paid map[string]any
	if err := json.Unmarshal(resp, &paid); err != nil {
		t.Fatal(err)
	}
	if paid["status"] != "paid" {
		t.Fatalf("status %v", paid["status"])
	}
	if _, ok := paid["qr_url"]; ok {
		t.Fatalf("qr_url present: %v", paid["qr_url"])
	}
	paidTotal, ok := paid["total_minor"].(float64)
	if !ok || paidTotal != 5000 {
		t.Fatalf("total_minor %v", paid["total_minor"])
	}
	if _, ok := paid["expires_at"]; ok {
		t.Fatalf("expires_at present: %v", paid["expires_at"])
	}
	paidOrder, ok := paid["order"].(map[string]any)
	if !ok {
		t.Fatalf("order %v", paid["order"])
	}
	paidItems, ok := paidOrder["items"].([]any)
	if !ok || len(paidItems) == 0 {
		t.Fatalf("order.items %v", paidOrder["items"])
	}
}

func TestP2cOmiseConfirmCashOnDelivery(t *testing.T) {
	orders := wporder.NewMock()
	p2cAddOrder(orders, "processing", 5000, "", "cod")
	srv := p2cServer(t, nil, omise.NewMock(), orders, "")

	code, resp := p2cPost(t, srv.URL+"/api/omise/confirm", []byte(`{"order":42,"key":"wc_order_abc123"}`), "")
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	var out map[string]any
	if err := json.Unmarshal(resp, &out); err != nil {
		t.Fatal(err)
	}
	if out["status"] != "paid" {
		t.Fatalf("status %v", out["status"])
	}
	if out["payment_method"] != "cod" {
		t.Fatalf("payment_method %v", out["payment_method"])
	}
	total, ok := out["total_minor"].(float64)
	if !ok || total != 5000 {
		t.Fatalf("total_minor %v", out["total_minor"])
	}
	if _, ok := out["order"].(map[string]any); !ok {
		t.Fatalf("order %v", out["order"])
	}
}

func TestP2cOmiseConfirmValidation(t *testing.T) {
	orders := wporder.NewMock()
	srv := p2cServer(t, nil, omise.NewMock(), orders, "")
	cases := []struct {
		name string
		body string
		want int
		err  string
	}{
		{name: "bad key", body: `{"order":42,"key":"bad"}`, want: http.StatusBadRequest, err: "invalid request"},
		{name: "bad order", body: `{"order":0,"key":"wc_order_abc123"}`, want: http.StatusBadRequest, err: "invalid request"},
		{name: "unknown field", body: `{"order":42,"key":"wc_order_abc123","x":1}`, want: http.StatusBadRequest, err: "invalid request"},
		{name: "unknown order", body: `{"order":999,"key":"wc_order_abc123"}`, want: http.StatusNotFound, err: "not_found"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			code, resp := p2cPost(t, srv.URL+"/api/omise/confirm", []byte(tc.body), "")
			if code != tc.want {
				t.Fatalf("status %d body %s", code, resp)
			}
			var e struct {
				Error string `json:"error"`
			}
			if err := json.Unmarshal(resp, &e); err != nil {
				t.Fatal(err)
			}
			if e.Error != tc.err {
				t.Fatalf("error %q body %s", e.Error, resp)
			}
		})
	}
}

func TestP2cOmiseWebhookAuthAndIgnoredEvents(t *testing.T) {
	srv := p2cServer(t, nil, omise.NewMock(), wporder.NewMock(), "secret")

	code, resp := p2cPost(t, srv.URL+"/api/omise/webhook", []byte(`{"object":"event","key":"customer.created","data":{"object":"customer","id":"cus_123"}}`), "")
	if code != http.StatusOK {
		t.Fatalf("non-charge status %d body %s", code, resp)
	}
	var ok struct {
		OK bool `json:"ok"`
	}
	if err := json.Unmarshal(resp, &ok); err != nil {
		t.Fatal(err)
	}
	if !ok.OK {
		t.Fatalf("response %s", resp)
	}

	code, _ = p2cPost(t, srv.URL+"/api/omise/webhook", []byte(`{"object":"event","key":"charge.complete","data":{"object":"charge","id":"bad"}}`), "")
	if code != http.StatusOK {
		t.Fatalf("invalid charge id status %d", code)
	}

	code, _ = p2cPost(t, srv.URL+"/api/omise/confirm", []byte(`{"order":42,"key":"wc_order_abc123"}`), "")
	if code != http.StatusUnauthorized {
		t.Fatalf("confirm without key status %d", code)
	}
	code, _ = p2cPost(t, srv.URL+"/api/omise/confirm", []byte(`{"order":42,"key":"wc_order_abc123"}`), "secret")
	if code != http.StatusNotFound {
		t.Fatalf("confirm with key status %d", code)
	}
	code, _ = p2cPost(t, srv.URL+"/api/omise/webhook/", []byte(`{"object":"event","key":"customer.created"}`), "")
	if code != http.StatusUnauthorized {
		t.Fatalf("trailing slash webhook status %d", code)
	}
}

func TestP2cOmiseWebhookReconcilesCharge(t *testing.T) {
	om := omise.NewMock()
	charge := p2cCreateCharge(t, om, 5000, "tokn_test_3ds123456", "")
	om.SetStatus(charge.ID, "successful")
	orders := wporder.NewMock()
	p2cAddOrder(orders, "pending", 5000, "")
	srv := p2cServer(t, nil, om, orders, "secret")

	event := []byte(fmt.Sprintf(`{"object":"event","key":"charge.complete","data":{"object":"charge","id":%q}}`, charge.ID))
	code, resp := p2cPost(t, srv.URL+"/api/omise/webhook", event, "")
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	order, err := orders.Order(context.Background(), 42, p2cOrderKey)
	if err != nil {
		t.Fatal(err)
	}
	if order.Status != "processing" {
		t.Fatalf("order status %q", order.Status)
	}
}

func TestP2cOmiseWebhookUnknownAndUnavailable(t *testing.T) {
	t.Run("unknown charge", func(t *testing.T) {
		srv := p2cServer(t, nil, omise.NewMock(), wporder.NewMock(), "")
		code, resp := p2cPost(t, srv.URL+"/api/omise/webhook", []byte(`{"object":"event","key":"charge.complete","data":{"object":"charge","id":"chrg_test_missing1"}}`), "")
		if code != http.StatusOK || !strings.Contains(string(resp), `"ok":true`) {
			t.Fatalf("status %d body %s", code, resp)
		}
	})

	t.Run("unknown order", func(t *testing.T) {
		om := omise.NewMock()
		charge, err := om.CreateCharge(context.Background(), omise.ChargeRequest{
			Amount:   5000,
			Currency: "thb",
			Card:     "tokn_test_3ds123456",
			Metadata: map[string]string{"order_id": "999", "order_key": p2cOrderKey},
		})
		if err != nil {
			t.Fatal(err)
		}
		srv := p2cServer(t, nil, om, wporder.NewMock(), "")
		event := []byte(fmt.Sprintf(`{"object":"event","key":"charge.complete","data":{"object":"charge","id":%q}}`, charge.ID))
		code, resp := p2cPost(t, srv.URL+"/api/omise/webhook", event, "")
		if code != http.StatusOK || !strings.Contains(string(resp), `"ok":true`) {
			t.Fatalf("status %d body %s", code, resp)
		}
	})

	t.Run("unavailable", func(t *testing.T) {
		client := &p2cStubOmise{
			get: func(context.Context, string) (omise.Charge, error) {
				return omise.Charge{}, fmt.Errorf("wrapped: %w", omise.ErrUnavailable)
			},
		}
		srv := p2cServer(t, nil, client, wporder.NewMock(), "")
		code, _ := p2cPost(t, srv.URL+"/api/omise/webhook", []byte(`{"object":"event","key":"charge.complete","data":{"object":"charge","id":"chrg_test_missing1"}}`), "")
		if code != http.StatusServiceUnavailable {
			t.Fatalf("status %d", code)
		}
	})
}

func TestP2cOmiseAmountMismatchRefused(t *testing.T) {
	om := omise.NewMock()
	charge := p2cCreateCharge(t, om, 100, "tokn_test_3ds123456", "")
	om.SetStatus(charge.ID, "successful")
	orders := wporder.NewMock()
	p2cAddOrder(orders, "pending", 5000, charge.ID)
	srv := p2cServer(t, nil, om, orders, "")

	code, resp := p2cPost(t, srv.URL+"/api/omise/confirm", []byte(`{"order":42,"key":"wc_order_abc123"}`), "")
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	var out struct {
		Status string `json:"status"`
	}
	if err := json.Unmarshal(resp, &out); err != nil {
		t.Fatal(err)
	}
	if out.Status != "pending" {
		t.Fatalf("status %q", out.Status)
	}
	order, err := orders.Order(context.Background(), 42, p2cOrderKey)
	if err != nil {
		t.Fatal(err)
	}
	if order.Status != "pending" {
		t.Fatalf("order status %q", order.Status)
	}
}
