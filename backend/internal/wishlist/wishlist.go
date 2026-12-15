package wishlist

import (
	"context"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

const MaxItems = 200

type Item struct {
	ID      int64
	AddedAt time.Time
}

type Store interface {
	List(ctx context.Context, userID int64) ([]int64, error)
	ListItems(ctx context.Context, userID int64) ([]Item, error)
	Add(ctx context.Context, userID int64, ids []int64) error
	Remove(ctx context.Context, userID int64, id int64) error
}

type Memory struct {
	mu    sync.Mutex
	items map[int64][]Item
}

func NewMemory() *Memory {
	return &Memory{items: make(map[int64][]Item)}
}

func (m *Memory) List(_ context.Context, userID int64) ([]int64, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	src := m.items[userID]
	out := make([]int64, len(src))
	for i, it := range src {
		out[len(src)-1-i] = it.ID
	}
	return out, nil
}

func (m *Memory) ListItems(_ context.Context, userID int64) ([]Item, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	src := m.items[userID]
	out := make([]Item, len(src))
	for i, it := range src {
		out[len(src)-1-i] = it
	}
	return out, nil
}

func (m *Memory) Add(_ context.Context, userID int64, ids []int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	list := m.items[userID]
	seen := make(map[int64]struct{}, len(list)+len(ids))
	for _, it := range list {
		seen[it.ID] = struct{}{}
	}

	for _, id := range ids {
		if id <= 0 {
			continue
		}
		if _, ok := seen[id]; ok {
			continue
		}
		if len(list) >= MaxItems {
			break
		}
		list = append(list, Item{ID: id, AddedAt: time.Now().UTC()})
		seen[id] = struct{}{}
	}

	m.items[userID] = list
	return nil
}

func (m *Memory) Remove(_ context.Context, userID int64, id int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	list := m.items[userID]
	if len(list) == 0 {
		return nil
	}

	out := list[:0]
	for _, it := range list {
		if it.ID != id {
			out = append(out, it)
		}
	}
	if len(out) == 0 {
		delete(m.items, userID)
		return nil
	}
	m.items[userID] = out
	return nil
}

type PG struct {
	pool *pgxpool.Pool
}

func NewPG(pool *pgxpool.Pool) *PG {
	return &PG{pool: pool}
}

func (p *PG) List(ctx context.Context, userID int64) ([]int64, error) {
	rows, err := p.pool.Query(ctx,
		`SELECT product_id
         FROM rea_wishlist
         WHERE wp_user_id = $1
         ORDER BY created_at DESC, product_id DESC`,
		userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	ids := make([]int64, 0)
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return ids, nil
}

func (p *PG) ListItems(ctx context.Context, userID int64) ([]Item, error) {
	rows, err := p.pool.Query(ctx,
		`SELECT product_id, created_at
         FROM rea_wishlist
         WHERE wp_user_id = $1
         ORDER BY created_at DESC, product_id DESC`,
		userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]Item, 0)
	for rows.Next() {
		var id int64
		var addedAt time.Time
		if err := rows.Scan(&id, &addedAt); err != nil {
			return nil, err
		}
		items = append(items, Item{ID: id, AddedAt: addedAt})
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}

func (p *PG) Add(ctx context.Context, userID int64, ids []int64) error {
	valid := make([]int64, 0, len(ids))
	seenInput := make(map[int64]struct{}, len(ids))
	for _, id := range ids {
		if id <= 0 {
			continue
		}
		if _, ok := seenInput[id]; ok {
			continue
		}
		seenInput[id] = struct{}{}
		valid = append(valid, id)
	}
	if len(valid) == 0 {
		return nil
	}

	tx, err := p.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock($1::bigint)`, userID); err != nil {
		return err
	}

	var count int
	if err := tx.QueryRow(ctx,
		`SELECT count(*) FROM rea_wishlist WHERE wp_user_id = $1`,
		userID).Scan(&count); err != nil {
		return err
	}
	if count >= MaxItems {
		return tx.Commit(ctx)
	}

	rows, err := tx.Query(ctx,
		`SELECT product_id FROM rea_wishlist WHERE wp_user_id = $1`,
		userID)
	if err != nil {
		return err
	}
	existing := make(map[int64]struct{}, count)
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return err
		}
		existing[id] = struct{}{}
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return err
	}
	rows.Close()

	remaining := MaxItems - count
	toInsert := make([]int64, 0, remaining)
	for _, id := range valid {
		if _, ok := existing[id]; ok {
			continue
		}
		if len(toInsert) >= remaining {
			break
		}
		toInsert = append(toInsert, id)
	}

	for _, id := range toInsert {
		if _, err := tx.Exec(ctx,
			`INSERT INTO rea_wishlist (wp_user_id, product_id, created_at)
             VALUES ($1, $2, clock_timestamp())
             ON CONFLICT DO NOTHING`,
			userID, id); err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (p *PG) Remove(ctx context.Context, userID int64, id int64) error {
	_, err := p.pool.Exec(ctx,
		`DELETE FROM rea_wishlist WHERE wp_user_id = $1 AND product_id = $2`,
		userID, id)
	return err
}
