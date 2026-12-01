package config

import (
	"errors"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	Port           string
	DBPath         string
	CORSOrigin     string
	JWTSecret      string
	CookieSecure   bool
	JWTExpiryHours int
}

func Load() (*Config, error) {
	if err := godotenv.Load(); err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}

	cookieSecure, err := parseBoolEnv("COOKIE_SECURE", false)
	if err != nil {
		return nil, err
	}

	jwtExpiryHours, err := parseIntEnv("JWT_EXPIRY_HOURS", 24)
	if err != nil {
		return nil, err
	}
	if jwtExpiryHours <= 0 {
		return nil, errors.New("JWT_EXPIRY_HOURS must be greater than 0")
	}

	cfg := &Config{
		Port:           getEnv("PORT", "8080"),
		DBPath:         getEnv("DB_PATH", "./database/pengaduan.sqlite"),
		CORSOrigin:     strings.TrimSpace(getEnv("CORS_ORIGIN", "http://localhost:3000")),
		JWTSecret:      strings.TrimSpace(os.Getenv("JWT_SECRET")),
		CookieSecure:   cookieSecure,
		JWTExpiryHours: jwtExpiryHours,
	}

	if cfg.CORSOrigin == "" || cfg.CORSOrigin == "*" {
		return nil, errors.New("CORS_ORIGIN must be set to a specific origin, not wildcard")
	}
	if cfg.JWTSecret == "" {
		return nil, errors.New("JWT_SECRET must be set")
	}

	return cfg, nil
}

func getEnv(key, fallback string) string {
	if val := strings.TrimSpace(os.Getenv(key)); val != "" {
		return val
	}
	return fallback
}

func parseBoolEnv(key string, fallback bool) (bool, error) {
	val := strings.TrimSpace(os.Getenv(key))
	if val == "" {
		return fallback, nil
	}
	parsed, err := strconv.ParseBool(val)
	if err != nil {
		return false, errors.New(key + " must be a valid boolean")
	}
	return parsed, nil
}

func parseIntEnv(key string, fallback int) (int, error) {
	val := strings.TrimSpace(os.Getenv(key))
	if val == "" {
		return fallback, nil
	}
	parsed, err := strconv.Atoi(val)
	if err != nil {
		return 0, errors.New(key + " must be a valid integer")
	}
	return parsed, nil
}
