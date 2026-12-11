package omise

import (
	"context"
	"encoding/base64"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

type p2aRoundTripperFunc func(*http.Request) (*http.Response, error)

func (f p2aRoundTripperFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestP2ACreateChargeCardForm(t *testing.T) {
	const secret = "skey_test_card_secret"

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			t.Errorf("method = %s, want POST", r.Method)
		}
		if r.URL.Path != "/charges" {
			t.Errorf("path = %s, want /charges", r.URL.Path)
		}

		wantAuth := "Basic " + base64.StdEncoding.EncodeToString([]byte(secret+":"))
		if got := r.Header.Get("Authorization"); got != wantAuth {
			t.Errorf("Authorization = %q, want %q", got, wantAuth)
		}
		if got := r.Header.Get("Content-Type"); got != "application/x-www-form-urlencoded" {
			t.Errorf("Content-Type = %q", got)
		}
		if got := r.Header.Get("Idempotency-Key"); got != "order-123:retry-1" {
			t.Errorf("Idempotency-Key = %q", got)
		}

		raw, err := io.ReadAll(r.Body)
		if err != nil {
			t.Errorf("read body: %v", err)
		}
		form, err := url.ParseQuery(string(raw))
		if err != nil {
			t.Errorf("parse form: %v", err)
		}

		expected := map[string]string{
			"amount":             "1250",
			"currency":           "thb",
			"description":        "Test order",
			"return_uri":         "https://shop.example.test/return",
			"card":               "tokn_test_abc",
			"metadata[a]":        "first",
			"metadata[order_id]": "order-123",
			"metadata[z]":        "last",
		}
		for key, want := range expected {
			if got := form.Get(key); got != want {
				t.Errorf("form[%q] = %q, want %q", key, got, want)
			}
		}
		if _, ok := form["source[type]"]; ok {
			t.Errorf("source[type] should not be present for a card charge")
		}

		body := string(raw)
		aMarker := url.QueryEscape("metadata[a]") + "=first"
		orderMarker := url.QueryEscape("metadata[order_id]") + "=order-123"
		zMarker := url.QueryEscape("metadata[z]") + "=last"
		aAt := strings.Index(body, aMarker)
		orderAt := strings.Index(body, orderMarker)
		zAt := strings.Index(body, zMarker)
		if aAt < 0 || orderAt < 0 || zAt < 0 {
			t.Errorf("metadata fields missing from raw body: %q", body)
		} else if !(aAt < orderAt && orderAt < zAt) {
			t.Errorf("metadata fields are not sorted in raw body: %q", body)
		}

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusCreated)
		_, _ = io.WriteString(w, `{"id":"chrg_test_abcdef","status":"successful","paid":true,"amount":1250,"currency":"thb"}`)
	}))
	defer srv.Close()

	client := NewHTTPClient(secret, srv.URL, 2*time.Second, nil)
	charge, err := client.CreateCharge(context.Background(), ChargeRequest{
		Amount:      1250,
		Description: "Test order",
		ReturnURI:   "https://shop.example.test/return",
		Card:        "tokn_test_abc",
		Metadata: map[string]string{
			"z":        "last",
			"order_id": "order-123",
			"a":        "first",
		},
		IdempotencyKey: "retry-1",
	})
	if err != nil {
		t.Fatalf("CreateCharge returned error: %v", err)
	}
	if charge.ID != "chrg_test_abcdef" || charge.Status != "successful" || !charge.Paid {
		t.Errorf("unexpected charge: %+v", charge)
	}
}

func TestP2ACreateChargeSourceForm(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if err := r.ParseForm(); err != nil {
			t.Errorf("ParseForm: %v", err)
		}
		if got := r.PostForm.Get("amount"); got != "5000" {
			t.Errorf("amount = %q", got)
		}
		if got := r.PostForm.Get("currency"); got != "usd" {
			t.Errorf("currency = %q", got)
		}
		if got := r.PostForm.Get("source[type]"); got != "promptpay" {
			t.Errorf("source[type] = %q", got)
		}
		if _, ok := r.PostForm["card"]; ok {
			t.Errorf("card should not be present for a source charge")
		}
		if _, ok := r.PostForm["description"]; !ok {
			t.Errorf("description field should be present")
		}
		if _, ok := r.PostForm["return_uri"]; !ok {
			t.Errorf("return_uri field should be present")
		}
		if got := r.Header.Get("Idempotency-Key"); got != "" {
			t.Errorf("Idempotency-Key = %q, want empty", got)
		}

		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"id":"chrg_test_source01","status":"pending"}`)
	}))
	defer srv.Close()

	client := NewHTTPClient("skey_test_source", srv.URL, 2*time.Second, nil)
	charge, err := client.CreateCharge(context.Background(), ChargeRequest{
		Amount:     5000,
		Currency:   "usd",
		SourceType: "promptpay",
	})
	if err != nil {
		t.Fatalf("CreateCharge returned error: %v", err)
	}
	if charge.ID != "chrg_test_source01" || charge.Status != "pending" {
		t.Errorf("unexpected charge: %+v", charge)
	}
}

func TestP2AIdempotencyKeyHeader(t *testing.T) {
	tests := []struct {
		name    string
		orderID string
		key     string
		want    string
	}{
		{name: "order id only", orderID: "order-123", want: "order-123"},
		{name: "caller key only", key: "retry-1", want: "retry-1"},
		{name: "order id and caller key", orderID: "order-123", key: "retry-1", want: "order-123:retry-1"},
		{name: "neither", want: ""},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			headerCh := make(chan string, 1)
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				headerCh <- r.Header.Get("Idempotency-Key")
				w.Header().Set("Content-Type", "application/json")
				_, _ = io.WriteString(w, `{"id":"chrg_test_abcdef","status":"pending"}`)
			}))
			defer srv.Close()

			metadata := make(map[string]string)
			if tt.orderID != "" {
				metadata["order_id"] = tt.orderID
			}

			client := NewHTTPClient("skey_test_idem", srv.URL, 2*time.Second, nil)
			_, err := client.CreateCharge(context.Background(), ChargeRequest{
				Amount:         100,
				Card:           "tokn_test_abc",
				Metadata:       metadata,
				IdempotencyKey: tt.key,
			})
			if err != nil {
				t.Fatalf("CreateCharge returned error: %v", err)
			}

			select {
			case got := <-headerCh:
				if got != tt.want {
					t.Errorf("Idempotency-Key = %q, want %q", got, tt.want)
				}
			case <-time.After(2 * time.Second):
				t.Fatal("timed out waiting for request")
			}
		})
	}
}

func TestP2AValidationAvoidsNetwork(t *testing.T) {
	calls := 0
	rt := p2aRoundTripperFunc(func(_ *http.Request) (*http.Response, error) {
		calls++
		return nil, errors.New("unexpected network call")
	})
	client := NewHTTPClient("skey_test_validation", "http://example.test", time.Second, rt)

	requests := []struct {
		name string
		req  ChargeRequest
	}{
		{name: "zero amount", req: ChargeRequest{Amount: 0, Card: "tokn_test_abc"}},
		{name: "negative amount", req: ChargeRequest{Amount: -1, SourceType: "promptpay"}},
		{
			name: "card and source",
			req: ChargeRequest{
				Amount:     100,
				Card:       "tokn_test_abc",
				SourceType: "promptpay",
			},
		},
		{name: "neither card nor source", req: ChargeRequest{Amount: 100}},
	}

	for _, tt := range requests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := client.CreateCharge(context.Background(), tt.req)
			if err == nil {
				t.Fatal("CreateCharge returned nil error")
			}
			if errors.Is(err, ErrUnavailable) {
				t.Errorf("validation error unexpectedly came from the network: %v", err)
			}
		})
	}

	invalidIDs := []string{
		"",
		"not-a-charge",
		"chrg_abcde",
		"chrg_abcdef!",
		"chrg_abcdef\n",
	}
	for _, id := range invalidIDs {
		_, err := client.GetCharge(context.Background(), id)
		if !errors.Is(err, ErrNotFound) {
			t.Errorf("GetCharge(%q) error = %v, want ErrNotFound", id, err)
		}
	}

	if calls != 0 {
		t.Errorf("network calls = %d, want 0", calls)
	}
}

func TestP2AHTTPErrorMapping(t *testing.T) {
	tests := []struct {
		name   string
		status int
		body   string
		target error
	}{
		{
			name:   "not found",
			status: http.StatusNotFound,
			body:   `{"code":"not_found","message":"sensitive not found body"}`,
			target: ErrNotFound,
		},
		{
			name:   "server error",
			status: http.StatusInternalServerError,
			body:   `{"code":"server_error","message":"sensitive upstream body"}`,
			target: ErrUnavailable,
		},
		{
			name:   "business error",
			status: http.StatusUnprocessableEntity,
			body:   `{"code":"invalid_card","message":"sensitive api message"}`,
			target: ErrRejected,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(tt.status)
				_, _ = io.WriteString(w, tt.body)
			}))
			defer srv.Close()

			client := NewHTTPClient("skey_test_errors", srv.URL, 2*time.Second, nil)
			_, err := client.GetCharge(context.Background(), "chrg_test_abcdef")
			if err == nil {
				t.Fatal("GetCharge returned nil error")
			}
			if !errors.Is(err, tt.target) {
				t.Errorf("error = %v, want errors.Is(_, %v)", err, tt.target)
			}
			if strings.Contains(err.Error(), "sensitive") {
				t.Errorf("error contains response message text: %v", err)
			}

			if tt.status == http.StatusUnprocessableEntity {
				var apiErr *APIError
				if !errors.As(err, &apiErr) {
					t.Fatalf("error type = %T, want *APIError", err)
				}
				if apiErr.Status != http.StatusUnprocessableEntity {
					t.Errorf("APIError.Status = %d", apiErr.Status)
				}
				if apiErr.Code != "invalid_card" {
					t.Errorf("APIError.Code = %q", apiErr.Code)
				}
			}
		})
	}
}

func TestP2AGetChargePromptPayJSON(t *testing.T) {
	const (
		secret   = "skey_test_json"
		chargeID = "chrg_test_promptpay01"
	)

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			t.Errorf("method = %s, want GET", r.Method)
		}
		if r.URL.Path != "/charges/"+chargeID {
			t.Errorf("path = %s", r.URL.Path)
		}
		user, pass, ok := r.BasicAuth()
		if !ok || user != secret || pass != "" {
			t.Errorf("BasicAuth = %q, %q, %v", user, pass, ok)
		}

		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{
			"object": "charge",
			"id": "chrg_test_promptpay01",
			"amount": 25000,
			"currency": "thb",
			"status": "expired",
			"paid": false,
			"expired": true,
			"authorize_uri": "https://pay.example.test/authorize/chrg_test_promptpay01",
			"failure_code": "payment_expired",
			"failure_message": "Payment expired",
			"source": {
				"object": "source",
				"type": "promptpay",
				"scannable_code": {
					"object": "scannable_code",
					"image": {
						"object": "document",
						"download_uri": "https://cdn.example.test/qr/promptpay.svg"
					}
				}
			},
			"metadata": {
				"order_id": "order-42",
				"note": "leave at door",
				"attempt": 2,
				"paid_by_card": false
			}
		}`)
	}))
	defer srv.Close()

	client := NewHTTPClient(secret, srv.URL, 2*time.Second, nil)
	charge, err := client.GetCharge(context.Background(), chargeID)
	if err != nil {
		t.Fatalf("GetCharge returned error: %v", err)
	}

	if charge.ID != chargeID {
		t.Errorf("ID = %q", charge.ID)
	}
	if charge.Amount != 25000 || charge.Currency != "thb" {
		t.Errorf("amount/currency = %d/%q", charge.Amount, charge.Currency)
	}
	if charge.Status != "expired" || charge.Paid || !charge.Expired {
		t.Errorf("status fields = %q, paid %v, expired %v", charge.Status, charge.Paid, charge.Expired)
	}
	if charge.AuthorizeURI != "https://pay.example.test/authorize/chrg_test_promptpay01" {
		t.Errorf("AuthorizeURI = %q", charge.AuthorizeURI)
	}
	if charge.FailureCode != "payment_expired" || charge.FailureMessage != "Payment expired" {
		t.Errorf("failure fields = %q, %q", charge.FailureCode, charge.FailureMessage)
	}
	if charge.Source.Type != "promptpay" {
		t.Errorf("Source.Type = %q", charge.Source.Type)
	}
	if charge.Source.ScannableImageURL != "https://cdn.example.test/qr/promptpay.svg" {
		t.Errorf("ScannableImageURL = %q", charge.Source.ScannableImageURL)
	}
	if len(charge.Metadata) != 2 {
		t.Errorf("Metadata = %#v, want only string values", charge.Metadata)
	}
	if charge.Metadata["order_id"] != "order-42" || charge.Metadata["note"] != "leave at door" {
		t.Errorf("Metadata = %#v", charge.Metadata)
	}
	if _, ok := charge.Metadata["attempt"]; ok {
		t.Errorf("non-string metadata value was not ignored")
	}
}

func TestP2ASecretRedaction(t *testing.T) {
	const secret = "skey_test_never_leak"

	t.Run("network error", func(t *testing.T) {
		rt := p2aRoundTripperFunc(func(_ *http.Request) (*http.Response, error) {
			return nil, errors.New("dial failed using " + secret)
		})
		client := NewHTTPClient(secret, "http://example.test", time.Second, rt)

		_, err := client.GetCharge(context.Background(), "chrg_test_abcdef")
		if !errors.Is(err, ErrUnavailable) {
			t.Errorf("error = %v, want ErrUnavailable", err)
		}
		if err == nil || strings.Contains(err.Error(), secret) {
			t.Errorf("error contains secret: %v", err)
		}
	})

	t.Run("business error", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusUnprocessableEntity)
			_, _ = io.WriteString(w, `{"code":"invalid_card","message":"sensitive `+secret+`"}`)
		}))
		defer srv.Close()

		client := NewHTTPClient(secret, srv.URL, 2*time.Second, nil)
		_, err := client.GetCharge(context.Background(), "chrg_test_abcdef")
		if !errors.Is(err, ErrRejected) {
			t.Errorf("error = %v, want ErrRejected", err)
		}
		if err == nil || strings.Contains(err.Error(), secret) || strings.Contains(err.Error(), "sensitive") {
			t.Errorf("error contains secret or message text: %v", err)
		}
	})

	t.Run("server error", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusBadGateway)
			_, _ = io.WriteString(w, "upstream failure "+secret)
		}))
		defer srv.Close()

		client := NewHTTPClient(secret, srv.URL, 2*time.Second, nil)
		_, err := client.GetCharge(context.Background(), "chrg_test_abcdef")
		if !errors.Is(err, ErrUnavailable) {
			t.Errorf("error = %v, want ErrUnavailable", err)
		}
		if err == nil || strings.Contains(err.Error(), secret) {
			t.Errorf("error contains secret: %v", err)
		}
	})
}

func TestP2AMockBehaviours(t *testing.T) {
	mock := NewMock()

	create := func(req ChargeRequest) Charge {
		t.Helper()
		charge, err := mock.CreateCharge(context.Background(), req)
		if err != nil {
			t.Fatalf("CreateCharge returned error: %v", err)
		}
		return charge
	}

	success := create(ChargeRequest{
		Amount: 1000,
		Card:   "tokn_test_success_123",
		Metadata: map[string]string{
			"order_id": "order-mock",
		},
	})
	if success.ID != "chrg_test_mock0001" {
		t.Errorf("success ID = %q", success.ID)
	}
	if success.Status != "successful" || !success.Paid {
		t.Errorf("success status = %q, paid %v", success.Status, success.Paid)
	}
	if success.Currency != "thb" {
		t.Errorf("default currency = %q", success.Currency)
	}

	failed := create(ChargeRequest{
		Amount:   2000,
		Currency: "usd",
		Card:     "tokn_test_fail_123",
	})
	if failed.ID != "chrg_test_mock0002" {
		t.Errorf("failed ID = %q", failed.ID)
	}
	if failed.Status != "failed" || failed.FailureCode != "insufficient_fund" {
		t.Errorf("failed charge = %+v", failed)
	}

	threeDS := create(ChargeRequest{
		Amount: 3000,
		Card:   "tokn_test_3ds_123",
	})
	if threeDS.Status != "pending" {
		t.Errorf("3DS status = %q", threeDS.Status)
	}
	if want := "https://example.test/authorize/" + threeDS.ID; threeDS.AuthorizeURI != want {
		t.Errorf("3DS AuthorizeURI = %q, want %q", threeDS.AuthorizeURI, want)
	}

	promptPay := create(ChargeRequest{
		Amount:     4000,
		SourceType: "promptpay",
	})
	if promptPay.Status != "pending" || promptPay.Source.Type != "promptpay" {
		t.Errorf("PromptPay charge = %+v", promptPay)
	}
	if want := "https://example.test/qr/" + promptPay.ID + ".svg"; promptPay.Source.ScannableImageURL != want {
		t.Errorf("PromptPay QR = %q, want %q", promptPay.Source.ScannableImageURL, want)
	}

	other := create(ChargeRequest{
		Amount:     5000,
		SourceType: "rabbit_linepay",
	})
	if other.Status != "pending" || other.Source.Type != "rabbit_linepay" {
		t.Errorf("other source charge = %+v", other)
	}
	if want := "https://example.test/authorize/" + other.ID; other.AuthorizeURI != want {
		t.Errorf("other AuthorizeURI = %q, want %q", other.AuthorizeURI, want)
	}

	mock.SetStatus(promptPay.ID, "successful")
	stored, err := mock.GetCharge(context.Background(), promptPay.ID)
	if err != nil {
		t.Fatalf("GetCharge returned error: %v", err)
	}
	if stored.Status != "successful" || !stored.Paid {
		t.Errorf("stored charge after SetStatus = %+v", stored)
	}

	_, err = mock.GetCharge(context.Background(), "chrg_test_mock9999")
	if !errors.Is(err, ErrNotFound) {
		t.Errorf("missing charge error = %v, want ErrNotFound", err)
	}
}
