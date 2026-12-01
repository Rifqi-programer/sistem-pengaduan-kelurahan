import { apiFetch } from "@/lib/api";
import type {
  PaginatedReports,
  ReportDetail,
  ReportDetailResponseItem,
} from "@/types/report";

export const MAX_IMAGE_SIZE_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return "Format foto harus berupa JPG, PNG, atau WebP.";
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return "Ukuran foto maksimal 3 MB.";
  }
  if (file.size === 0) {
    return "File foto tidak boleh kosong.";
  }
  return null;
}

export interface GetMyReportsParams {
  status?: string;
  page?: number;
  limit?: number;
}

export async function getMyReports(
  params: GetMyReportsParams = {}
): Promise<PaginatedReports> {
  const query = new URLSearchParams();
  if (params.status) {
    query.set("status", params.status);
  }
  if (params.page) {
    query.set("page", String(params.page));
  }
  if (params.limit) {
    query.set("limit", String(params.limit));
  }

  const suffix = query.toString() ? `?${query.toString()}` : "";
  const res = await apiFetch<PaginatedReports>(`/api/reports/my${suffix}`, {
    method: "GET",
  });
  if (!res.data) {
    throw new Error("Daftar aduan tidak tersedia.");
  }
  return res.data;
}

export async function getReportDetail(id: number): Promise<ReportDetail> {
  const res = await apiFetch<ReportDetail>(`/api/reports/${id}`, {
    method: "GET",
  });
  if (!res.data) {
    throw new Error("Detail aduan tidak tersedia.");
  }
  return res.data;
}

export async function createReport(formData: FormData): Promise<ReportDetail> {
  const res = await apiFetch<ReportDetail>("/api/reports", {
    method: "POST",
    body: formData,
  });
  if (!res.data) {
    throw new Error("Data aduan baru tidak ditemukan pada respons server.");
  }
  return res.data;
}

export async function updateReport(
  id: number,
  formData: FormData
): Promise<ReportDetail> {
  const res = await apiFetch<ReportDetail>(`/api/reports/${id}`, {
    method: "PUT",
    body: formData,
  });
  if (!res.data) {
    throw new Error("Data pembaruan aduan tidak ditemukan pada respons server.");
  }
  return res.data;
}

export async function deleteReport(id: number): Promise<void> {
  await apiFetch(`/api/reports/${id}`, {
    method: "DELETE",
  });
}

export async function sendReportResponse(
  id: number,
  formData: FormData
): Promise<ReportDetailResponseItem> {
  const res = await apiFetch<ReportDetailResponseItem>(
    `/api/reports/${id}/responses`,
    {
      method: "POST",
      body: formData,
    }
  );
  if (!res.data) {
    throw new Error("Data tanggapan tidak ditemukan pada respons server.");
  }
  return res.data;
}
