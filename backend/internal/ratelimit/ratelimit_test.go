package ratelimit

import (
	"fmt"
	"sync"
	"testing"
	"time"
)

func TestLimiterWindowSliding(t *testing.T) {
	now := time.Date(2024, 1, 1, 0, 0, 0, 0, time.UTC)
	clock := func() time.Time { return now }
	lim := New(clock, 10)
	lim.Record("k", 10*time.Second)
	if !lim.Blocked("k", 1, 10*time.Second) {
		t.Fatal("expected blocked after 1 event with limit 1")
	}
	now = now.Add(5 * time.Second)
	if !lim.Blocked("k", 1, 10*time.Second) {
		t.Fatal("expected blocked at 5s")
	}
	now = now.Add(6 * time.Second)
	if lim.Blocked("k", 1, 10*time.Second) {
		t.Fatal("expected not blocked after window")
	}
}

func TestLimiterLimitBoundary(t *testing.T) {
	now := time.Now()
	lim := New(func() time.Time { return now }, 10)
	for i := 0; i < 3; i++ {
		lim.Record("k", time.Minute)
	}
	if !lim.Blocked("k", 3, time.Minute) {
		t.Fatal("expected blocked at exactly limit")
	}
	if lim.Blocked("k", 4, time.Minute) {
		t.Fatal("expected not blocked below limit")
	}
	lim.Record("k", time.Minute)
	if !lim.Blocked("k", 4, time.Minute) {
		t.Fatal("expected blocked after 4 events with limit 4")
	}
}

func TestLimiterReset(t *testing.T) {
	now := time.Now()
	lim := New(func() time.Time { return now }, 10)
	lim.Record("k", time.Minute)
	lim.Reset("k")
	if lim.Blocked("k", 1, time.Minute) {
		t.Fatal("expected not blocked after reset")
	}
}

func TestLimiterEvictionBound(t *testing.T) {
	now := time.Date(2024, 1, 1, 0, 0, 0, 0, time.UTC)
	clock := func() time.Time { return now }
	lim := New(clock, 2)
	lim.Record("a", time.Minute)
	now = now.Add(1 * time.Second)
	lim.Record("b", time.Minute)
	now = now.Add(1 * time.Second)
	lim.Record("c", time.Minute)
	if lim.Blocked("a", 1, time.Minute) {
		t.Fatal("a should be evicted")
	}
	if !lim.Blocked("b", 1, time.Minute) {
		t.Fatal("b should be present")
	}
	if !lim.Blocked("c", 1, time.Minute) {
		t.Fatal("c should be present")
	}
	now = now.Add(2 * time.Minute)
	lim.Record("d", time.Minute)
	if lim.Blocked("b", 1, time.Minute) {
		t.Fatal("b should be dropped as expired")
	}
	if lim.Blocked("c", 1, time.Minute) {
		t.Fatal("c should be dropped as expired")
	}
	if !lim.Blocked("d", 1, time.Minute) {
		t.Fatal("d should be present")
	}
}

func TestLimiterConcurrency(t *testing.T) {
	lim := New(time.Now, 100)
	var wg sync.WaitGroup
	for i := 0; i < 50; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			key := fmt.Sprintf("key%d", i%10)
			for j := 0; j < 100; j++ {
				lim.Record(key, time.Minute)
				lim.Blocked(key, 10, time.Minute)
			}
		}(i)
	}
	wg.Wait()
}
