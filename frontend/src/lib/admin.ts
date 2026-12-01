import { API_BASE_URL, ApiError, apiFetch } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type {
  AdminDashboardData,
  AdminReportFilters,
  CategoryPayload,
  UpdateStatusPayload,
} from "@/types/admin";
import type {
  Category,
  PaginatedReports,
  ReportDetailStatusLogItem,
} from "@/types/report";

function buildAdminReportQuery(filters: AdminReportFilters): string {
  const query = new URLSearchParams();
  if (filters.page) {
    query.set("page", String(filters.page));
  }
  if (filters.limit) {
    query.set("limit", String(filters.limit));
  }
  if (filters.search?.trim()) {
    query.set("search", filters.search.trim());
  }
  if (filters.status) {
    query.set("status", filters.status);
  }
  if (filters.category_id) {
    query.set("category_id", String(filters.category_id));
  }
  if (filters.start_date) {
    query.set("start_date", filters.start_date);
  }
  if (filters.end_date) {
    query.set("end_date", filters.end_date);
  }
  const str = query.toString();
  return str ? `?${str}` : "";
}

export async function getAdminDashboard(): Promise<AdminDashboardData> {
  const res = await apiFetch<AdminDashboardData>("/api/admin/dashboard", {
    method: "GET",
  });
  if (!res.data) {
    throw new Error("Data dashboard admin tidak tersedia.");
  }
  return res.data;
}

export async function getAdminReports(
  filters: AdminReportFilters = {}
): Promise<PaginatedReports> {
  const suffix = buildAdminReportQuery(filters);
  const res = await apiFetch<PaginatedReports>(`/api/admin/reports${suffix}`, {
    method: "GET",
  });
  if (!res.data) {
    throw new Error("Daftar laporan admin tidak tersedia.");
  }
  return res.data;
}

export async function updateAdminReportStatus(
  id: number,
  payload: UpdateStatusPayload
): Promise<ReportDetailStatusLogItem> {
  const res = await apiFetch<ReportDetailStatusLogItem>(
    `/api/admin/reports/${id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
  if (!res.data) {
    throw new Error("Data log pembaruan status tidak tersedia.");
  }
  return res.data;
}

export async function downloadAdminReportsExport(
  filters: AdminReportFilters = {},
  format: "xlsx" | "csv" = "xlsx"
): Promise<void> {
  const baseQuery = buildAdminReportQuery({
    status: filters.status,
    category_id: filters.category_id,
    start_date: filters.start_date,
    end_date: filters.end_date,
  });
  const separator = baseQuery ? "&" : "?";
  const url = `${API_BASE_URL}/api/admin/reports/export${baseQuery}${separator}format=${format}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      0,
      "Tidak dapat terhubung ke server untuk mengunduh rekap laporan."
    );
  }

  if (!response.ok) {
    let message = "Gagal mengunduh rekap laporan.";
    try {
      const errJson = (await response.json()) as ApiResponse;
      if (errJson?.message) {
        message = errJson.message;
      }
    } catch {
      message = "Gagal mengunduh rekap laporan.";
    }
    throw new ApiError(response.status, message);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download =
    format === "xlsx" ? "rekap-pengaduan.xlsx" : "rekap-pengaduan.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

export async function getAdminCategories(): Promise<Category[]> {
  const res = await apiFetch<Category[]>("/api/admin/categories", {
    method: "GET",
  });
  return res.data ?? [];
}

export async function createAdminCategory(
  payload: CategoryPayload
): Promise<Category> {
  const res = await apiFetch<Category>("/api/admin/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!res.data) {
    throw new Error("Data kategori baru tidak tersedia.");
  }
  return res.data;
}

export async function updateAdminCategory(
  id: number,
  payload: CategoryPayload
): Promise<Category> {
  const res = await apiFetch<Category>(`/api/admin/categories/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  if (!res.data) {
    throw new Error("Data pembaruan kategori tidak tersedia.");
  }
  return res.data;
}

export async function toggleAdminCategoryStatus(
  id: number,
  isActive: boolean
): Promise<Category> {
  const res = await apiFetch<Category>(`/api/admin/categories/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ is_active: isActive }),
  });
  if (!res.data) {
    throw new Error("Data status kategori tidak tersedia.");
  }
  return res.data;
}
