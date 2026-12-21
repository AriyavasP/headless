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
			`SELECT id, user_id, order_id, order_number, type, total_minor, tracking_provider, tracking_number, created_at, read_at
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
		)
		if err != nil {
			return Notification{}, false, err
		}
		saved.Read = readAt != nil
		return saved, false, nil
	}
	return Notification{}, false, err
}

func (p *PG) List(ctx context.Context, userID int64, limit int) ([]Notification, int, error) {
	if limit <= 0 {
		limit = 20
	}
	rows, err := p.pool.Query(ctx,
		`SELECT id, user_id, order_id, order_number, type, total_minor, tracking_provider, tracking_number, created_at, read_at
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
