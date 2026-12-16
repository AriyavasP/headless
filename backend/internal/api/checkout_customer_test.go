package api

import (
	"context"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
	"time"
	"unsafe"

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
	s := &Server{}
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
