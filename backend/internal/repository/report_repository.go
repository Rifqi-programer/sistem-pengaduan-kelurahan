package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"pengaduan-kelurahan/internal/model"
)

var ErrReportNotFound = errors.New("report not found")

type ReportRepository struct {
	db *sql.DB
}

func NewReportRepository(db *sql.DB) *ReportRepository {
	return &ReportRepository{db: db}
}

func (r *ReportRepository) Create(ctx context.Context, report *model.Report, initialNote string) error {
	for attempt := 0; attempt < 5; attempt++ {
		tx, err := r.db.BeginTx(ctx, nil)
		if err != nil {
			return fmt.Errorf("begin create report tx: %w", err)
		}

		ticketCode, err := r.nextTicketCode(ctx, tx, time.Now().Year())
		if err != nil {
			_ = tx.Rollback()
			return err
		}
		report.TicketCode = ticketCode

		err = tx.QueryRowContext(
			ctx,
			`INSERT INTO reports (ticket_code, user_id, category_id, title, description, rt_rw, location, image_path, status, is_anonymous)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			 RETURNING id, created_at, updated_at`,
			report.TicketCode,
			report.UserID,
			report.CategoryID,
			report.Title,
			report.Description,
			report.RTRW,
			report.Location,
			report.ImagePath,
			report.Status,
			report.IsAnonymous,
		).Scan(&report.ID, &report.CreatedAt, &report.UpdatedAt)
		if err != nil {
			_ = tx.Rollback()
			if isUniqueConstraintError(err) {
				continue
			}
			return fmt.Errorf("insert report: %w", err)
		}

		if _, err := tx.ExecContext(
			ctx,
			`INSERT INTO report_status_logs (report_id, changed_by, old_status, new_status, note) VALUES (?, ?, ?, ?, ?)`,
			report.ID,
			report.UserID,
			"",
			report.Status,
			initialNote,
		); err != nil {
			_ = tx.Rollback()
			return fmt.Errorf("insert initial status log: %w", err)
		}

		if err := tx.Commit(); err != nil {
			return fmt.Errorf("commit create report tx: %w", err)
		}
		return nil
	}

	return errors.New("failed to generate unique ticket code")
}

func (r *ReportRepository) nextTicketCode(ctx context.Context, tx *sql.Tx, year int) (string, error) {
	prefix := fmt.Sprintf("ADU-%d-", year)
	var latest string
	err := tx.QueryRowContext(
		ctx,
		`SELECT ticket_code FROM reports WHERE ticket_code LIKE ? ORDER BY id DESC LIMIT 1`,
		prefix+"%",
	).Scan(&latest)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return "", fmt.Errorf("query latest ticket code: %w", err)
	}

	seq := 1
	if latest != "" {
		suffix := strings.TrimPrefix(latest, prefix)
		if parsed, convErr := strconv.Atoi(suffix); convErr == nil && parsed >= 1 {
			seq = parsed + 1
		}
	}

	return fmt.Sprintf("%s%04d", prefix, seq), nil
}

func (r *ReportRepository) FindByID(ctx context.Context, id int64) (*model.Report, error) {
	var rep model.Report
	err := r.db.QueryRowContext(
		ctx,
		`SELECT id, ticket_code, user_id, category_id, title, description, rt_rw, location, image_path, status, is_anonymous, created_at, updated_at
		 FROM reports WHERE id = ?`,
		id,
	).Scan(
		&rep.ID,
		&rep.TicketCode,
		&rep.UserID,
		&rep.CategoryID,
		&rep.Title,
		&rep.Description,
		&rep.RTRW,
		&rep.Location,
		&rep.ImagePath,
		&rep.Status,
		&rep.IsAnonymous,
		&rep.CreatedAt,
		&rep.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrReportNotFound
		}
		return nil, fmt.Errorf("find report by id: %w", err)
	}
	return &rep, nil
}

func (r *ReportRepository) FindDetailByID(ctx context.Context, id int64) (*model.ReportDetailResponse, error) {
	return r.findDetail(ctx, `WHERE r.id = ?`, id)
}

func (r *ReportRepository) FindDetailByTicketCode(ctx context.Context, ticketCode string) (*model.ReportDetailResponse, error) {
	return r.findDetail(ctx, `WHERE r.ticket_code = ?`, ticketCode)
}

func (r *ReportRepository) findDetail(ctx context.Context, whereClause string, arg any) (*model.ReportDetailResponse, error) {
	query := `SELECT r.id, r.ticket_code, r.user_id, u.name, u.email, u.phone,
		        r.category_id, c.name, c.slug, r.title, r.description, r.rt_rw,
		        r.location, r.image_path, r.status, r.is_anonymous, r.created_at, r.updated_at
		 FROM reports r
		 JOIN users u ON u.id = r.user_id
		 JOIN categories c ON c.id = r.category_id ` + whereClause

	var detail model.ReportDetailResponse
	err := r.db.QueryRowContext(ctx, query, arg).Scan(
		&detail.ID,
		&detail.TicketCode,
		&detail.UserID,
		&detail.ReporterName,
		&detail.ReporterEmail,
		&detail.ReporterPhone,
		&detail.CategoryID,
		&detail.CategoryName,
		&detail.CategorySlug,
		&detail.Title,
		&detail.Description,
		&detail.RTRW,
		&detail.Location,
		&detail.ImagePath,
		&detail.Status,
		&detail.IsAnonymous,
		&detail.CreatedAt,
		&detail.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrReportNotFound
		}
		return nil, fmt.Errorf("find report detail: %w", err)
	}

	responses, err := r.listResponses(ctx, detail.ID)
	if err != nil {
		return nil, err
	}
	detail.Responses = responses

	logs, err := r.listStatusLogs(ctx, detail.ID)
	if err != nil {
		return nil, err
	}
	detail.StatusLogs = logs

	return &detail, nil
}

func (r *ReportRepository) listResponses(ctx context.Context, reportID int64) ([]model.ReportResponseItem, error) {
	rows, err := r.db.QueryContext(
		ctx,
		`SELECT rr.id, rr.report_id, rr.user_id, u.name, u.role, rr.message, rr.attachment_path, rr.created_at
		 FROM report_responses rr
		 JOIN users u ON u.id = rr.user_id
		 WHERE rr.report_id = ?
		 ORDER BY rr.created_at ASC, rr.id ASC`,
		reportID,
	)
	if err != nil {
		return nil, fmt.Errorf("list report responses: %w", err)
	}
	defer func() {
		_ = rows.Close()
	}()

	items := make([]model.ReportResponseItem, 0)
	for rows.Next() {
		var item model.ReportResponseItem
		var attachment sql.NullString
		if err := rows.Scan(
			&item.ID,
			&item.ReportID,
			&item.UserID,
			&item.SenderName,
			&item.SenderRole,
			&item.Message,
			&attachment,
			&item.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan report response: %w", err)
		}
		if attachment.Valid {
			val := attachment.String
			item.AttachmentPath = &val
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate report responses: %w", err)
	}

	return items, nil
}

func (r *ReportRepository) listStatusLogs(ctx context.Context, reportID int64) ([]model.StatusLogItem, error) {
	rows, err := r.db.QueryContext(
		ctx,
		`SELECT rsl.id, rsl.report_id, rsl.changed_by, u.name, rsl.old_status, rsl.new_status, rsl.note, rsl.created_at
		 FROM report_status_logs rsl
		 JOIN users u ON u.id = rsl.changed_by
		 WHERE rsl.report_id = ?
		 ORDER BY rsl.created_at ASC, rsl.id ASC`,
		reportID,
	)
	if err != nil {
		return nil, fmt.Errorf("list status logs: %w", err)
	}
	defer func() {
		_ = rows.Close()
	}()

	items := make([]model.StatusLogItem, 0)
	for rows.Next() {
		var item model.StatusLogItem
		if err := rows.Scan(
			&item.ID,
			&item.ReportID,
			&item.ChangedBy,
			&item.ChangedByName,
			&item.OldStatus,
			&item.NewStatus,
			&item.Note,
			&item.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan status log: %w", err)
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate status logs: %w", err)
	}

	return items, nil
}

func (r *ReportRepository) Update(ctx context.Context, report *model.Report) error {
	res, err := r.db.ExecContext(
		ctx,
		`UPDATE reports
		 SET category_id = ?, title = ?, description = ?, rt_rw = ?, location = ?, image_path = ?, is_anonymous = ?, updated_at = CURRENT_TIMESTAMP
		 WHERE id = ?`,
		report.CategoryID,
		report.Title,
		report.Description,
		report.RTRW,
		report.Location,
		report.ImagePath,
		report.IsAnonymous,
		report.ID,
	)
	if err != nil {
		return fmt.Errorf("update report: %w", err)
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("check updated report rows: %w", err)
	}
	if affected == 0 {
		return ErrReportNotFound
	}
	return nil
}

func (r *ReportRepository) Delete(ctx context.Context, id int64) error {
	res, err := r.db.ExecContext(ctx, `DELETE FROM reports WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete report: %w", err)
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("check deleted report rows: %w", err)
	}
	if affected == 0 {
		return ErrReportNotFound
	}
	return nil
}

func (r *ReportRepository) CreateResponse(ctx context.Context, resp *model.ReportResponse) (*model.ReportResponseItem, error) {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("begin create response tx: %w", err)
	}

	var attachment sql.NullString
	if resp.AttachmentPath != nil && *resp.AttachmentPath != "" {
		attachment = sql.NullString{String: *resp.AttachmentPath, Valid: true}
	}

	if err := tx.QueryRowContext(
		ctx,
		`INSERT INTO report_responses (report_id, user_id, message, attachment_path)
		 VALUES (?, ?, ?, ?)
		 RETURNING id, created_at`,
		resp.ReportID,
		resp.UserID,
		resp.Message,
		attachment,
	).Scan(&resp.ID, &resp.CreatedAt); err != nil {
		_ = tx.Rollback()
		return nil, fmt.Errorf("insert report response: %w", err)
	}

	if _, err := tx.ExecContext(
		ctx,
		`UPDATE reports SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
		resp.ReportID,
	); err != nil {
		_ = tx.Rollback()
		return nil, fmt.Errorf("update report timestamp: %w", err)
	}

	var senderName, senderRole string
	if err := tx.QueryRowContext(
		ctx,
		`SELECT name, role FROM users WHERE id = ?`,
		resp.UserID,
	).Scan(&senderName, &senderRole); err != nil {
		_ = tx.Rollback()
		return nil, fmt.Errorf("query response sender: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit create response tx: %w", err)
	}

	return &model.ReportResponseItem{
		ID:             resp.ID,
		ReportID:       resp.ReportID,
		UserID:         resp.UserID,
		SenderName:     senderName,
		SenderRole:     senderRole,
		Message:        resp.Message,
		AttachmentPath: resp.AttachmentPath,
		CreatedAt:      resp.CreatedAt,
	}, nil
}

func (r *ReportRepository) UpdateStatusWithLog(ctx context.Context, reportID, changedBy int64, oldStatus, newStatus, note string) (*model.StatusLogItem, error) {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("begin update status tx: %w", err)
	}

	res, err := tx.ExecContext(
		ctx,
		`UPDATE reports SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
		newStatus,
		reportID,
	)
	if err != nil {
		_ = tx.Rollback()
		return nil, fmt.Errorf("update report status: %w", err)
	}
	affected, err := res.RowsAffected()
	if err != nil {
		_ = tx.Rollback()
		return nil, fmt.Errorf("check updated status rows: %w", err)
	}
	if affected == 0 {
		_ = tx.Rollback()
		return nil, ErrReportNotFound
	}

	var logItem model.StatusLogItem
	logItem.ReportID = reportID
	logItem.ChangedBy = changedBy
	logItem.OldStatus = oldStatus
	logItem.NewStatus = newStatus
	logItem.Note = note

	if err := tx.QueryRowContext(
		ctx,
		`INSERT INTO report_status_logs (report_id, changed_by, old_status, new_status, note)
		 VALUES (?, ?, ?, ?, ?)
		 RETURNING id, created_at`,
		reportID,
		changedBy,
		oldStatus,
		newStatus,
		note,
	).Scan(&logItem.ID, &logItem.CreatedAt); err != nil {
		_ = tx.Rollback()
		return nil, fmt.Errorf("insert status log: %w", err)
	}

	if err := tx.QueryRowContext(
		ctx,
		`SELECT name FROM users WHERE id = ?`,
		changedBy,
	).Scan(&logItem.ChangedByName); err != nil {
		_ = tx.Rollback()
		return nil, fmt.Errorf("query status changer: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit update status tx: %w", err)
	}

	return &logItem, nil
}

func (r *ReportRepository) List(ctx context.Context, filter model.ReportFilter) ([]model.ReportListItem, int, error) {
	whereSQL, args := buildReportFilterQuery(filter)

	var totalItems int
	countQuery := `SELECT COUNT(*) FROM reports r` + whereSQL
	if err := r.db.QueryRowContext(ctx, countQuery, args...).Scan(&totalItems); err != nil {
		return nil, 0, fmt.Errorf("count reports: %w", err)
	}

	offset := (filter.Page - 1) * filter.Limit
	listQuery := `SELECT r.id, r.ticket_code, r.user_id, u.name, r.category_id, c.name, r.title, r.rt_rw, r.location, r.image_path, r.status, r.is_anonymous, r.created_at, r.updated_at
		FROM reports r
		JOIN users u ON u.id = r.user_id
		JOIN categories c ON c.id = r.category_id` + whereSQL + `
		ORDER BY r.created_at DESC, r.id DESC
		LIMIT ? OFFSET ?`

	listArgs := append(append([]any{}, args...), filter.Limit, offset)
	rows, err := r.db.QueryContext(ctx, listQuery, listArgs...)
	if err != nil {
		return nil, 0, fmt.Errorf("list reports: %w", err)
	}
	defer func() {
		_ = rows.Close()
	}()

	items := make([]model.ReportListItem, 0)
	for rows.Next() {
		var item model.ReportListItem
		if err := rows.Scan(
			&item.ID,
			&item.TicketCode,
			&item.UserID,
			&item.ReporterName,
			&item.CategoryID,
			&item.CategoryName,
			&item.Title,
			&item.RTRW,
			&item.Location,
			&item.ImagePath,
			&item.Status,
			&item.IsAnonymous,
			&item.CreatedAt,
			&item.UpdatedAt,
		); err != nil {
			return nil, 0, fmt.Errorf("scan report list item: %w", err)
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, fmt.Errorf("iterate report list: %w", err)
	}

	return items, totalItems, nil
}

func (r *ReportRepository) ListForExport(ctx context.Context, filter model.ReportFilter) ([]model.ReportExportRow, error) {
	whereSQL, args := buildReportFilterQuery(filter)
	query := `SELECT r.ticket_code, r.created_at, u.name, u.email, u.phone, c.name, r.title, r.rt_rw, r.location, r.status, r.is_anonymous, r.updated_at
		FROM reports r
		JOIN users u ON u.id = r.user_id
		JOIN categories c ON c.id = r.category_id` + whereSQL + `
		ORDER BY r.created_at DESC, r.id DESC`

	rows, err := r.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("list reports for export: %w", err)
	}
	defer func() {
		_ = rows.Close()
	}()

	result := make([]model.ReportExportRow, 0)
	for rows.Next() {
		var row model.ReportExportRow
		if err := rows.Scan(
			&row.TicketCode,
			&row.CreatedAt,
			&row.ReporterName,
			&row.ReporterEmail,
			&row.ReporterPhone,
			&row.CategoryName,
			&row.Title,
			&row.RTRW,
			&row.Location,
			&row.Status,
			&row.IsAnonymous,
			&row.UpdatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan export row: %w", err)
		}
		result = append(result, row)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate export rows: %w", err)
	}

	return result, nil
}

func (r *ReportRepository) GetPublicStats(ctx context.Context) (*model.PublicStatsResponse, error) {
	var total, pending, verified, inProgress, completed, rejected int
	err := r.db.QueryRowContext(
		ctx,
		`SELECT
			COUNT(*),
			COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0)
		 FROM reports`,
		model.ReportStatusPending,
		model.ReportStatusVerified,
		model.ReportStatusInProgress,
		model.ReportStatusCompleted,
		model.ReportStatusRejected,
	).Scan(&total, &pending, &verified, &inProgress, &completed, &rejected)
	if err != nil {
		return nil, fmt.Errorf("query public stats: %w", err)
	}

	return &model.PublicStatsResponse{
		Total:      total,
		InProgress: pending + verified + inProgress,
		Completed:  completed,
		Rejected:   rejected,
		ByStatus: map[string]int{
			model.ReportStatusPending:    pending,
			model.ReportStatusVerified:   verified,
			model.ReportStatusInProgress: inProgress,
			model.ReportStatusCompleted:  completed,
			model.ReportStatusRejected:   rejected,
		},
	}, nil
}

func (r *ReportRepository) GetAdminDashboard(ctx context.Context) (*model.AdminDashboardResponse, error) {
	var dash model.AdminDashboardResponse
	err := r.db.QueryRowContext(
		ctx,
		`SELECT
			COALESCE(SUM(CASE WHEN DATE(created_at) = DATE('now') THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status = ? AND strftime('%Y-%m', updated_at) = strftime('%Y-%m', 'now') THEN 1 ELSE 0 END), 0)
		 FROM reports`,
		model.ReportStatusPending,
		model.ReportStatusVerified,
		model.ReportStatusInProgress,
		model.ReportStatusCompleted,
	).Scan(
		&dash.TodayCount,
		&dash.WaitingCount,
		&dash.VerifiedCount,
		&dash.InProgressCount,
		&dash.CompletedThisMonthCount,
	)
	if err != nil {
		return nil, fmt.Errorf("query admin dashboard kpis: %w", err)
	}

	rows, err := r.db.QueryContext(
		ctx,
		`SELECT c.id, c.name, c.slug, COUNT(r.id) AS total
		 FROM categories c
		 LEFT JOIN reports r ON r.category_id = c.id
		 GROUP BY c.id, c.name, c.slug
		 ORDER BY total DESC, c.id ASC`,
	)
	if err != nil {
		return nil, fmt.Errorf("query category distribution: %w", err)
	}
	defer func() {
		_ = rows.Close()
	}()

	dist := make([]model.CategoryDistributionItem, 0)
	for rows.Next() {
		var item model.CategoryDistributionItem
		if err := rows.Scan(&item.CategoryID, &item.CategoryName, &item.Slug, &item.Total); err != nil {
			return nil, fmt.Errorf("scan category distribution: %w", err)
		}
		dist = append(dist, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate category distribution: %w", err)
	}

	dash.CategoryDistribution = dist
	return &dash, nil
}

func buildReportFilterQuery(filter model.ReportFilter) (string, []any) {
	clauses := make([]string, 0, 6)
	args := make([]any, 0, 8)

	if filter.UserID != nil {
		clauses = append(clauses, "r.user_id = ?")
		args = append(args, *filter.UserID)
	}
	if filter.Status != "" {
		clauses = append(clauses, "r.status = ?")
		args = append(args, filter.Status)
	}
	if filter.CategoryID != nil {
		clauses = append(clauses, "r.category_id = ?")
		args = append(args, *filter.CategoryID)
	}
	if filter.StartDate != "" {
		clauses = append(clauses, "DATE(r.created_at) >= ?")
		args = append(args, filter.StartDate)
	}
	if filter.EndDate != "" {
		clauses = append(clauses, "DATE(r.created_at) <= ?")
		args = append(args, filter.EndDate)
	}
	if filter.Search != "" {
		escaped := escapeLikePattern(filter.Search)
		pattern := "%" + escaped + "%"
		clauses = append(clauses, `(r.ticket_code LIKE ? ESCAPE '\' OR r.title LIKE ? ESCAPE '\' OR r.rt_rw LIKE ? ESCAPE '\')`)
		args = append(args, pattern, pattern, pattern)
	}

	if len(clauses) == 0 {
		return "", args
	}
	return " WHERE " + strings.Join(clauses, " AND "), args
}

func escapeLikePattern(input string) string {
	replacer := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return replacer.Replace(input)
}
