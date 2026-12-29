package api

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"
	"unsafe"

	"headless/backend/internal/checkoutguard"
	"headless/backend/internal/config"
	"headless/backend/internal/session"
	"headless/backend/internal/woo"
)

func TestCheckoutCustomerContext(t *testing.T) {
	sessions := session.NewMemory(time.Hour, nil)
	validToken, err := sessions.Create(context.Background(), 42)
	if err != nil {
		t.Fatalf("create session: %v", err)
	}

	tests := []struct {
		name         string
		secret       string
		sessionToken string
		incoming     http.Header
		wantSecret   []string
		wantCustomer []string
	}{
		{
			name:         "no session header",
			secret:       "test-secret",
			incoming:     http.Header{"X-REA-Customer": {"999"}},
			wantSecret:   nil,
			wantCustomer: nil,
		},
		{
			name:         "invalid session token",
			secret:       "test-secret",
			sessionToken: "invalid",
			wantSecret:   nil,
			wantCustomer: nil,
		},
		{
			name:         "valid session token",
			secret:       "test-secret",
			sessionToken: validToken,
			incoming:     http.Header{"X-REA-Customer": {"999"}},
			wantSecret:   []string{"test-secret"},
			wantCustomer: []string{"42"},
		},
		{
			name:         "empty secret",
			secret:       "",
			sessionToken: validToken,
			wantSecret:   nil,
			wantCustomer: nil,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			headers := make(chan http.Header, 1)
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				headers <- r.Header.Clone()
				w.WriteHeader(http.StatusOK)
			}))
			defer srv.Close()

			cart := woo.NewCartClient(config.Config{WooBaseURL: srv.URL, Timeout: time.Second}, nil)
			req := httptest.NewRequest(http.MethodPost, "/api/checkout", nil)
			if tc.sessionToken != "" {
				req.Header.Set("Session-Token", tc.sessionToken)
			}
			for k, vals := range tc.incoming {
				for _, v := range vals {
					req.Header.Add(k, v)
				}
			}

			s := testServerWithSessions(t, sessions, tc.secret)
			ctx := s.checkoutCustomerContext(req)
			if _, err := cart.Do(ctx, http.MethodGet, "/cart", "", nil); err != nil {
				t.Fatalf("cart.Do: %v", err)
			}
			got := <-headers

			if gotSecret := got.Values("X-REA-Secret"); !reflect.DeepEqual(gotSecret, tc.wantSecret) {
				t.Errorf("X-REA-Secret = %v, want %v", gotSecret, tc.wantSecret)
			}
			if gotCustomer := got.Values("X-REA-Customer"); !reflect.DeepEqual(gotCustomer, tc.wantCustomer) {
				t.Errorf("X-REA-Customer = %v, want %v", gotCustomer, tc.wantCustomer)
			}
		})
	}
}

func testServerWithSessions(t *testing.T, sessions session.Store, secret string) *Server {
	t.Helper()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	s := New(nil, "", log)
	field := reflect.ValueOf(s).Elem().FieldByName("authDeps")
	if !field.IsValid() || field.Kind() != reflect.Ptr {
		t.Fatal("Server.authDeps is not a pointer")
	}
	deps := reflect.New(field.Type().Elem())
	sessionsField := deps.Elem().FieldByName("Sessions")
	if !sessionsField.IsValid() || !sessionsField.CanSet() {
		t.Fatal("authDeps.Sessions is not settable")
	}
	store := reflect.ValueOf(sessions)
	if !store.Type().AssignableTo(sessionsField.Type()) {
		t.Fatalf("session store %s is not assignable to %s", store.Type(), sessionsField.Type())
	}
	sessionsField.Set(store)
	reflect.NewAt(field.Type(), unsafe.Pointer(field.UnsafeAddr())).Elem().Set(deps)
	return s.WithCheckoutCustomerSecret(secret)
}

func TestCartRoutesCarrySessionIdentity(t *testing.T) {
	sessions := session.NewMemory(time.Hour, nil)
	validToken, err := sessions.Create(context.Background(), 42)
	if err != nil {
		t.Fatalf("create session: %v", err)
	}

	type recordedRequest struct {
		method string
		path   string
		header http.Header
	}
	var mu sync.Mutex
	var requests []recordedRequest
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		requests = append(requests, recordedRequest{
			method: r.Method,
			path:   r.URL.Path,
			header: r.Header.Clone(),
		})
		mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"items":[]}`))
	}))
	defer upstream.Close()

	cart := woo.NewCartClient(config.Config{WooBaseURL: upstream.URL, Timeout: time.Second}, nil)
	api := httptest.NewServer(testServerWithSessions(t, sessions, "test-secret").WithCart(cart).Routes())
	defer api.Close()
	client := &http.Client{Timeout: 5 * time.Second}

	routes := []struct {
		method string
		path   string
		body   string
	}{
		{http.MethodGet, "/api/cart", ""},
		{http.MethodPost, "/api/cart/add-item", `{"id":101,"quantity":1}`},
		{http.MethodPost, "/api/cart/update-item", `{"key":"abc","quantity":1}`},
		{http.MethodPost, "/api/cart/remove-item", `{"key":"abc"}`},
		{http.MethodPost, "/api/cart/apply-coupon", `{"code":"SAVE"}`},
		{http.MethodPost, "/api/cart/remove-coupon", `{"code":"SAVE"}`},
		{http.MethodPost, "/api/cart/update-customer", `{"shipping_address":{"country":"US","state":"CA","postcode":"90210","city":"Los Angeles"}}`},
		{http.MethodPost, "/api/cart/select-shipping-rate", `{"package_id":0,"rate_id":"flat_rate:1"}`},
	}

	tokenCases := []struct {
		name         string
		sessionToken string
		wantSecret   []string
		wantCustomer []string
	}{
		{"valid", validToken, []string{"test-secret"}, []string{"42"}},
		{"no token", "", nil, nil},
		{"unknown token", "unknown-token", nil, nil},
	}

	for _, tokenCase := range tokenCases {
		for _, route := range routes {
			t.Run(tokenCase.name+"/"+route.path, func(t *testing.T) {
				mu.Lock()
				requests = nil
				mu.Unlock()

				req, err := http.NewRequest(route.method, api.URL+route.path, strings.NewReader(route.body))
				if err != nil {
					t.Fatal(err)
				}
				if tokenCase.sessionToken != "" {
					req.Header.Set("Session-Token", tokenCase.sessionToken)
				}
				req.Header.Set("Cart-Token", "cart-token")
				req.Header.Set("X-REA-Customer", "999")

				resp, err := client.Do(req)
				if err != nil {
					t.Fatal(err)
				}
				resp.Body.Close()
				if resp.StatusCode != http.StatusOK {
					t.Fatalf("status %d", resp.StatusCode)
				}

				mu.Lock()
				recorded := append([]recordedRequest(nil), requests...)
				mu.Unlock()
				if len(recorded) == 0 {
					t.Fatal("cart client was not called")
				}

				sawPost := false
				for _, call := range recorded {
					if call.method == http.MethodPost {
						sawPost = true
					}
					if gotSecret := call.header.Values("X-REA-Secret"); !reflect.DeepEqual(gotSecret, tokenCase.wantSecret) {
						t.Errorf("%s %s X-REA-Secret = %v, want %v", call.method, call.path, gotSecret, tokenCase.wantSecret)
					}
					if gotCustomer := call.header.Values("X-REA-Customer"); !reflect.DeepEqual(gotCustomer, tokenCase.wantCustomer) {
						t.Errorf("%s %s X-REA-Customer = %v, want %v", call.method, call.path, gotCustomer, tokenCase.wantCustomer)
					}
				}
				if route.method == http.MethodPost && !sawPost {
					t.Error("expected at least one POST upstream call")
				}
			})
		}
	}
}

type customerIdentityGuard struct {
	previous *checkoutguard.Record
}

func (g *customerIdentityGuard) Acquire(context.Context, string) (checkoutguard.Lease, error) {
	return &customerIdentityLease{previous: g.previous}, nil
}

type customerIdentityLease struct {
	previous *checkoutguard.Record
}

func (l *customerIdentityLease) Previous() *checkoutguard.Record {
	return l.previous
}

func (l *customerIdentityLease) Waited() bool {
	return false
}

func (l *customerIdentityLease) Complete(context.Context, checkoutguard.Record) error {
	return nil
}

func (l *customerIdentityLease) Release(context.Context) error {
	return nil
}

func TestCheckoutCartReadCarriesSessionIdentity(t *testing.T) {
	sessions := session.NewMemory(time.Hour, nil)
	validToken, err := sessions.Create(context.Background(), 42)
	if err != nil {
		t.Fatalf("create session: %v", err)
	}

	type recordedRequest struct {
		method string
		path   string
		header http.Header
	}
	var mu sync.Mutex
	var requests []recordedRequest
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		requests = append(requests, recordedRequest{
			method: r.Method,
			path:   r.URL.Path,
			header: r.Header.Clone(),
		})
		mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"items":[]}`))
	}))
	defer upstream.Close()

	cart := woo.NewCartClient(config.Config{WooBaseURL: upstream.URL, Timeout: time.Second}, nil)
	guard := &customerIdentityGuard{
		previous: &checkoutguard.Record{Response: []byte(`{"payment_method":"bacs"}`)},
	}
	api := httptest.NewServer(
		testServerWithSessions(t, sessions, "test-secret").
			WithCart(cart).
			WithCheckoutGuard(guard).
			Routes(),
	)
	defer api.Close()
	client := &http.Client{Timeout: 5 * time.Second}

	req, err := http.NewRequest(http.MethodPost, api.URL+"/api/checkout", strings.NewReader(`{"email":"a@b.com","phone":"0812345678","first_name":"A","last_name":"B","address_1":"1","city":"Bangkok","state":"TH-10","postcode":"10110","payment_method":"cod","customer_note":""}`))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Session-Token", validToken)
	req.Header.Set("Cart-Token", "cart-token")
	req.Header.Set("X-REA-Customer", "999")

	resp, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()

	mu.Lock()
	recorded := append([]recordedRequest(nil), requests...)
	mu.Unlock()
	if len(recorded) == 0 {
		t.Fatal("checkout cart read did not reach cart client")
	}

	foundCartRead := false
	for _, call := range recorded {
		if call.method == http.MethodGet && strings.HasSuffix(call.path, "/cart") {
			foundCartRead = true
		}
		if gotSecret := call.header.Values("X-REA-Secret"); !reflect.DeepEqual(gotSecret, []string{"test-secret"}) {
			t.Errorf("%s %s X-REA-Secret = %v, want [test-secret]", call.method, call.path, gotSecret)
		}
		if gotCustomer := call.header.Values("X-REA-Customer"); !reflect.DeepEqual(gotCustomer, []string{"42"}) {
			t.Errorf("%s %s X-REA-Customer = %v, want [42]", call.method, call.path, gotCustomer)
		}
	}
	if !foundCartRead {
		t.Error("checkout cart read did not reach cart client")
	}
}
