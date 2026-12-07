package linker

import (
	"testing"
	"time"

	"headless/backend/internal/authprov"
)

func TestPendingPutTake(t *testing.T) {
	now := time.Now()
	p := NewPending(10*time.Minute, func() time.Time { return now })
	id := authprov.Identity{Subject: "sub", Email: "e@example.com", EmailVerified: true}
	token, err := p.Put("mock", id)
	if err != nil {
		t.Fatal(err)
	}
	if token == "" {
		t.Fatal("empty token")
	}
	prov, got, ok := p.Take(token)
	if !ok {
		t.Fatal("take failed")
	}
	if prov != "mock" {
		t.Fatalf("provider %q", prov)
	}
	if got.Subject != id.Subject || got.Email != id.Email || got.EmailVerified != id.EmailVerified {
		t.Fatalf("id mismatch: %+v", got)
	}
	if _, _, ok := p.Take(token); ok {
		t.Fatal("second take should fail")
	}
}

func TestPendingExpired(t *testing.T) {
	now := time.Now()
	p := NewPending(10*time.Minute, func() time.Time { return now })
	id := authprov.Identity{Subject: "sub", Email: "e@example.com"}
	token, err := p.Put("mock", id)
	if err != nil {
		t.Fatal(err)
	}
	now = now.Add(11 * time.Minute)
	if _, _, ok := p.Take(token); ok {
		t.Fatal("expired take should fail")
	}
	p.mu.Lock()
	_, exists := p.m[token]
	p.mu.Unlock()
	if exists {
		t.Fatal("expired token not removed")
	}
}
