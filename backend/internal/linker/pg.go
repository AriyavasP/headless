package linker

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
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
		SET last_login_at = now(), email_proven = true
		WHERE rea_identities.wp_user_id = EXCLUDED.wp_user_id
		RETURNING wp_user_id`
	var got int64
	err := p.pool.QueryRow(ctx, q, provider, subject, wpUserID).Scan(&got)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) || isPGUniqueViolation(err) {
			return ErrIdentityConflict
		}
		return err
	}
	return nil
}

func (p *pgIdentities) SaveUnproven(ctx context.Context, provider, subject string, wpUserID int64) error {
	const q = `
		INSERT INTO rea_identities (provider, subject, wp_user_id, email_proven, created_at, last_login_at)
		VALUES ($1, $2, $3, false, now(), now())
		ON CONFLICT (provider, subject) DO UPDATE
		SET last_login_at = now()
		WHERE rea_identities.wp_user_id = EXCLUDED.wp_user_id
		RETURNING wp_user_id`
	var got int64
	err := p.pool.QueryRow(ctx, q, provider, subject, wpUserID).Scan(&got)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) || isPGUniqueViolation(err) {
			return ErrIdentityConflict
		}
		return err
	}
	return nil
}

func (p *pgIdentities) ReplaceForUser(ctx context.Context, provider, subject string, wpUserID int64) error {
	tx, err := p.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if _, err := tx.Exec(ctx, `DELETE FROM rea_identities WHERE provider = $1 AND wp_user_id = $2`, provider, wpUserID); err != nil {
		return err
	}
	const q = `
		INSERT INTO rea_identities (provider, subject, wp_user_id, email_proven, created_at, last_login_at)
		VALUES ($1, $2, $3, true, now(), now())`
	if _, err := tx.Exec(ctx, q, provider, subject, wpUserID); err != nil {
		if isPGUniqueViolation(err) {
			return ErrIdentityConflict
		}
		return err
	}
	return tx.Commit(ctx)
}

func (p *pgIdentities) RevokeUnproven(ctx context.Context, wpUserID int64) (int, error) {
	tag, err := p.pool.Exec(ctx, `DELETE FROM rea_identities WHERE wp_user_id = $1 AND email_proven = false`, wpUserID)
	if err != nil {
		return 0, err
	}
	return int(tag.RowsAffected()), nil
}

func (p *pgIdentities) HasUnproven(ctx context.Context, wpUserID int64) (bool, error) {
	const q = `SELECT EXISTS(SELECT 1 FROM rea_identities WHERE wp_user_id = $1 AND email_proven = false)`
	var ok bool
	if err := p.pool.QueryRow(ctx, q, wpUserID).Scan(&ok); err != nil {
		return false, err
	}
	return ok, nil
}

func isPGUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}
