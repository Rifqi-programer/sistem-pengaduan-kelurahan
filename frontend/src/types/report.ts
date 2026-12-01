export type ReportStatus =
  | "Menunggu"
  | "Diverifikasi"
  | "Diproses"
  | "Selesai"
  | "Ditolak";

export interface Category {
  id: number;
  name: string;
  slug: string;
  is_active: boolean;
}

export interface PublicStats {
  total: number;
  in_progress: number;
  completed: number;
  rejected: number;
  by_status: Record<string, number>;
}

export interface ReportResponseItem {
  id: number;
  message: string;
  attachment_path: string | null;
  sender_name: string;
  sender_role: "user" | "admin";
  created_at: string;
}

export interface StatusLogItem {
  id: number;
  old_status: string;
  new_status: ReportStatus;
  note: string;
  changed_by_name: string;
  created_at: string;
}

export interface TrackedReport {
  ticket_code: string;
  title: string;
  description: string;
  rt_rw: string;
  location: string;
  image_path: string;
  status: ReportStatus;
  is_anonymous: boolean;
  reporter_name: string;
  category_name: string;
  category_slug: string;
  created_at: string;
  updated_at: string;
  responses: ReportResponseItem[];
  status_logs: StatusLogItem[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
}

export interface ReportListItem {
  id: number;
  ticket_code: string;
  user_id: number;
  reporter_name: string;
  category_id: number;
  category_name: string;
  title: string;
  rt_rw: string;
  location: string;
  image_path: string;
  status: ReportStatus;
  is_anonymous: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaginatedReports {
  items: ReportListItem[];
  meta: PaginationMeta;
}

export interface ReportDetailResponseItem extends ReportResponseItem {
  report_id: number;
  user_id: number;
}

export interface ReportDetailStatusLogItem extends StatusLogItem {
  report_id: number;
  changed_by: number;
}

export interface ReportDetail {
  id: number;
  ticket_code: string;
  user_id: number;
  reporter_name: string;
  reporter_email: string;
  reporter_phone: string;
  category_id: number;
  category_name: string;
  category_slug: string;
  title: string;
  description: string;
  rt_rw: string;
  location: string;
  image_path: string;
  status: ReportStatus;
  is_anonymous: boolean;
  created_at: string;
  updated_at: string;
  responses: ReportDetailResponseItem[];
  status_logs: ReportDetailStatusLogItem[];
}
