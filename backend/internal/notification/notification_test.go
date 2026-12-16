package notification

import (
	"context"
	"testing"

	"headless/backend/internal/pgtest"
)

func runStoreTests(t *testing.T, store Store) {
	ctx := context.Background()

	// Add and duplicate detection.
	n1 := Notification{UserID: 1, OrderID: 10, OrderNumber: "1001", Type: "payment_success", TotalMinor: 500}
	saved1, created1, err := store.Add(ctx, n1)
	if err != nil {
		t.Fatalf("Add: %v", err)
	}
	if !created1 {
		t.Fatalf("first Add created = false, want true")
	}
	if saved1.ID == 0 {
		t.Fatalf("saved ID = 0, want non-zero")
	}
	if saved1.CreatedAt.IsZero() {
		t.Fatalf("CreatedAt zero")
	}
	if saved1.Read {
		t.Fatalf("new notification Read = true, want false")
	}

	// Duplicate returns created=false and same ID.
	saved2, created2, err := store.Add(ctx, n1)
	if err != nil {
		t.Fatalf("Add duplicate: %v", err)
	}
	if created2 {
		t.Fatalf("duplicate created = true, want false")
	}
	if saved2.ID != saved1.ID {
		t.Fatalf("duplicate ID = %d, want %d", saved2.ID, saved1.ID)
	}

	// Add second notification for same user, different order.
	n2 := Notification{UserID: 1, OrderID: 11, OrderNumber: "1002", Type: "shipped", TotalMinor: 700}
	newest, _, err := store.Add(ctx, n2)
	if err != nil {
		t.Fatalf("Add second: %v", err)
	}

	// List returns newest first and unread count.
	items, unread, err := store.List(ctx, 1, 10)
	if err != nil {
		t.Fatalf("List: %v", err)
	}
	if len(items) != 2 {
		t.Fatalf("List length = %d, want 2", len(items))
	}
	if items[0].ID != newest.ID || items[0].ID == 0 {
		t.Fatalf("first item ID = %d, want newest (not zero)", items[0].ID)
	}
	if items[1].ID != saved1.ID {
		t.Fatalf("second item ID = %d, want %d", items[1].ID, saved1.ID)
	}
	if unread != 2 {
		t.Fatalf("unread = %d, want 2", unread)
	}

	// Limit works.
	limited, _, err := store.List(ctx, 1, 1)
	if err != nil {
		t.Fatalf("List limit: %v", err)
	}
	if len(limited) != 1 || limited[0].ID != newest.ID {
		t.Fatalf("limited list = %v, want only newest", limited)
	}

	// Mark all read.
	if err := store.MarkAllRead(ctx, 1); err != nil {
		t.Fatalf("MarkAllRead: %v", err)
	}
	items, unread, err = store.List(ctx, 1, 10)
	if err != nil {
		t.Fatalf("List after read: %v", err)
	}
	if unread != 0 {
		t.Fatalf("unread after MarkAllRead = %d, want 0", unread)
	}
	for _, n := range items {
		if !n.Read {
			t.Fatalf("notification %d not marked read", n.ID)
		}
	}

	// Isolation: user 2 has no notifications.
	items2, unread2, err := store.List(ctx, 2, 10)
	if err != nil {
		t.Fatalf("List user2: %v", err)
	}
	if len(items2) != 0 || unread2 != 0 {
		t.Fatalf("user2 has items = %v, unread = %d, want empty", items2, unread2)
	}
}

func TestMemoryStore(t *testing.T) {
	runStoreTests(t, NewMemory())
}

func TestPGStore(t *testing.T) {
	pool := pgtest.New(t)
	runStoreTests(t, NewPG(pool))
}
