package handler

import (
	"pengaduan-kelurahan/internal/middleware"
	"pengaduan-kelurahan/internal/service"

	"github.com/gin-gonic/gin"
)

type RouterConfig struct {
	CORSOrigin       string
	AuthService      *service.AuthService
	HealthHandler    *HealthHandler
	AuthHandler      *AuthHandler
	CategoryHandler  *CategoryHandler
	ReportHandler    *ReportHandler
	UploadHandler    *UploadHandler
	AuthRateLimiter  *middleware.RateLimiter
	TrackRateLimiter *middleware.RateLimiter
}

func NewRouter(cfg RouterConfig) (*gin.Engine, error) {
	router := gin.New()
	router.Use(gin.Logger(), gin.Recovery(), middleware.CORS(cfg.CORSOrigin))

	if err := router.SetTrustedProxies(nil); err != nil {
		return nil, err
	}

	router.GET("/uploads/:filename", cfg.UploadHandler.ServeFile)

	api := router.Group("/api")
	api.GET("/health", cfg.HealthHandler.Check)
	api.GET("/categories", cfg.CategoryHandler.ListPublic)

	public := api.Group("/public")
	public.GET("/stats", cfg.ReportHandler.PublicStats)
	public.GET("/reports/track/:ticket_code", cfg.TrackRateLimiter.Middleware(), cfg.ReportHandler.TrackPublic)

	authGroup := api.Group("/auth")
	authGroup.POST("/register", cfg.AuthRateLimiter.Middleware(), cfg.AuthHandler.Register)
	authGroup.POST("/login", cfg.AuthRateLimiter.Middleware(), cfg.AuthHandler.Login)
	authGroup.POST("/logout", cfg.AuthHandler.Logout)
	authGroup.GET("/me", middleware.RequireAuth(cfg.AuthService), cfg.AuthHandler.Me)

	reportsGroup := api.Group("/reports", middleware.RequireAuth(cfg.AuthService))
	reportsGroup.POST("", middleware.RequireRole("user"), cfg.ReportHandler.Create)
	reportsGroup.GET("/my", middleware.RequireRole("user"), cfg.ReportHandler.ListMy)
	reportsGroup.GET("/:id", cfg.ReportHandler.GetDetail)
	reportsGroup.PUT("/:id", middleware.RequireRole("user"), cfg.ReportHandler.Update)
	reportsGroup.DELETE("/:id", middleware.RequireRole("user"), cfg.ReportHandler.Delete)
	reportsGroup.POST("/:id/responses", cfg.ReportHandler.AddResponse)

	adminGroup := api.Group("/admin", middleware.RequireAuth(cfg.AuthService), middleware.RequireRole("admin"))
	adminGroup.GET("/dashboard", cfg.ReportHandler.AdminDashboard)
	adminGroup.GET("/reports", cfg.ReportHandler.ListAdmin)
	adminGroup.GET("/reports/export", cfg.ReportHandler.ExportCSV)
	adminGroup.PATCH("/reports/:id/status", cfg.ReportHandler.UpdateStatusByAdmin)
	adminGroup.GET("/categories", cfg.CategoryHandler.ListAdmin)
	adminGroup.POST("/categories", cfg.CategoryHandler.Create)
	adminGroup.PUT("/categories/:id", cfg.CategoryHandler.Update)
	adminGroup.PATCH("/categories/:id/status", cfg.CategoryHandler.UpdateStatus)

	return router, nil
}
