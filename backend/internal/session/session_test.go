package session

import (
	"context"
	"encoding/base64"
	"strings"
	"testing"
	"time"
)

type fakeClock struct {
	t time.Time
}

func (c *fakeClock) Now() time.Time { return c.t }

func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

func newTestClock() *fakeClock {
	return &fakeClock{t: time.Unix(1_700_000_000, 0).UTC()}
}

func TestMemoryCreateLookupDelete(t *testing.T) {
	ctx := context.Background()
	clk := newTestClock()
	m := NewMemory(time.Hour, clk.Now)

	tok, err := m.Create(ctx, 42)
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if tok == "" {
		t.Fatal("empty token")
	}

	uid, ok, err := m.Lookup(ctx, tok)
	if err != nil || !ok || uid != 42 {
		t.Fatalf("Lookup: uid=%d ok=%v err=%v", uid, ok, err)
	}

	if err := m.Delete(ctx, tok); err != nil {
		t.Fatalf("Delete: %v", err)
	}

	if _, ok, err := m.Lookup(ctx, tok); err != nil {
		t.Fatalf("Lookup after delete: %v", err)
	} else if ok {
		t.Fatal("token still valid after delete")
	}

	// Re-issuing Delete on a used token must remain safe and idempotent.
	if err := m.Delete(ctx, tok); err != nil {
		t.Fatalf("second Delete: %v", err)
	}
}

func TestMemoryExpiry(t *testing.T) {
	ctx := context.Background()
	clk := newTestClock()
	m := NewMemory(30*time.Minute, clk.Now)

	tok, err := m.Create(ctx, 7)
	if err != nil {
		t.Fatal(err)
	}

	clk.Advance(29 * time.Minute)
	if _, ok, _ := m.Lookup(ctx, tok); !ok {
		t.Fatal("token should still be valid at 29m")
	}

	clk.Advance(2 * time.Minute)
	if _, ok, _ := m.Lookup(ctx, tok); ok {
		t.Fatal("token should be expired at 31m")
	}
}

func TestMemoryTokensDiffer(t *testing.T) {
	ctx := context.Background()
	clk := newTestClock()
	m := NewMemory(time.Hour, clk.Now)

	seen := make(map[string]struct{}, 1000)
	for i := 0; i < 1000; i++ {
		tok, err := m.Create(ctx, 1)
		if err != nil {
			t.Fatal(err)
		}
		if _, dup := seen[tok]; dup {
			t.Fatalf("duplicate token %q", tok)
		}
		seen[tok] = struct{}{}
	}
}

func TestMemoryMalformedTokens(t *testing.T) {
	ctx := context.Background()
	clk := newTestClock()
	m := NewMemory(time.Hour, clk.Now)

	cases := []string{
		"",
		" ",
		"abc",
		"!!!!",
		strings.Repeat("A", maxTokenLen+1),
		strings.Repeat("A", 200),
		"not base64url +/=",
	}
	for _, tc := range cases {
		tc := tc
		t.Run(tc, func(t *testing.T) {
			_, ok, err := m.Lookup(ctx, tc)
			if err != nil {
				t.Fatalf("Lookup(%q): %v", tc, err)
			}
			if ok {
				t.Fatalf("Lookup(%q) returned ok", tc)
			}
		})
	}
}

func TestMemoryBound(t *testing.T) {
	ctx := context.Background()
	clk := newTestClock()
	m := NewMemory(time.Hour, clk.Now)

	for i := 0; i < maxMemorySessions+25; i++ {
		if _, err := m.Create(ctx, int64(i)); err != nil {
			t.Fatal(err)
		}
	}

	m.mu.Lock()
	n := len(m.sessions)
	m.mu.Unlock()

	if n > maxMemorySessions {
		t.Fatalf("got %d sessions, want at most %d", n, maxMemorySessions)
	}
}

func TestMemoryDeleteByUser(t *testing.T) {
	ctx := context.Background()
	clk := newTestClock()
	m := NewMemory(time.Hour, clk.Now)

	tok1, err := m.Create(ctx, 42)
	if err != nil {
		t.Fatal(err)
	}
	tok2, err := m.Create(ctx, 42)
	if err != nil {
		t.Fatal(err)
	}
	other, err := m.Create(ctx, 7)
	if err != nil {
		t.Fatal(err)
	}

	if err := m.DeleteByUser(ctx, 42); err != nil {
		t.Fatalf("DeleteByUser: %v", err)
	}

	for _, tok := range []string{tok1, tok2} {
		if _, ok, err := m.Lookup(ctx, tok); err != nil {
			t.Fatalf("Lookup: %v", err)
		} else if ok {
			t.Fatal("deleted user's session is still valid")
		}
	}
	uid, ok, err := m.Lookup(ctx, other)
	if err != nil {
		t.Fatalf("Lookup other user: %v", err)
	}
	if !ok || uid != 7 {
		t.Fatalf("other user's session: uid=%d ok=%v", uid, ok)
	}
}

func TestTokenFormat(t *testing.T) {
	tok, err := newToken()
	if err != nil {
		t.Fatal(err)
	}
	if !validTokenFormat(tok) {
		t.Fatalf("generated token %q not valid", tok)
	}
	b, err := base64.RawURLEncoding.DecodeString(tok)
	if err != nil {
		t.Fatalf("decode: %v", err)
	}
	if len(b) != tokenBytes {
		t.Fatalf("decoded len %d, want %d", len(b), tokenBytes)
	}
}
