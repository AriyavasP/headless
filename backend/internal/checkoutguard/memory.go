package checkoutguard

import (
	"context"
	"sync"
	"time"
)

type memEntry struct {
	holder      string
	leaseUntil  time.Time
	fingerprint string
	response    []byte
	completedAt time.Time
}

type memGuard struct {
	mu      sync.Mutex
	entries map[string]*memEntry
}

func NewMemory() Guard {
	return &memGuard{entries: make(map[string]*memEntry)}
}

type memLease struct {
	guard   *memGuard
	session string
	holder  string
	prev    *Record
	waited  bool
}

func (g *memGuard) Acquire(ctx context.Context, session string) (Lease, error) {
	waited := false
	for {
		g.mu.Lock()
		now := time.Now()
		g.pruneLocked(now)

		e := g.entries[session]
		if e == nil || e.holder == "" || e.leaseUntil.Before(now) {
			holder, err := newHolderID()
			if err != nil {
				g.mu.Unlock()
				return nil, err
			}

			var prev *Record
			if e != nil && !e.completedAt.IsZero() && now.Sub(e.completedAt) <= ResultTTL {
				prev = &Record{
					Fingerprint: e.fingerprint,
					Response:    cloneBytes(e.response),
				}
			}

			newEntry := &memEntry{
				holder:      holder,
				leaseUntil:  now.Add(LeaseTTL),
				fingerprint: "",
				response:    nil,
				completedAt: time.Time{},
			}
			if e != nil {
				newEntry.fingerprint = e.fingerprint
				newEntry.response = cloneBytes(e.response)
				newEntry.completedAt = e.completedAt
			}
			g.entries[session] = newEntry
			g.mu.Unlock()

			return &memLease{guard: g, session: session, holder: holder, prev: prev, waited: waited}, nil
		}

		waited = true
		g.mu.Unlock()
		select {
		case <-ctx.Done():
			return nil, ErrBusy
		case <-time.After(20 * time.Millisecond):
		}
	}
}

func (g *memGuard) pruneLocked(now time.Time) {
	cutoff := now.Add(-time.Hour)
	for session, e := range g.entries {
		if e.holder != "" && e.leaseUntil.After(now) {
			continue
		}
		var old time.Time
		if !e.completedAt.IsZero() {
			old = e.completedAt
		} else {
			old = e.leaseUntil
		}
		if old.Before(cutoff) {
			delete(g.entries, session)
		}
	}
}

func (l *memLease) Waited() bool {
	return l.waited
}

func (l *memLease) Previous() *Record {
	return l.prev
}

func (l *memLease) Complete(ctx context.Context, rec Record) error {
	l.guard.mu.Lock()
	defer l.guard.mu.Unlock()

	e, ok := l.guard.entries[l.session]
	if !ok || e.holder != l.holder {
		return ErrLeaseLost
	}

	e.fingerprint = rec.Fingerprint
	e.response = cloneBytes(rec.Response)
	e.completedAt = time.Now()
	e.holder = ""
	e.leaseUntil = time.Time{}
	return nil
}

func (l *memLease) Release(ctx context.Context) error {
	l.guard.mu.Lock()
	defer l.guard.mu.Unlock()

	e, ok := l.guard.entries[l.session]
	if !ok || e.holder != l.holder {
		return nil
	}
	e.holder = ""
	e.leaseUntil = time.Time{}
	return nil
}

func cloneBytes(b []byte) []byte {
	if b == nil {
		return nil
	}
	out := make([]byte, len(b))
	copy(out, b)
	return out
}
