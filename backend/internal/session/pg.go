package session

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// PG is a Postgres-backed Store. Only the sha256 hash of the token is
// persisted; the raw token never reaches the database.
type PG struct {
	pool *pgxpool.Pool
	ttl  time.Duration
}

// NewPG constructs a Postgres-backed store. ttl <= 0 falls back to 30 days.
func NewPG(pool *pgxpool.Pool, ttl time.Duration) *PG {
	if ttl <= 0 {
		ttl = defaultTTL
	}
	return &PG{pool: pool, ttl: ttl}
}

func (p *PG) Create(ctx context.Context, wpUserID int64) (string, error) {
	// Opportunistic cheap cleanup of expired rows.
	_, _ = p.pool.Exec(ctx,
		`DELETE FROM rea_sessions
         WHERE ctid IN (
             SELECT ctid FROM rea_sessions
             WHERE expires_at < now()
             LIMIT 100
         )`)

	token, err := newToken()
	if err != nil {
		return "", err
	}
	h := hashToken(token)

	_, err = p.pool.Exec(ctx,
		`INSERT INTO rea_sessions (token_hash, wp_user_id, expires_at)
         VALUES ($1, $2, now() + make_interval(secs => $3))`,
		h[:], wpUserID, p.ttl.Seconds())
	if err != nil {
		return "", err
	}
	return token, nil
}

func (p *PG) Lookup(ctx context.Context, token string) (int64, bool, error) {
	if !validTokenFormat(token) {
		return 0, false, nil
	}
	h := hashToken(token)

	var uid int64
	err := p.pool.QueryRow(ctx,
		`SELECT wp_user_id
         FROM rea_sessions
         WHERE token_hash = $1 AND expires_at > now()`,
		h[:]).Scan(&uid)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return 0, false, nil
		}
		return 0, false, err
	}
	return uid, true, nil
}

func (p *PG) Delete(ctx context.Context, token string) error {
	if !validTokenFormat(token) {
		return nil
	}
	h := hashToken(token)

	_, err := p.pool.Exec(ctx,
		`DELETE FROM rea_sessions WHERE token_hash = $1`, h[:])
	return err
}

func (p *PG) DeleteByUser(ctx context.Context, wpUserID int64) error {
	_, err := p.pool.Exec(ctx,
		`DELETE FROM rea_sessions WHERE wp_user_id = $1`, wpUserID)
	return err
}
