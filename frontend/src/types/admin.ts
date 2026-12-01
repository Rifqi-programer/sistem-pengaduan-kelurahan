import type { ReportStatus } from "@/types/report";

export interface CategoryDistributionItem {
  category_id: number;
  category_name: string;
  slug: string;
  total: number;
}

export interface AdminDashboardData {
  today_count: number;
  waiting_count: number;
  verified_count: number;
  in_progress_count: number;
  completed_this_month_count: number;
  category_distribution: CategoryDistributionItem[];
}

export interface AdminReportFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: ReportStatus | "";
  category_id?: number | "";
  start_date?: string;
  end_date?: string;
}

export interface UpdateStatusPayload {
  status: ReportStatus;
  note: string;
}

export interface CategoryPayload {
  name: string;
  slug?: string;
  is_active?: boolean;
}
