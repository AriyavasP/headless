package notification

import (
	"context"
	"errors"
	"sort"
	"sync"
	"time"
)

// Notification is a stored order status event or announcement for a user.
type Notification struct {
	ID               int64
	UserID           int64
	OrderID          int64
	OrderNumber      string
	Type             string
	TotalMinor       int64
	TrackingProvider string
	TrackingNumber   string
	CreatedAt        time.Time
	Read             bool
	AnnouncementID   int64
	Title            string
	Body             string
	Href             string
	CouponCode       string
	Severity         string
	ExpiresAt        *time.Time
}

// Announcement is a non-order announcement delivered to one user, an explicit list of users, or every known user.
// AudienceUserID != 0 targets a single user.
// len(AudienceUserIDs) > 0 targets exactly those users, de-duplicated, with ids <= 0 ignored.
// Both empty targets every known user.
// AudienceUserID and AudienceUserIDs must not both be set.
type Announcement struct {
	IdempotencyKey                                string
	Type, Title, Body, Href, CouponCode, Severity string
	AudienceUserID                                int64 // nonzero targets one user
	AudienceUserIDs                               []int64
	ExpiresAt                                     *time.Time
}

// ErrAmbiguousAudience is returned when both AudienceUserID and AudienceUserIDs are set.
var ErrAmbiguousAudience = errors.New("ambiguous announcement audience")

// Store persists order notifications and announcements.
type Store interface {
	// Add inserts n unless a row with the same (order_id, type) exists. created is false for a duplicate.
	Add(ctx context.Context, n Notification) (saved Notification, created bool, err error)
	// List returns the newest `limit` notifications of the user and the total unread count of the user.
	List(ctx context.Context, userID int64, limit int) ([]Notification, int, error)
	MarkAllRead(ctx context.Context, userID int64) error
	MarkRead(ctx context.Context, userID, id int64) error
	// Announce stores an announcement and delivers it to the target audience.
	// created is false when IdempotencyKey was already used.
	Announce(ctx context.Context, a Announcement) (announcementID int64, delivered []Notification, created bool, err error)
}

// NewMemory returns an in-memory Store for tests and mock mode.
func NewMemory() Store {
	return &memoryStore{
		nextID:             1,
		nextAnnouncementID: 1,
		announcementKeys:   make(map[string]int64),
		byUser:             make(map[int64][]Notification),
	}
}

type memoryStore struct {
	mu                 sync.Mutex
	nextID             int64
	nextAnnouncementID int64
	announcementKeys   map[string]int64
	byUser             map[int64][]Notification
}

func (m *memoryStore) Add(_ context.Context, n Notification) (Notification, bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if n.OrderID > 0 {
		for _, existing := range m.byUser[n.UserID] {
			if existing.OrderID == n.OrderID && existing.Type == n.Type {
				return existing, false, nil
			}
		}
	}

	n.ID = m.nextID
	m.nextID++
	n.CreatedAt = time.Now().UTC()
	n.Read = false
	m.byUser[n.UserID] = append(m.byUser[n.UserID], n)
	return n, true, nil
}

func (m *memoryStore) Announce(_ context.Context, a Announcement) (int64, []Notification, bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if a.AudienceUserID != 0 && len(a.AudienceUserIDs) > 0 {
		return 0, nil, false, ErrAmbiguousAudience
	}

	if a.IdempotencyKey != "" {
		if id, ok := m.announcementKeys[a.IdempotencyKey]; ok {
			return id, nil, false, nil
		}
	}

	announcementID := m.nextAnnouncementID
	m.nextAnnouncementID++
	if a.IdempotencyKey != "" {
		m.announcementKeys[a.IdempotencyKey] = announcementID
	}

	var users []int64
	switch {
	case len(a.AudienceUserIDs) > 0:
		users = normalizeAudienceUserIDs(a.AudienceUserIDs)
	case a.AudienceUserID != 0:
		users = []int64{a.AudienceUserID}
	default:
		// Both audience fields are empty, so deliver to every userID present in byUser.
		for userID := range m.byUser {
			users = append(users, userID)
		}
	}

	now := time.Now().UTC()
	delivered := make([]Notification, 0, len(users))
	for _, userID := range users {
		n := Notification{
			ID:             m.nextID,
			UserID:         userID,
			OrderID:        0,
			OrderNumber:    "",
			Type:           a.Type,
			TotalMinor:     0,
			CreatedAt:      now,
			Read:           false,
			AnnouncementID: announcementID,
			Title:          a.Title,
			Body:           a.Body,
			Href:           a.Href,
			CouponCode:     a.CouponCode,
			Severity:       a.Severity,
			ExpiresAt:      a.ExpiresAt,
		}
		m.nextID++
		m.byUser[userID] = append(m.byUser[userID], n)
		delivered = append(delivered, n)
	}
	return announcementID, delivered, true, nil
}

func normalizeAudienceUserIDs(ids []int64) []int64 {
	seen := make(map[int64]struct{}, len(ids))
	out := make([]int64, 0, len(ids))
	for _, id := range ids {
		if id <= 0 {
			continue
		}
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		out = append(out, id)
	}
	sort.Slice(out, func(i, j int) bool { return out[i] < out[j] })
	return out
}

func (m *memoryStore) List(_ context.Context, userID int64, limit int) ([]Notification, int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	all := m.byUser[userID]
	unread := 0
	for _, n := range all {
		if !n.Read {
			unread++
		}
	}

	if limit <= 0 {
		limit = 20
	}
	if limit > len(all) {
		limit = len(all)
	}
	out := make([]Notification, limit)
	for i := 0; i < limit; i++ {
		out[i] = all[len(all)-1-i]
	}
	return out, unread, nil
}

func (m *memoryStore) MarkAllRead(_ context.Context, userID int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	list := m.byUser[userID]
	for i := range list {
		list[i].Read = true
	}
	m.byUser[userID] = list
	return nil
}

func (m *memoryStore) MarkRead(_ context.Context, userID, id int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	list := m.byUser[userID]
	for i := range list {
		if list[i].ID == id {
			list[i].Read = true
			break
		}
	}
	m.byUser[userID] = list
	return nil
}
