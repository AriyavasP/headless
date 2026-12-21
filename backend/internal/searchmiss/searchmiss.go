package searchmiss

import (
	"context"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Miss struct {
	Term     string    `json:"term"`
	Hits     int64     `json:"hits"`
	LastSeen time.Time `json:"lastSeen"`
}

type Recorder interface {
	Record(ctx context.Context, term string) error
	Top(ctx context.Context, limit int) ([]Miss, error)
}

func Normalize(term string) (string, bool) {
	n := strings.Join(strings.Fields(strings.ToLower(strings.TrimSpace(term))), " ")
	if n == "" {
		return "", false
	}
	if strings.Contains(n, "@") {
		return "", false
	}
	digits := 0
	for _, r := range n {
		if r >= '0' && r <= '9' {
			digits++
			if digits >= 7 {
				return "", false
			}
		}
	}
	rs := []rune(n)
	if len(rs) > 60 {
		rs = rs[:60]
		n = strings.TrimSpace(string(rs))
	}
	return n, true
}

const memoryMaxTerms = 1000

type memEntry struct {
	hits     int64
	lastSeen time.Time
}

type Memory struct {
	mu    sync.Mutex
	items map[string]*memEntry
}

func NewMemory() *Memory {
	return &Memory{items: map[string]*memEntry{}}
}

func (m *Memory) Record(_ context.Context, term string) error {
	n, ok := Normalize(term)
	if !ok {
		return nil
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	now := time.Now()
	if e, ok := m.items[n]; ok {
		e.hits++
		e.lastSeen = now
		return nil
	}
	if len(m.items) >= memoryMaxTerms {
		m.evictLocked()
	}
	m.items[n] = &memEntry{hits: 1, lastSeen: now}
	return nil
}

func (m *Memory) evictLocked() {
	var victim string
	var v *memEntry
	for k, e := range m.items {
		if victim == "" || e.hits < v.hits || (e.hits == v.hits && (e.lastSeen.Before(v.lastSeen) || (e.lastSeen.Equal(v.lastSeen) && k < victim))) {
			victim = k
			v = e
		}
	}
	if victim != "" {
		delete(m.items, victim)
	}
}

func (m *Memory) Top(_ context.Context, limit int) ([]Miss, error) {
	if limit <= 0 {
		return []Miss{}, nil
	}
	m.mu.Lock()
	items := make([]Miss, 0, len(m.items))
	for term, e := range m.items {
		items = append(items, Miss{Term: term, Hits: e.hits, LastSeen: e.lastSeen})
	}
	m.mu.Unlock()
	sort.Slice(items, func(i, j int) bool {
		if items[i].Hits != items[j].Hits {
			return items[i].Hits > items[j].Hits
		}
		if !items[i].LastSeen.Equal(items[j].LastSeen) {
			return items[i].LastSeen.After(items[j].LastSeen)
		}
		return items[i].Term < items[j].Term
	})
	if len(items) > limit {
		items = items[:limit]
	}
	return items, nil
}

type PG struct {
	pool *pgxpool.Pool
}

func NewPG(pool *pgxpool.Pool) *PG {
	return &PG{pool: pool}
}

func (p *PG) Record(ctx context.Context, term string) error {
	n, ok := Normalize(term)
	if !ok {
		return nil
	}
	_, err := p.pool.Exec(ctx, `INSERT INTO search_misses (term) VALUES ($1)
ON CONFLICT (term) DO UPDATE SET hits = search_misses.hits + 1, last_seen = now()`, n)
	return err
}

func (p *PG) Top(ctx context.Context, limit int) ([]Miss, error) {
	if limit <= 0 {
		return []Miss{}, nil
	}
	rows, err := p.pool.Query(ctx, `SELECT term, hits, last_seen FROM search_misses
ORDER BY hits DESC, last_seen DESC, term ASC LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := make([]Miss, 0)
	for rows.Next() {
		var m Miss
		if err := rows.Scan(&m.Term, &m.Hits, &m.LastSeen); err != nil {
			return nil, err
		}
		items = append(items, m)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}
