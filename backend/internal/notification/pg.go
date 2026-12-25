package notification

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// PG is a PostgreSQL-backed Store.
type PG struct {
	pool *pgxpool.Pool
}

// NewPG constructs a PG store.
func NewPG(pool *pgxpool.Pool) Store {
	return &PG{pool: pool}
}

func (p *PG) Add(ctx context.Context, n Notification) (Notification, bool, error) {
	row := p.pool.QueryRow(ctx,
		`INSERT INTO rea_notifications
		 (user_id, order_id, order_number, type, total_minor, tracking_provider, tracking_number)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)
		 ON CONFLICT (order_id, type) DO NOTHING
		 RETURNING id, created_at, read_at`,
		n.UserID, n.OrderID, n.OrderNumber, n.Type, n.TotalMinor, n.TrackingProvider, n.TrackingNumber)

	var saved Notification
	var readAt *time.Time
	err := row.Scan(&saved.ID, &saved.CreatedAt, &readAt)
	if err == nil {
		saved.UserID = n.UserID
		saved.OrderID = n.OrderID
		saved.OrderNumber = n.OrderNumber
		saved.Type = n.Type
		saved.TotalMinor = n.TotalMinor
		saved.TrackingProvider = n.TrackingProvider
		saved.TrackingNumber = n.TrackingNumber
		saved.Read = readAt != nil
		return saved, true, nil
	}

	// No row inserted because of conflict, fetch the existing one.
	if err.Error() == "no rows in result set" {
		row = p.pool.QueryRow(ctx,
			`SELECT id, user_id, COALESCE(order_id, 0), COALESCE(order_number, ''), type, total_minor, tracking_provider, tracking_number, created_at, read_at, COALESCE(announcement_id, 0), title, body, href, coupon_code, severity, expires_at
			 FROM rea_notifications
			 WHERE order_id = $1 AND type = $2`,
			n.OrderID, n.Type)
		err = row.Scan(
			&saved.ID,
			&saved.UserID,
			&saved.OrderID,
			&saved.OrderNumber,
			&saved.Type,
			&saved.TotalMinor,
			&saved.TrackingProvider,
			&saved.TrackingNumber,
			&saved.CreatedAt,
			&readAt,
			&saved.AnnouncementID,
			&saved.Title,
			&saved.Body,
			&saved.Href,
			&saved.CouponCode,
			&saved.Severity,
			&saved.ExpiresAt,
		)
		if err != nil {
			return Notification{}, false, err
		}
		saved.Read = readAt != nil
		return saved, false, nil
	}
	return Notification{}, false, err
}

func (p *PG) Announce(ctx context.Context, a Announcement) (int64, []Notification, bool, error) {
	if a.AudienceUserID != 0 && len(a.AudienceUserIDs) > 0 {
		return 0, nil, false, ErrAmbiguousAudience
	}

	tx, err := p.pool.Begin(ctx)
	if err != nil {
		return 0, nil, false, err
	}
	defer tx.Rollback(ctx)

	var idempotencyKey any
	if a.IdempotencyKey != "" {
		idempotencyKey = a.IdempotencyKey
	}
	var audienceUserID any
	if a.AudienceUserID != 0 {
		audienceUserID = a.AudienceUserID
	}
	var expiresAt any
	if a.ExpiresAt != nil {
		expiresAt = *a.ExpiresAt
	}

	row := tx.QueryRow(ctx,
		`INSERT INTO rea_announcements
		 (idempotency_key, type, title, body, href, coupon_code, severity, audience_user_id, expires_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		 ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING
		 RETURNING id`,
		idempotencyKey, a.Type, a.Title, a.Body, a.Href, a.CouponCode, a.Severity, audienceUserID, expiresAt)

	var announcementID int64
	err = row.Scan(&announcementID)
	if err != nil {
		if err.Error() != "no rows in result set" {
			return 0, nil, false, err
		}
		if a.IdempotencyKey == "" {
			return 0, nil, false, err
		}
		err = tx.QueryRow(ctx,
			`SELECT id FROM rea_announcements WHERE idempotency_key = $1`,
			a.IdempotencyKey).Scan(&announcementID)
		if err != nil {
			return 0, nil, false, err
		}
		return announcementID, nil, false, nil
	}

	var query string
	var args []any
	switch {
	case len(a.AudienceUserIDs) > 0:
		query = `INSERT INTO rea_notifications
		 (user_id, order_id, order_number, type, total_minor, tracking_provider, tracking_number, announcement_id, title, body, href, coupon_code, severity, expires_at)
		 SELECT u.user_id, NULL, NULL, $1, 0, '', '', $2, $3, $4, $5, $6, $7, $8
		 FROM unnest($9::bigint[]) AS u(user_id)
		 ON CONFLICT DO NOTHING
		 RETURNING id, user_id, created_at`
		args = []any{a.Type, announcementID, a.Title, a.Body, a.Href, a.CouponCode, a.Severity, expiresAt, normalizeAudienceUserIDs(a.AudienceUserIDs)}
	case a.AudienceUserID == 0:
		query = `INSERT INTO rea_notifications
		 (user_id, order_id, order_number, type, total_minor, tracking_provider, tracking_number, announcement_id, title, body, href, coupon_code, severity, expires_at)
		 SELECT u.user_id, NULL, NULL, $1, 0, '', '', $2, $3, $4, $5, $6, $7, $8
		 FROM (SELECT wp_user_id AS user_id FROM rea_identities UNION SELECT wp_user_id FROM rea_sessions UNION SELECT user_id FROM rea_notifications) u
		 ON CONFLICT DO NOTHING
		 RETURNING id, user_id, created_at`
		args = []any{a.Type, announcementID, a.Title, a.Body, a.Href, a.CouponCode, a.Severity, expiresAt}
	default:
		query = `INSERT INTO rea_notifications
		 (user_id, order_id, order_number, type, total_minor, tracking_provider, tracking_number, announcement_id, title, body, href, coupon_code, severity, expires_at)
		 VALUES ($1, NULL, NULL, $2, 0, '', '', $3, $4, $5, $6, $7, $8, $9)
		 ON CONFLICT DO NOTHING
		 RETURNING id, user_id, created_at`
		args = []any{a.AudienceUserID, a.Type, announcementID, a.Title, a.Body, a.Href, a.CouponCode, a.Severity, expiresAt}
	}

	rows, err := tx.Query(ctx, query, args...)
	if err != nil {
		return 0, nil, false, err
	}
	defer rows.Close()

	delivered := make([]Notification, 0)
	for rows.Next() {
		var n Notification
		if err := rows.Scan(&n.ID, &n.UserID, &n.CreatedAt); err != nil {
			return 0, nil, false, err
		}
		n.Type = a.Type
		n.AnnouncementID = announcementID
		n.Title = a.Title
		n.Body = a.Body
		n.Href = a.Href
		n.CouponCode = a.CouponCode
		n.Severity = a.Severity
		n.ExpiresAt = a.ExpiresAt
		n.Read = false
		delivered = append(delivered, n)
	}
	if err := rows.Err(); err != nil {
		return 0, nil, false, err
	}
	rows.Close()

	if err := tx.Commit(ctx); err != nil {
		return 0, nil, false, err
	}
	return announcementID, delivered, true, nil
}

func (p *PG) List(ctx context.Context, userID int64, limit int) ([]Notification, int, error) {
	if limit <= 0 {
		limit = 20
	}
	rows, err := p.pool.Query(ctx,
		`SELECT id, user_id, COALESCE(order_id, 0), COALESCE(order_number, ''), type, total_minor, tracking_provider, tracking_number, created_at, read_at, COALESCE(announcement_id, 0), title, body, href, coupon_code, severity, expires_at
		 FROM rea_notifications
		 WHERE user_id = $1
		 ORDER BY id DESC
		 LIMIT $2`,
		userID, limit)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	items := make([]Notification, 0, limit)
	for rows.Next() {
		var n Notification
		var readAt *time.Time
		if err := rows.Scan(
			&n.ID,
			&n.UserID,
			&n.OrderID,
			&n.OrderNumber,
			&n.Type,
			&n.TotalMinor,
			&n.TrackingProvider,
			&n.TrackingNumber,
			&n.CreatedAt,
			&readAt,
			&n.AnnouncementID,
			&n.Title,
			&n.Body,
			&n.Href,
			&n.CouponCode,
			&n.Severity,
			&n.ExpiresAt,
		); err != nil {
			return nil, 0, err
		}
		n.Read = readAt != nil
		items = append(items, n)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, err
	}

	var unread int
	err = p.pool.QueryRow(ctx,
		`SELECT count(*) FROM rea_notifications WHERE user_id = $1 AND read_at IS NULL`,
		userID).Scan(&unread)
	if err != nil {
		return nil, 0, err
	}

	return items, unread, nil
}

func (p *PG) MarkAllRead(ctx context.Context, userID int64) error {
	_, err := p.pool.Exec(ctx,
		`UPDATE rea_notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL`,
		userID)
	return err
}

func (p *PG) MarkRead(ctx context.Context, userID, id int64) error {
	_, err := p.pool.Exec(ctx,
		`UPDATE rea_notifications SET read_at = now() WHERE id = $1 AND user_id = $2 AND read_at IS NULL`,
		id, userID)
	return err
}
