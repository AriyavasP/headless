package otp

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestMockProvider(t *testing.T) {
	ctx := context.Background()
	var p Mock
	token, ref, err := p.Request(ctx, "0812345678")
	if err != nil {
		t.Fatal(err)
	}
	if token != "mock-0812345678" || ref != "MOCK" {
		t.Fatalf("token %q ref %q", token, ref)
	}
	if err := p.Verify(ctx, token, "123456"); err != nil {
		t.Fatal(err)
	}
	if err := p.Verify(ctx, token, "000000"); !errors.Is(err, ErrInvalidPIN) {
		t.Fatalf("err %v, want ErrInvalidPIN", err)
	}
}

func TestNormalizeMobile(t *testing.T) {
	valid := map[string]string{
		"081-234-5678":      "0812345678",
		" 089 111 2222 ":    "0891112222",
		"(+66) 061-234-567": "6612345678",
	}
	for input, want := range valid {
		got, ok := NormalizeMobile(input)
		if input == "(+66) 061-234-567" {
			if ok {
				t.Fatalf("%q normalized to %q, want invalid", input, got)
			}
			continue
		}
		if !ok || got != want {
			t.Fatalf("%q normalized to %q, %v, want %q", input, got, ok, want)
		}
	}
	for _, input := range []string{"", "081234567", "0712345678", "0812345678x", "08123456789"} {
		if got, ok := NormalizeMobile(input); ok {
			t.Fatalf("%q normalized to %q, want invalid", input, got)
		}
	}
}

func TestSignerSealOpen(t *testing.T) {
	now := time.Unix(1700000000, 0)
	signer := NewSigner([]byte("secret"), func() time.Time { return now })
	sealed := signer.Seal("challenge", "0812345678", "provider-token", 10*time.Minute)
	if strings.Count(sealed, ".") != 1 {
		t.Fatalf("sealed format %q", sealed)
	}
	phone, token, ok := signer.Open("challenge", sealed)
	if !ok || phone != "0812345678" || token != "provider-token" {
		t.Fatalf("open got %q %q %v", phone, token, ok)
	}
	if _, _, ok := signer.Open("proof", sealed); ok {
		t.Fatal("wrong kind accepted")
	}
	if _, _, ok := signer.Open("challenge", sealed+"x"); ok {
		t.Fatal("tampered value accepted")
	}
	now = now.Add(10*time.Minute + time.Second)
	if _, _, ok := signer.Open("challenge", sealed); ok {
		t.Fatal("expired value accepted")
	}
}

func TestMindEdgeProvider(t *testing.T) {
	const key = "test-key"
	const secret = "test-secret"
	const signingSecret = "test-signing-secret"
	const origin = "https://shop.example"

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		mac := hmac.New(sha256.New, []byte(signingSecret))
		mac.Write(body)
		if got := r.Header.Get("x-signature-fast-checkout"); got != hex.EncodeToString(mac.Sum(nil)) {
			t.Errorf("signature %q", got)
		}
		if r.Header.Get("Origin") != origin {
			t.Errorf("origin %q", r.Header.Get("Origin"))
		}
		if r.Header.Get("Content-Type") != "application/json" {
			t.Errorf("content type %q", r.Header.Get("Content-Type"))
		}
		switch r.URL.Path {
		case "/api/otp/request":
			var payload map[string]string
			if err := json.Unmarshal(body, &payload); err != nil {
				t.Errorf("decode request: %v", err)
			}
			if payload["key"] != key || payload["secret"] != secret || payload["msisdn"] != "0812345678" {
				t.Errorf("request payload %v", payload)
			}
			_, _ = io.WriteString(w, `{"token":"tok-1","refno":12345}`)
		case "/api/otp/verify":
			var payload map[string]string
			if err := json.Unmarshal(body, &payload); err != nil {
				t.Errorf("decode verify: %v", err)
			}
			if payload["key"] != key || payload["secret"] != secret || payload["token"] != "tok-1" || payload["pin"] != "123456" {
				t.Errorf("verify payload %v", payload)
			}
			w.WriteHeader(http.StatusOK)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	provider := NewMindEdge(key, secret, signingSecret, origin, srv.Client())
	if provider.BaseURL != defaultMindEdgeBaseURL {
		t.Fatalf("default base URL %q", provider.BaseURL)
	}
	provider.BaseURL = srv.URL

	token, ref, err := provider.Request(context.Background(), "0812345678")
	if err != nil {
		t.Fatal(err)
	}
	if token != "tok-1" || ref != "12345" {
		t.Fatalf("token %q ref %q", token, ref)
	}
	if err := provider.Verify(context.Background(), token, "123456"); err != nil {
		t.Fatal(err)
	}

	invalid := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusUnprocessableEntity)
	}))
	defer invalid.Close()
	provider.BaseURL = invalid.URL
	if err := provider.Verify(context.Background(), "tok-1", "000000"); !errors.Is(err, ErrInvalidPIN) {
		t.Fatalf("err %v, want ErrInvalidPIN", err)
	}

	empty := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, `{"token":"","refno":"r"}`)
	}))
	defer empty.Close()
	provider.BaseURL = empty.URL
	if _, _, err := provider.Request(context.Background(), "0812345678"); err == nil {
		t.Fatal("empty token accepted")
	}
}
