package checkoutguard

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type pgGuard struct {
	pool *pgxpool.Pool
}

func NewPG(pool *pgxpool.Pool) Guard {
	return &pgGuard{pool: pool}
}

type pgLease struct {
	guard   *pgGuard
	session string
	holder  string
	prev    *Record
	waited  bool
}

func (g *pgGuard) Acquire(ctx context.Context, session string) (Lease, error) {
	acquireSQL := `
		INSERT INTO rea_checkout_attempts (session, holder, lease_until, fingerprint, response, completed_at)
		VALUES ($1, $2, now() + ($3 * interval '1 second'), '', NULL, NULL)
		ON CONFLICT (session) DO UPDATE
		SET holder = EXCLUDED.holder,
		    lease_until = EXCLUDED.lease_until
		WHERE rea_checkout_attempts.holder = '' OR rea_checkout_attempts.lease_until < now()
		RETURNING fingerprint, response,
		          (completed_at IS NOT NULL AND completed_at > now() - ($4 * interval '1 second'))`

	waited := false
	for {
		holder, err := newHolderID()
		if err != nil {
			return nil, err
		}

		var fingerprint string
		var response []byte
		var recent bool
		err = g.pool.QueryRow(ctx, acquireSQL, session, holder,
			int64(LeaseTTL.Seconds()), int64(ResultTTL.Seconds())).
			Scan(&fingerprint, &response, &recent)
		if err == nil {
			var prev *Record
			if recent {
				prev = &Record{
					Fingerprint: fingerprint,
					Response:    cloneBytes(response),
				}
			}

			// Opportunistic cleanup of old rows from other sessions. Errors are ignored.
			cleanupSQL := `
				DELETE FROM rea_checkout_attempts
				WHERE session <> $1
				  AND (holder = '' OR lease_until < now())
				  AND (
				       (completed_at IS NOT NULL AND completed_at < now() - interval '1 hour')
				       OR
				       (completed_at IS NULL AND lease_until < now() - interval '1 hour')
				      )`
			_, _ = g.pool.Exec(ctx, cleanupSQL, session)

			return &pgLease{guard: g, session: session, holder: holder, prev: prev, waited: waited}, nil
		}

		if errors.Is(err, pgx.ErrNoRows) {
			waited = true
			// Busy, retry after delay.
		} else if ctx.Err() != nil {
			return nil, ErrBusy
		} else {
			return nil, err
		}

		select {
		case <-ctx.Done():
			return nil, ErrBusy
		case <-time.After(250 * time.Millisecond):
		}
	}
}

func (l *pgLease) Waited() bool {
	return l.waited
}

func (l *pgLease) Previous() *Record {
	return l.prev
}

func (l *pgLease) Complete(ctx context.Context, rec Record) error {
	tag, err := l.guard.pool.Exec(ctx,
		`UPDATE rea_checkout_attempts
		 SET holder = '',
		     lease_until = now(),
		     fingerprint = $3,
		     response = $4,
		     completed_at = now()
		 WHERE session = $1 AND holder = $2`,
		l.session, l.holder, rec.Fingerprint, rec.Response)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrLeaseLost
	}
	return nil
}

func (l *pgLease) Release(ctx context.Context) error {
	_, err := l.guard.pool.Exec(ctx,
		`UPDATE rea_checkout_attempts
		 SET holder = '',
		     lease_until = now()
		 WHERE session = $1 AND holder = $2`,
		l.session, l.holder)
	return err
}
