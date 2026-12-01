package repository

import (
	"context"
	"database/sql"
	"fmt"

	"golang.org/x/crypto/bcrypt"
)

type seedCategory struct {
	name string
	slug string
}

var initialCategories = []seedCategory{
	{name: "Infrastruktur Jalan", slug: "infrastruktur-jalan"},
	{name: "Saluran Air dan Drainase", slug: "saluran-air-dan-drainase"},
	{name: "Kebersihan Lingkungan", slug: "kebersihan-lingkungan"},
	{name: "Penerangan Jalan Umum", slug: "penerangan-jalan-umum"},
	{name: "Ketertiban", slug: "ketertiban"},
	{name: "Layanan Administrasi", slug: "layanan-administrasi"},
}

const (
	defaultAdminName     = "Admin Kelurahan"
	defaultAdminEmail    = "admin@kelurahan.go.id"
	defaultAdminPhone    = "081234567890"
	defaultAdminPassword = "AdminKelurahan2026!"
	defaultAdminRole     = "admin"
)

func SeedInitialData(ctx context.Context, db *sql.DB) error {
	if err := seedCategories(ctx, db); err != nil {
		return err
	}
	return seedDefaultAdmin(ctx, db)
}

func seedCategories(ctx context.Context, db *sql.DB) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin category seed tx: %w", err)
	}

	stmt, err := tx.PrepareContext(ctx, `INSERT INTO categories (name, slug, is_active) VALUES (?, ?, ?) ON CONFLICT(slug) DO NOTHING`)
	if err != nil {
		_ = tx.Rollback()
		return fmt.Errorf("prepare category seed: %w", err)
	}
	defer func() {
		_ = stmt.Close()
	}()

	for _, cat := range initialCategories {
		if _, err := stmt.ExecContext(ctx, cat.name, cat.slug, true); err != nil {
			_ = tx.Rollback()
			return fmt.Errorf("insert category %s: %w", cat.slug, err)
		}
	}

	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit category seed: %w", err)
	}

	return nil
}

func seedDefaultAdmin(ctx context.Context, db *sql.DB) error {
	var exists int
	if err := db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE email = ?)`, defaultAdminEmail).Scan(&exists); err != nil {
		return fmt.Errorf("check default admin: %w", err)
	}
	if exists == 1 {
		return nil
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(defaultAdminPassword), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("hash default admin password: %w", err)
	}

	_, err = db.ExecContext(
		ctx,
		`INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING`,
		defaultAdminName,
		defaultAdminEmail,
		defaultAdminPhone,
		string(hash),
		defaultAdminRole,
	)
	if err != nil {
		return fmt.Errorf("insert default admin: %w", err)
	}

	return nil
}
