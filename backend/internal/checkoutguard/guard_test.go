package checkoutguard

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"headless/backend/internal/pgtest"
)

func TestGuardMemory(t *testing.T) {
	runGuardTests(t, func() Guard { return NewMemory() })
}

func TestGuardPG(t *testing.T) {
	pool := pgtest.New(t)
	runGuardTests(t, func() Guard { return NewPG(pool) })
}

func runGuardTests(t *testing.T, newGuard func() Guard) {
	t.Run("secondAcquireBlocksUntilRelease", func(t *testing.T) {
		g := newGuard()
		ctx := context.Background()

		l1, err := g.Acquire(ctx, "session1")
		if err != nil {
			t.Fatal(err)
		}

		acquired := make(chan Lease, 1)
		errCh := make(chan error, 1)
		go func() {
			l2, err := g.Acquire(ctx, "session1")
			if err != nil {
				errCh <- err
				return
			}
			acquired <- l2
		}()

		select {
		case <-acquired:
			t.Fatal("second acquire should block until first releases")
		case <-errCh:
			t.Fatal("second acquire returned error too early")
		case <-time.After(50 * time.Millisecond):
			// expected to still be blocked
		}

		if err := l1.Release(ctx); err != nil {
			t.Fatal(err)
		}

		select {
		case l2 := <-acquired:
			if err := l2.Release(ctx); err != nil {
				t.Fatal(err)
			}
		case err := <-errCh:
			t.Fatalf("second acquire returned error: %v", err)
		case <-time.After(2 * time.Second):
			t.Fatal("second acquire did not unblock after release")
		}
	})

	t.Run("waiterSeesPreviousAfterComplete", func(t *testing.T) {
		g := newGuard()
		ctx := context.Background()

		l1, err := g.Acquire(ctx, "session2")
		if err != nil {
			t.Fatal(err)
		}
		rec := Record{Fingerprint: "fp1", Response: []byte("resp1")}
		if err := l1.Complete(ctx, rec); err != nil {
			t.Fatal(err)
		}

		l2, err := g.Acquire(ctx, "session2")
		if err != nil {
			t.Fatal(err)
		}
		defer l2.Release(ctx)

		prev := l2.Previous()
		if prev == nil {
			t.Fatal("expected previous record")
		}
		if prev.Fingerprint != rec.Fingerprint || string(prev.Response) != string(rec.Response) {
			t.Fatalf("previous = %+v, want %+v", prev, rec)
		}
	})

	t.Run("releaseKeepsOlderResult", func(t *testing.T) {
		g := newGuard()
		ctx := context.Background()

		l1, err := g.Acquire(ctx, "session3")
		if err != nil {
			t.Fatal(err)
		}
		rec := Record{Fingerprint: "fp1", Response: []byte("resp1")}
		if err := l1.Complete(ctx, rec); err != nil {
			t.Fatal(err)
		}

		l2, err := g.Acquire(ctx, "session3")
		if err != nil {
			t.Fatal(err)
		}
		if err := l2.Release(ctx); err != nil {
			t.Fatal(err)
		}

		l3, err := g.Acquire(ctx, "session3")
		if err != nil {
			t.Fatal(err)
		}
		defer l3.Release(ctx)

		prev := l3.Previous()
		if prev == nil {
			t.Fatal("expected previous record after Release without Complete")
		}
		if prev.Fingerprint != rec.Fingerprint || string(prev.Response) != string(rec.Response) {
			t.Fatalf("previous = %+v, want %+v", prev, rec)
		}
	})

	t.Run("contextTimeoutGivesErrBusy", func(t *testing.T) {
		g := newGuard()
		ctx := context.Background()

		l1, err := g.Acquire(ctx, "session4")
		if err != nil {
			t.Fatal(err)
		}
		defer l1.Release(ctx)

		timeoutCtx, cancel := context.WithTimeout(ctx, 50*time.Millisecond)
		defer cancel()

		_, err = g.Acquire(timeoutCtx, "session4")
		if !errors.Is(err, ErrBusy) {
			t.Fatalf("Acquire returned %v, want ErrBusy", err)
		}
	})

	t.Run("differentSessionsDoNotBlock", func(t *testing.T) {
		g := newGuard()
		ctx := context.Background()

		l1, err := g.Acquire(ctx, "sessionA")
		if err != nil {
			t.Fatal(err)
		}
		defer l1.Release(ctx)

		l2, err := g.Acquire(ctx, "sessionB")
		if err != nil {
			t.Fatal(err)
		}
		defer l2.Release(ctx)
	})

	t.Run("twentyGoroutinesNoOverlap", func(t *testing.T) {
		g := newGuard()
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		const n = 20
		var active int32
		var wg sync.WaitGroup
		wg.Add(n)

		for i := 0; i < n; i++ {
			go func() {
				defer wg.Done()
				l, err := g.Acquire(ctx, "sessionConcurrent")
				if err != nil {
					t.Errorf("Acquire: %v", err)
					return
				}
				if atomic.AddInt32(&active, 1) != 1 {
					t.Errorf("critical section overlap detected")
				}
				time.Sleep(5 * time.Millisecond)
				atomic.AddInt32(&active, -1)
				if err := l.Release(ctx); err != nil {
					t.Errorf("Release: %v", err)
				}
			}()
		}

		wg.Wait()
		if atomic.LoadInt32(&active) != 0 {
			t.Errorf("active count = %d after all goroutines, want 0", active)
		}
	})
}
