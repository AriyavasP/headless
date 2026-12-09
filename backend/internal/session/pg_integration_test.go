package session

import (
	"bytes"
	"context"
	"crypto/sha256"
	"strings"
	"testing"

	"headless/backend/internal/pgtest"
)

func TestPGSessionStoreIntegration(t *testing.T) {
	pool := pgtest.New(t)
	store := NewPG(pool, 0)
	ctx := context.Background()

	const userID int64 = 501
	token, err := store.Create(ctx, userID)
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if token == "" {
		t.Fatal("Create returned an empty token")
	}

	got, ok, err := store.Lookup(ctx, token)
	if err != nil {
		t.Fatalf("Lookup: %v", err)
	}
	if !ok || got != userID {
		t.Fatalf("Lookup = (%d, %v), want (%d, true)", got, ok, userID)
	}

	unknown, err := newToken()
	if err != nil {
		t.Fatalf("newToken: %v", err)
	}
	if _, ok, err := store.Lookup(ctx, unknown); err != nil {
		t.Fatalf("Lookup unknown token: %v", err)
	} else if ok {
		t.Fatal("Lookup unknown token returned a session")
	}

	if _, ok, err := store.Lookup(ctx, "not-a-token"); err != nil {
		t.Fatalf("Lookup malformed token: %v", err)
	} else if ok {
		t.Fatal("Lookup malformed token returned a session")
	}

	if err := store.Delete(ctx, token); err != nil {
		t.Fatalf("Delete: %v", err)
	}
	if _, ok, err := store.Lookup(ctx, token); err != nil {
		t.Fatalf("Lookup after Delete: %v", err)
	} else if ok {
		t.Fatal("Lookup after Delete returned a session")
	}
}

func TestPGSessionDeleteByUserIntegration(t *testing.T) {
	pool := pgtest.New(t)
	store := NewPG(pool, 0)
	ctx := context.Background()

	const userA int64 = 601
	const userB int64 = 602

	tokenA1, err := store.Create(ctx, userA)
	if err != nil {
		t.Fatalf("Create user A token 1: %v", err)
	}
	tokenA2, err := store.Create(ctx, userA)
	if err != nil {
		t.Fatalf("Create user A token 2: %v", err)
	}
	tokenB, err := store.Create(ctx, userB)
	if err != nil {
		t.Fatalf("Create user B token: %v", err)
	}

	if err := store.DeleteByUser(ctx, userA); err != nil {
		t.Fatalf("DeleteByUser: %v", err)
	}

	for name, token := range map[string]string{
		"user A token 1": tokenA1,
		"user A token 2": tokenA2,
	} {
		if _, ok, err := store.Lookup(ctx, token); err != nil {
			t.Fatalf("Lookup %s: %v", name, err)
		} else if ok {
			t.Fatalf("Lookup %s returned a session after DeleteByUser", name)
		}
	}

	got, ok, err := store.Lookup(ctx, tokenB)
	if err != nil {
		t.Fatalf("Lookup user B token: %v", err)
	}
	if !ok || got != userB {
		t.Fatalf("Lookup user B token = (%d, %v), want (%d, true)", got, ok, userB)
	}
}

func TestPGSessionStoresOnlyTokenHashIntegration(t *testing.T) {
	pool := pgtest.New(t)
	store := NewPG(pool, 0)
	ctx := context.Background()

	token, err := store.Create(ctx, 701)
	if err != nil {
		t.Fatalf("Create: %v", err)
	}

	wantHash := sha256.Sum256([]byte(token))
	var storedHash []byte
	if err := pool.QueryRow(ctx, `SELECT token_hash FROM rea_sessions`).Scan(&storedHash); err != nil {
		t.Fatalf("query token_hash: %v", err)
	}
	if !bytes.Equal(storedHash, wantHash[:]) {
		t.Fatal("stored token_hash is not the sha256 of the token")
	}

	var row string
	if err := pool.QueryRow(ctx, `SELECT rea_sessions::text FROM rea_sessions`).Scan(&row); err != nil {
		t.Fatalf("query session row: %v", err)
	}
	if strings.Contains(row, token) {
		t.Fatal("raw token appears in a stored session column")
	}
}

func TestPGSessionExpiredIntegration(t *testing.T) {
	pool := pgtest.New(t)
	store := NewPG(pool, 0)
	ctx := context.Background()

	token, err := newToken()
	if err != nil {
		t.Fatalf("newToken: %v", err)
	}
	h := hashToken(token)

	if _, err := pool.Exec(ctx,
		`INSERT INTO rea_sessions (token_hash, wp_user_id, expires_at)
		 VALUES ($1, $2, now() - interval '1 hour')`,
		h[:], int64(801)); err != nil {
		t.Fatalf("insert expired session: %v", err)
	}

	uid, ok, err := store.Lookup(ctx, token)
	if err != nil {
		t.Fatalf("Lookup expired token: %v", err)
	}
	if ok || uid != 0 {
		t.Fatalf("Lookup expired token = (%d, %v), want (0, false)", uid, ok)
	}
}
