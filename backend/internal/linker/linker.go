package linker

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"strings"
	"sync"
	"time"

	"headless/backend/internal/authprov"
	"headless/backend/internal/wpauth"
)

var (
	ErrNeedsPassword    = errors.New("linker: password required")
	ErrNoEmail          = errors.New("linker: email required")
	ErrUnverifiedEmail  = errors.New("linker: unverified email")
	ErrUnavailable      = errors.New("linker: unavailable")
	ErrBadPassword      = errors.New("linker: bad password")
	ErrIdentityConflict = errors.New("linker: identity conflict")

	errIdentityConflict = ErrIdentityConflict
)

type Identities interface {
	Find(ctx context.Context, provider, subject string) (wpUserID int64, ok bool, err error)
	Save(ctx context.Context, provider, subject string, wpUserID int64) error
	// SaveUnproven records an identity created from an email the provider did not verify.
	SaveUnproven(ctx context.Context, provider, subject string, wpUserID int64) error
	// ReplaceForUser replaces the user's identities for a provider with a proven identity.
	ReplaceForUser(ctx context.Context, provider, subject string, wpUserID int64) error
	// HasUnproven reports whether the user has any unproven identity.
	HasUnproven(ctx context.Context, wpUserID int64) (bool, error)
	// RevokeUnproven deletes the user's unproven identities and returns how many were removed.
	RevokeUnproven(ctx context.Context, wpUserID int64) (int, error)
}

type memoryIdentity struct {
	wpUserID int64
	proven   bool
}

type memoryIdentities struct {
	mu sync.RWMutex
	m  map[string]memoryIdentity
}

func NewMemoryIdentities() Identities {
	return &memoryIdentities{m: make(map[string]memoryIdentity)}
}

func key(provider, subject string) string {
	return provider + "\x00" + subject
}

func (m *memoryIdentities) hasProviderUserLocked(provider string, wpUserID int64, exceptKey string) bool {
	prefix := provider + "\x00"
	for k, id := range m.m {
		if k == exceptKey {
			continue
		}
		if id.wpUserID == wpUserID && strings.HasPrefix(k, prefix) {
			return true
		}
	}
	return false
}

func (m *memoryIdentities) Find(ctx context.Context, provider, subject string) (int64, bool, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	id, ok := m.m[key(provider, subject)]
	return id.wpUserID, ok, nil
}

func (m *memoryIdentities) Save(ctx context.Context, provider, subject string, wpUserID int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	k := key(provider, subject)
	if cur, ok := m.m[k]; ok && cur.wpUserID != wpUserID {
		return ErrIdentityConflict
	}
	if m.hasProviderUserLocked(provider, wpUserID, k) {
		return ErrIdentityConflict
	}
	m.m[k] = memoryIdentity{wpUserID: wpUserID, proven: true}
	return nil
}

func (m *memoryIdentities) SaveUnproven(ctx context.Context, provider, subject string, wpUserID int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	k := key(provider, subject)
	cur, exists := m.m[k]
	if exists && cur.wpUserID != wpUserID {
		return ErrIdentityConflict
	}
	if m.hasProviderUserLocked(provider, wpUserID, k) {
		return ErrIdentityConflict
	}
	if !exists {
		m.m[k] = memoryIdentity{wpUserID: wpUserID, proven: false}
	}
	return nil
}

func (m *memoryIdentities) ReplaceForUser(ctx context.Context, provider, subject string, wpUserID int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	k := key(provider, subject)
	if cur, ok := m.m[k]; ok && cur.wpUserID != wpUserID {
		return ErrIdentityConflict
	}
	prefix := provider + "\x00"
	for existingKey, id := range m.m {
		if id.wpUserID == wpUserID && strings.HasPrefix(existingKey, prefix) {
			delete(m.m, existingKey)
		}
	}
	m.m[k] = memoryIdentity{wpUserID: wpUserID, proven: true}
	return nil
}

func (m *memoryIdentities) HasUnproven(ctx context.Context, wpUserID int64) (bool, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	for _, id := range m.m {
		if id.wpUserID == wpUserID && !id.proven {
			return true, nil
		}
	}
	return false, nil
}

func (m *memoryIdentities) RevokeUnproven(ctx context.Context, wpUserID int64) (int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	n := 0
	for k, id := range m.m {
		if id.wpUserID == wpUserID && !id.proven {
			delete(m.m, k)
			n++
		}
	}
	return n, nil
}

type Linker struct {
	ids                   Identities
	wp                    wpauth.Client
	trustedEmailProviders map[string]bool
	unverifiedSignup      map[string]bool
	onRevoke              func(ctx context.Context, wpUserID int64) error
}

func New(ids Identities, wp wpauth.Client, trustedEmailProviders map[string]bool) *Linker {
	return &Linker{ids: ids, wp: wp, trustedEmailProviders: trustedEmailProviders}
}

func (l *Linker) WithUnverifiedSignup(providers ...string) *Linker {
	l.unverifiedSignup = make(map[string]bool, len(providers))
	for _, provider := range providers {
		l.unverifiedSignup[provider] = true
	}
	return l
}

// WithOnRevoke sets a hook that runs before unproven identities are removed (it ends their sessions).
// If the hook fails, ProveOwnership fails, so the caller refuses the login instead of leaving a backdoor.
func (l *Linker) WithOnRevoke(fn func(ctx context.Context, wpUserID int64) error) *Linker {
	l.onRevoke = fn
	return l
}

func (l *Linker) ProveOwnership(ctx context.Context, wpUserID int64) error {
	if l == nil || l.ids == nil {
		return ErrUnavailable
	}
	has, err := l.ids.HasUnproven(ctx, wpUserID)
	if err != nil {
		return err
	}
	if !has {
		return nil
	}
	// Sessions go first: if removing the identities fails afterwards, a retry still finds them and runs again.
	if l.onRevoke != nil {
		if err := l.onRevoke(ctx, wpUserID); err != nil {
			return err
		}
	}
	_, err = l.ids.RevokeUnproven(ctx, wpUserID)
	return err
}

func (l *Linker) Resolve(ctx context.Context, provider string, id authprov.Identity) (int64, error) {
	if l == nil || l.ids == nil || l.wp == nil {
		return 0, ErrUnavailable
	}
	if uid, ok, err := l.ids.Find(ctx, provider, id.Subject); err != nil {
		return 0, err
	} else if ok {
		return uid, nil
	}

	if id.Email == "" {
		return 0, ErrNoEmail
	}

	lu, err := l.wp.Lookup(ctx, id.Email)
	if err != nil {
		if errors.Is(err, wpauth.ErrUnavailable) {
			return 0, ErrUnavailable
		}
		return 0, err
	}

	trusted := l.trustedEmailProviders[provider]
	if lu.Found {
		if lu.AutoLinkAllowed && id.EmailVerified && trusted {
			if err := l.ProveOwnership(ctx, int64(lu.ID)); err != nil {
				return 0, err
			}
			if err := l.ids.Save(ctx, provider, id.Subject, int64(lu.ID)); err != nil {
				if errors.Is(err, ErrIdentityConflict) {
					return 0, ErrNeedsPassword
				}
				return 0, err
			}
			return int64(lu.ID), nil
		}
		return 0, ErrNeedsPassword
	}

	if !((id.EmailVerified && trusted) || l.unverifiedSignup[provider]) {
		return 0, ErrUnverifiedEmail
	}

	pw, err := randomPassword()
	if err != nil {
		return 0, ErrUnavailable
	}
	user, err := l.wp.RegisterOAuth(ctx, id.Email, pw, id.EmailVerified && trusted)
	if err != nil {
		if errors.Is(err, wpauth.ErrUnavailable) {
			return 0, ErrUnavailable
		}
		return 0, err
	}
	if id.EmailVerified && trusted {
		err = l.ids.Save(ctx, provider, id.Subject, int64(user.ID))
	} else {
		err = l.ids.SaveUnproven(ctx, provider, id.Subject, int64(user.ID))
	}
	if err != nil {
		return 0, err
	}
	return int64(user.ID), nil
}

func (l *Linker) LinkWithPassword(ctx context.Context, provider string, id authprov.Identity, password string) (int64, error) {
	if l == nil || l.ids == nil || l.wp == nil {
		return 0, ErrUnavailable
	}
	if id.Email == "" {
		return 0, ErrNoEmail
	}
	user, err := l.wp.Login(ctx, id.Email, password)
	if err != nil {
		if errors.Is(err, wpauth.ErrInvalidCredentials) {
			return 0, ErrBadPassword
		}
		if errors.Is(err, wpauth.ErrUnavailable) {
			return 0, ErrUnavailable
		}
		return 0, err
	}
	if err := l.ProveOwnership(ctx, int64(user.ID)); err != nil {
		return 0, err
	}
	if err := l.ids.ReplaceForUser(ctx, provider, id.Subject, int64(user.ID)); err != nil {
		return 0, err
	}
	return int64(user.ID), nil
}

func randomPassword() (string, error) {
	var b [32]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	return hex.EncodeToString(b[:]), nil
}

type pendingEntry struct {
	provider string
	id       authprov.Identity
	expires  time.Time
}

type Pending struct {
	mu  sync.Mutex
	m   map[string]pendingEntry
	ttl time.Duration
	now func() time.Time
}

func NewPending(ttl time.Duration, now func() time.Time) *Pending {
	if now == nil {
		now = time.Now
	}
	if ttl <= 0 {
		ttl = 10 * time.Minute
	}
	return &Pending{
		m:   make(map[string]pendingEntry),
		ttl: ttl,
		now: now,
	}
}

func (p *Pending) Put(provider string, id authprov.Identity) (string, error) {
	var b [32]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	token := base64.RawURLEncoding.EncodeToString(b[:])

	p.mu.Lock()
	defer p.mu.Unlock()

	now := p.now()
	for k, e := range p.m {
		if now.After(e.expires) {
			delete(p.m, k)
		}
	}
	if len(p.m) >= 1000 {
		var oldestKey string
		var oldest time.Time
		first := true
		for k, e := range p.m {
			if first || e.expires.Before(oldest) {
				first = false
				oldest = e.expires
				oldestKey = k
			}
		}
		if oldestKey != "" {
			delete(p.m, oldestKey)
		}
	}

	p.m[token] = pendingEntry{
		provider: provider,
		id:       id,
		expires:  now.Add(p.ttl),
	}
	return token, nil
}

func (p *Pending) Take(token string) (string, authprov.Identity, bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	e, ok := p.m[token]
	if !ok {
		return "", authprov.Identity{}, false
	}
	delete(p.m, token)
	if p.now().After(e.expires) {
		return "", authprov.Identity{}, false
	}
	return e.provider, e.id, true
}
