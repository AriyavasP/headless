package cache

import (
	"context"
	"io"
	"log/slog"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"
)

func newRedis(t *testing.T) (*Redis, *miniredis.Miniredis) {
	t.Helper()
	mr := miniredis.RunT(t)
	rdb := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	t.Cleanup(func() { rdb.Close() })
	return NewRedis(rdb, "rea:cache:", slog.New(slog.NewTextHandler(io.Discard, nil))), mr
}

func entry(body string) Entry {
	now := time.Now()
	return Entry{Body: []byte(body), Total: 5, TotalPages: 2, Fresh: now.Add(time.Minute), Expires: now.Add(time.Hour)}
}

func TestRedisRoundTripAndPrefix(t *testing.T) {
	r, mr := newRedis(t)
	ctx := context.Background()
	if _, ok := r.Get(ctx, "k"); ok {
		t.Fatal("empty store should miss")
	}
	r.Set(ctx, "k", entry("hello"))
	got, ok := r.Get(ctx, "k")
	if !ok || string(got.Body) != "hello" || got.Total != 5 || got.TotalPages != 2 {
		t.Fatalf("got %+v ok=%v", got, ok)
	}
	if !mr.Exists("rea:cache:k") {
		t.Error("key should carry the rea:cache: prefix")
	}
	if ttl := mr.TTL("rea:cache:k"); ttl <= 0 || ttl > time.Hour {
		t.Errorf("ttl %v should follow the entry's Expires", ttl)
	}
}

func TestRedisDownIsAMissNotAnError(t *testing.T) {
	r, mr := newRedis(t)
	mr.Close()
	ctx := context.Background()
	if _, ok := r.Get(ctx, "k"); ok {
		t.Fatal("a dead redis must read as a miss")
	}
	r.Set(ctx, "k", entry("x")) // must not panic or block
	if err := r.Ping(ctx); err == nil {
		t.Fatal("ping should fail")
	}
}

func TestRedisCircuitBreakerSkipsADeadRedisThenRecovers(t *testing.T) {
	r, mr := newRedis(t)
	now := time.Now()
	r.now = func() time.Time { return now }
	ctx := context.Background()
	r.Set(ctx, "k", entry("v"))

	mr.Close()
	r.Get(ctx, "k") // first failure trips the breaker
	if !r.skip() {
		t.Fatal("breaker should be open after a failure")
	}
	start := time.Now()
	for range 50 {
		r.Get(ctx, "k")
		r.Set(ctx, "k", entry("v"))
	}
	if d := time.Since(start); d > 100*time.Millisecond {
		t.Fatalf("calls while the breaker is open should be instant, took %v", d)
	}

	now = now.Add(redisBackoff + time.Second)
	if r.skip() {
		t.Fatal("breaker should close after the backoff")
	}
}

func TestTieredSurvivesRedisOutageAndRefillsMemory(t *testing.T) {
	r, mr := newRedis(t)
	tier := Tiered{L1: NewMemory(10), L2: r}
	ctx := context.Background()

	// another instance wrote to redis; this one has an empty memory cache
	r.Set(ctx, "shared", entry("from-redis"))
	if e, ok := tier.Get(ctx, "shared"); !ok || string(e.Body) != "from-redis" {
		t.Fatalf("redis hit expected, got %+v %v", e, ok)
	}

	mr.Close() // redis goes away: the refilled memory copy still answers
	if e, ok := tier.Get(ctx, "shared"); !ok || string(e.Body) != "from-redis" {
		t.Fatalf("memory copy expected during outage, got %+v %v", e, ok)
	}
	tier.Set(ctx, "new", entry("written-during-outage"))
	if e, ok := tier.Get(ctx, "new"); !ok || string(e.Body) != "written-during-outage" {
		t.Fatalf("writes must still land in memory, got %+v %v", e, ok)
	}
}

func TestMemoryStaysBounded(t *testing.T) {
	m := NewMemory(3)
	for i := range 10 {
		m.Set(context.Background(), string(rune('a'+i)), entry("x"))
	}
	if m.Len() > 3 {
		t.Fatalf("len %d, limit 3", m.Len())
	}
}
