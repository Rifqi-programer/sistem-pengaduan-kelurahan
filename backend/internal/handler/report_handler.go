package handler

import (
	"bytes"
	"errors"
	"log"
	"mime/multipart"
	"net/http"
	"strconv"
	"strings"

	"pengaduan-kelurahan/internal/middleware"
	"pengaduan-kelurahan/internal/model"
	"pengaduan-kelurahan/internal/service"

	"github.com/gin-gonic/gin"
)

const maxMultipartBodySize = service.MaxUploadSize + (1 << 20)

type ReportHandler struct {
	service *service.ReportService
}

func NewReportHandler(service *service.ReportService) *ReportHandler {
	return &ReportHandler{service: service}
}

func (h *ReportHandler) PublicStats(c *gin.Context) {
	stats, err := h.service.GetPublicStats(c.Request.Context())
	if err != nil {
		log.Printf("public stats failed: %v", err)
		RespondError(c, http.StatusInternalServerError, "Gagal mengambil statistik pengaduan")
		return
	}

	RespondSuccess(c, http.StatusOK, "Statistik pengaduan berhasil diambil", stats)
}

func (h *ReportHandler) TrackPublic(c *gin.Context) {
	result, err := h.service.TrackPublic(c.Request.Context(), c.Param("ticket_code"))
	if err != nil {
		h.handleError(c, "track public report", err)
		return
	}

	RespondSuccess(c, http.StatusOK, "Data tiket ditemukan", result)
}

func (h *ReportHandler) Create(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		RespondError(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxMultipartBodySize)
	if err := c.Request.ParseMultipartForm(maxMultipartBodySize); err != nil {
		h.handleMultipartError(c, err)
		return
	}

	input, err := parseReportMultipartFields(c)
	if err != nil {
		h.handleError(c, "parse create report form", err)
		return
	}

	imageFile, err := getOptionalFormFile(c, "image")
	if err != nil {
		h.handleMultipartError(c, err)
		return
	}

	detail, err := h.service.Create(c.Request.Context(), userID, input, imageFile)
	if err != nil {
		h.handleError(c, "create report", err)
		return
	}

	RespondSuccess(c, http.StatusCreated, "Laporan berhasil dikirim", detail)
}

func (h *ReportHandler) ListMy(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		RespondError(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}

	page, limit, err := parsePaginationParams(c)
	if err != nil {
		h.handleError(c, "parse my reports pagination", err)
		return
	}

	result, err := h.service.GetMyReports(c.Request.Context(), userID, c.Query("status"), page, limit)
	if err != nil {
		h.handleError(c, "list my reports", err)
		return
	}

	RespondSuccess(c, http.StatusOK, "Daftar aduan Anda berhasil diambil", result)
}

func (h *ReportHandler) GetDetail(c *gin.Context) {
	reportID, err := parsePositiveIDParam(c, "id")
	if err != nil {
		RespondError(c, http.StatusBadRequest, "ID laporan tidak valid")
		return
	}

	userID, ok := middleware.GetUserID(c)
	if !ok {
		RespondError(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}
	role, ok := middleware.GetUserRole(c)
	if !ok {
		RespondError(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}

	detail, err := h.service.GetDetail(c.Request.Context(), reportID, userID, role)
	if err != nil {
		h.handleError(c, "get report detail", err)
		return
	}

	RespondSuccess(c, http.StatusOK, "Detail laporan berhasil diambil", detail)
}

func (h *ReportHandler) Update(c *gin.Context) {
	reportID, err := parsePositiveIDParam(c, "id")
	if err != nil {
		RespondError(c, http.StatusBadRequest, "ID laporan tidak valid")
		return
	}

	userID, ok := middleware.GetUserID(c)
	if !ok {
		RespondError(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxMultipartBodySize)
	if err := c.Request.ParseMultipartForm(maxMultipartBodySize); err != nil {
		h.handleMultipartError(c, err)
		return
	}

	input, err := parseReportMultipartFields(c)
	if err != nil {
		h.handleError(c, "parse update report form", err)
		return
	}

	imageFile, err := getOptionalFormFile(c, "image")
	if err != nil {
		h.handleMultipartError(c, err)
		return
	}

	detail, err := h.service.Update(c.Request.Context(), reportID, userID, input, imageFile)
	if err != nil {
		h.handleError(c, "update report", err)
		return
	}

	RespondSuccess(c, http.StatusOK, "Laporan berhasil diperbarui", detail)
}

func (h *ReportHandler) Delete(c *gin.Context) {
	reportID, err := parsePositiveIDParam(c, "id")
	if err != nil {
		RespondError(c, http.StatusBadRequest, "ID laporan tidak valid")
		return
	}

	userID, ok := middleware.GetUserID(c)
	if !ok {
		RespondError(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}

	if err := h.service.Delete(c.Request.Context(), reportID, userID); err != nil {
		h.handleError(c, "delete report", err)
		return
	}

	RespondSuccess(c, http.StatusOK, "Laporan berhasil dibatalkan", nil)
}

func (h *ReportHandler) AddResponse(c *gin.Context) {
	reportID, err := parsePositiveIDParam(c, "id")
	if err != nil {
		RespondError(c, http.StatusBadRequest, "ID laporan tidak valid")
		return
	}

	userID, ok := middleware.GetUserID(c)
	if !ok {
		RespondError(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}
	role, ok := middleware.GetUserRole(c)
	if !ok {
		RespondError(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxMultipartBodySize)
	if err := c.Request.ParseMultipartForm(maxMultipartBodySize); err != nil {
		h.handleMultipartError(c, err)
		return
	}

	attachmentFile, err := getOptionalFormFile(c, "attachment")
	if err != nil {
		h.handleMultipartError(c, err)
		return
	}

	item, err := h.service.AddResponse(c.Request.Context(), reportID, userID, role, c.PostForm("message"), attachmentFile)
	if err != nil {
		h.handleError(c, "add report response", err)
		return
	}

	RespondSuccess(c, http.StatusCreated, "Tanggapan berhasil dikirim", item)
}

func (h *ReportHandler) AdminDashboard(c *gin.Context) {
	dash, err := h.service.GetAdminDashboard(c.Request.Context())
	if err != nil {
		log.Printf("admin dashboard failed: %v", err)
		RespondError(c, http.StatusInternalServerError, "Gagal mengambil data dashboard")
		return
	}

	RespondSuccess(c, http.StatusOK, "Data dashboard berhasil diambil", dash)
}

func (h *ReportHandler) ListAdmin(c *gin.Context) {
	page, limit, err := parsePaginationParams(c)
	if err != nil {
		h.handleError(c, "parse admin pagination", err)
		return
	}

	categoryID, err := service.ParseOptionalPositiveInt64(c.Query("category_id"))
	if err != nil {
		h.handleError(c, "parse admin category_id", err)
		return
	}

	filter := model.ReportFilter{
		Search:     c.Query("search"),
		Status:     c.Query("status"),
		CategoryID: categoryID,
		StartDate:  c.Query("start_date"),
		EndDate:    c.Query("end_date"),
		Page:       page,
		Limit:      limit,
	}

	result, err := h.service.ListAdminReports(c.Request.Context(), filter)
	if err != nil {
		h.handleError(c, "list admin reports", err)
		return
	}

	RespondSuccess(c, http.StatusOK, "Daftar laporan berhasil diambil", result)
}

func (h *ReportHandler) UpdateStatusByAdmin(c *gin.Context) {
	reportID, err := parsePositiveIDParam(c, "id")
	if err != nil {
		RespondError(c, http.StatusBadRequest, "ID laporan tidak valid")
		return
	}

	adminUserID, ok := middleware.GetUserID(c)
	if !ok {
		RespondError(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}

	var req model.UpdateReportStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		RespondError(c, http.StatusBadRequest, "Format request tidak valid")
		return
	}

	logItem, err := h.service.UpdateStatusByAdmin(c.Request.Context(), reportID, adminUserID, req)
	if err != nil {
		h.handleError(c, "update report status", err)
		return
	}

	RespondSuccess(c, http.StatusOK, "Status laporan berhasil diperbarui", logItem)
}

func (h *ReportHandler) ExportCSV(c *gin.Context) {
	categoryID, err := service.ParseOptionalPositiveInt64(c.Query("category_id"))
	if err != nil {
		h.handleError(c, "parse export category_id", err)
		return
	}

	format := strings.ToLower(strings.TrimSpace(c.DefaultQuery("format", "csv")))
	filter := model.ReportFilter{
		Status:     c.Query("status"),
		CategoryID: categoryID,
		StartDate:  c.Query("start_date"),
		EndDate:    c.Query("end_date"),
	}

	var buf bytes.Buffer
	switch format {
	case "xlsx":
		if err := h.service.ExportXLSX(c.Request.Context(), filter, &buf); err != nil {
			h.handleError(c, "export xlsx", err)
			return
		}
		c.Header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
		c.Header("Content-Disposition", `attachment; filename="rekap-pengaduan.xlsx"`)
		c.Data(http.StatusOK, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buf.Bytes())
	case "csv":
		if err := h.service.ExportCSV(c.Request.Context(), filter, &buf); err != nil {
			h.handleError(c, "export csv", err)
			return
		}
		c.Header("Content-Type", "text/csv; charset=utf-8")
		c.Header("Content-Disposition", `attachment; filename="rekap-pengaduan.csv"`)
		c.Data(http.StatusOK, "text/csv; charset=utf-8", buf.Bytes())
	default:
		RespondError(c, http.StatusBadRequest, "Format ekspor harus csv atau xlsx")
	}
}

func (h *ReportHandler) handleError(c *gin.Context, action string, err error) {
	var valErr *service.ValidationError
	switch {
	case errors.As(err, &valErr):
		RespondError(c, http.StatusBadRequest, valErr.Message)
	case errors.Is(err, service.ErrReportNotFound):
		RespondError(c, http.StatusNotFound, "Laporan tidak ditemukan")
	case errors.Is(err, service.ErrForbiddenReportAccess):
		RespondError(c, http.StatusForbidden, "Anda tidak memiliki izin untuk mengakses laporan ini")
	case errors.Is(err, service.ErrReportImmutable):
		RespondError(c, http.StatusConflict, "Laporan hanya dapat diubah atau dihapus saat berstatus Menunggu")
	default:
		log.Printf("%s failed: %v", action, err)
		RespondError(c, http.StatusInternalServerError, "Terjadi kesalahan pada server")
	}
}

func (h *ReportHandler) handleMultipartError(c *gin.Context, err error) {
	var maxBytesErr *http.MaxBytesError
	if errors.As(err, &maxBytesErr) {
		RespondError(c, http.StatusRequestEntityTooLarge, "Ukuran unggahan melebihi batas maksimal 3 MB")
		return
	}
	RespondError(c, http.StatusBadRequest, "Format form tidak valid")
}

func parseReportMultipartFields(c *gin.Context) (service.ReportInput, error) {
	catIDRaw := strings.TrimSpace(c.PostForm("category_id"))
	categoryID, err := strconv.ParseInt(catIDRaw, 10, 64)
	if err != nil || categoryID <= 0 {
		return service.ReportInput{}, &service.ValidationError{Message: "Kategori wajib dipilih"}
	}

	isAnonymous := false
	if rawAnon := strings.TrimSpace(c.PostForm("is_anonymous")); rawAnon != "" {
		parsedAnon, parseErr := strconv.ParseBool(rawAnon)
		if parseErr != nil {
			return service.ReportInput{}, &service.ValidationError{Message: "Nilai is_anonymous tidak valid"}
		}
		isAnonymous = parsedAnon
	}

	return service.ReportInput{
		Title:       c.PostForm("title"),
		CategoryID:  categoryID,
		RTRW:        c.PostForm("rt_rw"),
		Location:    c.PostForm("location"),
		Description: c.PostForm("description"),
		IsAnonymous: isAnonymous,
	}, nil
}

func getOptionalFormFile(c *gin.Context, fieldName string) (*multipart.FileHeader, error) {
	fileHeader, err := c.FormFile(fieldName)
	if err != nil {
		if errors.Is(err, http.ErrMissingFile) {
			return nil, nil
		}
		return nil, err
	}
	return fileHeader, nil
}

func parsePositiveIDParam(c *gin.Context, param string) (int64, error) {
	id, err := strconv.ParseInt(c.Param(param), 10, 64)
	if err != nil || id <= 0 {
		return 0, errors.New("invalid id")
	}
	return id, nil
}

func parsePaginationParams(c *gin.Context) (int, int, error) {
	page := 1
	if rawPage := strings.TrimSpace(c.Query("page")); rawPage != "" {
		parsed, err := strconv.Atoi(rawPage)
		if err != nil || parsed <= 0 {
			return 0, 0, &service.ValidationError{Message: "Parameter page tidak valid"}
		}
		page = parsed
	}

	limit := 10
	if rawLimit := strings.TrimSpace(c.Query("limit")); rawLimit != "" {
		parsed, err := strconv.Atoi(rawLimit)
		if err != nil || parsed <= 0 {
			return 0, 0, &service.ValidationError{Message: "Parameter limit tidak valid"}
		}
		limit = parsed
	}

	return page, limit, nil
}
