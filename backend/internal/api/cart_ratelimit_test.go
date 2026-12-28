package api

import (
	"bytes"
	"context"
	"encoding/base64"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"headless/backend/internal/woo"
)

type couponTestCarter struct {
	calls int
}

func (c *couponTestCarter) Do(ctx context.Context, method, path, token string, body []byte) (woo.CartResponse, error) {
	c.calls++
	return woo.CartResponse{Status: http.StatusOK, Body: []byte(`{"items":[]}`)}, nil
}

func couponNewAPI(t *testing.T, c Carter) *httptest.Server {
	t.Helper()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := httptest.NewServer(New(nil, "", log).WithCart(c).Routes())
	t.Cleanup(srv.Close)
	return srv
}

func couponJWT(userID int, nonce string) string {
	header := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"none","typ":"JWT"}`))
	payloadJSON := fmt.Sprintf(`{"user_id":%d,"nonce":%q}`, userID, nonce)
	payload := base64.RawURLEncoding.EncodeToString([]byte(payloadJSON))
	return header + "." + payload + ".sig"
}

func couponDo(t *testing.T, srv *httptest.Server, token, ip string) (int, []byte, http.Header) {
	t.Helper()
	req, err := http.NewRequest(http.MethodPost, srv.URL+"/api/cart/apply-coupon", bytes.NewReader([]byte(`{"code":"SAVE10"}`)))
	if err != nil {
		t.Fatal(err)
	}
	if token != "" {
		req.Header.Set("Cart-Token", token)
	}
	if ip != "" {
		req.Header.Set("X-Client-IP", ip)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, body, resp.Header.Clone()
}

func TestCouponRateLimitPerCart(t *testing.T) {
	c := &couponTestCarter{}
	api := couponNewAPI(t, c)
	token := couponJWT(1001, "one")
	for i := 0; i < 15; i++ {
		code, body, _ := couponDo(t, api, token, "203.0.113.10")
		if code != http.StatusOK {
			t.Fatalf("attempt %d: %d %s", i+1, code, body)
		}
	}
	code, body, hdr := couponDo(t, api, token, "203.0.113.10")
	if code != http.StatusTooManyRequests {
		t.Fatalf("16th attempt: %d %s", code, body)
	}
	if hdr.Get("Retry-After") != "900" {
		t.Fatalf("retry-after %q", hdr.Get("Retry-After"))
	}
	if !strings.Contains(string(body), "rate_limited") {
		t.Fatalf("body %s", body)
	}
	if c.calls != 15 {
		t.Fatalf("forwarded %d calls", c.calls)
	}
}

func TestCouponRateLimitSharedByUserID(t *testing.T) {
	c := &couponTestCarter{}
	api := couponNewAPI(t, c)
	first := couponJWT(2001, "first")
	second := couponJWT(2001, "second")
	for i := 0; i < 15; i++ {
		code, body, _ := couponDo(t, api, first, "203.0.113.11")
		if code != http.StatusOK {
			t.Fatalf("attempt %d: %d %s", i+1, code, body)
		}
	}
	code, body, hdr := couponDo(t, api, second, "203.0.113.11")
	if code != http.StatusTooManyRequests {
		t.Fatalf("new token same user: %d %s", code, body)
	}
	if hdr.Get("Retry-After") != "900" {
		t.Fatalf("retry-after %q", hdr.Get("Retry-After"))
	}
	if c.calls != 15 {
		t.Fatalf("forwarded %d calls", c.calls)
	}
}

func TestCouponRateLimitPerIP(t *testing.T) {
	c := &couponTestCarter{}
	api := couponNewAPI(t, c)
	const ip = "203.0.113.12"
	for i := 0; i < 60; i++ {
		token := couponJWT(3000+i, fmt.Sprintf("cart%d", i))
		code, body, _ := couponDo(t, api, token, ip)
		if code != http.StatusOK {
			t.Fatalf("attempt %d: %d %s", i+1, code, body)
		}
	}
	code, body, hdr := couponDo(t, api, couponJWT(4000, "over"), ip)
	if code != http.StatusTooManyRequests {
		t.Fatalf("61st attempt: %d %s", code, body)
	}
	if hdr.Get("Retry-After") != "900" {
		t.Fatalf("retry-after %q", hdr.Get("Retry-After"))
	}
	if c.calls != 60 {
		t.Fatalf("forwarded %d calls", c.calls)
	}
}

func TestCouponRateLimitUnknownIPNotShared(t *testing.T) {
	c := &couponTestCarter{}
	api := couponNewAPI(t, c)
	for i := 0; i < 61; i++ {
		token := couponJWT(5000+i, fmt.Sprintf("noip%d", i))
		code, body, _ := couponDo(t, api, token, "")
		if code != http.StatusOK {
			t.Fatalf("attempt %d: %d %s", i+1, code, body)
		}
	}
	if c.calls != 61 {
		t.Fatalf("forwarded %d calls", c.calls)
	}
}
