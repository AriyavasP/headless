package session

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"sync"
	"time"
)

const (
	defaultStateTTL = 10 * time.Minute
	maxStates       = 10000
)

// Flow carries the values that must be recovered when an OAuth callback
// presents its state token.
type Flow struct {
	Provider string
	Verifier string
	Nonce    string
	Redirect string
}

type stateEntry struct {
	flow      Flow
	expiresAt time.Time
}

// States is an in-memory, single-use OAuth state store.
type States struct {
	mu      sync.Mutex
	entries map[string]stateEntry
	ttl     time.Duration
	now     func() time.Time
}

// NewStates constructs a States store. ttl <= 0 falls back to 10 minutes.
// now nil falls back to time.Now.
func NewStates(ttl time.Duration, now func() time.Time) *States {
	if ttl <= 0 {
		ttl = defaultStateTTL
	}
	if now == nil {
		now = time.Now
	}
	return &States{
		entries: make(map[string]stateEntry),
		ttl:     ttl,
		now:     now,
	}
}

// New issues a fresh opaque state token bound to f.
func (s *States) New(f Flow) (string, error) {
	state, err := randomStateToken()
	if err != nil {
		return "", err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	now := s.now()
	s.evictExpiredLocked(now)
	for len(s.entries) >= maxStates {
		s.evictOneLocked()
	}
	s.entries[state] = stateEntry{flow: f, expiresAt: now.Add(s.ttl)}
	return state, nil
}

// Consume resolves a state token exactly once. The entry is removed in every
// case where it exists, whether or not it was expired.
func (s *States) Consume(state string) (Flow, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	e, ok := s.entries[state]
	if !ok {
		return Flow{}, false
	}
	delete(s.entries, state)

	if !e.expiresAt.After(s.now()) {
		return Flow{}, false
	}
	return e.flow, true
}

func (s *States) evictExpiredLocked(now time.Time) {
	for k, e := range s.entries {
		if !e.expiresAt.After(now) {
			delete(s.entries, k)
		}
	}
}

func (s *States) evictOneLocked() {
	var (
		earliest time.Time
		key      string
		found    bool
	)
	for k, e := range s.entries {
		if !found || e.expiresAt.Before(earliest) {
			earliest = e.expiresAt
			key = k
			found = true
		}
	}
	if found {
		delete(s.entries, key)
	}
}

func randomStateToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

// PKCE returns a random verifier (43+ chars) and its S256 challenge.
func PKCE() (verifier, challenge string, err error) {
	b := make([]byte, 32)
	if _, err = rand.Read(b); err != nil {
		return "", "", err
	}
	verifier = base64.RawURLEncoding.EncodeToString(b)
	sum := sha256.Sum256([]byte(verifier))
	challenge = base64.RawURLEncoding.EncodeToString(sum[:])
	return verifier, challenge, nil
}

// SafeRedirect returns p when p is a safe internal path, and "/" otherwise.
// It accepts only a single leading "/", rejects "//", "/\\", any embedded
// backslash or control byte, and returns "/" for anything with a scheme.
func SafeRedirect(p string) string {
	if p == "" || p[0] != '/' {
		return "/"
	}
	if len(p) >= 2 && (p[1] == '/' || p[1] == '\\') {
		return "/"
	}
	for i := 0; i < len(p); i++ {
		b := p[i]
		if b == '\\' {
			return "/"
		}
		if b < 0x20 || b == 0x7F {
			return "/"
		}
	}
	return p
}
