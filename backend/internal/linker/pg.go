package linker

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type pgIdentities struct {
	pool *pgxpool.Pool
}

func NewPGIdentities(pool *pgxpool.Pool) Identities {
	return &pgIdentities{pool: pool}
}

func (p *pgIdentities) Find(ctx context.Context, provider, subject string) (int64, bool, error) {
	const q = `UPDATE rea_identities SET last_login_at = now() WHERE provider = $1 AND subject = $2 RETURNING wp_user_id`
	var wpUserID int64
	err := p.pool.QueryRow(ctx, q, provider, subject).Scan(&wpUserID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return 0, false, nil
		}
		return 0, false, err
	}
	return wpUserID, true, nil
}

func (p *pgIdentities) Save(ctx context.Context, provider, subject string, wpUserID int64) error {
	const q = `
		INSERT INTO rea_identities (provider, subject, wp_user_id, created_at, last_login_at)
		VALUES ($1, $2, $3, now(), now())
		ON CONFLICT (provider, subject) DO UPDATE
		SET last_login_at = now()
		WHERE rea_identities.wp_user_id = EXCLUDED.wp_user_id
		RETURNING wp_user_id`
	var got int64
	err := p.pool.QueryRow(ctx, q, provider, subject, wpUserID).Scan(&got)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return errors.New("linker: identity already linked to a different user")
		}
		return err
	}
	return nil
}

func (p *pgIdentities) HasAnyProvider(ctx context.Context, wpUserID int64, providers []string) (bool, error) {
	const q = `SELECT EXISTS(SELECT 1 FROM rea_identities WHERE wp_user_id = $1 AND provider = ANY($2))`
	var ok bool
	if err := p.pool.QueryRow(ctx, q, wpUserID, providers).Scan(&ok); err != nil {
		return false, err
	}
	return ok, nil
}
