// Package cache stores upstream responses. Memory is per-process; Redis is shared across
// instances and survives restarts; Tiered puts memory in front of Redis and never lets a
// Redis failure fail a request.
package cache

import (
	"context"
	"encoding/json"
	"log/slog"
	"sync"
	"sync/atomic"
	"time"

	"github.com/redis/go-redis/v9"
)

// Entry is one cached upstream response with its two deadlines.
type Entry struct {
	Body       []byte    `json:"body"`
	Total      int       `json:"total"`
	TotalPages int       `json:"totalPages"`
	Fresh      time.Time `json:"fresh"`   // serve without refetching until here
	Expires    time.Time `json:"expires"` // serve only as a fallback until here
}

type Store interface {
	Get(ctx context.Context, key string) (Entry, bool)
	Set(ctx context.Context, key string, e Entry)
}

// Memory is a bounded in-process store.
type Memory struct {
	mu      sync.Mutex
	max     int
	entries map[string]Entry
}

func NewMemory(maxKeys int) *Memory {
	return &Memory{max: maxKeys, entries: map[string]Entry{}}
}

func (m *Memory) Get(_ context.Context, key string) (Entry, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.entries[key]
	return e, ok
}

func (m *Memory) Set(_ context.Context, key string, e Entry) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, exists := m.entries[key]; !exists && len(m.entries) >= m.max {
		now := time.Now()
		for k, old := range m.entries { // drop expired entries first, then anything, to stay bounded
			if now.After(old.Expires) {
				delete(m.entries, k)
			}
		}
		for k := range m.entries {
			if len(m.entries) < m.max {
				break
			}
			delete(m.entries, k)
		}
	}
	m.entries[key] = e
}

func (m *Memory) Len() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.entries)
}

// Redis is a shared store. Errors are logged and reported as a miss, never returned.
type Redis struct {
	rdb       *redis.Client
	prefix    string
	log       *slog.Logger
	now       func() time.Time
	downUntil atomic.Int64 // unix nanos; while in the future Redis is skipped (circuit breaker)
}

const (
	redisTimeout = 300 * time.Millisecond
	redisBackoff = 10 * time.Second
)

func NewRedis(rdb *redis.Client, prefix string, log *slog.Logger) *Redis {
	return &Redis{rdb: rdb, prefix: prefix, log: log, now: time.Now}
}

// skip reports whether Redis recently failed; a dead Redis must not add its timeout to every request.
func (r *Redis) skip() bool { return r.now().UnixNano() < r.downUntil.Load() }

func (r *Redis) fail(op string, err error) {
	r.downUntil.Store(r.now().Add(redisBackoff).UnixNano())
	r.log.Warn("redis "+op+" failed, skipping it for "+redisBackoff.String(), "err", err)
}

func (r *Redis) Get(ctx context.Context, key string) (Entry, bool) {
	if r.skip() {
		return Entry{}, false
	}
	ctx, cancel := context.WithTimeout(ctx, redisTimeout)
	defer cancel()
	raw, err := r.rdb.Get(ctx, r.prefix+key).Bytes()
	if err == redis.Nil {
		return Entry{}, false
	}
	if err != nil {
		r.fail("get", err)
		return Entry{}, false
	}
	var e Entry
	if err := json.Unmarshal(raw, &e); err != nil {
		r.log.Warn("redis entry unreadable, treating as a miss", "err", err)
		return Entry{}, false
	}
	return e, true
}

func (r *Redis) Set(ctx context.Context, key string, e Entry) {
	ttl := e.Expires.Sub(r.now())
	if ttl <= 0 || r.skip() {
		return
	}
	raw, err := json.Marshal(e)
	if err != nil {
		return
	}
	ctx, cancel := context.WithTimeout(ctx, redisTimeout)
	defer cancel()
	if err := r.rdb.Set(ctx, r.prefix+key, raw, ttl).Err(); err != nil {
		r.fail("set", err)
	}
}

// Ping reports whether Redis is reachable.
func (r *Redis) Ping(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, time.Second)
	defer cancel()
	return r.rdb.Ping(ctx).Err()
}

// Tiered reads L1 then L2 (refilling L1 on an L2 hit) and writes both.
type Tiered struct{ L1, L2 Store }

func (t Tiered) Get(ctx context.Context, key string) (Entry, bool) {
	if e, ok := t.L1.Get(ctx, key); ok && time.Now().Before(e.Fresh) {
		return e, true
	}
	if e, ok := t.L2.Get(ctx, key); ok {
		t.L1.Set(ctx, key, e)
		return e, true
	}
	return t.L1.Get(ctx, key) // possibly stale, still a better fallback than nothing
}

func (t Tiered) Set(ctx context.Context, key string, e Entry) {
	t.L1.Set(ctx, key, e)
	t.L2.Set(ctx, key, e)
}
