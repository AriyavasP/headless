package ratelimit

import (
	"sync"
	"time"
)

type entry struct {
	events []time.Time
}

type Limiter struct {
	mu      sync.Mutex
	now     func() time.Time
	maxKeys int
	keys    map[string]*entry
}

func New(now func() time.Time, maxKeys int) *Limiter {
	if now == nil {
		now = time.Now
	}
	return &Limiter{
		now:     now,
		maxKeys: maxKeys,
		keys:    make(map[string]*entry),
	}
}

func (l *Limiter) prune(e *entry, cutoff time.Time) {
	i := 0
	for i < len(e.events) && !e.events[i].After(cutoff) {
		i++
	}
	if i > 0 {
		e.events = e.events[i:]
	}
}

func (l *Limiter) Blocked(key string, limit int, window time.Duration) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	e, ok := l.keys[key]
	if !ok {
		return false
	}
	now := l.now()
	cutoff := now.Add(-window)
	l.prune(e, cutoff)
	if len(e.events) == 0 {
		delete(l.keys, key)
		return false
	}
	return len(e.events) >= limit
}

func (l *Limiter) Record(key string, window time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()
	cutoff := now.Add(-window)
	if e, ok := l.keys[key]; ok {
		l.prune(e, cutoff)
		e.events = append(e.events, now)
		return
	}
	if l.maxKeys > 0 && len(l.keys) >= l.maxKeys {
		for k, e := range l.keys {
			l.prune(e, cutoff)
			if len(e.events) == 0 {
				delete(l.keys, k)
			}
		}
		if len(l.keys) >= l.maxKeys {
			var oldestKey string
			var oldestTime time.Time
			first := true
			for k, e := range l.keys {
				if len(e.events) == 0 {
					delete(l.keys, k)
					continue
				}
				last := e.events[len(e.events)-1]
				if first || last.Before(oldestTime) {
					oldestTime = last
					oldestKey = k
					first = false
				}
			}
			if oldestKey != "" {
				delete(l.keys, oldestKey)
			} else {
				for k := range l.keys {
					delete(l.keys, k)
					break
				}
			}
		}
	}
	l.keys[key] = &entry{events: []time.Time{now}}
}

func (l *Limiter) Reset(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.keys, key)
}
