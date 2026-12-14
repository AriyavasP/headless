package account

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"
	"time"
)

func TestMockOrders(t *testing.T) {
	ctx := context.Background()
	m := NewMock()

	tests := []struct {
		name      string
		uid       int64
		page      int
		perPage   int
		wantLen   int
		wantTotal int
		wantPages int
	}{
		{"first page", 1, 1, 10, 1, 1, 1},
		{"page beyond", 1, 2, 10, 0, 1, 1},
		{"other user first page", 2, 1, 10, 1, 1, 1},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := m.Orders(ctx, tt.uid, tt.page, tt.perPage)
			if err != nil {
				t.Fatalf("Orders error: %v", err)
			}
			if len(got.Items) != tt.wantLen || got.Total != tt.wantTotal || got.TotalPages != tt.wantPages {
				t.Fatalf("got len=%d total=%d pages=%d, want %d %d %d", len(got.Items), got.Total, got.TotalPages, tt.wantLen, tt.wantTotal, tt.wantPages)
			}
		})
	}
}

func TestMockOrderNotFoundForOtherUser(t *testing.T) {
	ctx := context.Background()
	m := NewMock()
	// user 1 has order 210545
	_, err := m.Order(ctx, 1, 210545)
	if err != nil {
		t.Fatalf("unexpected error for user 1: %v", err)
	}
	// user 2 should not have access to that order
	_, err = m.Order(ctx, 2, 210545)
	if !errors.Is(err, ErrNotFound) {
		t.Fatalf("expected ErrNotFound, got %v", err)
	}
}

func TestMockAddressValidationErrorField(t *testing.T) {
	ctx := context.Background()
	m := NewMock()
	bad := Address{
		FirstName: "A",
		LastName:  "B",
		Address1:  "x",
		City:      "c",
		State:     "s",
		Postcode:  "123", // invalid
		Phone:     "123",
		Email:     "a@b.com",
	}
	_, err := m.SaveAddress(ctx, 1, "billing", bad)
	var inv InvalidError
	if !errors.As(err, &inv) {
		t.Fatalf("expected InvalidError, got %v", err)
	}
	if inv.Field != "postcode" {
		t.Fatalf("expected field postcode, got %q", inv.Field)
	}
}

func TestMockWrongPassword(t *testing.T) {
	ctx := context.Background()
	m := NewMock()
	cur := "wrong"
	newp := "newpass"
	_, err := m.SaveProfile(ctx, 1, ProfileUpdate{
		FirstName:       "A",
		LastName:        "B",
		DisplayName:     "mock",
		Email:           "a@b.com",
		CurrentPassword: &cur,
		NewPassword:     &newp,
	})
	if !errors.Is(err, ErrWrongPassword) {
		t.Fatalf("expected ErrWrongPassword, got %v", err)
	}
}

func TestMockEmailTaken(t *testing.T) {
	ctx := context.Background()
	m := NewMock()
	// seed user 1 with email ariyavasp@mindedge.co.th
	_, _ = m.Profile(ctx, 1)
	// try to change user 2 to same email
	_, err := m.SaveProfile(ctx, 2, ProfileUpdate{
		FirstName:   "A",
		LastName:    "B",
		DisplayName: "mock2",
		Email:       "ariyavasp@mindedge.co.th",
	})
	if !errors.Is(err, ErrEmailTaken) {
		t.Fatalf("expected ErrEmailTaken, got %v", err)
	}
}

func TestHTTPClientOrders(t *testing.T) {
	var gotPath string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotPath = r.URL.Path + "?" + r.URL.RawQuery
		if r.Header.Get("X-REA-Secret") != "secret" {
			t.Errorf("missing secret header")
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(OrderList{
			Items:      []OrderSummary{{ID: 1, Number: "1"}},
			Total:      1,
			TotalPages: 1,
		})
	}))
	defer server.Close()

	client := NewHTTPClient(server.URL, "secret", 2*time.Second, nil)
	got, err := client.Orders(context.Background(), 7, 1, 10)
	if err != nil {
		t.Fatalf("Orders error: %v", err)
	}
	if len(got.Items) != 1 || got.Items[0].ID != 1 {
		t.Fatalf("unexpected list: %+v", got)
	}
	wantPath := "/wp-json/rea/v1/customers/7/orders?page=1&per_page=10"
	if gotPath != wantPath {
		t.Fatalf("path = %q, want %q", gotPath, wantPath)
	}
}

func TestHTTPClientNotFoundMapping(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNotFound)
		w.Write([]byte(`{"code":"not_found"}`))
	}))
	defer server.Close()

	client := NewHTTPClient(server.URL, "secret", 2*time.Second, nil)
	_, err := client.Order(context.Background(), 1, 999)
	if !errors.Is(err, ErrNotFound) {
		t.Fatalf("expected ErrNotFound, got %v", err)
	}
}

func TestHTTPClientInvalidMapping(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusUnprocessableEntity)
		w.Write([]byte(`{"code":"invalid","field":"email"}`))
	}))
	defer server.Close()

	client := NewHTTPClient(server.URL, "secret", 2*time.Second, nil)
	_, err := client.SaveProfile(context.Background(), 1, ProfileUpdate{})
	var inv InvalidError
	if !errors.As(err, &inv) {
		t.Fatalf("expected InvalidError, got %v", err)
	}
	if inv.Field != "email" {
		t.Fatalf("field = %q, want email", inv.Field)
	}
}

var _ = strconv.Itoa
