package wporder_test

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"headless/backend/internal/wporder"
)

const (
	wpOrderTestKey    = "wc_order_abc123"
	wpOrderTestCharge = "chrg_abc123"
)

type wpOrderRoundTripFunc func(*http.Request) (*http.Response, error)

func (f wpOrderRoundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestWPOrderHTTPClientOrder(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			t.Errorf("method = %s, want GET", r.Method)
		}
		if r.URL.Path != "/wp-json/rea/v1/orders/42" {
			t.Errorf("path = %s", r.URL.Path)
		}
		if got := r.URL.Query().Get("order_key"); got != wpOrderTestKey {
			t.Errorf("order_key = %q, want %q", got, wpOrderTestKey)
		}
		if got := r.Header.Get("X-REA-Secret"); got != "s3cret" {
			t.Errorf("X-REA-Secret = %q", got)
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"id":42,"number":"1042","status":"pending","payment_method":"stripe","currency":"USD","total_minor":12345,"charge_id":"chrg_existing"}`)
	}))
	defer srv.Close()

	client := wporder.NewHTTPClient(srv.URL, "s3cret", 2*time.Second, nil)
	got, err := client.Order(context.Background(), 42, wpOrderTestKey)
	if err != nil {
		t.Fatalf("Order: %v", err)
	}
	want := wporder.Order{
		ID:            42,
		Number:        "1042",
		Status:        "pending",
		PaymentMethod: "stripe",
		Currency:      "USD",
		TotalMinor:    12345,
		ChargeID:      "chrg_existing",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Order = %+v, want %+v", got, want)
	}
}

func TestWPOrderHTTPClientReportPaymentPaid(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			t.Errorf("method = %s, want POST", r.Method)
		}
		if r.URL.Path != "/wp-json/rea/v1/orders/42/payment" {
			t.Errorf("path = %s", r.URL.Path)
		}
		if got := r.Header.Get("X-REA-Secret"); got != "s3cret" {
			t.Errorf("X-REA-Secret = %q", got)
		}
		if got := r.Header.Get("Content-Type"); got != "application/json" {
			t.Errorf("Content-Type = %q", got)
		}

		var body struct {
			OrderKey    string          `json:"order_key"`
			Outcome     wporder.Outcome `json:"outcome"`
			ChargeID    string          `json:"charge_id"`
			AmountMinor int             `json:"amount_minor"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Errorf("decode body: %v", err)
		}
		if body.OrderKey != wpOrderTestKey {
			t.Errorf("order_key = %q", body.OrderKey)
		}
		if body.Outcome != wporder.OutcomePaid {
			t.Errorf("outcome = %q", body.Outcome)
		}
		if body.ChargeID != wpOrderTestCharge {
			t.Errorf("charge_id = %q", body.ChargeID)
		}
		if body.AmountMinor != 12345 {
			t.Errorf("amount_minor = %d", body.AmountMinor)
		}

		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"id":42,"status":"processing"}`)
	}))
	defer srv.Close()

	client := wporder.NewHTTPClient(srv.URL, "s3cret", 2*time.Second, nil)
	status, err := client.ReportPayment(context.Background(), 42, wpOrderTestKey, wporder.OutcomePaid, wpOrderTestCharge, 12345)
	if err != nil {
		t.Fatalf("ReportPayment: %v", err)
	}
	if status != "processing" {
		t.Fatalf("status = %q, want processing", status)
	}
}

func TestWPOrderHTTPClientReportPaymentPending(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			OrderKey    string `json:"order_key"`
			Outcome     string `json:"outcome"`
			ChargeID    string `json:"charge_id"`
			AmountMinor int    `json:"amount_minor"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Errorf("decode body: %v", err)
		}
		if body.Outcome != "pending" {
			t.Errorf("outcome = %q", body.Outcome)
		}
		if body.ChargeID != "" {
			t.Errorf("charge_id = %q, want empty", body.ChargeID)
		}
		if body.AmountMinor != 0 {
			t.Errorf("amount_minor = %d, want 0", body.AmountMinor)
		}
		_, _ = io.WriteString(w, `{"id":7,"status":"pending"}`)
	}))
	defer srv.Close()

	client := wporder.NewHTTPClient(srv.URL, "secret", 2*time.Second, nil)
	status, err := client.ReportPayment(context.Background(), 7, wpOrderTestKey, wporder.OutcomePending, "", 0)
	if err != nil {
		t.Fatalf("ReportPayment: %v", err)
	}
	if status != "pending" {
		t.Fatalf("status = %q, want pending", status)
	}
}

func TestWPOrderHTTPClientErrorMapping(t *testing.T) {
	tests := []struct {
		name    string
		payment bool
		code    int
		body    string
		want    error
	}{
		{
			name: "order not found",
			code: http.StatusNotFound,
			body: `{"error":"not_found"}`,
			want: wporder.ErrNotFound,
		},
		{
			name: "order server error",
			code: http.StatusInternalServerError,
			body: `{"error":"boom"}`,
			want: wporder.ErrUnavailable,
		},
		{
			name: "order invalid success body",
			code: http.StatusOK,
			body: `{`,
			want: wporder.ErrUnavailable,
		},
		{
			name:    "payment not found",
			payment: true,
			code:    http.StatusNotFound,
			body:    `{"error":"not_found"}`,
			want:    wporder.ErrNotFound,
		},
		{
			name:    "payment amount mismatch",
			payment: true,
			code:    http.StatusConflict,
			body:    `{"error":"amount_mismatch"}`,
			want:    wporder.ErrAmountMismatch,
		},
		{
			name:    "payment charge mismatch",
			payment: true,
			code:    http.StatusConflict,
			body:    `{"error":"charge_mismatch"}`,
			want:    wporder.ErrChargeMismatch,
		},
		{
			name:    "payment unknown conflict",
			payment: true,
			code:    http.StatusConflict,
			body:    `{"error":"other"}`,
			want:    wporder.ErrUnavailable,
		},
		{
			name:    "payment malformed conflict",
			payment: true,
			code:    http.StatusConflict,
			body:    `{`,
			want:    wporder.ErrUnavailable,
		},
		{
			name:    "payment server error",
			payment: true,
			code:    http.StatusServiceUnavailable,
			body:    `{"error":"boom"}`,
			want:    wporder.ErrUnavailable,
		},
		{
			name:    "payment invalid success body",
			payment: true,
			code:    http.StatusOK,
			body:    `{`,
			want:    wporder.ErrUnavailable,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.WriteHeader(tt.code)
				_, _ = io.WriteString(w, tt.body)
			}))
			defer srv.Close()

			client := wporder.NewHTTPClient(srv.URL, "secret", 2*time.Second, nil)
			var err error
			if tt.payment {
				_, err = client.ReportPayment(context.Background(), 9, wpOrderTestKey, wporder.OutcomePaid, wpOrderTestCharge, 1000)
			} else {
				_, err = client.Order(context.Background(), 9, wpOrderTestKey)
			}
			if !errors.Is(err, tt.want) {
				t.Fatalf("error = %v, want %v", err, tt.want)
			}
		})
	}
}

func TestWPOrderHTTPClientDisabled(t *testing.T) {
	var calls int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&calls, 1)
		_, _ = io.WriteString(w, `{}`)
	}))
	defer srv.Close()

	client := wporder.NewHTTPClient(srv.URL, "", time.Second, nil)
	if _, err := client.Order(context.Background(), 1, wpOrderTestKey); !errors.Is(err, wporder.ErrUnavailable) {
		t.Fatalf("Order error = %v, want ErrUnavailable", err)
	}
	if _, err := client.ReportPayment(context.Background(), 1, wpOrderTestKey, wporder.OutcomePaid, wpOrderTestCharge, 100); !errors.Is(err, wporder.ErrUnavailable) {
		t.Fatalf("ReportPayment error = %v, want ErrUnavailable", err)
	}
	if got := atomic.LoadInt32(&calls); got != 0 {
		t.Fatalf("network calls = %d, want 0", got)
	}

	client = wporder.NewHTTPClient("", "secret", time.Second, nil)
	if _, err := client.Order(context.Background(), 1, wpOrderTestKey); !errors.Is(err, wporder.ErrUnavailable) {
		t.Fatalf("Order error = %v, want ErrUnavailable", err)
	}
	if _, err := client.ReportPayment(context.Background(), 1, wpOrderTestKey, wporder.OutcomePaid, wpOrderTestCharge, 100); !errors.Is(err, wporder.ErrUnavailable) {
		t.Fatalf("ReportPayment error = %v, want ErrUnavailable", err)
	}
}

func TestWPOrderHTTPClientValidationRejectsBeforeNetwork(t *testing.T) {
	var calls int32
	rt := wpOrderRoundTripFunc(func(r *http.Request) (*http.Response, error) {
		atomic.AddInt32(&calls, 1)
		return nil, errors.New("unexpected network call")
	})
	client := wporder.NewHTTPClient("http://wporder.invalid", "secret", time.Second, rt)
	ctx := context.Background()

	longKey := "wc_order_" + strings.Repeat("a", 41)
	longCharge := "chrg_" + strings.Repeat("a", 65)

	tests := []struct {
		name string
		call func() error
	}{
		{
			name: "order zero id",
			call: func() error {
				_, err := client.Order(ctx, 0, wpOrderTestKey)
				return err
			},
		},
		{
			name: "order negative id",
			call: func() error {
				_, err := client.Order(ctx, -1, wpOrderTestKey)
				return err
			},
		},
		{
			name: "order empty key",
			call: func() error {
				_, err := client.Order(ctx, 1, "")
				return err
			},
		},
		{
			name: "order short key",
			call: func() error {
				_, err := client.Order(ctx, 1, "wc_order_abcde")
				return err
			},
		},
		{
			name: "order long key",
			call: func() error {
				_, err := client.Order(ctx, 1, longKey)
				return err
			},
		},
		{
			name: "order invalid key character",
			call: func() error {
				_, err := client.Order(ctx, 1, "wc_order_abc-12")
				return err
			},
		},
		{
			name: "payment zero id",
			call: func() error {
				_, err := client.ReportPayment(ctx, 0, wpOrderTestKey, wporder.OutcomePaid, wpOrderTestCharge, 100)
				return err
			},
		},
		{
			name: "payment bad key",
			call: func() error {
				_, err := client.ReportPayment(ctx, 1, "bad", wporder.OutcomePaid, wpOrderTestCharge, 100)
				return err
			},
		},
		{
			name: "payment invalid outcome",
			call: func() error {
				_, err := client.ReportPayment(ctx, 1, wpOrderTestKey, wporder.Outcome("refunded"), wpOrderTestCharge, 100)
				return err
			},
		},
		{
			name: "payment negative amount",
			call: func() error {
				_, err := client.ReportPayment(ctx, 1, wpOrderTestKey, wporder.OutcomePending, "", -1)
				return err
			},
		},
		{
			name: "payment short charge",
			call: func() error {
				_, err := client.ReportPayment(ctx, 1, wpOrderTestKey, wporder.OutcomePending, "chrg_abcde", 0)
				return err
			},
		},
		{
			name: "payment long charge",
			call: func() error {
				_, err := client.ReportPayment(ctx, 1, wpOrderTestKey, wporder.OutcomePending, longCharge, 0)
				return err
			},
		},
		{
			name: "payment invalid charge character",
			call: func() error {
				_, err := client.ReportPayment(ctx, 1, wpOrderTestKey, wporder.OutcomePending, "chrg_bad-id", 0)
				return err
			},
		},
		{
			name: "paid zero amount",
			call: func() error {
				_, err := client.ReportPayment(ctx, 1, wpOrderTestKey, wporder.OutcomePaid, wpOrderTestCharge, 0)
				return err
			},
		},
		{
			name: "paid negative amount",
			call: func() error {
				_, err := client.ReportPayment(ctx, 1, wpOrderTestKey, wporder.OutcomePaid, wpOrderTestCharge, -1)
				return err
			},
		},
		{
			name: "paid empty charge",
			call: func() error {
				_, err := client.ReportPayment(ctx, 1, wpOrderTestKey, wporder.OutcomePaid, "", 100)
				return err
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if err := tt.call(); err == nil {
				t.Fatal("expected error")
			}
		})
	}

	if got := atomic.LoadInt32(&calls); got != 0 {
		t.Fatalf("network calls = %d, want 0", got)
	}
}

func TestWPOrderMockOrder(t *testing.T) {
	ctx := context.Background()
	mock := wporder.NewMock()
	order := wporder.Order{
		ID:         1,
		Number:     "1001",
		Status:     "pending",
		Currency:   "USD",
		TotalMinor: 2500,
	}
	mock.Add(order, "order-key")

	got, err := mock.Order(ctx, 1, "order-key")
	if err != nil {
		t.Fatalf("Order: %v", err)
	}
	if !reflect.DeepEqual(got, order) {
		t.Fatalf("Order = %+v, want %+v", got, order)
	}
	if _, err := mock.Order(ctx, 1, "wrong-key"); !errors.Is(err, wporder.ErrNotFound) {
		t.Fatalf("wrong key error = %v, want ErrNotFound", err)
	}
	if _, err := mock.Order(ctx, 2, "order-key"); !errors.Is(err, wporder.ErrNotFound) {
		t.Fatalf("wrong id error = %v, want ErrNotFound", err)
	}
}

func TestWPOrderMockPaymentRules(t *testing.T) {
	ctx := context.Background()
	mock := wporder.NewMock()
	mock.Add(wporder.Order{
		ID:         1,
		Status:     "pending",
		TotalMinor: 2500,
	}, "order-key")

	if _, err := mock.ReportPayment(ctx, 1, "order-key", wporder.OutcomePaid, wpOrderTestCharge, 2499); !errors.Is(err, wporder.ErrAmountMismatch) {
		t.Fatalf("amount mismatch error = %v, want ErrAmountMismatch", err)
	}

	status, err := mock.ReportPayment(ctx, 1, "order-key", wporder.OutcomePaid, wpOrderTestCharge, 2500)
	if err != nil {
		t.Fatalf("ReportPayment paid: %v", err)
	}
	if status != "processing" {
		t.Fatalf("status = %q, want processing", status)
	}

	order, err := mock.Order(ctx, 1, "order-key")
	if err != nil {
		t.Fatalf("Order: %v", err)
	}
	if order.Status != "processing" {
		t.Fatalf("stored status = %q, want processing", order.Status)
	}
	if order.ChargeID != wpOrderTestCharge {
		t.Fatalf("stored charge = %q, want %q", order.ChargeID, wpOrderTestCharge)
	}

	status, err = mock.ReportPayment(ctx, 1, "order-key", wporder.OutcomePaid, wpOrderTestCharge, 2500)
	if err != nil {
		t.Fatalf("repeated paid: %v", err)
	}
	if status != "processing" {
		t.Fatalf("repeated status = %q, want processing", status)
	}

	status, err = mock.ReportPayment(ctx, 1, "order-key", wporder.OutcomeFailed, "", 0)
	if err != nil {
		t.Fatalf("failed after processing: %v", err)
	}
	if status != "processing" {
		t.Fatalf("status after failed = %q, want processing", status)
	}

	if _, err := mock.ReportPayment(ctx, 1, "wrong-key", wporder.OutcomePaid, wpOrderTestCharge, 2500); !errors.Is(err, wporder.ErrNotFound) {
		t.Fatalf("wrong key error = %v, want ErrNotFound", err)
	}
	if _, err := mock.ReportPayment(ctx, 99, "order-key", wporder.OutcomePaid, wpOrderTestCharge, 2500); !errors.Is(err, wporder.ErrNotFound) {
		t.Fatalf("wrong id error = %v, want ErrNotFound", err)
	}
}

func TestWPOrderMockChargeMismatch(t *testing.T) {
	ctx := context.Background()
	mock := wporder.NewMock()
	mock.Add(wporder.Order{
		ID:         2,
		Status:     "pending",
		TotalMinor: 1000,
		ChargeID:   wpOrderTestCharge,
	}, "order-key")

	if _, err := mock.ReportPayment(ctx, 2, "order-key", wporder.OutcomePaid, "chrg_def456", 999); !errors.Is(err, wporder.ErrAmountMismatch) {
		t.Fatalf("error = %v, want ErrAmountMismatch", err)
	}
	if _, err := mock.ReportPayment(ctx, 2, "order-key", wporder.OutcomePaid, "chrg_def456", 1000); !errors.Is(err, wporder.ErrChargeMismatch) {
		t.Fatalf("error = %v, want ErrChargeMismatch", err)
	}
}

func TestWPOrderMockFailedAndPending(t *testing.T) {
	ctx := context.Background()
	mock := wporder.NewMock()
	mock.Add(wporder.Order{ID: 3, Status: "pending", TotalMinor: 500}, "order-key")

	status, err := mock.ReportPayment(ctx, 3, "order-key", wporder.OutcomeFailed, "", 0)
	if err != nil {
		t.Fatalf("ReportPayment failed: %v", err)
	}
	if status != "failed" {
		t.Fatalf("status = %q, want failed", status)
	}

	mock.Add(wporder.Order{ID: 4, Status: "pending", TotalMinor: 500}, "order-key")
	status, err = mock.ReportPayment(ctx, 4, "order-key", wporder.OutcomePending, "", 0)
	if err != nil {
		t.Fatalf("ReportPayment pending: %v", err)
	}
	if status != "pending" {
		t.Fatalf("status = %q, want pending", status)
	}
}

func TestWPOrderMockContextAndZeroValue(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	var mock wporder.Mock
	mock.Add(wporder.Order{ID: 5, Status: "pending"}, "order-key")

	if _, err := mock.Order(ctx, 5, "order-key"); !errors.Is(err, wporder.ErrUnavailable) {
		t.Fatalf("Order error = %v, want ErrUnavailable", err)
	}
	if _, err := mock.ReportPayment(ctx, 5, "order-key", wporder.OutcomeFailed, "", 0); !errors.Is(err, wporder.ErrUnavailable) {
		t.Fatalf("ReportPayment error = %v, want ErrUnavailable", err)
	}
}
