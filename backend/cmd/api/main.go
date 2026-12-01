package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os/signal"
	"syscall"
	"time"

	"pengaduan-kelurahan/internal/config"
	"pengaduan-kelurahan/internal/handler"
	"pengaduan-kelurahan/internal/middleware"
	"pengaduan-kelurahan/internal/repository"
	"pengaduan-kelurahan/internal/service"

	"golang.org/x/time/rate"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("failed to load config: %v", err)
	}

	db, err := repository.OpenSQLite(cfg.DBPath)
	if err != nil {
		log.Fatalf("failed to initialize database: %v", err)
	}
	defer func() {
		if err := db.Close(); err != nil {
			log.Printf("failed to close database: %v", err)
		}
	}()

	initCtx, initCancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer initCancel()

	if err := repository.RunMigrations(initCtx, db); err != nil {
		log.Fatalf("failed to run migrations: %v", err)
	}

	if err := repository.SeedInitialData(initCtx, db); err != nil {
		log.Fatalf("failed to seed initial data: %v", err)
	}

	shutdownCtx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	jwtExpiry := time.Duration(cfg.JWTExpiryHours) * time.Hour

	healthRepo := repository.NewHealthRepository(db)
	userRepo := repository.NewUserRepository(db)
	categoryRepo := repository.NewCategoryRepository(db)
	reportRepo := repository.NewReportRepository(db)

	uploadService := service.NewUploadService("./uploads")
	healthService := service.NewHealthService(healthRepo)
	authService := service.NewAuthService(userRepo, cfg.JWTSecret, jwtExpiry)
	categoryService := service.NewCategoryService(categoryRepo)
	reportService := service.NewReportService(reportRepo, categoryRepo, uploadService)

	authRateLimiter := middleware.NewRateLimiter(shutdownCtx, rate.Every(6*time.Second), 10, 5*time.Minute)
	trackRateLimiter := middleware.NewRateLimiter(shutdownCtx, rate.Every(2*time.Second), 20, 5*time.Minute)

	router, err := handler.NewRouter(handler.RouterConfig{
		CORSOrigin:       cfg.CORSOrigin,
		AuthService:      authService,
		HealthHandler:    handler.NewHealthHandler(healthService),
		AuthHandler:      handler.NewAuthHandler(authService, cfg.CookieSecure, jwtExpiry),
		CategoryHandler:  handler.NewCategoryHandler(categoryService),
		ReportHandler:    handler.NewReportHandler(reportService),
		UploadHandler:    handler.NewUploadHandler(uploadService),
		AuthRateLimiter:  authRateLimiter,
		TrackRateLimiter: trackRateLimiter,
	})
	if err != nil {
		log.Fatalf("failed to initialize router: %v", err)
	}

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           router,
		ReadHeaderTimeout: 10 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		log.Printf("server listening on port %s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
		close(errCh)
	}()

	select {
	case err := <-errCh:
		if err != nil {
			log.Fatalf("server error: %v", err)
		}
	case <-shutdownCtx.Done():
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := srv.Shutdown(ctx); err != nil {
			log.Printf("graceful shutdown failed: %v", err)
		}
	}
}
