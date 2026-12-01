package service

import (
	"context"
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"mime/multipart"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"pengaduan-kelurahan/internal/model"
	"pengaduan-kelurahan/internal/repository"

	"github.com/xuri/excelize/v2"
)

var (
	ErrReportNotFound        = errors.New("laporan tidak ditemukan")
	ErrForbiddenReportAccess = errors.New("anda tidak memiliki akses ke laporan ini")
	ErrReportImmutable       = errors.New("laporan hanya dapat diubah atau dihapus saat berstatus Menunggu")
)

var validReportStatuses = map[string]bool{
	model.ReportStatusPending:    true,
	model.ReportStatusVerified:   true,
	model.ReportStatusInProgress: true,
	model.ReportStatusCompleted:  true,
	model.ReportStatusRejected:   true,
}

var allowedStatusTransitions = map[string]map[string]bool{
	model.ReportStatusPending: {
		model.ReportStatusVerified: true,
		model.ReportStatusRejected: true,
	},
	model.ReportStatusVerified: {
		model.ReportStatusInProgress: true,
		model.ReportStatusRejected:   true,
	},
	model.ReportStatusInProgress: {
		model.ReportStatusCompleted: true,
	},
}

type ReportInput struct {
	Title       string
	CategoryID  int64
	RTRW        string
	Location    string
	Description string
	IsAnonymous bool
}

type ReportService struct {
	reportRepo    *repository.ReportRepository
	categoryRepo  *repository.CategoryRepository
	uploadService *UploadService
}

func NewReportService(
	reportRepo *repository.ReportRepository,
	categoryRepo *repository.CategoryRepository,
	uploadService *UploadService,
) *ReportService {
	return &ReportService{
		reportRepo:    reportRepo,
		categoryRepo:  categoryRepo,
		uploadService: uploadService,
	}
}

func (s *ReportService) GetPublicStats(ctx context.Context) (*model.PublicStatsResponse, error) {
	return s.reportRepo.GetPublicStats(ctx)
}

func (s *ReportService) TrackPublic(ctx context.Context, rawTicketCode string) (*model.PublicTrackResponse, error) {
	ticketCode := strings.ToUpper(strings.TrimSpace(rawTicketCode))
	if ticketCode == "" {
		return nil, &ValidationError{Message: "Nomor tiket wajib diisi"}
	}

	detail, err := s.reportRepo.FindDetailByTicketCode(ctx, ticketCode)
	if err != nil {
		if errors.Is(err, repository.ErrReportNotFound) {
			return nil, ErrReportNotFound
		}
		return nil, err
	}

	reporterName := detail.ReporterName
	if detail.IsAnonymous {
		reporterName = "Anonim"
	}

	publicResponses := make([]model.PublicReportResponseItem, 0, len(detail.Responses))
	for _, resp := range detail.Responses {
		senderName := resp.SenderName
		if detail.IsAnonymous && resp.UserID == detail.UserID {
			senderName = "Anonim"
		}
		publicResponses = append(publicResponses, model.PublicReportResponseItem{
			ID:             resp.ID,
			Message:        resp.Message,
			AttachmentPath: resp.AttachmentPath,
			SenderName:     senderName,
			SenderRole:     resp.SenderRole,
			CreatedAt:      resp.CreatedAt,
		})
	}

	publicLogs := make([]model.PublicStatusLogItem, 0, len(detail.StatusLogs))
	for _, entry := range detail.StatusLogs {
		changedByName := entry.ChangedByName
		if detail.IsAnonymous && entry.ChangedBy == detail.UserID {
			changedByName = "Anonim"
		}
		publicLogs = append(publicLogs, model.PublicStatusLogItem{
			ID:            entry.ID,
			OldStatus:     entry.OldStatus,
			NewStatus:     entry.NewStatus,
			Note:          entry.Note,
			ChangedByName: changedByName,
			CreatedAt:     entry.CreatedAt,
		})
	}

	return &model.PublicTrackResponse{
		TicketCode:   detail.TicketCode,
		Title:        detail.Title,
		Description:  detail.Description,
		RTRW:         detail.RTRW,
		Location:     detail.Location,
		ImagePath:    detail.ImagePath,
		Status:       detail.Status,
		IsAnonymous:  detail.IsAnonymous,
		ReporterName: reporterName,
		CategoryName: detail.CategoryName,
		CategorySlug: detail.CategorySlug,
		CreatedAt:    detail.CreatedAt,
		UpdatedAt:    detail.UpdatedAt,
		Responses:    publicResponses,
		StatusLogs:   publicLogs,
	}, nil
}

func (s *ReportService) Create(ctx context.Context, userID int64, input ReportInput, imageFile *multipart.FileHeader) (*model.ReportDetailResponse, error) {
	if err := validateReportInput(input); err != nil {
		return nil, err
	}
	if imageFile == nil {
		return nil, &ValidationError{Message: "Foto bukti wajib diunggah"}
	}

	cat, err := s.categoryRepo.FindByID(ctx, input.CategoryID)
	if err != nil {
		if errors.Is(err, repository.ErrCategoryNotFound) {
			return nil, &ValidationError{Message: "Kategori tidak ditemukan"}
		}
		return nil, err
	}
	if !cat.IsActive {
		return nil, &ValidationError{Message: "Kategori tidak aktif"}
	}

	imagePath, err := s.uploadService.SaveImage(imageFile)
	if err != nil {
		return nil, err
	}

	report := &model.Report{
		UserID:      userID,
		CategoryID:  input.CategoryID,
		Title:       strings.TrimSpace(input.Title),
		Description: strings.TrimSpace(input.Description),
		RTRW:        strings.TrimSpace(input.RTRW),
		Location:    strings.TrimSpace(input.Location),
		ImagePath:   imagePath,
		Status:      model.ReportStatusPending,
		IsAnonymous: input.IsAnonymous,
	}

	if err := s.reportRepo.Create(ctx, report, "Laporan diterima"); err != nil {
		if delErr := s.uploadService.DeleteFile(imagePath); delErr != nil {
			log.Printf("cleanup failed image %s: %v", imagePath, delErr)
		}
		return nil, err
	}

	return s.reportRepo.FindDetailByID(ctx, report.ID)
}

func (s *ReportService) GetMyReports(ctx context.Context, userID int64, status string, page, limit int) (*model.PaginatedReportsResponse, error) {
	filter := model.ReportFilter{
		UserID: &userID,
		Status: strings.TrimSpace(status),
		Page:   page,
		Limit:  limit,
	}
	return s.listPaginated(ctx, filter)
}

func (s *ReportService) GetDetail(ctx context.Context, reportID, authUserID int64, authRole string) (*model.ReportDetailResponse, error) {
	detail, err := s.reportRepo.FindDetailByID(ctx, reportID)
	if err != nil {
		if errors.Is(err, repository.ErrReportNotFound) {
			return nil, ErrReportNotFound
		}
		return nil, err
	}

	if authRole == "user" && detail.UserID != authUserID {
		return nil, ErrForbiddenReportAccess
	}

	return detail, nil
}

func (s *ReportService) Update(ctx context.Context, reportID, authUserID int64, input ReportInput, imageFile *multipart.FileHeader) (*model.ReportDetailResponse, error) {
	existing, err := s.reportRepo.FindByID(ctx, reportID)
	if err != nil {
		if errors.Is(err, repository.ErrReportNotFound) {
			return nil, ErrReportNotFound
		}
		return nil, err
	}

	if existing.UserID != authUserID {
		return nil, ErrForbiddenReportAccess
	}
	if existing.Status != model.ReportStatusPending {
		return nil, ErrReportImmutable
	}
	if err := validateReportInput(input); err != nil {
		return nil, err
	}

	cat, err := s.categoryRepo.FindByID(ctx, input.CategoryID)
	if err != nil {
		if errors.Is(err, repository.ErrCategoryNotFound) {
			return nil, &ValidationError{Message: "Kategori tidak ditemukan"}
		}
		return nil, err
	}
	if !cat.IsActive && cat.ID != existing.CategoryID {
		return nil, &ValidationError{Message: "Kategori tidak aktif"}
	}

	oldImagePath := existing.ImagePath
	newImagePath := ""
	if imageFile != nil {
		savedPath, saveErr := s.uploadService.SaveImage(imageFile)
		if saveErr != nil {
			return nil, saveErr
		}
		newImagePath = savedPath
		existing.ImagePath = newImagePath
	}

	existing.CategoryID = input.CategoryID
	existing.Title = strings.TrimSpace(input.Title)
	existing.Description = strings.TrimSpace(input.Description)
	existing.RTRW = strings.TrimSpace(input.RTRW)
	existing.Location = strings.TrimSpace(input.Location)
	existing.IsAnonymous = input.IsAnonymous

	if err := s.reportRepo.Update(ctx, existing); err != nil {
		if newImagePath != "" {
			if delErr := s.uploadService.DeleteFile(newImagePath); delErr != nil {
				log.Printf("cleanup new image %s: %v", newImagePath, delErr)
			}
		}
		if errors.Is(err, repository.ErrReportNotFound) {
			return nil, ErrReportNotFound
		}
		return nil, err
	}

	if newImagePath != "" && oldImagePath != "" {
		if delErr := s.uploadService.DeleteFile(oldImagePath); delErr != nil {
			log.Printf("delete old image %s: %v", oldImagePath, delErr)
		}
	}

	return s.reportRepo.FindDetailByID(ctx, reportID)
}

func (s *ReportService) Delete(ctx context.Context, reportID, authUserID int64) error {
	existing, err := s.reportRepo.FindByID(ctx, reportID)
	if err != nil {
		if errors.Is(err, repository.ErrReportNotFound) {
			return ErrReportNotFound
		}
		return err
	}

	if existing.UserID != authUserID {
		return ErrForbiddenReportAccess
	}
	if existing.Status != model.ReportStatusPending {
		return ErrReportImmutable
	}

	if err := s.reportRepo.Delete(ctx, reportID); err != nil {
		if errors.Is(err, repository.ErrReportNotFound) {
			return ErrReportNotFound
		}
		return err
	}

	if err := s.uploadService.DeleteFile(existing.ImagePath); err != nil {
		log.Printf("delete report image %s: %v", existing.ImagePath, err)
	}

	return nil
}

func (s *ReportService) AddResponse(ctx context.Context, reportID, authUserID int64, authRole, rawMessage string, attachmentFile *multipart.FileHeader) (*model.ReportResponseItem, error) {
	existing, err := s.reportRepo.FindByID(ctx, reportID)
	if err != nil {
		if errors.Is(err, repository.ErrReportNotFound) {
			return nil, ErrReportNotFound
		}
		return nil, err
	}

	if authRole == "user" {
		if existing.UserID != authUserID {
			return nil, ErrForbiddenReportAccess
		}
		if existing.Status == model.ReportStatusCompleted || existing.Status == model.ReportStatusRejected {
			return nil, &ValidationError{Message: "Laporan yang sudah selesai atau ditolak tidak dapat dibalas lagi"}
		}
	}

	message := strings.TrimSpace(rawMessage)
	if message == "" {
		return nil, &ValidationError{Message: "Pesan tanggapan wajib diisi"}
	}

	var attachmentPath *string
	if attachmentFile != nil {
		savedPath, saveErr := s.uploadService.SaveImage(attachmentFile)
		if saveErr != nil {
			return nil, saveErr
		}
		attachmentPath = &savedPath
	}

	resp := &model.ReportResponse{
		ReportID:       reportID,
		UserID:         authUserID,
		Message:        message,
		AttachmentPath: attachmentPath,
	}

	created, err := s.reportRepo.CreateResponse(ctx, resp)
	if err != nil {
		if attachmentPath != nil {
			if delErr := s.uploadService.DeleteFile(*attachmentPath); delErr != nil {
				log.Printf("cleanup response attachment %s: %v", *attachmentPath, delErr)
			}
		}
		return nil, err
	}

	return created, nil
}

func (s *ReportService) GetAdminDashboard(ctx context.Context) (*model.AdminDashboardResponse, error) {
	return s.reportRepo.GetAdminDashboard(ctx)
}

func (s *ReportService) ListAdminReports(ctx context.Context, filter model.ReportFilter) (*model.PaginatedReportsResponse, error) {
	return s.listPaginated(ctx, filter)
}

func (s *ReportService) UpdateStatusByAdmin(ctx context.Context, reportID, adminUserID int64, req model.UpdateReportStatusRequest) (*model.StatusLogItem, error) {
	existing, err := s.reportRepo.FindByID(ctx, reportID)
	if err != nil {
		if errors.Is(err, repository.ErrReportNotFound) {
			return nil, ErrReportNotFound
		}
		return nil, err
	}

	targetStatus := strings.TrimSpace(req.Status)
	note := strings.TrimSpace(req.Note)

	if !validReportStatuses[targetStatus] {
		return nil, &ValidationError{Message: "Status laporan tidak valid"}
	}

	if existing.Status == model.ReportStatusCompleted || existing.Status == model.ReportStatusRejected {
		return nil, &ValidationError{Message: "Laporan yang sudah Selesai atau Ditolak tidak dapat diubah lagi"}
	}

	allowedTargets := allowedStatusTransitions[existing.Status]
	if !allowedTargets[targetStatus] {
		return nil, &ValidationError{Message: "Transisi status dari " + existing.Status + " ke " + targetStatus + " tidak diizinkan"}
	}

	if targetStatus == model.ReportStatusRejected && note == "" {
		return nil, &ValidationError{Message: "Alasan penolakan wajib diisi"}
	}

	logItem, err := s.reportRepo.UpdateStatusWithLog(ctx, reportID, adminUserID, existing.Status, targetStatus, note)
	if err != nil {
		if errors.Is(err, repository.ErrReportNotFound) {
			return nil, ErrReportNotFound
		}
		return nil, err
	}

	return logItem, nil
}

var exportHeaders = []string{
	"Kode Tiket",
	"Tanggal Dibuat",
	"Nama Pelapor",
	"Email Pelapor",
	"Nomor HP",
	"Kategori",
	"Judul",
	"RT/RW",
	"Lokasi",
	"Status",
	"Anonim",
	"Terakhir Diperbarui",
}

func (s *ReportService) ExportCSV(ctx context.Context, filter model.ReportFilter, dst io.Writer) error {
	if err := validateFilter(&filter); err != nil {
		return err
	}

	rows, err := s.reportRepo.ListForExport(ctx, filter)
	if err != nil {
		return err
	}

	if _, err := io.WriteString(dst, "sep=,\r\n"); err != nil {
		return err
	}

	wibLocation := time.FixedZone("WIB", 7*3600)
	writer := csv.NewWriter(dst)
	writer.UseCRLF = true
	if err := writer.Write(exportHeaders); err != nil {
		return err
	}

	for _, row := range rows {
		values := formatExportRow(row, wibLocation)
		record := make([]string, len(values))
		for i, val := range values {
			record[i] = sanitizeCSVCell(val)
		}
		if err := writer.Write(record); err != nil {
			return err
		}
	}

	writer.Flush()
	return writer.Error()
}

func (s *ReportService) ExportXLSX(ctx context.Context, filter model.ReportFilter, dst io.Writer) error {
	if err := validateFilter(&filter); err != nil {
		return err
	}

	rows, err := s.reportRepo.ListForExport(ctx, filter)
	if err != nil {
		return err
	}

	f := excelize.NewFile()
	defer func() {
		if closeErr := f.Close(); closeErr != nil {
			log.Printf("close excel workbook: %v", closeErr)
		}
	}()

	const sheetName = "Rekap Pengaduan"
	if err := f.SetSheetName("Sheet1", sheetName); err != nil {
		return fmt.Errorf("rename sheet: %w", err)
	}

	wibLocation := time.FixedZone("WIB", 7*3600)
	exportedAt := time.Now().In(wibLocation).Format("02-01-2006 15:04 WIB")

	titleStyle, err := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "#0F172A", Size: 13},
		Alignment: &excelize.Alignment{Vertical: "center", Horizontal: "left"},
	})
	if err != nil {
		return fmt.Errorf("create title style: %w", err)
	}

	subtitleStyle, err := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Color: "#475569", Size: 10},
		Alignment: &excelize.Alignment{Vertical: "center", Horizontal: "left"},
	})
	if err != nil {
		return fmt.Errorf("create subtitle style: %w", err)
	}

	headerStyle, err := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "#FFFFFF", Size: 10},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#1E3A8A"}, Pattern: 1},
		Alignment: &excelize.Alignment{Vertical: "center", Horizontal: "left", WrapText: false},
		Border: []excelize.Border{
			{Type: "left", Color: "#1E3A8A", Style: 1},
			{Type: "top", Color: "#1E3A8A", Style: 1},
			{Type: "right", Color: "#1E3A8A", Style: 1},
			{Type: "bottom", Color: "#1E3A8A", Style: 1},
		},
	})
	if err != nil {
		return fmt.Errorf("create header style: %w", err)
	}

	dataLeftStyle, err := f.NewStyle(&excelize.Style{
		NumFmt:    49,
		Font:      &excelize.Font{Color: "#0F172A", Size: 10},
		Alignment: &excelize.Alignment{Vertical: "center", Horizontal: "left", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#CBD5E1", Style: 1},
			{Type: "top", Color: "#CBD5E1", Style: 1},
			{Type: "right", Color: "#CBD5E1", Style: 1},
			{Type: "bottom", Color: "#CBD5E1", Style: 1},
		},
	})
	if err != nil {
		return fmt.Errorf("create left data style: %w", err)
	}

	dataCenterStyle, err := f.NewStyle(&excelize.Style{
		NumFmt:    49,
		Font:      &excelize.Font{Color: "#0F172A", Size: 10},
		Alignment: &excelize.Alignment{Vertical: "center", Horizontal: "center", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#CBD5E1", Style: 1},
			{Type: "top", Color: "#CBD5E1", Style: 1},
			{Type: "right", Color: "#CBD5E1", Style: 1},
			{Type: "bottom", Color: "#CBD5E1", Style: 1},
		},
	})
	if err != nil {
		return fmt.Errorf("create center data style: %w", err)
	}

	if err := f.SetCellStr(sheetName, "A1", "REKAPITULASI PENGADUAN MASYARAKAT TINGKAT KELURAHAN"); err != nil {
		return fmt.Errorf("write title: %w", err)
	}
	if err := f.MergeCell(sheetName, "A1", "L1"); err != nil {
		return fmt.Errorf("merge title: %w", err)
	}
	if err := f.SetCellStyle(sheetName, "A1", "L1", titleStyle); err != nil {
		return fmt.Errorf("style title: %w", err)
	}
	if err := f.SetRowHeight(sheetName, 1, 26); err != nil {
		return fmt.Errorf("set title row height: %w", err)
	}

	subtitleText := fmt.Sprintf("Diunduh pada: %s  |  Total Laporan: %d", exportedAt, len(rows))
	if err := f.SetCellStr(sheetName, "A2", subtitleText); err != nil {
		return fmt.Errorf("write subtitle: %w", err)
	}
	if err := f.MergeCell(sheetName, "A2", "L2"); err != nil {
		return fmt.Errorf("merge subtitle: %w", err)
	}
	if err := f.SetCellStyle(sheetName, "A2", "L2", subtitleStyle); err != nil {
		return fmt.Errorf("style subtitle: %w", err)
	}
	if err := f.SetRowHeight(sheetName, 2, 20); err != nil {
		return fmt.Errorf("set subtitle row height: %w", err)
	}
	if err := f.SetRowHeight(sheetName, 3, 10); err != nil {
		return fmt.Errorf("set spacer row height: %w", err)
	}

	const headerRow = 4
	maxWidths := make([]int, len(exportHeaders))
	for colIdx, heading := range exportHeaders {
		maxWidths[colIdx] = utf8.RuneCountInString(heading) + 4
		cell, cellErr := excelize.CoordinatesToCellName(colIdx+1, headerRow)
		if cellErr != nil {
			return fmt.Errorf("header cell coordinates: %w", cellErr)
		}
		if err := f.SetCellStr(sheetName, cell, heading); err != nil {
			return fmt.Errorf("write header cell %s: %w", cell, err)
		}
	}
	if err := f.SetCellStyle(sheetName, "A4", "L4", headerStyle); err != nil {
		return fmt.Errorf("apply header style: %w", err)
	}
	if err := f.SetRowHeight(sheetName, headerRow, 28); err != nil {
		return fmt.Errorf("set header row height: %w", err)
	}

	formattedRows := make([][]string, 0, len(rows))
	for _, row := range rows {
		values := formatExportRow(row, wibLocation)
		for colIdx, val := range values {
			charCount := utf8.RuneCountInString(val)
			if charCount > maxWidths[colIdx] {
				maxWidths[colIdx] = charCount
			}
		}
		formattedRows = append(formattedRows, values)
	}

	colWidths := make([]float64, len(exportHeaders))
	for colIdx, width := range maxWidths {
		colName, colErr := excelize.ColumnNumberToName(colIdx + 1)
		if colErr != nil {
			return fmt.Errorf("column name %d: %w", colIdx+1, colErr)
		}
		adjusted := float64(width) + 4
		if adjusted < 14 {
			adjusted = 14
		}
		if adjusted > 48 {
			adjusted = 48
		}
		colWidths[colIdx] = adjusted
		if err := f.SetColWidth(sheetName, colName, colName, adjusted); err != nil {
			return fmt.Errorf("set column width %s: %w", colName, err)
		}
	}

	centeredCols := map[int]bool{
		0:  true,
		4:  true,
		7:  true,
		9:  true,
		10: true,
	}

	for rowIdx, values := range formattedRows {
		excelRow := headerRow + 1 + rowIdx
		maxLines := 1
		for colIdx, val := range values {
			safeVal := sanitizeCSVCell(val)
			cell, cellErr := excelize.CoordinatesToCellName(colIdx+1, excelRow)
			if cellErr != nil {
				return fmt.Errorf("data cell coordinates: %w", cellErr)
			}
			if err := f.SetCellStr(sheetName, cell, safeVal); err != nil {
				return fmt.Errorf("write data cell %s: %w", cell, err)
			}

			styleID := dataLeftStyle
			if centeredCols[colIdx] {
				styleID = dataCenterStyle
			}
			if err := f.SetCellStyle(sheetName, cell, cell, styleID); err != nil {
				return fmt.Errorf("apply cell style %s: %w", cell, err)
			}

			usableWidth := colWidths[colIdx] - 3
			if usableWidth < 8 {
				usableWidth = 8
			}
			lines := int(math.Ceil(float64(utf8.RuneCountInString(val)) / usableWidth))
			if lines > maxLines {
				maxLines = lines
			}
		}

		rowHeight := float64(maxLines)*16 + 10
		if rowHeight < 24 {
			rowHeight = 24
		}
		if err := f.SetRowHeight(sheetName, excelRow, rowHeight); err != nil {
			return fmt.Errorf("set row height %d: %w", excelRow, err)
		}
	}

	if len(rows) > 0 {
		tableRange := fmt.Sprintf("A4:L%d", headerRow+len(rows))
		if err := f.AddTable(sheetName, &excelize.Table{
			Range:     tableRange,
			Name:      "RekapPengaduan",
			StyleName: "TableStyleMedium2",
		}); err != nil {
			return fmt.Errorf("add excel table: %w", err)
		}
	} else {
		if err := f.AutoFilter(sheetName, "A4:L4", nil); err != nil {
			return fmt.Errorf("add empty auto filter: %w", err)
		}
	}

	if err := f.SetPanes(sheetName, &excelize.Panes{
		Freeze:      true,
		YSplit:      4,
		TopLeftCell: "A5",
		ActivePane:  "bottomLeft",
	}); err != nil {
		return fmt.Errorf("freeze header row: %w", err)
	}

	orientation := "landscape"
	fitWidth := 1
	fitHeight := 0
	if err := f.SetPageLayout(sheetName, &excelize.PageLayoutOptions{
		Orientation: &orientation,
		FitToWidth:  &fitWidth,
		FitToHeight: &fitHeight,
	}); err != nil {
		return fmt.Errorf("set page layout: %w", err)
	}

	return f.Write(dst)
}

func formatExportRow(row model.ReportExportRow, loc *time.Location) []string {
	anon := "Tidak"
	if row.IsAnonymous {
		anon = "Ya"
	}
	return []string{
		normalizeSingleLine(row.TicketCode),
		row.CreatedAt.In(loc).Format("02-01-2006 15:04 WIB"),
		normalizeSingleLine(row.ReporterName),
		normalizeSingleLine(row.ReporterEmail),
		normalizeSingleLine(row.ReporterPhone),
		normalizeSingleLine(row.CategoryName),
		normalizeSingleLine(row.Title),
		normalizeSingleLine(row.RTRW),
		normalizeSingleLine(row.Location),
		normalizeSingleLine(row.Status),
		anon,
		row.UpdatedAt.In(loc).Format("02-01-2006 15:04 WIB"),
	}
}

func normalizeSingleLine(value string) string {
	cleaned := strings.NewReplacer("\r\n", " ", "\n", " ", "\r", " ").Replace(value)
	return strings.TrimSpace(cleaned)
}

func (s *ReportService) listPaginated(ctx context.Context, filter model.ReportFilter) (*model.PaginatedReportsResponse, error) {
	if err := validateFilter(&filter); err != nil {
		return nil, err
	}

	if filter.Page <= 0 {
		filter.Page = 1
	}
	if filter.Limit <= 0 {
		filter.Limit = 10
	}
	if filter.Limit > 100 {
		filter.Limit = 100
	}

	items, totalItems, err := s.reportRepo.List(ctx, filter)
	if err != nil {
		return nil, err
	}

	totalPages := 0
	if totalItems > 0 {
		totalPages = (totalItems + filter.Limit - 1) / filter.Limit
	}

	return &model.PaginatedReportsResponse{
		Items: items,
		Meta: model.PaginationMeta{
			Page:       filter.Page,
			Limit:      filter.Limit,
			TotalItems: totalItems,
			TotalPages: totalPages,
		},
	}, nil
}

func validateReportInput(input ReportInput) error {
	if strings.TrimSpace(input.Title) == "" {
		return &ValidationError{Message: "Judul laporan wajib diisi"}
	}
	if input.CategoryID <= 0 {
		return &ValidationError{Message: "Kategori wajib dipilih"}
	}
	if strings.TrimSpace(input.RTRW) == "" {
		return &ValidationError{Message: "Keterangan RT/RW wajib diisi"}
	}
	if strings.TrimSpace(input.Location) == "" {
		return &ValidationError{Message: "Alamat lokasi wajib diisi"}
	}
	if strings.TrimSpace(input.Description) == "" {
		return &ValidationError{Message: "Kronologi laporan wajib diisi"}
	}
	return nil
}

func validateFilter(filter *model.ReportFilter) error {
	filter.Status = strings.TrimSpace(filter.Status)
	if filter.Status != "" && !validReportStatuses[filter.Status] {
		return &ValidationError{Message: "Filter status tidak valid"}
	}
	filter.Search = strings.TrimSpace(filter.Search)
	filter.StartDate = strings.TrimSpace(filter.StartDate)
	if filter.StartDate != "" {
		if _, err := time.Parse("2006-01-02", filter.StartDate); err != nil {
			return &ValidationError{Message: "Format start_date harus YYYY-MM-DD"}
		}
	}
	filter.EndDate = strings.TrimSpace(filter.EndDate)
	if filter.EndDate != "" {
		if _, err := time.Parse("2006-01-02", filter.EndDate); err != nil {
			return &ValidationError{Message: "Format end_date harus YYYY-MM-DD"}
		}
	}
	if filter.StartDate != "" && filter.EndDate != "" && filter.StartDate > filter.EndDate {
		return &ValidationError{Message: "start_date tidak boleh melebihi end_date"}
	}
	return nil
}

func sanitizeCSVCell(value string) string {
	if value == "" {
		return ""
	}
	first := value[0]
	if first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r' {
		return "'" + value
	}
	return value
}

func ParseOptionalPositiveInt64(raw string) (*int64, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil, nil
	}
	val, err := strconv.ParseInt(trimmed, 10, 64)
	if err != nil || val <= 0 {
		return nil, &ValidationError{Message: "Parameter ID tidak valid"}
	}
	return &val, nil
}
