package handler

import (
	"errors"
	"log"
	"net/http"
	"time"

	"pengaduan-kelurahan/internal/middleware"
	"pengaduan-kelurahan/internal/model"
	"pengaduan-kelurahan/internal/service"

	"github.com/gin-gonic/gin"
)

type AuthHandler struct {
	authService  *service.AuthService
	cookieSecure bool
	cookieMaxAge int
}

func NewAuthHandler(authService *service.AuthService, cookieSecure bool, jwtExpiry time.Duration) *AuthHandler {
	return &AuthHandler{
		authService:  authService,
		cookieSecure: cookieSecure,
		cookieMaxAge: int(jwtExpiry.Seconds()),
	}
}

func (h *AuthHandler) Register(c *gin.Context) {
	var req model.RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		RespondError(c, http.StatusBadRequest, "Format request tidak valid")
		return
	}

	user, err := h.authService.Register(c.Request.Context(), req)
	if err != nil {
		var valErr *service.ValidationError
		switch {
		case errors.As(err, &valErr):
			RespondError(c, http.StatusBadRequest, valErr.Message)
		case errors.Is(err, service.ErrEmailConflict):
			RespondError(c, http.StatusConflict, "Email sudah terdaftar")
		default:
			log.Printf("register failed: %v", err)
			RespondError(c, http.StatusInternalServerError, "Terjadi kesalahan pada server")
		}
		return
	}

	RespondSuccess(c, http.StatusCreated, "Registrasi berhasil", user)
}

func (h *AuthHandler) Login(c *gin.Context) {
	var req model.LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		RespondError(c, http.StatusBadRequest, "Format request tidak valid")
		return
	}

	user, token, err := h.authService.Login(c.Request.Context(), req)
	if err != nil {
		var valErr *service.ValidationError
		switch {
		case errors.As(err, &valErr):
			RespondError(c, http.StatusBadRequest, valErr.Message)
		case errors.Is(err, service.ErrInvalidCredentials):
			RespondError(c, http.StatusUnauthorized, "Email atau password salah")
		default:
			log.Printf("login failed: %v", err)
			RespondError(c, http.StatusInternalServerError, "Terjadi kesalahan pada server")
		}
		return
	}

	http.SetCookie(c.Writer, &http.Cookie{
		Name:     middleware.AccessTokenCookieName,
		Value:    token,
		Path:     "/",
		MaxAge:   h.cookieMaxAge,
		HttpOnly: true,
		Secure:   h.cookieSecure,
		SameSite: http.SameSiteLaxMode,
	})

	RespondSuccess(c, http.StatusOK, "Login berhasil", user)
}

func (h *AuthHandler) Logout(c *gin.Context) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     middleware.AccessTokenCookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   h.cookieSecure,
		SameSite: http.SameSiteLaxMode,
	})

	RespondSuccess(c, http.StatusOK, "Logout berhasil", nil)
}

func (h *AuthHandler) Me(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		RespondError(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}

	user, err := h.authService.GetCurrentUser(c.Request.Context(), userID)
	if err != nil {
		if errors.Is(err, service.ErrUserNotFound) {
			RespondError(c, http.StatusUnauthorized, "Pengguna tidak ditemukan")
			return
		}
		log.Printf("get current user failed: %v", err)
		RespondError(c, http.StatusInternalServerError, "Terjadi kesalahan pada server")
		return
	}

	RespondSuccess(c, http.StatusOK, "Data pengguna berhasil diambil", user)
}
