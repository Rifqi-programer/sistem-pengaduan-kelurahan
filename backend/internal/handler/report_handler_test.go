package handler_test

import (
	"bytes"
	"context"
	"encoding/csv"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"pengaduan-kelurahan/internal/handler"
	"pengaduan-kelurahan/internal/middleware"
	"pengaduan-kelurahan/internal/model"
	"pengaduan-kelurahan/internal/repository"
	"pengaduan-kelurahan/internal/service"

	"github.com/gin-gonic/gin"
	"github.com/xuri/excelize/v2"
	"golang.org/x/time/rate"
)

type testApp struct {
	router    *gin.Engine
	uploadDir string
}

func setupFullTestApp(t *testing.T, trackLimit rate.Limit, trackBurst int) *testApp {
	t.Helper()
	gin.SetMode(gin.TestMode)

	tmpDir := t.TempDir()
	dbPath := filepath.Join(tmpDir, "test_full.sqlite")
	uploadDir := filepath.Join(tmpDir, "uploads")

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
	healthRepo := repository.NewHealthRepository(db)
	userRepo := repository.NewUserRepository(db)
	categoryRepo := repository.NewCategoryRepository(db)
	reportRepo := repository.NewReportRepository(db)

	uploadService := service.NewUploadService(uploadDir)
	healthService := service.NewHealthService(healthRepo)
	authService := service.NewAuthService(userRepo, "test-jwt-secret-key-minimum-32-chars", jwtExpiry)
	categoryService := service.NewCategoryService(categoryRepo)
	reportService := service.NewReportService(reportRepo, categoryRepo, uploadService)

	authLimiter := middleware.NewRateLimiter(ctx, rate.Every(time.Second), 50, time.Minute)
	trackLimiter := middleware.NewRateLimiter(ctx, trackLimit, trackBurst, time.Minute)

	router, err := handler.NewRouter(handler.RouterConfig{
		CORSOrigin:       "http://localhost:3000",
		AuthService:      authService,
		HealthHandler:    handler.NewHealthHandler(healthService),
		AuthHandler:      handler.NewAuthHandler(authService, false, jwtExpiry),
		CategoryHandler:  handler.NewCategoryHandler(categoryService),
		ReportHandler:    handler.NewReportHandler(reportService),
		UploadHandler:    handler.NewUploadHandler(uploadService),
		AuthRateLimiter:  authLimiter,
		TrackRateLimiter: trackLimiter,
	})
	if err != nil {
		t.Fatalf("new router: %v", err)
	}

	return &testApp{
		router:    router,
		uploadDir: uploadDir,
	}
}

func makeValidPNGBytes(t *testing.T) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, 2, 2))
	img.Set(0, 0, color.RGBA{R: 255, G: 0, B: 0, A: 255})
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatalf("encode png: %v", err)
	}
	return buf.Bytes()
}

func performMultipartRequest(
	t *testing.T,
	router *gin.Engine,
	method, path string,
	fields map[string]string,
	fileField, fileName string,
	fileContent []byte,
	cookies ...*http.Cookie,
) *httptest.ResponseRecorder {
	t.Helper()

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)

	for k, v := range fields {
		if err := writer.WriteField(k, v); err != nil {
			t.Fatalf("write field %s: %v", k, err)
		}
	}

	if fileField != "" {
		part, err := writer.CreateFormFile(fileField, fileName)
		if err != nil {
			t.Fatalf("create form file: %v", err)
		}
		if _, err := part.Write(fileContent); err != nil {
			t.Fatalf("write form file bytes: %v", err)
		}
	}

	if err := writer.Close(); err != nil {
		t.Fatalf("close multipart writer: %v", err)
	}

	req := httptest.NewRequest(method, path, &body)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	req.RemoteAddr = "198.51.100.25:54321"
	for _, c := range cookies {
		req.AddCookie(c)
	}

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec
}

func registerAndLogin(t *testing.T, router *gin.Engine, name, email, phone string) *http.Cookie {
	t.Helper()

	regRec := performJSONRequest(router, http.MethodPost, "/api/auth/register", map[string]any{
		"name":     name,
		"email":    email,
		"phone":    phone,
		"password": "Password123!",
	})
	if regRec.Code != http.StatusCreated {
		t.Fatalf("register %s failed (%d): %s", email, regRec.Code, regRec.Body.String())
	}

	return loginAs(t, router, email, "Password123!")
}

func loginAs(t *testing.T, router *gin.Engine, email, password string) *http.Cookie {
	t.Helper()

	loginRec := performJSONRequest(router, http.MethodPost, "/api/auth/login", map[string]any{
		"email":    email,
		"password": password,
	})
	if loginRec.Code != http.StatusOK {
		t.Fatalf("login %s failed (%d): %s", email, loginRec.Code, loginRec.Body.String())
	}

	cookie := findCookie(loginRec.Result().Cookies(), middleware.AccessTokenCookieName)
	if cookie == nil {
		t.Fatalf("missing auth cookie for %s", email)
	}
	return cookie
}

func decodeEnvelopeData[T any](t *testing.T, body []byte) T {
	t.Helper()
	var env apiEnvelope
	if err := json.Unmarshal(body, &env); err != nil {
		t.Fatalf("unmarshal envelope: %v (%s)", err, string(body))
	}
	var out T
	if err := json.Unmarshal(env.Data, &out); err != nil {
		t.Fatalf("unmarshal data: %v (%s)", err, string(env.Data))
	}
	return out
}

func TestUploadValidationIDORWorkflowAndAdminOperations(t *testing.T) {
	app := setupFullTestApp(t, rate.Every(time.Second), 50)
	pngBytes := makeValidPNGBytes(t)

	userACookie := registerAndLogin(t, app.router, "Warga A", "warga.a@example.com", "081111111111")
	userBCookie := registerAndLogin(t, app.router, "Warga B", "warga.b@example.com", "082222222222")
	adminCookie := loginAs(t, app.router, "admin@kelurahan.go.id", "AdminKelurahan2026!")

	fakeImgRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPost,
		"/api/reports",
		map[string]string{
			"title":        "Jalan Berlubang",
			"category_id":  "1",
			"rt_rw":        "RT 01/RW 02",
			"location":     "Jl. Merdeka No. 10",
			"description":  "Aspal rusak parah di depan balai warga.",
			"is_anonymous": "false",
		},
		"image",
		"fake.jpg",
		[]byte("this is plain text pretending to be a jpeg image"),
		userACookie,
	)
	if fakeImgRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for fake jpg extension, got %d: %s", fakeImgRec.Code, fakeImgRec.Body.String())
	}

	oversized := make([]byte, (3<<20)+1024)
	copy(oversized, pngBytes)
	oversizeRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPost,
		"/api/reports",
		map[string]string{
			"title":       "File Terlalu Besar",
			"category_id": "1",
			"rt_rw":       "RT 01/RW 02",
			"location":    "Jl. Merdeka No. 10",
			"description": "Foto melebihi 3 MB.",
		},
		"image",
		"big.png",
		oversized,
		userACookie,
	)
	if oversizeRec.Code != http.StatusBadRequest && oversizeRec.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected 400 or 413 for >3MB file, got %d: %s", oversizeRec.Code, oversizeRec.Body.String())
	}

	createARec := performMultipartRequest(
		t,
		app.router,
		http.MethodPost,
		"/api/reports",
		map[string]string{
			"title":        "=CMD|'/C calc'!A0 Jalan Rusak",
			"category_id":  "1",
			"rt_rw":        "RT 03/RW 04",
			"location":     "Jl. Melati No. 5",
			"description":  "Lubang cukup dalam membahayakan pengendara.",
			"is_anonymous": "true",
		},
		"image",
		"bukti.png",
		pngBytes,
		userACookie,
	)
	if createARec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on valid create report, got %d: %s", createARec.Code, createARec.Body.String())
	}
	reportA := decodeEnvelopeData[model.ReportDetailResponse](t, createARec.Body.Bytes())
	if !strings.HasPrefix(reportA.TicketCode, "ADU-") || reportA.Status != model.ReportStatusPending {
		t.Fatalf("unexpected created report metadata: ticket=%s status=%s", reportA.TicketCode, reportA.Status)
	}

	serveImgReq := httptest.NewRequest(http.MethodGet, reportA.ImagePath, nil)
	serveImgRec := httptest.NewRecorder()
	app.router.ServeHTTP(serveImgRec, serveImgReq)
	if serveImgRec.Code != http.StatusOK {
		t.Fatalf("expected 200 serving uploaded image %s, got %d", reportA.ImagePath, serveImgRec.Code)
	}

	traversalReq := httptest.NewRequest(http.MethodGet, "/uploads/.gitkeep", nil)
	traversalRec := httptest.NewRecorder()
	app.router.ServeHTTP(traversalRec, traversalReq)
	if traversalRec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for .gitkeep access, got %d", traversalRec.Code)
	}

	reportIDStr := strconv.FormatInt(reportA.ID, 10)

	idorGetRec := performJSONRequest(app.router, http.MethodGet, "/api/reports/"+reportIDStr, nil, userBCookie)
	if idorGetRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 IDOR on GET report, got %d", idorGetRec.Code)
	}

	idorUpdateRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPut,
		"/api/reports/"+reportIDStr,
		map[string]string{
			"title":       "Dibajak",
			"category_id": "1",
			"rt_rw":       "RT 01/RW 01",
			"location":    "Dimana saja",
			"description": "Percobaan edit milik orang lain.",
		},
		"", "", nil,
		userBCookie,
	)
	if idorUpdateRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 IDOR on PUT report, got %d", idorUpdateRec.Code)
	}

	idorDeleteRec := performJSONRequest(app.router, http.MethodDelete, "/api/reports/"+reportIDStr, nil, userBCookie)
	if idorDeleteRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 IDOR on DELETE report, got %d", idorDeleteRec.Code)
	}

	idorRespRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPost,
		"/api/reports/"+reportIDStr+"/responses",
		map[string]string{"message": "Komentar ilegal"},
		"", "", nil,
		userBCookie,
	)
	if idorRespRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 IDOR on POST response, got %d", idorRespRec.Code)
	}

	oldImageFile := filepath.Join(app.uploadDir, filepath.Base(reportA.ImagePath))
	editPendingRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPut,
		"/api/reports/"+reportIDStr,
		map[string]string{
			"title":        "=Jalan Rusak Diperbarui",
			"category_id":  "1",
			"rt_rw":        "RT 03/RW 04",
			"location":     "Jl. Melati No. 5A",
			"description":  "Detail diperbarui saat masih menunggu.",
			"is_anonymous": "true",
		},
		"image",
		"baru.png",
		pngBytes,
		userACookie,
	)
	if editPendingRec.Code != http.StatusOK {
		t.Fatalf("expected 200 editing Menunggu report, got %d: %s", editPendingRec.Code, editPendingRec.Body.String())
	}
	updatedA := decodeEnvelopeData[model.ReportDetailResponse](t, editPendingRec.Body.Bytes())
	if updatedA.ImagePath == reportA.ImagePath {
		t.Fatalf("expected new image path after image replacement")
	}
	if _, err := os.Stat(oldImageFile); !os.IsNotExist(err) {
		t.Fatalf("expected old image file %s to be deleted", oldImageFile)
	}

	createForDeleteRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPost,
		"/api/reports",
		map[string]string{
			"title":       "Aduan Akan Dibatalkan",
			"category_id": "2",
			"rt_rw":       "RT 05/RW 01",
			"location":    "Gang Kenanga",
			"description": "Saluran air tersumbat sementara.",
		},
		"image",
		"hapus.png",
		pngBytes,
		userACookie,
	)
	if createForDeleteRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating deletable report, got %d", createForDeleteRec.Code)
	}
	reportToDelete := decodeEnvelopeData[model.ReportDetailResponse](t, createForDeleteRec.Body.Bytes())
	delFile := filepath.Join(app.uploadDir, filepath.Base(reportToDelete.ImagePath))

	delSuccessRec := performJSONRequest(app.router, http.MethodDelete, "/api/reports/"+strconv.FormatInt(reportToDelete.ID, 10), nil, userACookie)
	if delSuccessRec.Code != http.StatusOK {
		t.Fatalf("expected 200 deleting Menunggu report, got %d: %s", delSuccessRec.Code, delSuccessRec.Body.String())
	}
	if _, err := os.Stat(delFile); !os.IsNotExist(err) {
		t.Fatalf("expected deleted report image %s to be removed", delFile)
	}

	invalidJumpRec := performJSONRequest(app.router, http.MethodPatch, "/api/admin/reports/"+reportIDStr+"/status", map[string]any{
		"status": model.ReportStatusCompleted,
		"note":   "Langsung selesai",
	}, adminCookie)
	if invalidJumpRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on Menunggu -> Selesai, got %d", invalidJumpRec.Code)
	}

	rejectNoReasonRec := performJSONRequest(app.router, http.MethodPatch, "/api/admin/reports/"+reportIDStr+"/status", map[string]any{
		"status": model.ReportStatusRejected,
		"note":   "   ",
	}, adminCookie)
	if rejectNoReasonRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on Ditolak without note, got %d", rejectNoReasonRec.Code)
	}

	verifyRec := performJSONRequest(app.router, http.MethodPatch, "/api/admin/reports/"+reportIDStr+"/status", map[string]any{
		"status": model.ReportStatusVerified,
		"note":   "Laporan terverifikasi oleh kelurahan",
	}, adminCookie)
	if verifyRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on Menunggu -> Diverifikasi, got %d: %s", verifyRec.Code, verifyRec.Body.String())
	}

	editAfterVerifyRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPut,
		"/api/reports/"+reportIDStr,
		map[string]string{
			"title":       "Tidak Boleh Diedit",
			"category_id": "1",
			"rt_rw":       "RT 03/RW 04",
			"location":    "Jl. Melati No. 5A",
			"description": "Seharusnya ditolak.",
		},
		"", "", nil,
		userACookie,
	)
	if editAfterVerifyRec.Code != http.StatusConflict {
		t.Fatalf("expected 409 editing report after verification, got %d", editAfterVerifyRec.Code)
	}

	delAfterVerifyRec := performJSONRequest(app.router, http.MethodDelete, "/api/reports/"+reportIDStr, nil, userACookie)
	if delAfterVerifyRec.Code != http.StatusConflict {
		t.Fatalf("expected 409 deleting report after verification, got %d", delAfterVerifyRec.Code)
	}

	inProgressRec := performJSONRequest(app.router, http.MethodPatch, "/api/admin/reports/"+reportIDStr+"/status", map[string]any{
		"status": model.ReportStatusInProgress,
		"note":   "Tim lapangan menuju lokasi",
	}, adminCookie)
	if inProgressRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on Diverifikasi -> Diproses, got %d", inProgressRec.Code)
	}

	userReplyRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPost,
		"/api/reports/"+reportIDStr+"/responses",
		map[string]string{"message": "Patokan dekat warung biru."},
		"", "", nil,
		userACookie,
	)
	if userReplyRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on user response while Diproses, got %d: %s", userReplyRec.Code, userReplyRec.Body.String())
	}

	adminReplyRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPost,
		"/api/reports/"+reportIDStr+"/responses",
		map[string]string{"message": "Lubang sudah ditambal."},
		"attachment",
		"selesai.png",
		pngBytes,
		adminCookie,
	)
	if adminReplyRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on admin response with attachment, got %d: %s", adminReplyRec.Code, adminReplyRec.Body.String())
	}

	completeRec := performJSONRequest(app.router, http.MethodPatch, "/api/admin/reports/"+reportIDStr+"/status", map[string]any{
		"status": model.ReportStatusCompleted,
		"note":   "Perbaikan selesai",
	}, adminCookie)
	if completeRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on Diproses -> Selesai, got %d", completeRec.Code)
	}

	revertRec := performJSONRequest(app.router, http.MethodPatch, "/api/admin/reports/"+reportIDStr+"/status", map[string]any{
		"status": model.ReportStatusInProgress,
		"note":   "Mundur status",
	}, adminCookie)
	if revertRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on Selesai -> Diproses, got %d", revertRec.Code)
	}

	replyAfterDoneRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPost,
		"/api/reports/"+reportIDStr+"/responses",
		map[string]string{"message": "Komentar setelah selesai"},
		"", "", nil,
		userACookie,
	)
	if replyAfterDoneRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on user reply after Selesai, got %d", replyAfterDoneRec.Code)
	}

	trackRec := performJSONRequest(app.router, http.MethodGet, "/api/public/reports/track/"+reportA.TicketCode, nil)
	if trackRec.Code != http.StatusOK {
		t.Fatalf("expected 200 tracking ticket, got %d: %s", trackRec.Code, trackRec.Body.String())
	}
	rawTrack := trackRec.Body.String()
	if strings.Contains(rawTrack, "warga.a@example.com") || strings.Contains(rawTrack, "081111111111") || strings.Contains(rawTrack, "Warga A") {
		t.Fatalf("public track leaked private reporter info: %s", rawTrack)
	}
	tracked := decodeEnvelopeData[model.PublicTrackResponse](t, trackRec.Body.Bytes())
	if tracked.ReporterName != "Anonim" {
		t.Fatalf("expected ReporterName 'Anonim', got %q", tracked.ReporterName)
	}
	if len(tracked.StatusLogs) != 4 {
		t.Fatalf("expected 4 status logs (Menunggu, Diverifikasi, Diproses, Selesai), got %d", len(tracked.StatusLogs))
	}
	if len(tracked.Responses) != 2 || tracked.Responses[0].SenderName != "Anonim" {
		t.Fatalf("expected 2 responses with anonymous reporter masked, got %+v", tracked.Responses)
	}

	statsRec := performJSONRequest(app.router, http.MethodGet, "/api/public/stats", nil)
	if statsRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on public stats, got %d", statsRec.Code)
	}
	stats := decodeEnvelopeData[model.PublicStatsResponse](t, statsRec.Body.Bytes())
	if stats.Total != 1 || stats.Completed != 1 || stats.InProgress != 0 {
		t.Fatalf("unexpected public stats: %+v", stats)
	}

	newCatRec := performJSONRequest(app.router, http.MethodPost, "/api/admin/categories", map[string]any{
		"name": "Keamanan Lingkungan",
	}, adminCookie)
	if newCatRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating category, got %d: %s", newCatRec.Code, newCatRec.Body.String())
	}
	createdCat := decodeEnvelopeData[model.Category](t, newCatRec.Body.Bytes())
	if createdCat.Slug != "keamanan-lingkungan" {
		t.Fatalf("expected slug 'keamanan-lingkungan', got %q", createdCat.Slug)
	}

	updateCatRec := performJSONRequest(app.router, http.MethodPut, "/api/admin/categories/"+strconv.FormatInt(createdCat.ID, 10), map[string]any{
		"name":      "Keamanan dan Ketertiban",
		"slug":      "keamanan-ketertiban",
		"is_active": true,
	}, adminCookie)
	if updateCatRec.Code != http.StatusOK {
		t.Fatalf("expected 200 updating category, got %d: %s", updateCatRec.Code, updateCatRec.Body.String())
	}
	updatedCat := decodeEnvelopeData[model.Category](t, updateCatRec.Body.Bytes())
	if updatedCat.Name != "Keamanan dan Ketertiban" || updatedCat.Slug != "keamanan-ketertiban" {
		t.Fatalf("unexpected updated category: %+v", updatedCat)
	}

	deactivateRec := performJSONRequest(app.router, http.MethodPatch, "/api/admin/categories/1/status", map[string]any{
		"is_active": false,
	}, adminCookie)
	if deactivateRec.Code != http.StatusOK {
		t.Fatalf("expected 200 deactivating category 1, got %d: %s", deactivateRec.Code, deactivateRec.Body.String())
	}

	publicCatsRec := performJSONRequest(app.router, http.MethodGet, "/api/categories", nil)
	publicCats := decodeEnvelopeData[[]model.Category](t, publicCatsRec.Body.Bytes())
	for _, cat := range publicCats {
		if cat.ID == 1 {
			t.Fatalf("deactivated category 1 should not appear in public categories")
		}
	}

	adminCatsRec := performJSONRequest(app.router, http.MethodGet, "/api/admin/categories", nil, adminCookie)
	adminCats := decodeEnvelopeData[[]model.Category](t, adminCatsRec.Body.Bytes())
	if len(adminCats) != 7 {
		t.Fatalf("expected 7 total categories for admin, got %d", len(adminCats))
	}

	createInactiveCatRec := performMultipartRequest(
		t,
		app.router,
		http.MethodPost,
		"/api/reports",
		map[string]string{
			"title":       "Kategori Nonaktif",
			"category_id": "1",
			"rt_rw":       "RT 01/RW 01",
			"location":    "Jl. Contoh",
			"description": "Harusnya gagal.",
		},
		"image",
		"fail.png",
		pngBytes,
		userACookie,
	)
	if createInactiveCatRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 creating report with inactive category, got %d", createInactiveCatRec.Code)
	}

	dashRec := performJSONRequest(app.router, http.MethodGet, "/api/admin/dashboard", nil, adminCookie)
	if dashRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on admin dashboard, got %d", dashRec.Code)
	}
	dash := decodeEnvelopeData[model.AdminDashboardResponse](t, dashRec.Body.Bytes())
	if dash.TodayCount != 1 || dash.CompletedThisMonthCount != 1 {
		t.Fatalf("unexpected dashboard KPIs: %+v", dash)
	}

	todayStr := time.Now().UTC().Format("2006-01-02")
	adminListRec := performJSONRequest(
		app.router,
		http.MethodGet,
		"/api/admin/reports?page=1&limit=5&search=RT%2003&status=Selesai&category_id=1&start_date="+todayStr+"&end_date="+todayStr,
		nil,
		adminCookie,
	)
	if adminListRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on admin filtered reports, got %d: %s", adminListRec.Code, adminListRec.Body.String())
	}
	paginated := decodeEnvelopeData[model.PaginatedReportsResponse](t, adminListRec.Body.Bytes())
	if paginated.Meta.TotalItems != 1 || len(paginated.Items) != 1 {
		t.Fatalf("expected 1 filtered admin report, got %+v", paginated)
	}

	myListRec := performJSONRequest(app.router, http.MethodGet, "/api/reports/my?page=1&limit=5&status=Selesai", nil, userACookie)
	if myListRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on my reports, got %d", myListRec.Code)
	}
	myPaginated := decodeEnvelopeData[model.PaginatedReportsResponse](t, myListRec.Body.Bytes())
	if myPaginated.Meta.TotalItems != 1 {
		t.Fatalf("expected 1 completed report for user A, got %d", myPaginated.Meta.TotalItems)
	}

	exportRec := performJSONRequest(app.router, http.MethodGet, "/api/admin/reports/export?status=Selesai", nil, adminCookie)
	if exportRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on CSV export, got %d", exportRec.Code)
	}
	if !strings.Contains(exportRec.Header().Get("Content-Type"), "text/csv") {
		t.Fatalf("expected text/csv Content-Type, got %s", exportRec.Header().Get("Content-Type"))
	}
	rawCSV := exportRec.Body.String()
	if !strings.HasPrefix(rawCSV, "sep=,\r\n") {
		t.Fatalf("expected CSV to start with sep=,\\r\\n, got %q", rawCSV)
	}
	if !strings.Contains(rawCSV, "\r\n") {
		t.Fatalf("expected CRLF line endings in CSV output")
	}

	csvBodyWithoutSep := strings.TrimPrefix(rawCSV, "sep=,\r\n")
	csvRecords, err := csv.NewReader(strings.NewReader(csvBodyWithoutSep)).ReadAll()
	if err != nil {
		t.Fatalf("parse exported CSV: %v", err)
	}
	if len(csvRecords) != 2 {
		t.Fatalf("expected 2 CSV rows (header + 1 report), got %d", len(csvRecords))
	}
	if _, err := time.Parse("02-01-2006 15:04 WIB", csvRecords[1][1]); err != nil {
		t.Fatalf("expected WIB format on created_at CSV cell, got %q: %v", csvRecords[1][1], err)
	}
	if _, err := time.Parse("02-01-2006 15:04 WIB", csvRecords[1][11]); err != nil {
		t.Fatalf("expected WIB format on updated_at CSV cell, got %q: %v", csvRecords[1][11], err)
	}
	if csvRecords[1][6] != "'=Jalan Rusak Diperbarui" {
		t.Fatalf("expected sanitized CSV title cell, got %q", csvRecords[1][6])
	}

	xlsxRec := performJSONRequest(app.router, http.MethodGet, "/api/admin/reports/export?status=Selesai&format=xlsx", nil, adminCookie)
	if xlsxRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on XLSX export, got %d: %s", xlsxRec.Code, xlsxRec.Body.String())
	}
	if !strings.Contains(xlsxRec.Header().Get("Content-Type"), "spreadsheetml.sheet") {
		t.Fatalf("expected xlsx Content-Type, got %s", xlsxRec.Header().Get("Content-Type"))
	}
	wb, err := excelize.OpenReader(bytes.NewReader(xlsxRec.Body.Bytes()))
	if err != nil {
		t.Fatalf("open exported XLSX: %v", err)
	}
	defer func() {
		if closeErr := wb.Close(); closeErr != nil {
			t.Errorf("close exported XLSX: %v", closeErr)
		}
	}()
	xlsxRows, err := wb.GetRows("Rekap Pengaduan")
	if err != nil {
		t.Fatalf("read exported XLSX rows: %v", err)
	}
	if len(xlsxRows) != 5 {
		t.Fatalf("expected 5 XLSX rows (title, subtitle, spacer, header, 1 report), got %d", len(xlsxRows))
	}
	if xlsxRows[4][4] != "081111111111" {
		t.Fatalf("expected phone number preserved as text '081111111111', got %q", xlsxRows[4][4])
	}
	if xlsxRows[4][6] != "'=Jalan Rusak Diperbarui" {
		t.Fatalf("expected sanitized XLSX title cell, got %q", xlsxRows[4][6])
	}
	if _, err := time.Parse("02-01-2006 15:04 WIB", xlsxRows[4][1]); err != nil {
		t.Fatalf("expected WIB format on XLSX created_at cell, got %q: %v", xlsxRows[4][1], err)
	}
}

func TestPublicTrackRateLimiter(t *testing.T) {
	app := setupFullTestApp(t, rate.Every(time.Minute), 2)

	for i := 0; i < 2; i++ {
		rec := performJSONRequest(app.router, http.MethodGet, "/api/public/reports/track/ADU-2026-9999", nil)
		if rec.Code != http.StatusNotFound {
			t.Fatalf("request %d: expected 404 before rate limit, got %d", i+1, rec.Code)
		}
	}

	limitedRec := performJSONRequest(app.router, http.MethodGet, "/api/public/reports/track/ADU-2026-9999", nil)
	if limitedRec.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 on public track rate limit, got %d: %s", limitedRec.Code, limitedRec.Body.String())
	}
}
