import { apiFetch } from "@/lib/api";
import type { Category, PublicStats, TrackedReport } from "@/types/report";

export async function getPublicStats(): Promise<PublicStats> {
  const res = await apiFetch<PublicStats>("/api/public/stats", {
    method: "GET",
  });
  if (!res.data) {
    throw new Error("Data statistik tidak tersedia.");
  }
  return res.data;
}

export async function getActiveCategories(): Promise<Category[]> {
  const res = await apiFetch<Category[]>("/api/categories", {
    method: "GET",
  });
  return res.data ?? [];
}

export async function trackReportByCode(
  ticketCode: string
): Promise<TrackedReport> {
  const normalized = ticketCode.trim().toUpperCase();
  const res = await apiFetch<TrackedReport>(
    `/api/public/reports/track/${encodeURIComponent(normalized)}`,
    {
      method: "GET",
    }
  );
  if (!res.data) {
    throw new Error("Data pelacakan tiket tidak tersedia.");
  }
  return res.data;
}
