package session

import (
	"crypto/sha256"
	"encoding/base64"
	"strings"
	"testing"
	"time"
)

func TestStatesLifecycle(t *testing.T) {
	clk := newTestClock()
	s := NewStates(10*time.Minute, clk.Now)

	f := Flow{
		Provider: "google",
		Verifier: "verifier-value",
		Nonce:    "nonce-value",
		Redirect: "/callback",
	}
	st, err := s.New(f)
	if err != nil {
		t.Fatal(err)
	}
	if st == "" {
		t.Fatal("empty state")
	}

	got, ok := s.Consume(st)
	if !ok {
		t.Fatal("first consume failed")
	}
	if got != f {
		t.Fatalf("got %+v want %+v", got, f)
	}

	if _, ok := s.Consume(st); ok {
		t.Fatal("replayed state accepted")
	}

	if _, ok := s.Consume("does-not-exist"); ok {
		t.Fatal("unknown state accepted")
	}
}

func TestStatesExpiry(t *testing.T) {
	clk := newTestClock()
	s := NewStates(10*time.Minute, clk.Now)

	f := Flow{Provider: "github"}
	st, err := s.New(f)
	if err != nil {
		t.Fatal(err)
	}
	clk.Advance(9 * time.Minute)
	if _, ok := s.Consume(st); !ok {
		t.Fatal("state should still be valid at 9m")
	}

	st2, err := s.New(f)
	if err != nil {
		t.Fatal(err)
	}
	clk.Advance(11 * time.Minute)
	if _, ok := s.Consume(st2); ok {
		t.Fatal("expired state accepted")
	}
}

func TestStatesBound(t *testing.T) {
	clk := newTestClock()
	s := NewStates(10*time.Minute, clk.Now)

	f := Flow{Provider: "x"}
	for i := 0; i < maxStates+25; i++ {
		if _, err := s.New(f); err != nil {
			t.Fatal(err)
		}
	}

	s.mu.Lock()
	n := len(s.entries)
	s.mu.Unlock()

	if n > maxStates {
		t.Fatalf("got %d states, want at most %d", n, maxStates)
	}
}

func TestPKCE(t *testing.T) {
	v, c, err := PKCE()
	if err != nil {
		t.Fatal(err)
	}
	if len(v) < 43 {
		t.Fatalf("verifier too short: %d", len(v))
	}
	sum := sha256.Sum256([]byte(v))
	want := base64.RawURLEncoding.EncodeToString(sum[:])
	if c != want {
		t.Fatalf("challenge mismatch: got %q want %q", c, want)
	}
	if len(c) != 43 {
		t.Fatalf("challenge len %d, want 43", len(c))
	}
}

func TestSafeRedirect(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"/cart", "/cart"},
		{"//evil.com", "/"},
		{`/\evil.com`, "/"},
		{"https://x", "/"},
		{"javascript:x", "/"},
		{"", "/"},
		{"/a?b=c", "/a?b=c"},
		{"/", "/"},
		{"/path/to/page", "/path/to/page"},
		{`/foo\bar`, "/"},
		{"/\tfoo", "/"},
		{strings.Repeat("/x", 100), strings.Repeat("/x", 100)},
	}
	for _, tc := range cases {
		tc := tc
		t.Run(tc.in, func(t *testing.T) {
			if got := SafeRedirect(tc.in); got != tc.want {
				t.Fatalf("SafeRedirect(%q) = %q, want %q", tc.in, got, tc.want)
			}
		})
	}
}
