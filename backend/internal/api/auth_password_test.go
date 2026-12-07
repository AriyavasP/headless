package api

import (
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"headless/backend/internal/authprov"
	"headless/backend/internal/linker"
	"headless/backend/internal/ratelimit"
	"headless/backend/internal/session"
	"headless/backend/internal/wpauth"
)

func pwNewTestServer(t *testing.T) (*Server, *http.ServeMux, *wpauth.Mock, *time.Time) {
	t.Helper()
	now := new(time.Time)
	*now = time.Date(2024, 1, 1, 12, 0, 0, 0, time.UTC)
	clock := func() time.Time { return *now }
	wp := wpauth.NewMock()
	deps := AuthDeps{
		Sessions:  session.NewMemory(time.Hour, clock),
		WP:        wp,
		Providers: authprov.NewRegistry(authprov.NewMock()),
		States:    session.NewStates(10*time.Minute, clock),
		Linker:    linker.New(linker.NewMemoryIdentities(), wp, nil),
		Limiter:   ratelimit.New(clock, 1000),
	}
	s := New(fakeFetcher{}, "", slog.New(slog.NewTextHandler(io.Discard, nil)))
	s.WithAuth(deps)
	mux := http.NewServeMux()
	s.authRoutes(mux)
	return s, mux, wp, now
}

func pwJSONBody(t *testing.T, v any) string {
	t.Helper()
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func pwPost(t *testing.T, mux *http.ServeMux, path, body string, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rr := httptest.NewRecorder()
	mux.ServeHTTP(rr, req)
	return rr
}

func pwLogin(t *testing.T, mux *http.ServeMux, email, password, ip string) *httptest.ResponseRecorder {
	t.Helper()
	body := pwJSONBody(t, map[string]string{"email": email, "password": password})
	headers := map[string]string{}
	if ip != "" {
		headers["X-Client-IP"] = ip
	}
	return pwPost(t, mux, "/api/auth/login", body, headers)
}

func pwRegister(t *testing.T, mux *http.ServeMux, email, password, ip string) *httptest.ResponseRecorder {
	t.Helper()
	body := pwJSONBody(t, map[string]string{"email": email, "password": password})
	headers := map[string]string{}
	if ip != "" {
		headers["X-Client-IP"] = ip
	}
	return pwPost(t, mux, "/api/auth/register", body, headers)
}

func pwAssertNoSecrets(t *testing.T, rr *httptest.ResponseRecorder, secrets ...string) {
	t.Helper()
	body := rr.Body.String()
	for _, s := range secrets {
		if s == "" {
			continue
		}
		if strings.Contains(body, s) {
			t.Fatalf("response body contains secret %q: %s", s, body)
		}
	}
}

func pwDecodeJSON(t *testing.T, rr *httptest.ResponseRecorder, v any) {
	t.Helper()
	if err := json.NewDecoder(rr.Body).Decode(v); err != nil {
		t.Fatalf("decode response: %v", err)
	}
}

func pwAuthMe(t *testing.T, mux *http.ServeMux, token string, cookies []*http.Cookie) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/api/auth/me", nil)
	if token != "" {
		req.Header.Set("Session-Token", token)
	}
	for _, c := range cookies {
		req.AddCookie(c)
	}
	rr := httptest.NewRecorder()
	mux.ServeHTTP(rr, req)
	return rr
}

func TestPWLoginSuccessAndMe(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "alice@example.com"
	password := "password123"
	wp.Add(email, password, "Alice", true)

	rr := pwLogin(t, mux, email, password, "1.2.3.4")
	if rr.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", rr.Code, rr.Body.String())
	}
	pwAssertNoSecrets(t, rr, password, email)

	var resp struct {
		Token    string `json:"token"`
		Redirect string `json:"redirect"`
	}
	pwDecodeJSON(t, rr, &resp)
	if resp.Token == "" {
		t.Fatal("token is empty")
	}
	if resp.Redirect != "/" {
		t.Fatalf("redirect = %q", resp.Redirect)
	}

	cookies := rr.Result().Cookies()
	meRR := pwAuthMe(t, mux, resp.Token, cookies)
	if meRR.Code != http.StatusOK {
		t.Fatalf("me status = %d, body = %s", meRR.Code, meRR.Body.String())
	}
	pwAssertNoSecrets(t, meRR, password, email)
}

func TestPWUnknownEmailVsWrongPassword(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "alice@example.com"
	password := "password123"
	wp.Add(email, password, "Alice", true)

	rr1 := pwLogin(t, mux, email, "wrong", "1.2.3.4")
	rr2 := pwLogin(t, mux, "unknown@example.com", "wrong", "1.2.3.4")
	if rr1.Code != http.StatusUnauthorized || rr2.Code != http.StatusUnauthorized {
		t.Fatalf("statuses = %d, %d", rr1.Code, rr2.Code)
	}
	if rr1.Body.String() != rr2.Body.String() {
		t.Fatalf("bodies differ: %q vs %q", rr1.Body.String(), rr2.Body.String())
	}
	pwAssertNoSecrets(t, rr1, password, email)
	pwAssertNoSecrets(t, rr2, password, "unknown@example.com")
}

func TestPWAccountLockout(t *testing.T) {
	_, mux, wp, now := pwNewTestServer(t)
	email := "alice@example.com"
	password := "correct"
	wp.Add(email, password, "Alice", true)
	ip := "1.2.3.4"

	for i := 0; i < 8; i++ {
		rr := pwLogin(t, mux, email, "wrong", ip)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("attempt %d: status = %d, body = %s", i+1, rr.Code, rr.Body.String())
		}
		pwAssertNoSecrets(t, rr, "wrong", email)
	}

	rr := pwLogin(t, mux, email, password, ip)
	if rr.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429, got %d, body = %s", rr.Code, rr.Body.String())
	}
	if rr.Header().Get("Retry-After") != "900" {
		t.Fatalf("Retry-After = %q", rr.Header().Get("Retry-After"))
	}
	pwAssertNoSecrets(t, rr, password, email)

	*now = now.Add(16 * time.Minute)
	rr = pwLogin(t, mux, email, password, ip)
	if rr.Code != http.StatusOK {
		t.Fatalf("after window: status = %d, body = %s", rr.Code, rr.Body.String())
	}
	pwAssertNoSecrets(t, rr, password, email)
}

func TestPWIPLockout(t *testing.T) {
	_, mux, _, _ := pwNewTestServer(t)
	ip := "1.2.3.4"
	for i := 0; i < 20; i++ {
		email := fmt.Sprintf("user%d@example.com", i)
		rr := pwLogin(t, mux, email, "wrong", ip)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("attempt %d: status = %d, body = %s", i+1, rr.Code, rr.Body.String())
		}
		pwAssertNoSecrets(t, rr, "wrong", email)
	}
	rr := pwLogin(t, mux, "user20@example.com", "wrong", ip)
	if rr.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429, got %d, body = %s", rr.Code, rr.Body.String())
	}
	if rr.Header().Get("Retry-After") != "900" {
		t.Fatalf("Retry-After = %q", rr.Header().Get("Retry-After"))
	}
	pwAssertNoSecrets(t, rr, "wrong", "user20@example.com")

	rr = pwLogin(t, mux, "user20@example.com", "wrong", "5.6.7.8")
	if rr.Code != http.StatusUnauthorized {
		t.Fatalf("different IP: status = %d, body = %s", rr.Code, rr.Body.String())
	}
	pwAssertNoSecrets(t, rr, "wrong", "user20@example.com")
}

func TestPWSuccessResetsAccountCounter(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "alice@example.com"
	password := "correct"
	wp.Add(email, password, "Alice", true)
	ip := "1.2.3.4"

	for i := 0; i < 7; i++ {
		rr := pwLogin(t, mux, email, "wrong", ip)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("attempt %d: status = %d", i+1, rr.Code)
		}
	}
	rr := pwLogin(t, mux, email, password, ip)
	if rr.Code != http.StatusOK {
		t.Fatalf("success: status = %d, body = %s", rr.Code, rr.Body.String())
	}
	for i := 0; i < 2; i++ {
		rr = pwLogin(t, mux, email, "wrong", ip)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("after reset attempt %d: status = %d, body = %s", i+1, rr.Code, rr.Body.String())
		}
	}
	for i := 0; i < 6; i++ {
		rr = pwLogin(t, mux, email, "wrong", ip)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("filling attempt %d: status = %d", i+1, rr.Code)
		}
	}
	rr = pwLogin(t, mux, email, password, ip)
	if rr.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 after 8 failures, got %d", rr.Code)
	}
}

func TestPWInvalidJSONNotCounted(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "alice@example.com"
	password := "correct"
	wp.Add(email, password, "Alice", true)
	ip := "1.2.3.4"
	for i := 0; i < 20; i++ {
		rr := pwPost(t, mux, "/api/auth/login", `{"email":`, map[string]string{"X-Client-IP": ip})
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("invalid JSON attempt %d: status = %d", i+1, rr.Code)
		}
	}
	rr := pwLogin(t, mux, email, "wrong", ip)
	if rr.Code != http.StatusUnauthorized {
		t.Fatalf("after invalid JSON: status = %d, body = %s", rr.Code, rr.Body.String())
	}
}

func TestPWLongPasswordNotCounted(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "alice@example.com"
	password := "correct"
	wp.Add(email, password, "Alice", true)
	ip := "1.2.3.4"
	longPass := strings.Repeat("a", 257)
	rr := pwLogin(t, mux, email, longPass, ip)
	if rr.Code != http.StatusBadRequest {
		t.Fatalf("long password: status = %d, body = %s", rr.Code, rr.Body.String())
	}
	if !strings.Contains(rr.Body.String(), "invalid request") {
		t.Fatalf("long password body = %s", rr.Body.String())
	}
	pwAssertNoSecrets(t, rr, longPass, email)

	for i := 0; i < 8; i++ {
		rr = pwLogin(t, mux, email, "wrong", ip)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("failure %d: status = %d (long password may have been counted)", i+1, rr.Code)
		}
	}
	rr = pwLogin(t, mux, email, password, ip)
	if rr.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429, got %d", rr.Code)
	}
}

func TestPWBadEmailNotCounted(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "alice@example.com"
	password := "correct"
	wp.Add(email, password, "Alice", true)
	ip := "1.2.3.4"
	for i := 0; i < 20; i++ {
		rr := pwLogin(t, mux, "not-an-email", "password123", ip)
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("bad email attempt %d: status = %d", i+1, rr.Code)
		}
	}
	rr := pwLogin(t, mux, email, "wrong", ip)
	if rr.Code != http.StatusUnauthorized {
		t.Fatalf("after bad emails: status = %d, body = %s", rr.Code, rr.Body.String())
	}
}

func TestPWRegisterSuccess(t *testing.T) {
	_, mux, _, _ := pwNewTestServer(t)
	email := "new@example.com"
	password := "password123"
	ip := "1.2.3.4"
	rr := pwRegister(t, mux, email, password, ip)
	if rr.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", rr.Code, rr.Body.String())
	}
	pwAssertNoSecrets(t, rr, password, email)
	var resp struct {
		Token    string `json:"token"`
		Redirect string `json:"redirect"`
	}
	pwDecodeJSON(t, rr, &resp)
	if resp.Token == "" {
		t.Fatal("token empty")
	}
	if resp.Redirect != "/" {
		t.Fatalf("redirect = %q", resp.Redirect)
	}
	meRR := pwAuthMe(t, mux, resp.Token, rr.Result().Cookies())
	if meRR.Code != http.StatusOK {
		t.Fatalf("me status = %d, body = %s", meRR.Code, meRR.Body.String())
	}
	pwAssertNoSecrets(t, meRR, password, email)
}

func TestPWRegisterDuplicate(t *testing.T) {
	_, mux, _, _ := pwNewTestServer(t)
	email := "dup@example.com"
	password := "password123"
	ip := "1.2.3.4"
	rr := pwRegister(t, mux, email, password, ip)
	if rr.Code != http.StatusOK {
		t.Fatalf("first register: status = %d, body = %s", rr.Code, rr.Body.String())
	}
	rr = pwRegister(t, mux, email, password, ip)
	if rr.Code != http.StatusBadRequest {
		t.Fatalf("duplicate register: status = %d, body = %s", rr.Code, rr.Body.String())
	}
	if strings.TrimSpace(rr.Body.String()) != `{"error":"register failed"}` {
		t.Fatalf("duplicate body = %s", rr.Body.String())
	}
	pwAssertNoSecrets(t, rr, password, email)
}

func TestPWRegisterLimit(t *testing.T) {
	_, mux, _, _ := pwNewTestServer(t)
	ip := "1.2.3.4"
	for i := 0; i < 5; i++ {
		email := fmt.Sprintf("reg%d@example.com", i)
		rr := pwRegister(t, mux, email, "password123", ip)
		if rr.Code != http.StatusOK {
			t.Fatalf("register %d: status = %d, body = %s", i+1, rr.Code, rr.Body.String())
		}
	}
	rr := pwRegister(t, mux, "reg5@example.com", "password123", ip)
	if rr.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429, got %d, body = %s", rr.Code, rr.Body.String())
	}
	rr = pwRegister(t, mux, "reg6@example.com", "password123", "5.6.7.8")
	if rr.Code != http.StatusOK {
		t.Fatalf("different IP: status = %d, body = %s", rr.Code, rr.Body.String())
	}
}

func TestPWRegisterUnknownIPBucket(t *testing.T) {
	_, mux, _, _ := pwNewTestServer(t)
	for i := 0; i < 5; i++ {
		email := fmt.Sprintf("n%d@example.com", i)
		rr := pwRegister(t, mux, email, "password123", "")
		if rr.Code != http.StatusOK {
			t.Fatalf("missing IP register %d: status = %d", i+1, rr.Code)
		}
	}
	rr := pwRegister(t, mux, "n5@example.com", "password123", "garbage")
	if rr.Code != http.StatusTooManyRequests {
		t.Fatalf("garbage IP after missing: status = %d, body = %s", rr.Code, rr.Body.String())
	}
}
