package api

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"headless/backend/internal/otp"
	"headless/backend/internal/session"
	"headless/backend/internal/woo"
)

func guestOTPTestDeps() GuestOTPDeps {
	return GuestOTPDeps{
		Provider: otp.Mock{},
		Secret:   []byte("test-guest-otp-secret"),
	}
}

func guestOTPTestServer(t *testing.T, cart Carter, deps GuestOTPDeps) *httptest.Server {
	t.Helper()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	s := New(nil, "", log).WithCart(cart).WithWooBaseURL("http://woo.example").WithGuestOTP(deps)
	return guestOTPTestServe(t, s)
}

func guestOTPTestServe(t *testing.T, s *Server) *httptest.Server {
	t.Helper()
	mux := http.NewServeMux()
	s.checkoutRoutes(mux)
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	return srv
}

func guestOTPTestJSON(t *testing.T, v any) []byte {
	t.Helper()
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func guestOTPTestPost(t *testing.T, srv *httptest.Server, path string, body []byte, headers map[string]string) (int, []byte, http.Header) {
	t.Helper()
	req, err := http.NewRequest(http.MethodPost, srv.URL+path, bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, b, resp.Header.Clone()
}

func guestOTPTestChallenge(t *testing.T, srv *httptest.Server, phone string) (string, string) {
	t.Helper()
	body := guestOTPTestJSON(t, map[string]string{"phone": phone})
	code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout/otp/request", body, nil)
	if code != http.StatusOK {
		t.Fatalf("request status %d body %s", code, resp)
	}
	var out struct {
		Challenge string `json:"challenge"`
		Ref       string `json:"ref"`
	}
	if err := json.Unmarshal(resp, &out); err != nil {
		t.Fatal(err)
	}
	if out.Challenge == "" {
		t.Fatal("empty challenge")
	}
	return out.Challenge, out.Ref
}

func guestOTPTestProof(t *testing.T, srv *httptest.Server, phone string) string {
	t.Helper()
	challenge, _ := guestOTPTestChallenge(t, srv, phone)
	body := guestOTPTestJSON(t, map[string]string{"challenge": challenge, "pin": "123456"})
	code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout/otp/verify", body, nil)
	if code != http.StatusOK {
		t.Fatalf("verify status %d body %s", code, resp)
	}
	var out struct {
		Proof string `json:"proof"`
	}
	if err := json.Unmarshal(resp, &out); err != nil {
		t.Fatal(err)
	}
	if out.Proof == "" {
		t.Fatal("empty proof")
	}
	return out.Proof
}

func guestOTPTestCart() *checkoutFakeCarter {
	return &checkoutFakeCarter{responses: map[string]woo.CartResponse{
		"GET /cart": {
			Status: http.StatusOK,
			Body:   []byte(`{"items":[{"quantity":1,"categories":[],"totals":{"line_total":"1000"}}],"totals":{"currency_minor_unit":2}}`),
		},
		"POST /checkout": {
			Status: http.StatusOK,
			Body:   []byte(`{"order_id":7,"order_number":"7","status":"processing","payment_method":"cod","order_key":"wc_order_7","payment_result":{"payment_status":"pending","redirect_url":""}}`),
		},
	}}
}

func TestGuestOTPRequestVerifyCheckoutHappyPath(t *testing.T) {
	cart := guestOTPTestCart()
	srv := guestOTPTestServer(t, cart, guestOTPTestDeps())
	challenge, ref := guestOTPTestChallenge(t, srv, "081-234-5678")
	if ref != "MOCK" {
		t.Fatalf("ref %q", ref)
	}
	verifyBody := guestOTPTestJSON(t, map[string]string{"challenge": challenge, "pin": "123456"})
	code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout/otp/verify", verifyBody, nil)
	if code != http.StatusOK {
		t.Fatalf("verify status %d body %s", code, resp)
	}
	var proofOut struct {
		Proof string `json:"proof"`
	}
	if err := json.Unmarshal(resp, &proofOut); err != nil {
		t.Fatal(err)
	}
	code, resp, hdr := guestOTPTestPost(t, srv, "/api/checkout", checkoutJSON(t, nil), map[string]string{
		"Cart-Token":  "token",
		"Phone-Proof": proofOut.Proof,
	})
	if code != http.StatusOK {
		t.Fatalf("checkout status %d body %s", code, resp)
	}
	if hdr.Get("Cache-Control") != "no-store" {
		t.Fatalf("cache-control %q", hdr.Get("Cache-Control"))
	}
	if cart.callCount("POST /checkout") != 1 {
		t.Fatal("checkout was not forwarded")
	}
}

func TestGuestOTPWrongPIN(t *testing.T) {
	srv := guestOTPTestServer(t, guestOTPTestCart(), guestOTPTestDeps())
	challenge, _ := guestOTPTestChallenge(t, srv, "0812345678")
	body := guestOTPTestJSON(t, map[string]string{"challenge": challenge, "pin": "000000"})
	code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout/otp/verify", body, nil)
	if code != http.StatusBadRequest || !strings.Contains(string(resp), "invalid_pin") {
		t.Fatalf("status %d body %s", code, resp)
	}
}

func TestGuestOTPVerifyAttemptLimit(t *testing.T) {
	srv := guestOTPTestServer(t, guestOTPTestCart(), guestOTPTestDeps())
	challenge, _ := guestOTPTestChallenge(t, srv, "0812345678")
	for i := 0; i < 5; i++ {
		body := guestOTPTestJSON(t, map[string]string{"challenge": challenge, "pin": "000000"})
		code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout/otp/verify", body, nil)
		if code != http.StatusBadRequest || !strings.Contains(string(resp), "invalid_pin") {
			t.Fatalf("attempt %d status %d body %s", i+1, code, resp)
		}
	}
	body := guestOTPTestJSON(t, map[string]string{"challenge": challenge, "pin": "123456"})
	code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout/otp/verify", body, nil)
	if code != http.StatusTooManyRequests || !strings.Contains(string(resp), "rate_limited") {
		t.Fatalf("status %d body %s", code, resp)
	}
}

func TestGuestOTPRequestRateLimit(t *testing.T) {
	srv := guestOTPTestServer(t, guestOTPTestCart(), guestOTPTestDeps())
	body := guestOTPTestJSON(t, map[string]string{"phone": "0812345678"})
	for i := 0; i < 3; i++ {
		code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout/otp/request", body, nil)
		if code != http.StatusOK {
			t.Fatalf("request %d status %d body %s", i+1, code, resp)
		}
	}
	code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout/otp/request", body, nil)
	if code != http.StatusTooManyRequests || !strings.Contains(string(resp), "rate_limited") {
		t.Fatalf("status %d body %s", code, resp)
	}
}

func TestGuestOTPRequestRateLimitConcurrent(t *testing.T) {
	srv := guestOTPTestServer(t, guestOTPTestCart(), guestOTPTestDeps())
	body := guestOTPTestJSON(t, map[string]string{"phone": "0812345678"})
	const requests = 20
	start := make(chan struct{})
	statuses := make(chan int, requests)
	var wg sync.WaitGroup
	for i := 0; i < requests; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			req, err := http.NewRequest(http.MethodPost, srv.URL+"/api/checkout/otp/request", bytes.NewReader(body))
			if err != nil {
				statuses <- 0
				return
			}
			resp, err := http.DefaultClient.Do(req)
			if err != nil {
				statuses <- 0
				return
			}
			io.Copy(io.Discard, resp.Body)
			resp.Body.Close()
			statuses <- resp.StatusCode
		}()
	}
	close(start)
	wg.Wait()
	close(statuses)
	ok := 0
	for code := range statuses {
		switch code {
		case http.StatusOK:
			ok++
		case http.StatusTooManyRequests:
		default:
			t.Fatalf("unexpected status %d", code)
		}
	}
	if ok != 3 {
		t.Fatalf("successes %d, want 3", ok)
	}
}

func TestGuestOTPCheckoutWithoutProof(t *testing.T) {
	cart := &checkoutFakeCarter{}
	srv := guestOTPTestServer(t, cart, guestOTPTestDeps())
	code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout", checkoutJSON(t, nil), map[string]string{"Cart-Token": "token"})
	if code != http.StatusForbidden || !strings.Contains(string(resp), "phone_verification_required") {
		t.Fatalf("status %d body %s", code, resp)
	}
	if cart.callCount("GET /cart") != 0 || cart.callCount("POST /checkout") != 0 {
		t.Fatal("unverified checkout reached upstream")
	}
}

func TestGuestOTPProofForAnotherPhone(t *testing.T) {
	cart := &checkoutFakeCarter{}
	srv := guestOTPTestServer(t, cart, guestOTPTestDeps())
	proof := guestOTPTestProof(t, srv, "0891112222")
	code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout", checkoutJSON(t, nil), map[string]string{
		"Cart-Token":  "token",
		"Phone-Proof": proof,
	})
	if code != http.StatusForbidden || !strings.Contains(string(resp), "phone_verification_required") {
		t.Fatalf("status %d body %s", code, resp)
	}
	if cart.callCount("GET /cart") != 0 || cart.callCount("POST /checkout") != 0 {
		t.Fatal("mismatched proof reached upstream")
	}
}

func TestGuestOTPSignedInNeedsNoProof(t *testing.T) {
	sessions := session.NewMemory(time.Hour, nil)
	sessionToken, err := sessions.Create(context.Background(), 42)
	if err != nil {
		t.Fatal(err)
	}
	cart := guestOTPTestCart()
	s := testServerWithSessions(t, sessions, "").
		WithCart(cart).
		WithWooBaseURL("http://woo.example").
		WithGuestOTP(guestOTPTestDeps())
	srv := guestOTPTestServe(t, s)
	code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout", checkoutJSON(t, nil), map[string]string{
		"Cart-Token":    "token",
		"Session-Token": sessionToken,
	})
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
}

func TestGuestOTPEmptyEmailPlaceholder(t *testing.T) {
	cart := guestOTPTestCart()
	srv := guestOTPTestServer(t, cart, guestOTPTestDeps())
	proof := guestOTPTestProof(t, srv, "081-234-5678")
	body := checkoutJSON(t, func(m map[string]any) {
		m["email"] = ""
	})
	code, resp, _ := guestOTPTestPost(t, srv, "/api/checkout", body, map[string]string{
		"Cart-Token":  "token",
		"Phone-Proof": proof,
	})
	if code != http.StatusOK {
		t.Fatalf("status %d body %s", code, resp)
	}
	var sent checkoutForwardRequest
	if err := json.Unmarshal(cart.forwardedBody(t), &sent); err != nil {
		t.Fatal(err)
	}
	if sent.BillingAddress.Email != "0812345678@guest.invalid" {
		t.Fatalf("billing email %q", sent.BillingAddress.Email)
	}
	if sent.ShippingAddress.Email != "" {
		t.Fatalf("shipping email %q", sent.ShippingAddress.Email)
	}
}
