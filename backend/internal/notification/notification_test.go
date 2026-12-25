package notification

import (
	"context"
	"testing"
	"time"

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

func runMarkReadTests(t *testing.T, store Store) {
	ctx := context.Background()

	n1, _, err := store.Add(ctx, Notification{UserID: 1, OrderID: 20, OrderNumber: "2001", Type: "payment_success", TotalMinor: 100})
	if err != nil {
		t.Fatalf("Add n1: %v", err)
	}
	n2, _, err := store.Add(ctx, Notification{UserID: 1, OrderID: 21, OrderNumber: "2002", Type: "shipped", TotalMinor: 200})
	if err != nil {
		t.Fatalf("Add n2: %v", err)
	}
	n3, _, err := store.Add(ctx, Notification{UserID: 2, OrderID: 22, OrderNumber: "2003", Type: "payment_success", TotalMinor: 300})
	if err != nil {
		t.Fatalf("Add n3: %v", err)
	}

	// Mark n1 read for user 1.
	if err := store.MarkRead(ctx, 1, n1.ID); err != nil {
		t.Fatalf("MarkRead: %v", err)
	}

	items, unread, err := store.List(ctx, 1, 10)
	if err != nil {
		t.Fatalf("List after MarkRead: %v", err)
	}
	if unread != 1 {
		t.Fatalf("unread after MarkRead = %d, want 1", unread)
	}
	for _, item := range items {
		if item.ID == n1.ID && !item.Read {
			t.Fatalf("n1 not marked read")
		}
		if item.ID == n2.ID && item.Read {
			t.Fatalf("n2 unexpectedly read")
		}
	}

	// Mark foreign id: n3 belongs to user2, try mark read as user1.
	if err := store.MarkRead(ctx, 1, n3.ID); err != nil {
		t.Fatalf("MarkRead foreign: %v", err)
	}
	items2, unread2, err := store.List(ctx, 2, 10)
	if err != nil {
		t.Fatalf("List user2 after foreign MarkRead: %v", err)
	}
	if unread2 != 1 {
		t.Fatalf("user2 unread = %d, want 1", unread2)
	}
	for _, item := range items2 {
		if item.ID == n3.ID && item.Read {
			t.Fatalf("foreign notification marked read")
		}
	}

	// Repeating mark read is fine.
	if err := store.MarkRead(ctx, 1, n1.ID); err != nil {
		t.Fatalf("MarkRead repeat: %v", err)
	}

	// Unknown id no-op.
	if err := store.MarkRead(ctx, 1, 9999); err != nil {
		t.Fatalf("MarkRead unknown: %v", err)
	}
}

func TestMemoryStore(t *testing.T) {
	runStoreTests(t, NewMemory())
	runMarkReadTests(t, NewMemory())
}

func TestPGStore(t *testing.T) {
	pool := pgtest.New(t)
	runStoreTests(t, NewPG(pool))
	runMarkReadTests(t, NewPG(pool))
}

func TestMemoryAnnounceAllKnownUsers(t *testing.T) {
	ctx := context.Background()
	store := NewMemory()

	if _, _, err := store.Add(ctx, Notification{UserID: 1, OrderID: 10, OrderNumber: "1001", Type: "payment_success"}); err != nil {
		t.Fatalf("seed user1: %v", err)
	}
	if _, _, err := store.Add(ctx, Notification{UserID: 2, OrderID: 11, OrderNumber: "1002", Type: "payment_success"}); err != nil {
		t.Fatalf("seed user2: %v", err)
	}

	annID, delivered, created, err := store.Announce(ctx, Announcement{
		Type:  "campaign",
		Title: "Sale",
		Body:  "20% off",
	})
	if err != nil {
		t.Fatalf("Announce: %v", err)
	}
	if !created {
		t.Fatalf("created = false, want true")
	}
	if annID == 0 {
		t.Fatalf("announcement ID = 0, want non-zero")
	}
	if len(delivered) != 2 {
		t.Fatalf("delivered length = %d, want 2", len(delivered))
	}

	seen := make(map[int64]bool)
	for _, n := range delivered {
		if n.UserID != 1 && n.UserID != 2 {
			t.Fatalf("delivered user ID = %d, want 1 or 2", n.UserID)
		}
		seen[n.UserID] = true
		if n.ID == 0 {
			t.Fatalf("delivered notification ID = 0")
		}
		if n.AnnouncementID != annID {
			t.Fatalf("AnnouncementID = %d, want %d", n.AnnouncementID, annID)
		}
		if n.OrderID != 0 {
			t.Fatalf("OrderID = %d, want 0", n.OrderID)
		}
		if n.Type != "campaign" || n.Title != "Sale" || n.Body != "20% off" {
			t.Fatalf("delivered notification = %+v, want announcement fields", n)
		}
		if n.CreatedAt.IsZero() {
			t.Fatalf("CreatedAt zero")
		}
		if n.Read {
			t.Fatalf("new delivered notification Read = true, want false")
		}
	}
	if !seen[1] || !seen[2] {
		t.Fatalf("seen users = %v, want 1 and 2", seen)
	}

	for _, userID := range []int64{1, 2} {
		items, _, err := store.List(ctx, userID, 10)
		if err != nil {
			t.Fatalf("List user %d: %v", userID, err)
		}
		found := false
		for _, item := range items {
			if item.AnnouncementID == annID {
				found = true
				break
			}
		}
		if !found {
			t.Fatalf("user %d missing announcement %d", userID, annID)
		}
	}
}

func TestMemoryAnnounceOneUser(t *testing.T) {
	ctx := context.Background()
	store := NewMemory()

	if _, _, err := store.Add(ctx, Notification{UserID: 1, OrderID: 12, OrderNumber: "1003", Type: "payment_success"}); err != nil {
		t.Fatalf("seed user1: %v", err)
	}
	if _, _, err := store.Add(ctx, Notification{UserID: 2, OrderID: 13, OrderNumber: "1004", Type: "payment_success"}); err != nil {
		t.Fatalf("seed user2: %v", err)
	}

	annID, delivered, created, err := store.Announce(ctx, Announcement{
		Type:           "system",
		Title:          "Maintenance",
		AudienceUserID: 2,
	})
	if err != nil {
		t.Fatalf("Announce: %v", err)
	}
	if !created {
		t.Fatalf("created = false, want true")
	}
	if len(delivered) != 1 || delivered[0].UserID != 2 {
		t.Fatalf("delivered = %+v, want only user 2", delivered)
	}
	if delivered[0].AnnouncementID != annID {
		t.Fatalf("AnnouncementID = %d, want %d", delivered[0].AnnouncementID, annID)
	}

	items1, _, err := store.List(ctx, 1, 10)
	if err != nil {
		t.Fatalf("List user1: %v", err)
	}
	for _, item := range items1 {
		if item.AnnouncementID == annID {
			t.Fatalf("user1 unexpectedly has announcement %d", annID)
		}
	}

	items2, _, err := store.List(ctx, 2, 10)
	if err != nil {
		t.Fatalf("List user2: %v", err)
	}
	found := false
	for _, item := range items2 {
		if item.AnnouncementID == annID {
			found = true
			break
		}
	}
	if !found {
		t.Fatalf("user2 missing announcement %d", annID)
	}
}

func TestMemoryAnnounceIdempotency(t *testing.T) {
	ctx := context.Background()
	store := NewMemory()

	if _, _, err := store.Add(ctx, Notification{UserID: 1, OrderID: 14, OrderNumber: "1005", Type: "payment_success"}); err != nil {
		t.Fatalf("seed user1: %v", err)
	}

	ann := Announcement{
		IdempotencyKey: "campaign-1",
		Type:           "campaign",
		Title:          "Sale",
	}
	id1, delivered1, created1, err := store.Announce(ctx, ann)
	if err != nil {
		t.Fatalf("Announce: %v", err)
	}
	if !created1 {
		t.Fatalf("first created = false, want true")
	}
	if len(delivered1) != 1 {
		t.Fatalf("first delivered length = %d, want 1", len(delivered1))
	}

	id2, delivered2, created2, err := store.Announce(ctx, ann)
	if err != nil {
		t.Fatalf("Announce duplicate: %v", err)
	}
	if created2 {
		t.Fatalf("duplicate created = true, want false")
	}
	if id2 != id1 {
		t.Fatalf("duplicate announcement ID = %d, want %d", id2, id1)
	}
	if len(delivered2) != 0 {
		t.Fatalf("duplicate delivered length = %d, want 0", len(delivered2))
	}

	items, _, err := store.List(ctx, 1, 10)
	if err != nil {
		t.Fatalf("List: %v", err)
	}
	count := 0
	for _, item := range items {
		if item.AnnouncementID == id1 {
			count++
		}
	}
	if count != 1 {
		t.Fatalf("announcement notification count = %d, want 1", count)
	}
}

func TestMemoryAnnounceIDsShareSequence(t *testing.T) {
	ctx := context.Background()
	store := NewMemory()

	order1, _, err := store.Add(ctx, Notification{UserID: 1, OrderID: 30, OrderNumber: "3001", Type: "payment_success"})
	if err != nil {
		t.Fatalf("Add order1: %v", err)
	}
	annID, delivered, _, err := store.Announce(ctx, Announcement{Type: "campaign", Title: "Sale", AudienceUserID: 1})
	if err != nil {
		t.Fatalf("Announce: %v", err)
	}
	if annID == 0 {
		t.Fatalf("announcement ID = 0, want non-zero")
	}
	if len(delivered) != 1 {
		t.Fatalf("delivered length = %d, want 1", len(delivered))
	}
	annNoteID := delivered[0].ID
	if annNoteID <= order1.ID {
		t.Fatalf("announcement notification ID = %d, want > %d", annNoteID, order1.ID)
	}

	order2, _, err := store.Add(ctx, Notification{UserID: 1, OrderID: 31, OrderNumber: "3002", Type: "shipped"})
	if err != nil {
		t.Fatalf("Add order2: %v", err)
	}
	if order2.ID <= annNoteID {
		t.Fatalf("second order notification ID = %d, want > %d", order2.ID, annNoteID)
	}

	items, _, err := store.List(ctx, 1, 10)
	if err != nil {
		t.Fatalf("List: %v", err)
	}
	if len(items) != 3 {
		t.Fatalf("List length = %d, want 3", len(items))
	}
	want := []int64{order2.ID, annNoteID, order1.ID}
	for i := range want {
		if items[i].ID != want[i] {
			t.Fatalf("List[%d].ID = %d, want %d", i, items[i].ID, want[i])
		}
	}
	if items[0].ID <= items[1].ID || items[1].ID <= items[2].ID {
		t.Fatalf("List IDs not strictly decreasing: %d, %d, %d", items[0].ID, items[1].ID, items[2].ID)
	}
}

func TestMemoryListAnnouncementFields(t *testing.T) {
	ctx := context.Background()
	store := NewMemory()

	if _, _, err := store.Add(ctx, Notification{UserID: 1, OrderID: 40, OrderNumber: "4001", Type: "payment_success"}); err != nil {
		t.Fatalf("seed user1: %v", err)
	}

	expires := time.Now().UTC().Add(time.Hour)
	annID, _, created, err := store.Announce(ctx, Announcement{
		Type:           "campaign",
		Title:          "Spring Sale",
		Body:           "20% off everything",
		Href:           "/sale",
		CouponCode:     "SPRING",
		Severity:       "info",
		AudienceUserID: 1,
		ExpiresAt:      &expires,
	})
	if err != nil {
		t.Fatalf("Announce: %v", err)
	}
	if !created {
		t.Fatalf("created = false, want true")
	}

	items, _, err := store.List(ctx, 1, 10)
	if err != nil {
		t.Fatalf("List: %v", err)
	}
	if len(items) != 2 {
		t.Fatalf("List length = %d, want 2", len(items))
	}

	var got *Notification
	for i := range items {
		if items[i].AnnouncementID == annID {
			got = &items[i]
			break
		}
	}
	if got == nil {
		t.Fatalf("announcement not found in List")
	}
	if got.Type != "campaign" || got.Title != "Spring Sale" || got.Body != "20% off everything" ||
		got.Href != "/sale" || got.CouponCode != "SPRING" || got.Severity != "info" {
		t.Fatalf("announcement fields = %+v, want all announcement fields", *got)
	}
	if got.ExpiresAt == nil || !got.ExpiresAt.Equal(expires) {
		t.Fatalf("ExpiresAt = %v, want %v", got.ExpiresAt, expires)
	}
	if got.OrderID != 0 || got.OrderNumber != "" {
		t.Fatalf("order fields = (%d, %q), want (0, \"\")", got.OrderID, got.OrderNumber)
	}
}

func TestMemoryOrderDedupeStillWorks(t *testing.T) {
	ctx := context.Background()
	store := NewMemory()

	// Announcement rows have OrderID 0 and must not collide with order dedupe.
	if _, _, _, err := store.Announce(ctx, Announcement{Type: "payment_success", Title: "Info", AudienceUserID: 1}); err != nil {
		t.Fatalf("Announce: %v", err)
	}

	n := Notification{UserID: 1, OrderID: 50, OrderNumber: "5001", Type: "payment_success", TotalMinor: 500}
	first, created, err := store.Add(ctx, n)
	if err != nil {
		t.Fatalf("first Add: %v", err)
	}
	if !created {
		t.Fatalf("first Add created = false, want true")
	}
	if first.ID == 0 {
		t.Fatalf("first Add ID = 0, want non-zero")
	}

	second, created, err := store.Add(ctx, n)
	if err != nil {
		t.Fatalf("duplicate Add: %v", err)
	}
	if created {
		t.Fatalf("duplicate Add created = true, want false")
	}
	if second.ID != first.ID {
		t.Fatalf("duplicate Add ID = %d, want %d", second.ID, first.ID)
	}

	// Add with OrderID 0 does not dedupe.
	a, created, err := store.Add(ctx, Notification{UserID: 1, OrderID: 0, Type: "payment_success"})
	if err != nil {
		t.Fatalf("Add OrderID 0: %v", err)
	}
	if !created {
		t.Fatalf("Add OrderID 0 created = false, want true")
	}
	b, created, err := store.Add(ctx, Notification{UserID: 1, OrderID: 0, Type: "payment_success"})
	if err != nil {
		t.Fatalf("second Add OrderID 0: %v", err)
	}
	if !created {
		t.Fatalf("second Add OrderID 0 created = false, want true")
	}
	if a.ID == b.ID {
		t.Fatalf("OrderID 0 Add IDs equal: %d", a.ID)
	}
}

func TestMemoryAnnounceUserIDList(t *testing.T) {
	ctx := context.Background()
	store := NewMemory()

	if _, _, err := store.Add(ctx, Notification{UserID: 1, OrderID: 60, OrderNumber: "6001", Type: "payment_success"}); err != nil {
		t.Fatalf("seed user1: %v", err)
	}
	seed4, _, err := store.Add(ctx, Notification{UserID: 4, OrderID: 61, OrderNumber: "6002", Type: "payment_success"})
	if err != nil {
		t.Fatalf("seed user4: %v", err)
	}

	annID, delivered, created, err := store.Announce(ctx, Announcement{
		Type:            "campaign",
		Title:           "Targeted",
		AudienceUserIDs: []int64{3, 1, 3, 0, -2, 2},
	})
	if err != nil {
		t.Fatalf("Announce: %v", err)
	}
	if !created {
		t.Fatalf("created = false, want true")
	}
	if annID == 0 {
		t.Fatalf("announcement ID = 0, want non-zero")
	}

	wantUsers := []int64{1, 2, 3}
	if len(delivered) != len(wantUsers) {
		t.Fatalf("delivered length = %d, want %d", len(delivered), len(wantUsers))
	}
	wantFirstID := seed4.ID + 1
	for i, n := range delivered {
		if n.UserID != wantUsers[i] {
			t.Fatalf("delivered[%d].UserID = %d, want %d", i, n.UserID, wantUsers[i])
		}
		if n.ID != wantFirstID+int64(i) {
			t.Fatalf("delivered[%d].ID = %d, want %d", i, n.ID, wantFirstID+int64(i))
		}
		if n.AnnouncementID != annID {
			t.Fatalf("delivered[%d].AnnouncementID = %d, want %d", i, n.AnnouncementID, annID)
		}
	}

	next, _, err := store.Add(ctx, Notification{UserID: 1, OrderID: 62, OrderNumber: "6003", Type: "shipped"})
	if err != nil {
		t.Fatalf("Add after announce: %v", err)
	}
	if next.ID != delivered[len(delivered)-1].ID+1 {
		t.Fatalf("next notification ID = %d, want %d", next.ID, delivered[len(delivered)-1].ID+1)
	}

	for _, userID := range []int64{2, 3} {
		items, _, err := store.List(ctx, userID, 10)
		if err != nil {
			t.Fatalf("List user %d: %v", userID, err)
		}
		if len(items) != 1 || items[0].AnnouncementID != annID {
			t.Fatalf("user %d items = %+v, want only announcement %d", userID, items, annID)
		}
	}

	items4, _, err := store.List(ctx, 4, 10)
	if err != nil {
		t.Fatalf("List user4: %v", err)
	}
	for _, item := range items4 {
		if item.AnnouncementID == annID {
			t.Fatalf("user4 unexpectedly has announcement %d", annID)
		}
	}
}

func TestMemoryAnnounceUserIDListIdempotency(t *testing.T) {
	ctx := context.Background()
	store := NewMemory()

	ann := Announcement{
		IdempotencyKey:  "list-1",
		Type:            "campaign",
		Title:           "Targeted",
		AudienceUserIDs: []int64{1, 2},
	}
	id1, delivered1, created1, err := store.Announce(ctx, ann)
	if err != nil {
		t.Fatalf("Announce: %v", err)
	}
	if !created1 {
		t.Fatalf("first created = false, want true")
	}
	if len(delivered1) != 2 {
		t.Fatalf("first delivered length = %d, want 2", len(delivered1))
	}

	id2, delivered2, created2, err := store.Announce(ctx, ann)
	if err != nil {
		t.Fatalf("Announce duplicate: %v", err)
	}
	if created2 {
		t.Fatalf("duplicate created = true, want false")
	}
	if id2 != id1 {
		t.Fatalf("duplicate announcement ID = %d, want %d", id2, id1)
	}
	if len(delivered2) != 0 {
		t.Fatalf("duplicate delivered length = %d, want 0", len(delivered2))
	}
}

func TestMemoryAnnounceAmbiguousAudience(t *testing.T) {
	ctx := context.Background()
	store := NewMemory()

	annID, delivered, created, err := store.Announce(ctx, Announcement{
		Type:            "campaign",
		Title:           "Ambiguous",
		AudienceUserID:  1,
		AudienceUserIDs: []int64{2},
	})
	if err != ErrAmbiguousAudience {
		t.Fatalf("err = %v, want %v", err, ErrAmbiguousAudience)
	}
	if annID != 0 || len(delivered) != 0 || created {
		t.Fatalf("result = (%d, %v, %v), want (0, empty, false)", annID, delivered, created)
	}
}
