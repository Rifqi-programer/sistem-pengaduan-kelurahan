package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"pengaduan-kelurahan/internal/model"
)

var (
	ErrCategoryNotFound      = errors.New("category not found")
	ErrCategoryAlreadyExists = errors.New("category already exists")
)

type CategoryRepository struct {
	db *sql.DB
}

func NewCategoryRepository(db *sql.DB) *CategoryRepository {
	return &CategoryRepository{db: db}
}

func (r *CategoryRepository) List(ctx context.Context, activeOnly bool) ([]model.Category, error) {
	query := `SELECT id, name, slug, is_active FROM categories`
	if activeOnly {
		query += ` WHERE is_active = ?`
	}
	query += ` ORDER BY id ASC`

	var (
		rows *sql.Rows
		err  error
	)
	if activeOnly {
		rows, err = r.db.QueryContext(ctx, query, true)
	} else {
		rows, err = r.db.QueryContext(ctx, query)
	}
	if err != nil {
		return nil, fmt.Errorf("list categories: %w", err)
	}
	defer func() {
		_ = rows.Close()
	}()

	categories := make([]model.Category, 0)
	for rows.Next() {
		var cat model.Category
		if err := rows.Scan(&cat.ID, &cat.Name, &cat.Slug, &cat.IsActive); err != nil {
			return nil, fmt.Errorf("scan category: %w", err)
		}
		categories = append(categories, cat)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate categories: %w", err)
	}

	return categories, nil
}

func (r *CategoryRepository) FindByID(ctx context.Context, id int64) (*model.Category, error) {
	var cat model.Category
	err := r.db.QueryRowContext(
		ctx,
		`SELECT id, name, slug, is_active FROM categories WHERE id = ?`,
		id,
	).Scan(&cat.ID, &cat.Name, &cat.Slug, &cat.IsActive)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrCategoryNotFound
		}
		return nil, fmt.Errorf("find category by id: %w", err)
	}
	return &cat, nil
}

func (r *CategoryRepository) Create(ctx context.Context, cat *model.Category) error {
	err := r.db.QueryRowContext(
		ctx,
		`INSERT INTO categories (name, slug, is_active) VALUES (?, ?, ?) RETURNING id`,
		cat.Name,
		cat.Slug,
		cat.IsActive,
	).Scan(&cat.ID)
	if err != nil {
		if isUniqueConstraintError(err) {
			return ErrCategoryAlreadyExists
		}
		return fmt.Errorf("create category: %w", err)
	}
	return nil
}

func (r *CategoryRepository) Update(ctx context.Context, cat *model.Category) error {
	res, err := r.db.ExecContext(
		ctx,
		`UPDATE categories SET name = ?, slug = ?, is_active = ? WHERE id = ?`,
		cat.Name,
		cat.Slug,
		cat.IsActive,
		cat.ID,
	)
	if err != nil {
		if isUniqueConstraintError(err) {
			return ErrCategoryAlreadyExists
		}
		return fmt.Errorf("update category: %w", err)
	}
	rowsAffected, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("check updated category rows: %w", err)
	}
	if rowsAffected == 0 {
		return ErrCategoryNotFound
	}
	return nil
}

func (r *CategoryRepository) UpdateStatus(ctx context.Context, id int64, isActive bool) (*model.Category, error) {
	var cat model.Category
	err := r.db.QueryRowContext(
		ctx,
		`UPDATE categories SET is_active = ? WHERE id = ? RETURNING id, name, slug, is_active`,
		isActive,
		id,
	).Scan(&cat.ID, &cat.Name, &cat.Slug, &cat.IsActive)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrCategoryNotFound
		}
		return nil, fmt.Errorf("update category status: %w", err)
	}
	return &cat, nil
}
