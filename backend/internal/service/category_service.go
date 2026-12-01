package service

import (
	"context"
	"errors"
	"strings"
	"unicode"

	"pengaduan-kelurahan/internal/model"
	"pengaduan-kelurahan/internal/repository"
)

var (
	ErrCategoryNotFound = errors.New("kategori tidak ditemukan")
	ErrCategoryConflict = errors.New("kategori atau slug sudah terdaftar")
)

type CategoryService struct {
	repo *repository.CategoryRepository
}

func NewCategoryService(repo *repository.CategoryRepository) *CategoryService {
	return &CategoryService{repo: repo}
}

func (s *CategoryService) ListPublic(ctx context.Context) ([]model.Category, error) {
	return s.repo.List(ctx, true)
}

func (s *CategoryService) ListAll(ctx context.Context) ([]model.Category, error) {
	return s.repo.List(ctx, false)
}

func (s *CategoryService) Create(ctx context.Context, req model.CreateCategoryRequest) (*model.Category, error) {
	name := strings.TrimSpace(req.Name)
	if name == "" {
		return nil, &ValidationError{Message: "Nama kategori wajib diisi"}
	}

	slug := generateSlug(name)
	if slug == "" {
		return nil, &ValidationError{Message: "Nama kategori tidak valid"}
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	cat := &model.Category{
		Name:     name,
		Slug:     slug,
		IsActive: isActive,
	}
	if err := s.repo.Create(ctx, cat); err != nil {
		if errors.Is(err, repository.ErrCategoryAlreadyExists) {
			return nil, ErrCategoryConflict
		}
		return nil, err
	}
	return cat, nil
}

func (s *CategoryService) Update(ctx context.Context, id int64, req model.UpdateCategoryRequest) (*model.Category, error) {
	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		if errors.Is(err, repository.ErrCategoryNotFound) {
			return nil, ErrCategoryNotFound
		}
		return nil, err
	}

	name := strings.TrimSpace(req.Name)
	if name == "" {
		return nil, &ValidationError{Message: "Nama kategori wajib diisi"}
	}

	slugSource := strings.TrimSpace(req.Slug)
	if slugSource == "" {
		slugSource = name
	}
	slug := generateSlug(slugSource)
	if slug == "" {
		return nil, &ValidationError{Message: "Slug kategori tidak valid"}
	}

	isActive := existing.IsActive
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	updated := &model.Category{
		ID:       id,
		Name:     name,
		Slug:     slug,
		IsActive: isActive,
	}
	if err := s.repo.Update(ctx, updated); err != nil {
		if errors.Is(err, repository.ErrCategoryAlreadyExists) {
			return nil, ErrCategoryConflict
		}
		if errors.Is(err, repository.ErrCategoryNotFound) {
			return nil, ErrCategoryNotFound
		}
		return nil, err
	}
	return updated, nil
}

func (s *CategoryService) UpdateStatus(ctx context.Context, id int64, req model.UpdateCategoryStatusRequest) (*model.Category, error) {
	if req.IsActive == nil {
		return nil, &ValidationError{Message: "Status is_active wajib diisi"}
	}

	cat, err := s.repo.UpdateStatus(ctx, id, *req.IsActive)
	if err != nil {
		if errors.Is(err, repository.ErrCategoryNotFound) {
			return nil, ErrCategoryNotFound
		}
		return nil, err
	}
	return cat, nil
}

func generateSlug(input string) string {
	var b strings.Builder
	prevDash := false
	for _, r := range strings.ToLower(strings.TrimSpace(input)) {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			b.WriteRune(r)
			prevDash = false
		} else if !prevDash && b.Len() > 0 {
			b.WriteByte('-')
			prevDash = true
		}
	}
	return strings.Trim(b.String(), "-")
}
