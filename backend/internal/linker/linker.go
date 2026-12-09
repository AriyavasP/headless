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
	ErrNeedsPassword   = errors.New("linker: password required")
	ErrNoEmail         = errors.New("linker: email required")
	ErrUnverifiedEmail = errors.New("linker: unverified email")
	ErrUnavailable     = errors.New("linker: unavailable")
	ErrBadPassword     = errors.New("linker: bad password")
)

type Identities interface {
	Find(ctx context.Context, provider, subject string) (wpUserID int64, ok bool, err error)
	Save(ctx context.Context, provider, subject string, wpUserID int64) error
	HasAnyProvider(ctx context.Context, wpUserID int64, providers []string) (bool, error)
}

type memoryIdentities struct {
	mu sync.RWMutex
	m  map[string]int64
}

func NewMemoryIdentities() Identities {
	return &memoryIdentities{m: make(map[string]int64)}
}

func key(provider, subject string) string {
	return provider + "\x00" + subject
}

func (m *memoryIdentities) Find(ctx context.Context, provider, subject string) (int64, bool, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	id, ok := m.m[key(provider, subject)]
	return id, ok, nil
}

func (m *memoryIdentities) Save(ctx context.Context, provider, subject string, wpUserID int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.m[key(provider, subject)] = wpUserID
	return nil
}

func (m *memoryIdentities) HasAnyProvider(ctx context.Context, wpUserID int64, providers []string) (bool, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	wanted := make(map[string]bool, len(providers))
	for _, provider := range providers {
		wanted[provider] = true
	}
	for k, id := range m.m {
		if id != wpUserID {
			continue
		}
		if i := strings.IndexByte(k, '\x00'); i >= 0 && wanted[k[:i]] {
			return true, nil
		}
	}
	return false, nil
}

type Linker struct {
	ids                   Identities
	wp                    wpauth.Client
	trustedEmailProviders map[string]bool
	unverifiedSignup      map[string]bool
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
			if len(l.unverifiedSignup) > 0 {
				providers := make([]string, 0, len(l.unverifiedSignup))
				for p := range l.unverifiedSignup {
					providers = append(providers, p)
				}
				has, err := l.ids.HasAnyProvider(ctx, int64(lu.ID), providers)
				if err != nil {
					return 0, err
				}
				if has {
					return 0, ErrNeedsPassword
				}
			}
			if err := l.ids.Save(ctx, provider, id.Subject, int64(lu.ID)); err != nil {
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
	user, err := l.wp.Register(ctx, id.Email, pw)
	if err != nil {
		if errors.Is(err, wpauth.ErrUnavailable) {
			return 0, ErrUnavailable
		}
		return 0, err
	}
	if err := l.ids.Save(ctx, provider, id.Subject, int64(user.ID)); err != nil {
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
	if err := l.ids.Save(ctx, provider, id.Subject, int64(user.ID)); err != nil {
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
