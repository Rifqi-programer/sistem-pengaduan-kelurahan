package handler

import (
	"context"
	"log"
	"net/http"
	"time"

	"pengaduan-kelurahan/internal/service"

	"github.com/gin-gonic/gin"
)

type HealthHandler struct {
	service *service.HealthService
}

func NewHealthHandler(service *service.HealthService) *HealthHandler {
	return &HealthHandler{service: service}
}

func (h *HealthHandler) Check(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 3*time.Second)
	defer cancel()

	if err := h.service.Check(ctx); err != nil {
		log.Printf("health check failed: %v", err)
		RespondError(c, http.StatusServiceUnavailable, "Layanan database tidak tersedia")
		return
	}

	RespondSuccess(c, http.StatusOK, "Server berjalan normal", gin.H{
		"server":   "ok",
		"database": "connected",
	})
}
