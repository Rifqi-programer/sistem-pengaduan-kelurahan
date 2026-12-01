package handler

import (
	"errors"
	"log"
	"net/http"
	"strconv"

	"pengaduan-kelurahan/internal/model"
	"pengaduan-kelurahan/internal/service"

	"github.com/gin-gonic/gin"
)

type CategoryHandler struct {
	service *service.CategoryService
}

func NewCategoryHandler(service *service.CategoryService) *CategoryHandler {
	return &CategoryHandler{service: service}
}

func (h *CategoryHandler) ListPublic(c *gin.Context) {
	categories, err := h.service.ListPublic(c.Request.Context())
	if err != nil {
		log.Printf("list public categories failed: %v", err)
		RespondError(c, http.StatusInternalServerError, "Gagal mengambil daftar kategori")
		return
	}

	RespondSuccess(c, http.StatusOK, "Daftar kategori berhasil diambil", categories)
}

func (h *CategoryHandler) ListAdmin(c *gin.Context) {
	categories, err := h.service.ListAll(c.Request.Context())
	if err != nil {
		log.Printf("list admin categories failed: %v", err)
		RespondError(c, http.StatusInternalServerError, "Gagal mengambil daftar kategori")
		return
	}

	RespondSuccess(c, http.StatusOK, "Daftar seluruh kategori berhasil diambil", categories)
}

func (h *CategoryHandler) Create(c *gin.Context) {
	var req model.CreateCategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		RespondError(c, http.StatusBadRequest, "Format request tidak valid")
		return
	}

	cat, err := h.service.Create(c.Request.Context(), req)
	if err != nil {
		h.handleError(c, "create category", err)
		return
	}

	RespondSuccess(c, http.StatusCreated, "Kategori berhasil ditambahkan", cat)
}

func (h *CategoryHandler) Update(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		RespondError(c, http.StatusBadRequest, "ID kategori tidak valid")
		return
	}

	var req model.UpdateCategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		RespondError(c, http.StatusBadRequest, "Format request tidak valid")
		return
	}

	cat, err := h.service.Update(c.Request.Context(), id, req)
	if err != nil {
		h.handleError(c, "update category", err)
		return
	}

	RespondSuccess(c, http.StatusOK, "Kategori berhasil diperbarui", cat)
}

func (h *CategoryHandler) UpdateStatus(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		RespondError(c, http.StatusBadRequest, "ID kategori tidak valid")
		return
	}

	var req model.UpdateCategoryStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		RespondError(c, http.StatusBadRequest, "Format request tidak valid")
		return
	}

	cat, err := h.service.UpdateStatus(c.Request.Context(), id, req)
	if err != nil {
		h.handleError(c, "update category status", err)
		return
	}

	RespondSuccess(c, http.StatusOK, "Status kategori berhasil diperbarui", cat)
}

func (h *CategoryHandler) handleError(c *gin.Context, action string, err error) {
	var valErr *service.ValidationError
	switch {
	case errors.As(err, &valErr):
		RespondError(c, http.StatusBadRequest, valErr.Message)
	case errors.Is(err, service.ErrCategoryNotFound):
		RespondError(c, http.StatusNotFound, "Kategori tidak ditemukan")
	case errors.Is(err, service.ErrCategoryConflict):
		RespondError(c, http.StatusConflict, "Kategori atau slug sudah ada")
	default:
		log.Printf("%s failed: %v", action, err)
		RespondError(c, http.StatusInternalServerError, "Terjadi kesalahan pada server")
	}
}
