package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"headless/backend/internal/account"
	"headless/backend/internal/session"
)

func newAccountCouponsAPI(t *testing.T, sessions session.Store) *httptest.Server {
	t.Helper()
	srv := testServerWithSessions(t, sessions, "").WithAccount(account.NewMock()).Routes()
	api := httptest.NewServer(srv)
	t.Cleanup(api.Close)
	return api
}

func TestAccountCouponsRequiresSession(t *testing.T) {
	sessions := session.NewMemory(time.Hour, nil)
	api := newAccountCouponsAPI(t, sessions)
	req, err := http.NewRequest(http.MethodGet, api.URL+"/api/account/coupons", nil)
	if err != nil {
		t.Fatal(err)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("status %d, want 401", resp.StatusCode)
	}
}

func TestAccountCouponsFlow(t *testing.T) {
	sessions := session.NewMemory(time.Hour, nil)
	token, err := sessions.Create(context.Background(), 42)
	if err != nil {
		t.Fatalf("create session: %v", err)
	}
	api := newAccountCouponsAPI(t, sessions)
	client := &http.Client{Timeout: 5 * time.Second}

	req, err := http.NewRequest(http.MethodGet, api.URL+"/api/account/coupons", nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Session-Token", token)
	resp, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	var coupons account.MemberCoupons
	if err := json.NewDecoder(resp.Body).Decode(&coupons); err != nil {
		resp.Body.Close()
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status %d", resp.StatusCode)
	}
	if coupons.NewUser.Status != "claimable" || coupons.Birthday.Status != "claimable" {
		t.Fatalf("unexpected offers: %+v", coupons)
	}
	if len(coupons.Items) != 0 {
		t.Fatalf("items = %+v, want empty", coupons.Items)
	}

	req, err = http.NewRequest(http.MethodPost, api.URL+"/api/account/coupons/claim", strings.NewReader(`{"type":"bogus"}`))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Session-Token", token)
	resp, err = client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("bad type status %d, want 400", resp.StatusCode)
	}

	req, err = http.NewRequest(http.MethodPost, api.URL+"/api/account/coupons/claim", strings.NewReader(`{"type":"newuser"}`))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Session-Token", token)
	resp, err = client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	var claimed account.MemberCoupons
	if err := json.NewDecoder(resp.Body).Decode(&claimed); err != nil {
		resp.Body.Close()
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("claim status %d", resp.StatusCode)
	}
	if claimed.Claimed == nil || !*claimed.Claimed {
		t.Fatalf("claimed = %v, want true", claimed.Claimed)
	}
	if claimed.NewUser.Status != "claimed" {
		t.Fatalf("newUser status = %q", claimed.NewUser.Status)
	}

	req, err = http.NewRequest(http.MethodGet, api.URL+"/api/account/coupons", nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Session-Token", token)
	resp, err = client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("get after claim status %d", resp.StatusCode)
	}
	if err := json.NewDecoder(resp.Body).Decode(&coupons); err != nil {
		t.Fatal(err)
	}
	if len(coupons.Items) != 1 || coupons.Items[0].Code != "NEWUSER" {
		t.Fatalf("items after claim = %+v", coupons.Items)
	}
}
