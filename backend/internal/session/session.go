package session

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"sync"
	"time"
)

const (
	tokenBytes        = 32
	maxTokenLen       = 128
	defaultTTL        = 30 * 24 * time.Hour
	maxMemorySessions = 10000
)

// Store persists and resolves session tokens.
type Store interface {
	Create(ctx context.Context, wpUserID int64) (token string, err error)
	Lookup(ctx context.Context, token string) (wpUserID int64, ok bool, err error)
	Delete(ctx context.Context, token string) error
	DeleteByUser(ctx context.Context, wpUserID int64) error
}

func newToken() (string, error) {
	b := make([]byte, tokenBytes)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func hashToken(token string) [32]byte {
	return sha256.Sum256([]byte(token))
}

// validTokenFormat rejects empty, oversized, and undecodable tokens without
// touching any storage backend.
func validTokenFormat(token string) bool {
	if token == "" || len(token) > maxTokenLen {
		return false
	}
	b, err := base64.RawURLEncoding.DecodeString(token)
	if err != nil {
		return false
	}
	return len(b) == tokenBytes
}

type memSession struct {
	wpUserID  int64
	expiresAt time.Time
}

// Memory is an in-process Store for tests and mock mode.
type Memory struct {
	mu       sync.Mutex
	sessions map[[32]byte]memSession
	ttl      time.Duration
	now      func() time.Time
}

// NewMemory constructs an in-memory store. ttl <= 0 falls back to 30 days.
// now nil falls back to time.Now.
func NewMemory(ttl time.Duration, now func() time.Time) *Memory {
	if ttl <= 0 {
		ttl = defaultTTL
	}
	if now == nil {
		now = time.Now
	}
	return &Memory{
		sessions: make(map[[32]byte]memSession),
		ttl:      ttl,
		now:      now,
	}
}

func (m *Memory) Create(_ context.Context, wpUserID int64) (string, error) {
	token, err := newToken()
	if err != nil {
		return "", err
	}
	h := hashToken(token)

	m.mu.Lock()
	defer m.mu.Unlock()

	now := m.now()
	m.evictExpiredLocked(now)
	for len(m.sessions) >= maxMemorySessions {
		m.evictOneLocked()
	}
	m.sessions[h] = memSession{wpUserID: wpUserID, expiresAt: now.Add(m.ttl)}
	return token, nil
}

func (m *Memory) Lookup(_ context.Context, token string) (int64, bool, error) {
	if !validTokenFormat(token) {
		return 0, false, nil
	}
	h := hashToken(token)

	m.mu.Lock()
	defer m.mu.Unlock()

	s, ok := m.sessions[h]
	if !ok {
		return 0, false, nil
	}
	if !s.expiresAt.After(m.now()) {
		delete(m.sessions, h)
		return 0, false, nil
	}
	return s.wpUserID, true, nil
}

func (m *Memory) Delete(_ context.Context, token string) error {
	if !validTokenFormat(token) {
		return nil
	}
	h := hashToken(token)

	m.mu.Lock()
	defer m.mu.Unlock()

	delete(m.sessions, h)
	return nil
}

func (m *Memory) DeleteByUser(_ context.Context, wpUserID int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	for h, s := range m.sessions {
		if s.wpUserID == wpUserID {
			delete(m.sessions, h)
		}
	}
	return nil
}

func (m *Memory) evictExpiredLocked(now time.Time) {
	for h, s := range m.sessions {
		if !s.expiresAt.After(now) {
			delete(m.sessions, h)
		}
	}
}

func (m *Memory) evictOneLocked() {
	var (
		earliest    time.Time
		earliestKey [32]byte
		found       bool
	)
	for h, s := range m.sessions {
		if !found || s.expiresAt.Before(earliest) {
			earliest = s.expiresAt
			earliestKey = h
			found = true
		}
	}
	if found {
		delete(m.sessions, earliestKey)
	}
}
