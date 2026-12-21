package api

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"headless/backend/internal/config"
	"headless/backend/internal/omise"
	"headless/backend/internal/session"
	"headless/backend/internal/woo"
	"headless/backend/internal/wporder"
)

type checkoutLinepayOmiseClient struct {
	req omise.ChargeRequest
}

func (c *checkoutLinepayOmiseClient) CreateCharge(ctx context.Context, req omise.ChargeRequest) (omise.Charge, error) {
	c.req = req
	return omise.Charge{ID: "chrg_test123", Status: "pending"}, nil
}

func (c *checkoutLinepayOmiseClient) GetCharge(ctx context.Context, id string) (omise.Charge, error) {
	return omise.Charge{}, nil
}

type checkoutLinepayOrders struct{}

func (o *checkoutLinepayOrders) Order(ctx context.Context, id int, key string) (wporder.Order, error) {
	return wporder.Order{
		Number:        "42",
		Status:        "pending",
		PaymentMethod: "rea_omise",
		TotalMinor:    1000,
	}, nil
}

func (o *checkoutLinepayOrders) ReportPayment(ctx context.Context, id int, key string, outcome wporder.Outcome, chargeID string, amount int) (string, error) {
	return "", nil
}

func TestCheckoutRabbitLinepayValidation(t *testing.T) {
	cart := &checkoutFakeCarter{}
	srv := checkoutNewServer(t, cart, nil)
	cases := []struct {
		name   string
		mutate func(map[string]any)
	}{
		{"token", func(m map[string]any) {
			m["payment_method"] = "omise_rabbit_linepay"
			m["omise_token"] = "tokn_abc123"
		}},
		{"bank", func(m map[string]any) {
			m["payment_method"] = "omise_rabbit_linepay"
			m["bank"] = "mobile_banking_kbank"
		}},
		{"truemoney phone", func(m map[string]any) {
			m["payment_method"] = "omise_rabbit_linepay"
			m["truemoney_phone"] = "0812345678"
		}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			code, resp, _ := checkoutDo(t, srv, "token", checkoutJSON(t, tc.mutate))
			if code != http.StatusBadRequest {
				t.Fatalf("status %d, want 400: %s", code, resp)
			}
			if !strings.Contains(string(resp), "invalid request") {
				t.Fatalf("body %s, want invalid request", resp)
			}
		})
	}
	if cart.callCount("GET /cart") != 0 {
		t.Fatal("invalid requests reached cart")
	}
}

func TestCheckoutRabbitLinepayCharge(t *testing.T) {
	cart := &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart":      {Status: http.StatusOK, Body: []byte(`{"items":[{"quantity":1,"categories":[],"totals":{"line_total":"1000"}}],"totals":{"currency_minor_unit":2}}`)},
		"POST /checkout": {Status: http.StatusOK, Body: []byte(`{"order_id":42,"order_number":"42","status":"pending","payment_method":"rea_omise","order_key":"wc_order_42","payment_result":{"payment_status":"pending","redirect_url":""}}`)},
	}}
	client := &checkoutLinepayOmiseClient{}
	orders := &checkoutLinepayOrders{}
	s := New(nil, "", slog.New(slog.NewTextHandler(io.Discard, nil))).WithCart(cart).WithWooBaseURL("http://woo.example")
	s.omise = &OmiseDeps{Client: client, Orders: orders}
	mux := http.NewServeMux()
	s.checkoutRoutes(mux)
	mux.Handle("/", s.Routes())
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	body := checkoutJSON(t, func(m map[string]any) {
		m["payment_method"] = "omise_rabbit_linepay"
	})
	code, resp, _ := checkoutDo(t, srv, "token", body)
	if code != http.StatusOK {
		t.Fatalf("status %d, want 200: %s", code, resp)
	}
	if client.req.SourceType != "rabbit_linepay" {
		t.Fatalf("source type %q, want rabbit_linepay", client.req.SourceType)
	}
}

func TestCheckoutMarketingOptInHeader(t *testing.T) {
	for _, tc := range []struct {
		name  string
		optIn bool
		want  string
	}{
		{"yes", true, "yes"},
		{"no", false, "no"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			headers := make(chan string, 1)
			upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.Method == http.MethodGet {
					_, _ = io.WriteString(w, `{"items":[{"quantity":1,"categories":[],"totals":{"line_total":"1000"}}],"totals":{"currency_minor_unit":2}}`)
					return
				}
				headers <- r.Header.Get("X-REA-Marketing-Opt-In")
				_, _ = io.WriteString(w, `{"order_id":42,"order_number":"42","status":"processing","payment_method":"cod","order_key":"wc_order_42","payment_result":{"payment_status":"pending","redirect_url":""}}`)
			}))
			defer upstream.Close()
			cart := woo.NewCartClient(config.Config{WooBaseURL: upstream.URL, Timeout: time.Second}, nil)
			srv := checkoutNewServer(t, cart, nil)
			body := checkoutJSON(t, func(m map[string]any) {
				m["marketing_opt_in"] = tc.optIn
			})
			code, resp, _ := checkoutDo(t, srv, "token", body)
			if code != http.StatusOK {
				t.Fatalf("status %d, want 200: %s", code, resp)
			}
			select {
			case got := <-headers:
				if got != tc.want {
					t.Fatalf("marketing header %q, want %q", got, tc.want)
				}
			case <-time.After(time.Second):
				t.Fatal("checkout request not forwarded")
			}
		})
	}
}

func TestCheckoutMarketingHeaderMergesCustomerHeaders(t *testing.T) {
	sessions := session.NewMemory(time.Hour, nil)
	token, err := sessions.Create(context.Background(), 42)
	if err != nil {
		t.Fatalf("create session: %v", err)
	}
	headers := make(chan http.Header, 1)
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		headers <- r.Header.Clone()
		w.WriteHeader(http.StatusOK)
	}))
	defer upstream.Close()
	cart := woo.NewCartClient(config.Config{WooBaseURL: upstream.URL, Timeout: time.Second}, nil)
	req := httptest.NewRequest(http.MethodPost, "/api/checkout", nil)
	req.Header.Set("Session-Token", token)
	s := testServerWithSessions(t, sessions, "test-secret")
	ctx := s.checkoutCustomerContextWithMarketing(req, true)
	if _, err := cart.Do(ctx, http.MethodGet, "/cart", "", nil); err != nil {
		t.Fatalf("cart.Do: %v", err)
	}
	got := <-headers
	if got.Get("X-REA-Secret") != "test-secret" {
		t.Fatalf("X-REA-Secret %q", got.Get("X-REA-Secret"))
	}
	if got.Get("X-REA-Customer") != "42" {
		t.Fatalf("X-REA-Customer %q", got.Get("X-REA-Customer"))
	}
	if got.Get("X-REA-Marketing-Opt-In") != "yes" {
		t.Fatalf("X-REA-Marketing-Opt-In %q", got.Get("X-REA-Marketing-Opt-In"))
	}
}
