package linker

import (
	"context"
	"errors"
	"testing"

	"headless/backend/internal/authprov"
	"headless/backend/internal/wpauth"
)

func TestResolve(t *testing.T) {
	ctx := context.Background()
	trusted := map[string]bool{"google": true, "mock": true}

	t.Run("existing identity", func(t *testing.T) {
		ids := NewMemoryIdentities()
		_ = ids.Save(ctx, "google", "sub1", 42)
		l := New(ids, wpauth.NewMock(), trusted)
		uid, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub1", Email: "x@y.com", EmailVerified: true})
		if err != nil || uid != 42 {
			t.Fatalf("uid=%d err=%v", uid, err)
		}
	})

	t.Run("verified google auto link", func(t *testing.T) {
		wp := wpauth.NewMock()
		id := wp.Add("alice@example.com", "pw", "Alice", true)
		ids := NewMemoryIdentities()
		l := New(ids, wp, trusted)
		uid, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub2", Email: "alice@example.com", EmailVerified: true})
		if err != nil {
			t.Fatal(err)
		}
		if uid != int64(id) {
			t.Fatalf("uid=%d want %d", uid, id)
		}
		saved, ok, _ := ids.Find(ctx, "google", "sub2")
		if !ok || saved != int64(id) {
			t.Fatalf("not saved")
		}
	})

	t.Run("untrusted provider", func(t *testing.T) {
		wp := wpauth.NewMock()
		wp.Add("alice@example.com", "pw", "Alice", true)
		l := New(NewMemoryIdentities(), wp, trusted)
		_, err := l.Resolve(ctx, "line", authprov.Identity{Subject: "sub3", Email: "alice@example.com", EmailVerified: true})
		if !errors.Is(err, ErrNeedsPassword) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("admin auto link disallowed", func(t *testing.T) {
		wp := wpauth.NewMock()
		wp.Add("admin@example.com", "pw", "Admin", false)
		l := New(NewMemoryIdentities(), wp, trusted)
		_, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub4", Email: "admin@example.com", EmailVerified: true})
		if !errors.Is(err, ErrNeedsPassword) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("new user registered", func(t *testing.T) {
		wp := wpauth.NewMock()
		ids := NewMemoryIdentities()
		l := New(ids, wp, trusted)
		uid, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub5", Email: "new@example.com", EmailVerified: true})
		if err != nil {
			t.Fatal(err)
		}
		if uid == 0 {
			t.Fatal("zero uid")
		}
		saved, ok, _ := ids.Find(ctx, "google", "sub5")
		if !ok || saved != uid {
			t.Fatalf("not saved")
		}
	})

	t.Run("second login reuses", func(t *testing.T) {
		wp := wpauth.NewMock()
		ids := NewMemoryIdentities()
		l := New(ids, wp, trusted)
		id1 := authprov.Identity{Subject: "sub6", Email: "reuse@example.com", EmailVerified: true}
		uid1, err := l.Resolve(ctx, "google", id1)
		if err != nil {
			t.Fatal(err)
		}
		uid2, err := l.Resolve(ctx, "google", id1)
		if err != nil {
			t.Fatal(err)
		}
		if uid1 != uid2 {
			t.Fatalf("%d != %d", uid1, uid2)
		}
	})

	t.Run("no email", func(t *testing.T) {
		l := New(NewMemoryIdentities(), wpauth.NewMock(), trusted)
		_, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub7", EmailVerified: true})
		if !errors.Is(err, ErrNoEmail) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("unverified", func(t *testing.T) {
		l := New(NewMemoryIdentities(), wpauth.NewMock(), trusted)
		_, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub8", Email: "x@y.com", EmailVerified: false})
		if !errors.Is(err, ErrUnverifiedEmail) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("unavailable", func(t *testing.T) {
		l := New(NewMemoryIdentities(), unavailableClient{wpauth.NewMock()}, trusted)
		_, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub9", Email: "x@y.com", EmailVerified: true})
		if !errors.Is(err, ErrUnavailable) {
			t.Fatalf("err=%v", err)
		}
	})
}

type unavailableClient struct {
	wpauth.Client
}

func (unavailableClient) Lookup(ctx context.Context, email string) (wpauth.Lookup, error) {
	return wpauth.Lookup{}, wpauth.ErrUnavailable
}
