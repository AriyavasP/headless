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

func pwRegister(t *testing.T, mux *http.ServeMux, email, ip string) *httptest.ResponseRecorder {
	t.Helper()
	body := pwJSONBody(t, map[string]string{"email": email})
	headers := map[string]string{}
	if ip != "" {
		headers["X-Client-IP"] = ip
	}
	return pwPost(t, mux, "/api/auth/register", body, headers)
}

func pwComplete(t *testing.T, mux *http.ServeMux, id int, token, password, ip string) *httptest.ResponseRecorder {
	t.Helper()
	body := pwJSONBody(t, map[string]any{"id": id, "token": token, "password": password})
	headers := map[string]string{}
	if ip != "" {
		headers["X-Client-IP"] = ip
	}
	return pwPost(t, mux, "/api/auth/register/complete", body, headers)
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

func pwAssertSignupSent(t *testing.T, rr *httptest.ResponseRecorder) {
	t.Helper()
	if rr.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", rr.Code, rr.Body.String())
	}
	if got := strings.TrimSpace(rr.Body.String()); got != `{"status":"sent"}` {
		t.Fatalf("body = %s", got)
	}
	if rr.Header().Get("Set-Cookie") != "" {
		t.Fatalf("unexpected Set-Cookie: %s", rr.Header().Get("Set-Cookie"))
	}
	if cookies := rr.Result().Cookies(); len(cookies) != 0 {
		t.Fatalf("unexpected cookies: %v", cookies)
	}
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
		t.Fatalf("expected 429, got %d", rr.Code)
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

func TestEmailFirstSignup(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "new@example.com"
	rr := pwRegister(t, mux, email, "1.2.3.4")
	pwAssertSignupSent(t, rr)

	id, token, ok := wp.LastSignupToken(email)
	if !ok {
		t.Fatal("signup token not recorded")
	}
	if id <= 0 {
		t.Fatalf("id = %d", id)
	}
	if !pwValidSignupToken(token) {
		t.Fatalf("token = %q", token)
	}

	wp.Add("existing@example.com", "old-password", "Existing", true)
	rr = pwRegister(t, mux, "existing@example.com", "1.2.3.5")
	pwAssertSignupSent(t, rr)
}

func TestEmailFirstSignupInvalidEmail(t *testing.T) {
	_, mux, _, _ := pwNewTestServer(t)
	for _, email := range []string{"", "not-an-email"} {
		rr := pwRegister(t, mux, email, "1.2.3.4")
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("email %q: status = %d, body = %s", email, rr.Code, rr.Body.String())
		}
		if got := strings.TrimSpace(rr.Body.String()); got != `{"error":"invalid request"}` {
			t.Fatalf("email %q: body = %s", email, got)
		}
	}
}

func TestEmailFirstSignupPerEmailLimit(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "limited@example.com"
	ip := "1.2.3.4"

	for i := 0; i < 3; i++ {
		rr := pwRegister(t, mux, email, ip)
		pwAssertSignupSent(t, rr)
	}
	_, token, ok := wp.LastSignupToken(email)
	if !ok {
		t.Fatal("signup token not recorded")
	}
	for i := 0; i < 3; i++ {
		rr := pwRegister(t, mux, email, ip)
		pwAssertSignupSent(t, rr)
	}
	_, tokenAfter, ok := wp.LastSignupToken(email)
	if !ok || tokenAfter != token {
		t.Fatal("limited signup reached the upstream client")
	}
}

func TestEmailFirstSignupPerIPLimit(t *testing.T) {
	_, mux, _, _ := pwNewTestServer(t)
	ip := "1.2.3.4"
	for i := 0; i < 5; i++ {
		email := fmt.Sprintf("reg%d@example.com", i)
		rr := pwRegister(t, mux, email, ip)
		pwAssertSignupSent(t, rr)
	}
	rr := pwRegister(t, mux, "reg5@example.com", ip)
	if rr.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429, got %d, body = %s", rr.Code, rr.Body.String())
	}
	if rr.Header().Get("Retry-After") != "3600" {
		t.Fatalf("Retry-After = %q", rr.Header().Get("Retry-After"))
	}
	rr = pwRegister(t, mux, "reg6@example.com", "5.6.7.8")
	pwAssertSignupSent(t, rr)
}

func TestEmailFirstSignupUnknownIPBucket(t *testing.T) {
	_, mux, _, _ := pwNewTestServer(t)
	for i := 0; i < 5; i++ {
		email := fmt.Sprintf("n%d@example.com", i)
		rr := pwRegister(t, mux, email, "")
		pwAssertSignupSent(t, rr)
	}
	rr := pwRegister(t, mux, "n5@example.com", "garbage")
	if rr.Code != http.StatusTooManyRequests {
		t.Fatalf("garbage IP after missing: status = %d, body = %s", rr.Code, rr.Body.String())
	}
}

func TestEmailFirstCompleteFlow(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "complete@example.com"
	password := "password123"
	ip := "1.2.3.4"

	rr := pwRegister(t, mux, email, ip)
	pwAssertSignupSent(t, rr)
	id, signupToken, ok := wp.LastSignupToken(email)
	if !ok {
		t.Fatal("signup token not recorded")
	}

	rr = pwComplete(t, mux, id, signupToken, password, ip)
	if rr.Code != http.StatusOK {
		t.Fatalf("complete status = %d, body = %s", rr.Code, rr.Body.String())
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

	meRR := pwAuthMe(t, mux, resp.Token, rr.Result().Cookies())
	if meRR.Code != http.StatusOK {
		t.Fatalf("me status = %d, body = %s", meRR.Code, meRR.Body.String())
	}
	loginRR := pwLogin(t, mux, email, password, ip)
	if loginRR.Code != http.StatusOK {
		t.Fatalf("login status = %d, body = %s", loginRR.Code, loginRR.Body.String())
	}

	rr = pwComplete(t, mux, id, signupToken, password, ip)
	if rr.Code != http.StatusBadRequest {
		t.Fatalf("second use: status = %d, body = %s", rr.Code, rr.Body.String())
	}
	if got := strings.TrimSpace(rr.Body.String()); got != `{"error":"invalid token"}` {
		t.Fatalf("second use body = %s", got)
	}
}

func TestEmailFirstCompleteValidation(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "validation@example.com"
	ip := "1.2.3.4"

	rr := pwRegister(t, mux, email, ip)
	pwAssertSignupSent(t, rr)
	id, token, ok := wp.LastSignupToken(email)
	if !ok {
		t.Fatal("signup token not recorded")
	}

	badToken := strings.Repeat("0", 40)
	if badToken == token {
		badToken = strings.Repeat("1", 40)
	}
	rr = pwComplete(t, mux, id, badToken, "password123", ip)
	if rr.Code != http.StatusBadRequest {
		t.Fatalf("bad token: status = %d, body = %s", rr.Code, rr.Body.String())
	}
	if got := strings.TrimSpace(rr.Body.String()); got != `{"error":"invalid token"}` {
		t.Fatalf("bad token body = %s", got)
	}

	rr = pwComplete(t, mux, id, "not-a-token", "password123", ip)
	if rr.Code != http.StatusBadRequest {
		t.Fatalf("malformed token: status = %d, body = %s", rr.Code, rr.Body.String())
	}
	if got := strings.TrimSpace(rr.Body.String()); got != `{"error":"invalid request"}` {
		t.Fatalf("malformed token body = %s", got)
	}

	for _, password := range []string{"short", strings.Repeat("a", 257)} {
		rr = pwComplete(t, mux, id, token, password, ip)
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("password length %d: status = %d, body = %s", len(password), rr.Code, rr.Body.String())
		}
		if got := strings.TrimSpace(rr.Body.String()); got != `{"error":"invalid request"}` {
			t.Fatalf("password length %d body = %s", len(password), got)
		}
	}

	rr = pwComplete(t, mux, 0, token, "password123", ip)
	if rr.Code != http.StatusBadRequest {
		t.Fatalf("bad id: status = %d, body = %s", rr.Code, rr.Body.String())
	}
	if got := strings.TrimSpace(rr.Body.String()); got != `{"error":"invalid request"}` {
		t.Fatalf("bad id body = %s", got)
	}
}

func TestEmailFirstCompleteIPLimit(t *testing.T) {
	_, mux, wp, _ := pwNewTestServer(t)
	email := "complete-limit@example.com"
	rr := pwRegister(t, mux, email, "1.1.1.1")
	pwAssertSignupSent(t, rr)
	id, token, ok := wp.LastSignupToken(email)
	if !ok {
		t.Fatal("signup token not recorded")
	}
	badToken := strings.Repeat("0", 40)
	if badToken == token {
		badToken = strings.Repeat("1", 40)
	}
	ip := "9.9.9.9"
	for i := 0; i < 20; i++ {
		rr = pwComplete(t, mux, id, badToken, "password123", ip)
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("attempt %d: status = %d, body = %s", i+1, rr.Code, rr.Body.String())
		}
	}
	rr = pwComplete(t, mux, id, badToken, "password123", ip)
	if rr.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429, got %d, body = %s", rr.Code, rr.Body.String())
	}
	if rr.Header().Get("Retry-After") != "3600" {
		t.Fatalf("Retry-After = %q", rr.Header().Get("Retry-After"))
	}
}
