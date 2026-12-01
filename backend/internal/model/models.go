package model

import "time"

type User struct {
	ID           int64     `json:"id"`
	Name         string    `json:"name"`
	Email        string    `json:"email"`
	Phone        string    `json:"phone"`
	PasswordHash string    `json:"-"`
	Role         string    `json:"role"`
	CreatedAt    time.Time `json:"created_at"`
}

type Category struct {
	ID       int64  `json:"id"`
	Name     string `json:"name"`
	Slug     string `json:"slug"`
	IsActive bool   `json:"is_active"`
}

type Report struct {
	ID          int64     `json:"id"`
	TicketCode  string    `json:"ticket_code"`
	UserID      int64     `json:"user_id"`
	CategoryID  int64     `json:"category_id"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	RTRW        string    `json:"rt_rw"`
	Location    string    `json:"location"`
	ImagePath   string    `json:"image_path"`
	Status      string    `json:"status"`
	IsAnonymous bool      `json:"is_anonymous"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type ReportResponse struct {
	ID             int64     `json:"id"`
	ReportID       int64     `json:"report_id"`
	UserID         int64     `json:"user_id"`
	Message        string    `json:"message"`
	AttachmentPath *string   `json:"attachment_path"`
	CreatedAt      time.Time `json:"created_at"`
}

type ReportStatusLog struct {
	ID        int64     `json:"id"`
	ReportID  int64     `json:"report_id"`
	ChangedBy int64     `json:"changed_by"`
	OldStatus string    `json:"old_status"`
	NewStatus string    `json:"new_status"`
	Note      string    `json:"note"`
	CreatedAt time.Time `json:"created_at"`
}
