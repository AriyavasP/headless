package pgtest

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"io"
	"log/slog"
	"net/url"
	"os"
	"testing"

	"headless/backend/internal/db"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func New(t *testing.T) *pgxpool.Pool {
	t.Helper()

	adminURL := os.Getenv("REA_TEST_DATABASE_URL")
	if adminURL == "" {
		t.Skip("REA_TEST_DATABASE_URL not set")
	}

	ctx := context.Background()
	u, err := url.Parse(adminURL)
	if err != nil {
		t.Fatalf("pgtest: parse REA_TEST_DATABASE_URL: %v", err)
	}

	var suffix [8]byte
	if _, err := rand.Read(suffix[:]); err != nil {
		t.Fatalf("pgtest: random database name: %v", err)
	}
	dbName := "rea_test_" + hex.EncodeToString(suffix[:])

	admin, err := pgx.Connect(ctx, adminURL)
	if err != nil {
		t.Fatalf("pgtest: connect admin: %v", err)
	}
	if _, err := admin.Exec(ctx, "CREATE DATABASE "+dbName); err != nil {
		_ = admin.Close(ctx)
		t.Fatalf("pgtest: create database: %v", err)
	}

	u.Path = "/" + dbName
	u.RawPath = ""

	var pool *pgxpool.Pool
	t.Cleanup(func() {
		if pool != nil {
			pool.Close()
		}
		cleanupCtx := context.Background()
		_, _ = admin.Exec(cleanupCtx, "DROP DATABASE "+dbName+" WITH (FORCE)")
		_ = admin.Close(cleanupCtx)
	})

	pool, err = db.Open(ctx, u.String())
	if err != nil {
		t.Fatalf("pgtest: open database: %v", err)
	}
	if err := db.Migrate(ctx, pool, slog.New(slog.NewTextHandler(io.Discard, nil))); err != nil {
		t.Fatalf("pgtest: migrate database: %v", err)
	}
	return pool
}
