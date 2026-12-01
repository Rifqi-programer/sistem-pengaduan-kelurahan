package handler

import (
	"errors"
	"net/http"

	"pengaduan-kelurahan/internal/service"

	"github.com/gin-gonic/gin"
)

type UploadHandler struct {
	uploadService *service.UploadService
}

func NewUploadHandler(uploadService *service.UploadService) *UploadHandler {
	return &UploadHandler{uploadService: uploadService}
}

func (h *UploadHandler) ServeFile(c *gin.Context) {
	fullPath, err := h.uploadService.ResolveSafeFilePath(c.Param("filename"))
	if err != nil {
		if errors.Is(err, service.ErrFileNotFound) {
			RespondError(c, http.StatusNotFound, "File tidak ditemukan")
			return
		}
		RespondError(c, http.StatusInternalServerError, "Gagal memuat file")
		return
	}

	c.File(fullPath)
}
