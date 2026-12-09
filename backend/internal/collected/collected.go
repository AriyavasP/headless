package collected

import (
	"context"
	"sync"
	"unicode"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgxpool"
)

const MaxItems = 100

// ValidCode accepts any 1 to 64 character code without control characters: WooCommerce lets shop
// owners use letters, digits, spaces and symbols in coupon codes.
func ValidCode(code string) bool {
	n := utf8.RuneCountInString(code)
	if n < 1 || n > 64 || !utf8.ValidString(code) {
		return false
	}
	for _, r := range code {
		if unicode.IsControl(r) {
			return false
		}
	}
	return true
}

type Store interface {
	List(ctx context.Context, userID int64) ([]string, error)
	Add(ctx context.Context, userID int64, codes []string) error
}

type Memory struct {
	mu    sync.Mutex
	items map[int64][]string
}

func NewMemory() *Memory {
	return &Memory{items: make(map[int64][]string)}
}

func (m *Memory) List(_ context.Context, userID int64) ([]string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	src := m.items[userID]
	out := make([]string, len(src))
	for i, code := range src {
		out[len(src)-1-i] = code
	}
	return out, nil
}

func (m *Memory) Add(_ context.Context, userID int64, codes []string) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	list := m.items[userID]
	seen := make(map[string]struct{}, len(list)+len(codes))
	for _, code := range list {
		seen[code] = struct{}{}
	}

	for _, code := range codes {
		if !ValidCode(code) {
			continue
		}
		if _, ok := seen[code]; ok {
			continue
		}
		if len(list) >= MaxItems {
			break
		}
		list = append(list, code)
		seen[code] = struct{}{}
	}

	m.items[userID] = list
	return nil
}

type PG struct {
	pool *pgxpool.Pool
}

func NewPG(pool *pgxpool.Pool) *PG {
	return &PG{pool: pool}
}

func (p *PG) List(ctx context.Context, userID int64) ([]string, error) {
	rows, err := p.pool.Query(ctx,
		`SELECT code
         FROM rea_collected_coupons
         WHERE wp_user_id = $1
         ORDER BY created_at DESC, code DESC`,
		userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	codes := make([]string, 0)
	for rows.Next() {
		var code string
		if err := rows.Scan(&code); err != nil {
			return nil, err
		}
		codes = append(codes, code)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return codes, nil
}

func (p *PG) Add(ctx context.Context, userID int64, codes []string) error {
	valid := make([]string, 0, len(codes))
	seenInput := make(map[string]struct{}, len(codes))
	for _, code := range codes {
		if !ValidCode(code) {
			continue
		}
		if _, ok := seenInput[code]; ok {
			continue
		}
		seenInput[code] = struct{}{}
		valid = append(valid, code)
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
		`SELECT count(*) FROM rea_collected_coupons WHERE wp_user_id = $1`,
		userID).Scan(&count); err != nil {
		return err
	}
	if count >= MaxItems {
		return tx.Commit(ctx)
	}

	rows, err := tx.Query(ctx,
		`SELECT code FROM rea_collected_coupons WHERE wp_user_id = $1`,
		userID)
	if err != nil {
		return err
	}
	existing := make(map[string]struct{}, count)
	for rows.Next() {
		var code string
		if err := rows.Scan(&code); err != nil {
			rows.Close()
			return err
		}
		existing[code] = struct{}{}
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return err
	}
	rows.Close()

	remaining := MaxItems - count
	toInsert := make([]string, 0, remaining)
	for _, code := range valid {
		if _, ok := existing[code]; ok {
			continue
		}
		if len(toInsert) >= remaining {
			break
		}
		toInsert = append(toInsert, code)
	}

	for _, code := range toInsert {
		if _, err := tx.Exec(ctx,
			`INSERT INTO rea_collected_coupons (wp_user_id, code, created_at)
             VALUES ($1, $2, clock_timestamp())
             ON CONFLICT DO NOTHING`,
			userID, code); err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}
