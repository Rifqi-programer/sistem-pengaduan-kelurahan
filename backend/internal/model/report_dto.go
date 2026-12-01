package model

import "time"

const (
	ReportStatusPending    = "Menunggu"
	ReportStatusVerified   = "Diverifikasi"
	ReportStatusInProgress = "Diproses"
	ReportStatusCompleted  = "Selesai"
	ReportStatusRejected   = "Ditolak"
)

type PublicStatsResponse struct {
	Total      int            `json:"total"`
	InProgress int            `json:"in_progress"`
	Completed  int            `json:"completed"`
	Rejected   int            `json:"rejected"`
	ByStatus   map[string]int `json:"by_status"`
}

type PublicReportResponseItem struct {
	ID             int64     `json:"id"`
	Message        string    `json:"message"`
	AttachmentPath *string   `json:"attachment_path"`
	SenderName     string    `json:"sender_name"`
	SenderRole     string    `json:"sender_role"`
	CreatedAt      time.Time `json:"created_at"`
}

type PublicStatusLogItem struct {
	ID            int64     `json:"id"`
	OldStatus     string    `json:"old_status"`
	NewStatus     string    `json:"new_status"`
	Note          string    `json:"note"`
	ChangedByName string    `json:"changed_by_name"`
	CreatedAt     time.Time `json:"created_at"`
}

type PublicTrackResponse struct {
	TicketCode   string                     `json:"ticket_code"`
	Title        string                     `json:"title"`
	Description  string                     `json:"description"`
	RTRW         string                     `json:"rt_rw"`
	Location     string                     `json:"location"`
	ImagePath    string                     `json:"image_path"`
	Status       string                     `json:"status"`
	IsAnonymous  bool                       `json:"is_anonymous"`
	ReporterName string                     `json:"reporter_name"`
	CategoryName string                     `json:"category_name"`
	CategorySlug string                     `json:"category_slug"`
	CreatedAt    time.Time                  `json:"created_at"`
	UpdatedAt    time.Time                  `json:"updated_at"`
	Responses    []PublicReportResponseItem `json:"responses"`
	StatusLogs   []PublicStatusLogItem      `json:"status_logs"`
}

type ReportListItem struct {
	ID           int64     `json:"id"`
	TicketCode   string    `json:"ticket_code"`
	UserID       int64     `json:"user_id"`
	ReporterName string    `json:"reporter_name"`
	CategoryID   int64     `json:"category_id"`
	CategoryName string    `json:"category_name"`
	Title        string    `json:"title"`
	RTRW         string    `json:"rt_rw"`
	Location     string    `json:"location"`
	ImagePath    string    `json:"image_path"`
	Status       string    `json:"status"`
	IsAnonymous  bool      `json:"is_anonymous"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

type ReportResponseItem struct {
	ID             int64     `json:"id"`
	ReportID       int64     `json:"report_id"`
	UserID         int64     `json:"user_id"`
	SenderName     string    `json:"sender_name"`
	SenderRole     string    `json:"sender_role"`
	Message        string    `json:"message"`
	AttachmentPath *string   `json:"attachment_path"`
	CreatedAt      time.Time `json:"created_at"`
}

type StatusLogItem struct {
	ID            int64     `json:"id"`
	ReportID      int64     `json:"report_id"`
	ChangedBy     int64     `json:"changed_by"`
	ChangedByName string    `json:"changed_by_name"`
	OldStatus     string    `json:"old_status"`
	NewStatus     string    `json:"new_status"`
	Note          string    `json:"note"`
	CreatedAt     time.Time `json:"created_at"`
}

type ReportDetailResponse struct {
	ID            int64                `json:"id"`
	TicketCode    string               `json:"ticket_code"`
	UserID        int64                `json:"user_id"`
	ReporterName  string               `json:"reporter_name"`
	ReporterEmail string               `json:"reporter_email"`
	ReporterPhone string               `json:"reporter_phone"`
	CategoryID    int64                `json:"category_id"`
	CategoryName  string               `json:"category_name"`
	CategorySlug  string               `json:"category_slug"`
	Title         string               `json:"title"`
	Description   string               `json:"description"`
	RTRW          string               `json:"rt_rw"`
	Location      string               `json:"location"`
	ImagePath     string               `json:"image_path"`
	Status        string               `json:"status"`
	IsAnonymous   bool                 `json:"is_anonymous"`
	CreatedAt     time.Time            `json:"created_at"`
	UpdatedAt     time.Time            `json:"updated_at"`
	Responses     []ReportResponseItem `json:"responses"`
	StatusLogs    []StatusLogItem      `json:"status_logs"`
}

type PaginationMeta struct {
	Page       int `json:"page"`
	Limit      int `json:"limit"`
	TotalItems int `json:"total_items"`
	TotalPages int `json:"total_pages"`
}

type PaginatedReportsResponse struct {
	Items []ReportListItem `json:"items"`
	Meta  PaginationMeta   `json:"meta"`
}

type CategoryDistributionItem struct {
	CategoryID   int64  `json:"category_id"`
	CategoryName string `json:"category_name"`
	Slug         string `json:"slug"`
	Total        int    `json:"total"`
}

type AdminDashboardResponse struct {
	TodayCount              int                        `json:"today_count"`
	WaitingCount            int                        `json:"waiting_count"`
	VerifiedCount           int                        `json:"verified_count"`
	InProgressCount         int                        `json:"in_progress_count"`
	CompletedThisMonthCount int                        `json:"completed_this_month_count"`
	CategoryDistribution    []CategoryDistributionItem `json:"category_distribution"`
}

type UpdateReportStatusRequest struct {
	Status string `json:"status"`
	Note   string `json:"note"`
}

type ReportFilter struct {
	UserID     *int64
	Search     string
	Status     string
	CategoryID *int64
	StartDate  string
	EndDate    string
	Page       int
	Limit      int
}

type ReportExportRow struct {
	TicketCode    string
	CreatedAt     time.Time
	ReporterName  string
	ReporterEmail string
	ReporterPhone string
	CategoryName  string
	Title         string
	RTRW          string
	Location      string
	Status        string
	IsAnonymous   bool
	UpdatedAt     time.Time
}
