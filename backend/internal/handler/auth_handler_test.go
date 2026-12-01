package handler_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"pengaduan-kelurahan/internal/handler"
	"pengaduan-kelurahan/internal/middleware"
	"pengaduan-kelurahan/internal/model"
	"pengaduan-kelurahan/internal/repository"
	"pengaduan-kelurahan/internal/service"

	"github.com/gin-gonic/gin"
	"golang.org/x/time/rate"
)

type apiEnvelope struct {
	Success bool            `json:"success"`
	Message string          `json:"message"`
	Data    json.RawMessage `json:"data"`
}

func setupTestRouter(t *testing.T, rateLimit rate.Limit, burst int) *gin.Engine {
	t.Helper()
	gin.SetMode(gin.TestMode)

	dbPath := filepath.Join(t.TempDir(), "test_auth.sqlite")
	db, err := repository.OpenSQLite(dbPath)
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}

	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(func() {
		cancel()
		if err := db.Close(); err != nil {
			t.Errorf("close sqlite: %v", err)
		}
	})

	if err := repository.RunMigrations(ctx, db); err != nil {
		t.Fatalf("run migrations: %v", err)
	}
	if err := repository.SeedInitialData(ctx, db); err != nil {
		t.Fatalf("seed initial data: %v", err)
	}

	jwtExpiry := 24 * time.Hour
	userRepo := repository.NewUserRepository(db)
	authService := service.NewAuthService(userRepo, "test-jwt-secret-key-minimum-32-chars", jwtExpiry)
	authHandler := handler.NewAuthHandler(authService, false, jwtExpiry)
	rateLimiter := middleware.NewRateLimiter(ctx, rateLimit, burst, time.Minute)

	router := gin.New()
	if err := router.SetTrustedProxies(nil); err != nil {
		t.Fatalf("set trusted proxies: %v", err)
	}

	api := router.Group("/api")
	authGroup := api.Group("/auth")
	authGroup.POST("/register", rateLimiter.Middleware(), authHandler.Register)
	authGroup.POST("/login", rateLimiter.Middleware(), authHandler.Login)
	authGroup.POST("/logout", authHandler.Logout)
	authGroup.GET("/me", middleware.RequireAuth(authService), authHandler.Me)

	api.GET("/admin-only", middleware.RequireAuth(authService), middleware.RequireRole("admin"), func(c *gin.Context) {
		handler.RespondSuccess(c, http.StatusOK, "Akses admin diizinkan", nil)
	})

	return router
}

func performJSONRequest(router *gin.Engine, method, path string, body any, cookies ...*http.Cookie) *httptest.ResponseRecorder {
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			panic(err)
		}
	}

	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	req.RemoteAddr = "192.0.2.10:12345"
	for _, cookie := range cookies {
		req.AddCookie(cookie)
	}

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec
}

func findCookie(cookies []*http.Cookie, name string) *http.Cookie {
	for _, c := range cookies {
		if c.Name == name {
			return c
		}
	}
	return nil
}

func TestAuthFlowAndRBAC(t *testing.T) {
	router := setupTestRouter(t, rate.Every(time.Second), 50)

	registerPayload := map[string]any{
		"name":     "Budi Santoso",
		"email":    "Budi@Example.com",
		"phone":    "081298765432",
		"password": "Password123!",
		"role":     "admin",
	}
	regRec := performJSONRequest(router, http.MethodPost, "/api/auth/register", registerPayload)
	if regRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on register, got %d: %s", regRec.Code, regRec.Body.String())
	}
	if strings.Contains(regRec.Body.String(), "password_hash") {
		t.Fatalf("password_hash leaked in register response: %s", regRec.Body.String())
	}

	var regEnv apiEnvelope
	if err := json.Unmarshal(regRec.Body.Bytes(), &regEnv); err != nil {
		t.Fatalf("unmarshal register response: %v", err)
	}
	var regUser model.UserResponse
	if err := json.Unmarshal(regEnv.Data, &regUser); err != nil {
		t.Fatalf("unmarshal register user: %v", err)
	}
	if regUser.Role != "user" {
		t.Fatalf("expected forced role 'user', got %q", regUser.Role)
	}
	if regUser.Email != "budi@example.com" {
		t.Fatalf("expected normalized email 'budi@example.com', got %q", regUser.Email)
	}

	dupRec := performJSONRequest(router, http.MethodPost, "/api/auth/register", map[string]any{
		"name":     "Budi Lain",
		"email":    "  budi@example.com ",
		"phone":    "081200000000",
		"password": "Password123!",
	})
	if dupRec.Code != http.StatusConflict {
		t.Fatalf("expected 409 on duplicate email, got %d: %s", dupRec.Code, dupRec.Body.String())
	}

	wrongPassRec := performJSONRequest(router, http.MethodPost, "/api/auth/login", map[string]any{
		"email":    "budi@example.com",
		"password": "SalahPassword",
	})
	if wrongPassRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on wrong password, got %d: %s", wrongPassRec.Code, wrongPassRec.Body.String())
	}

	userLoginRec := performJSONRequest(router, http.MethodPost, "/api/auth/login", map[string]any{
		"email":    "budi@example.com",
		"password": "Password123!",
	})
	if userLoginRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on user login, got %d: %s", userLoginRec.Code, userLoginRec.Body.String())
	}
	userCookie := findCookie(userLoginRec.Result().Cookies(), middleware.AccessTokenCookieName)
	if userCookie == nil {
		t.Fatalf("expected access_token cookie on user login")
	}
	if !userCookie.HttpOnly || userCookie.SameSite != http.SameSiteLaxMode {
		t.Fatalf("expected HttpOnly and SameSite=Lax cookie, got HttpOnly=%v SameSite=%v", userCookie.HttpOnly, userCookie.SameSite)
	}

	unauthMeRec := performJSONRequest(router, http.MethodGet, "/api/auth/me", nil)
	if unauthMeRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on /me without cookie, got %d", unauthMeRec.Code)
	}

	meRec := performJSONRequest(router, http.MethodGet, "/api/auth/me", nil, userCookie)
	if meRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /me with valid cookie, got %d: %s", meRec.Code, meRec.Body.String())
	}
	if strings.Contains(meRec.Body.String(), "password_hash") {
		t.Fatalf("password_hash leaked in /me response: %s", meRec.Body.String())
	}

	userAdminRec := performJSONRequest(router, http.MethodGet, "/api/admin-only", nil, userCookie)
	if userAdminRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for regular user on admin route, got %d: %s", userAdminRec.Code, userAdminRec.Body.String())
	}

	adminLoginRec := performJSONRequest(router, http.MethodPost, "/api/auth/login", map[string]any{
		"email":    "admin@kelurahan.go.id",
		"password": "AdminKelurahan2026!",
	})
	if adminLoginRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on admin login, got %d: %s", adminLoginRec.Code, adminLoginRec.Body.String())
	}
	adminCookie := findCookie(adminLoginRec.Result().Cookies(), middleware.AccessTokenCookieName)
	if adminCookie == nil {
		t.Fatalf("expected access_token cookie on admin login")
	}
	if !adminCookie.HttpOnly || adminCookie.SameSite != http.SameSiteLaxMode {
		t.Fatalf("expected HttpOnly and SameSite=Lax cookie for admin, got HttpOnly=%v SameSite=%v", adminCookie.HttpOnly, adminCookie.SameSite)
	}

	adminRouteRec := performJSONRequest(router, http.MethodGet, "/api/admin-only", nil, adminCookie)
	if adminRouteRec.Code != http.StatusOK {
		t.Fatalf("expected 200 for admin on admin route, got %d: %s", adminRouteRec.Code, adminRouteRec.Body.String())
	}

	logoutRec := performJSONRequest(router, http.MethodPost, "/api/auth/logout", nil, adminCookie)
	if logoutRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on logout, got %d: %s", logoutRec.Code, logoutRec.Body.String())
	}
	clearedCookie := findCookie(logoutRec.Result().Cookies(), middleware.AccessTokenCookieName)
	if clearedCookie == nil {
		t.Fatalf("expected access_token Set-Cookie header on logout")
	}
	if clearedCookie.MaxAge >= 0 || clearedCookie.Value != "" {
		t.Fatalf("expected cleared cookie on logout, got MaxAge=%d Value=%q", clearedCookie.MaxAge, clearedCookie.Value)
	}
}

func TestAuthRateLimiter(t *testing.T) {
	router := setupTestRouter(t, rate.Every(time.Minute), 3)

	loginBody := map[string]any{
		"email":    "tidakada@example.com",
		"password": "Password123!",
	}

	for i := 0; i < 3; i++ {
		rec := performJSONRequest(router, http.MethodPost, "/api/auth/login", loginBody)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("request %d: expected 401 before rate limit, got %d", i+1, rec.Code)
		}
	}

	limitedRec := performJSONRequest(router, http.MethodPost, "/api/auth/login", loginBody)
	if limitedRec.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 after exceeding rate limit, got %d: %s", limitedRec.Code, limitedRec.Body.String())
	}
}
