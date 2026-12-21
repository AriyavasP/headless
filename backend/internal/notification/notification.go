package notification

import (
	"context"
	"sync"
	"time"
)

// Notification is a stored order status event for a user.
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
}

// Store persists order notifications.
type Store interface {
	// Add inserts n unless a row with the same (order_id, type) exists. created is false for a duplicate.
	Add(ctx context.Context, n Notification) (saved Notification, created bool, err error)
	// List returns the newest `limit` notifications of the user and the total unread count of the user.
	List(ctx context.Context, userID int64, limit int) ([]Notification, int, error)
	MarkAllRead(ctx context.Context, userID int64) error
	MarkRead(ctx context.Context, userID, id int64) error
}

// NewMemory returns an in-memory Store for tests and mock mode.
func NewMemory() Store {
	return &memoryStore{
		nextID: 1,
		byUser: make(map[int64][]Notification),
	}
}

type memoryStore struct {
	mu     sync.Mutex
	nextID int64
	byUser map[int64][]Notification
}

func (m *memoryStore) Add(_ context.Context, n Notification) (Notification, bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	for _, existing := range m.byUser[n.UserID] {
		if existing.OrderID == n.OrderID && existing.Type == n.Type {
			return existing, false, nil
		}
	}

	n.ID = m.nextID
	m.nextID++
	n.CreatedAt = time.Now().UTC()
	n.Read = false
	m.byUser[n.UserID] = append(m.byUser[n.UserID], n)
	return n, true, nil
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
