package service

import (
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/google/uuid"
)

const MaxUploadSize int64 = 3 << 20

var ErrFileNotFound = errors.New("file tidak ditemukan")

var allowedImageMIMETypes = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
}

type UploadService struct {
	uploadDir string
}

func NewUploadService(uploadDir string) *UploadService {
	return &UploadService{uploadDir: uploadDir}
}

func (s *UploadService) SaveImage(fileHeader *multipart.FileHeader) (string, error) {
	if fileHeader == nil {
		return "", &ValidationError{Message: "File gambar wajib diunggah"}
	}
	if fileHeader.Size > MaxUploadSize {
		return "", &ValidationError{Message: "Ukuran file maksimal 3 MB"}
	}

	src, err := fileHeader.Open()
	if err != nil {
		return "", fmt.Errorf("open uploaded file: %w", err)
	}
	defer func() {
		_ = src.Close()
	}()

	data, err := io.ReadAll(io.LimitReader(src, MaxUploadSize+1))
	if err != nil {
		return "", fmt.Errorf("read uploaded file: %w", err)
	}
	if int64(len(data)) > MaxUploadSize {
		return "", &ValidationError{Message: "Ukuran file maksimal 3 MB"}
	}
	if len(data) == 0 {
		return "", &ValidationError{Message: "File gambar kosong"}
	}

	sniffLen := len(data)
	if sniffLen > 512 {
		sniffLen = 512
	}
	detectedMIME := http.DetectContentType(data[:sniffLen])
	ext, allowed := allowedImageMIMETypes[detectedMIME]
	if !allowed {
		return "", &ValidationError{Message: "Format file harus berupa JPG, PNG, atau WebP"}
	}

	if err := os.MkdirAll(s.uploadDir, 0o755); err != nil {
		return "", fmt.Errorf("create upload directory: %w", err)
	}

	filename := filepath.Base(uuid.NewString() + ext)
	destPath := filepath.Join(s.uploadDir, filename)

	if err := os.WriteFile(destPath, data, 0o644); err != nil {
		return "", fmt.Errorf("write uploaded file: %w", err)
	}

	return "/uploads/" + filename, nil
}

func (s *UploadService) DeleteFile(storedPath string) error {
	if strings.TrimSpace(storedPath) == "" {
		return nil
	}
	filename := filepath.Base(storedPath)
	if filename == "" || filename == "." || filename == ".." {
		return nil
	}

	targetPath := filepath.Join(s.uploadDir, filename)
	if err := os.Remove(targetPath); err != nil && !errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("delete uploaded file: %w", err)
	}
	return nil
}

func (s *UploadService) ResolveSafeFilePath(rawFilename string) (string, error) {
	if rawFilename == "" || strings.ContainsAny(rawFilename, "/\\") {
		return "", ErrFileNotFound
	}
	filename := filepath.Base(rawFilename)
	if filename == "" || filename == "." || filename == ".." || filename == ".gitkeep" {
		return "", ErrFileNotFound
	}

	fullPath := filepath.Join(s.uploadDir, filename)
	info, err := os.Stat(fullPath)
	if err != nil || info.IsDir() {
		return "", ErrFileNotFound
	}

	file, err := os.Open(fullPath)
	if err != nil {
		return "", ErrFileNotFound
	}
	defer func() {
		_ = file.Close()
	}()

	header := make([]byte, 512)
	n, err := file.Read(header)
	if err != nil && !errors.Is(err, io.EOF) {
		return "", ErrFileNotFound
	}
	if _, ok := allowedImageMIMETypes[http.DetectContentType(header[:n])]; !ok {
		return "", ErrFileNotFound
	}

	return fullPath, nil
}
