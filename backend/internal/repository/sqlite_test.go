package repository

import (
	"context"
	"path/filepath"
	"testing"

	"golang.org/x/crypto/bcrypt"
)

func TestOpenSQLiteMigrationsAndSeederIdempotency(t *testing.T) {
	dbPath := filepath.Join(t.TempDir(), "test.sqlite")
	db, err := OpenSQLite(dbPath)
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	defer func() {
		if err := db.Close(); err != nil {
			t.Errorf("close sqlite: %v", err)
		}
	}()

	var foreignKeys int
	if err := db.QueryRow("PRAGMA foreign_keys;").Scan(&foreignKeys); err != nil {
		t.Fatalf("query foreign_keys: %v", err)
	}
	if foreignKeys != 1 {
		t.Fatalf("expected foreign_keys=1, got %d", foreignKeys)
	}

	var journalMode string
	if err := db.QueryRow("PRAGMA journal_mode;").Scan(&journalMode); err != nil {
		t.Fatalf("query journal_mode: %v", err)
	}
	if journalMode != "wal" {
		t.Fatalf("expected journal_mode=wal, got %s", journalMode)
	}

	var busyTimeout int
	if err := db.QueryRow("PRAGMA busy_timeout;").Scan(&busyTimeout); err != nil {
		t.Fatalf("query busy_timeout: %v", err)
	}
	if busyTimeout != 5000 {
		t.Fatalf("expected busy_timeout=5000, got %d", busyTimeout)
	}

	ctx := context.Background()
	if err := RunMigrations(ctx, db); err != nil {
		t.Fatalf("first migration: %v", err)
	}
	if err := RunMigrations(ctx, db); err != nil {
		t.Fatalf("second migration: %v", err)
	}

	if err := SeedInitialData(ctx, db); err != nil {
		t.Fatalf("first seed: %v", err)
	}
	if err := SeedInitialData(ctx, db); err != nil {
		t.Fatalf("second seed: %v", err)
	}

	var tableCount int
	if err := db.QueryRow(`SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('users', 'categories', 'reports', 'report_responses', 'report_status_logs')`).Scan(&tableCount); err != nil {
		t.Fatalf("count tables: %v", err)
	}
	if tableCount != 5 {
		t.Fatalf("expected 5 tables, got %d", tableCount)
	}

	var categoryCount int
	if err := db.QueryRow(`SELECT COUNT(*) FROM categories`).Scan(&categoryCount); err != nil {
		t.Fatalf("count categories: %v", err)
	}
	if categoryCount != 6 {
		t.Fatalf("expected 6 categories, got %d", categoryCount)
	}

	var adminCount int
	if err := db.QueryRow(`SELECT COUNT(*) FROM users WHERE role = ?`, defaultAdminRole).Scan(&adminCount); err != nil {
		t.Fatalf("count admins: %v", err)
	}
	if adminCount != 1 {
		t.Fatalf("expected 1 admin, got %d", adminCount)
	}

	var passwordHash string
	if err := db.QueryRow(`SELECT password_hash FROM users WHERE email = ?`, defaultAdminEmail).Scan(&passwordHash); err != nil {
		t.Fatalf("query admin hash: %v", err)
	}
	if err := bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(defaultAdminPassword)); err != nil {
		t.Fatalf("verify admin bcrypt password: %v", err)
	}
}
