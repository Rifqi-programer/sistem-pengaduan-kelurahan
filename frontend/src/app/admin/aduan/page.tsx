"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  EyeOff,
  Inbox,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  downloadAdminReportsExport,
  getAdminCategories,
  getAdminReports,
} from "@/lib/admin";
import { ApiError } from "@/lib/api";
import { formatDateTimeID, formatNumberID } from "@/lib/format";
import { SessionLoader } from "@/components/auth/session-loader";
import { StatusBadge } from "@/components/ui/status-badge";
import type { Category, PaginatedReports, ReportStatus } from "@/types/report";

const STATUS_OPTIONS: Array<{ label: string; value: "" | ReportStatus }> = [
  { label: "Semua Status", value: "" },
  { label: "Menunggu", value: "Menunggu" },
  { label: "Diverifikasi", value: "Diverifikasi" },
  { label: "Diproses", value: "Diproses" },
  { label: "Selesai", value: "Selesai" },
  { label: "Ditolak", value: "Ditolak" },
];

const VALID_STATUS_SET = new Set<string>([
  "Menunggu",
  "Diverifikasi",
  "Diproses",
  "Selesai",
  "Ditolak",
]);

const PAGE_LIMIT = 10;

function parseInitialStatus(raw: string | null): "" | ReportStatus {
  if (raw && VALID_STATUS_SET.has(raw)) {
    return raw as ReportStatus;
  }
  return "";
}

function AdminReportsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialStatus = parseInitialStatus(searchParams.get("status"));

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | ReportStatus>(
    initialStatus
  );
  const [categoryId, setCategoryId] = useState<"" | number>("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [categories, setCategories] = useState<Category[]>([]);
  const [data, setData] = useState<PaginatedReports | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getAdminCategories()
      .then((list) => {
        if (active) {
          setCategories(list);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== appliedSearch) {
        setIsLoading(true);
        setErrorMessage(null);
        setAppliedSearch(searchInput.trim());
        setPage(1);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
    };
  }, [searchInput, appliedSearch]);

  useEffect(() => {
    let active = true;

    getAdminReports({
      page,
      limit: PAGE_LIMIT,
      search: appliedSearch || undefined,
      status: statusFilter || undefined,
      category_id: categoryId || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    })
      .then((result) => {
        if (active) {
          setData(result);
          setErrorMessage(null);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat daftar laporan."
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [page, appliedSearch, statusFilter, categoryId, startDate, endDate, reloadKey]);

  function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed === appliedSearch && page === 1) {
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    setAppliedSearch(trimmed);
    setPage(1);
  }

  function syncStatusInUrl(nextStatus: "" | ReportStatus) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextStatus) {
      params.set("status", nextStatus);
    } else {
      params.delete("status");
    }
    const queryStr = params.toString();
    router.replace(queryStr ? `${pathname}?${queryStr}` : pathname, {
      scroll: false,
    });
  }

  function handleStatusChange(nextStatus: "" | ReportStatus) {
    setIsLoading(true);
    setErrorMessage(null);
    setStatusFilter(nextStatus);
    setPage(1);
    syncStatusInUrl(nextStatus);
  }

  function handleCategoryChange(raw: string) {
    const parsed = raw ? Number(raw) : "";
    setIsLoading(true);
    setErrorMessage(null);
    setCategoryId(parsed);
    setPage(1);
  }

  function handleStartDateChange(value: string) {
    setIsLoading(true);
    setErrorMessage(null);
    setStartDate(value);
    setPage(1);
  }

  function handleEndDateChange(value: string) {
    setIsLoading(true);
    setErrorMessage(null);
    setEndDate(value);
    setPage(1);
  }

  function handleResetFilters() {
    setIsLoading(true);
    setErrorMessage(null);
    setExportError(null);
    setSearchInput("");
    setAppliedSearch("");
    setStatusFilter("");
    setCategoryId("");
    setStartDate("");
    setEndDate("");
    setPage(1);
    syncStatusInUrl("");
  }

  function handleRetry() {
    setIsLoading(true);
    setErrorMessage(null);
    setReloadKey((prev) => prev + 1);
  }

  async function handleExportExcel() {
    setIsExporting(true);
    setExportError(null);
    try {
      await downloadAdminReportsExport(
        {
          status: statusFilter || undefined,
          category_id: categoryId || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        },
        "xlsx"
      );
    } catch (err) {
      setExportError(
        err instanceof ApiError
          ? err.message
          : "Gagal mengunduh rekap Excel."
      );
    } finally {
      setIsExporting(false);
    }
  }

  const items = data?.items ?? [];
  const meta = data?.meta;
  const startIndex = meta && meta.total_items > 0 ? (meta.page - 1) * meta.limit + 1 : 0;
  const endIndex = meta ? Math.min(meta.page * meta.limit, meta.total_items) : 0;
  const hasActiveFilter = Boolean(
    appliedSearch || statusFilter || categoryId || startDate || endDate
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Manajemen Aduan
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Cari, filter, verifikasi status, dan unduh rekap pengaduan warga.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportExcel}
          disabled={isExporting}
          className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isExporting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span>
            {isExporting ? "Mengunduh..." : "Unduh Rekap Excel (.xlsx)"}
          </span>
        </button>
      </div>

      {exportError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{exportError}</span>
        </div>
      )}

      <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5">
        <form onSubmit={handleSearchSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="sm:col-span-2 lg:col-span-6">
              <label
                htmlFor="admin-search"
                className="mb-1 block text-xs font-medium text-[#475569]"
              >
                Cari Tiket, Judul, atau RT/RW
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    id="admin-search"
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="ADU-2026, jalan, atau RT 03"
                    className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A]"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
                >
                  Cari
                </button>
              </div>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="filter-status"
                className="mb-1 block text-xs font-medium text-[#475569]"
              >
                Status
              </label>
              <select
                id="filter-status"
                value={statusFilter}
                onChange={(e) =>
                  handleStatusChange(e.target.value as "" | ReportStatus)
                }
                className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A]"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="filter-category"
                className="mb-1 block text-xs font-medium text-[#475569]"
              >
                Kategori
              </label>
              <select
                id="filter-category"
                value={categoryId === "" ? "" : String(categoryId)}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A]"
              >
                <option value="">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>
                    {cat.is_active ? cat.name : `${cat.name} (Nonaktif)`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 items-end gap-3 border-t border-[#E2E8F0] pt-3 sm:grid-cols-3 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <label
                htmlFor="filter-start-date"
                className="mb-1 block text-xs font-medium text-[#475569]"
              >
                Dari Tanggal
              </label>
              <input
                id="filter-start-date"
                type="date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 font-mono text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A]"
              />
            </div>

            <div className="lg:col-span-4">
              <label
                htmlFor="filter-end-date"
                className="mb-1 block text-xs font-medium text-[#475569]"
              >
                Sampai Tanggal
              </label>
              <input
                id="filter-end-date"
                type="date"
                value={endDate}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 font-mono text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A]"
              />
            </div>

            <div className="lg:col-span-4">
              <button
                type="button"
                onClick={handleResetFilters}
                disabled={!hasActiveFilter}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4 text-[#475569]" />
                <span>Reset Filter</span>
              </button>
            </div>
          </div>
        </form>
      </section>

      {isLoading ? (
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="space-y-3">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-12 w-full animate-pulse rounded bg-[#F1F5F9]"
              />
            ))}
          </div>
        </div>
      ) : errorMessage ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 text-sm text-[#DC2626]">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#FECACA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Muat Ulang</span>
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-6 py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
            <Inbox className="h-5 w-5 text-[#1E3A8A]" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[#0F172A]">
            Tidak ada laporan ditemukan
          </h2>
          <p className="mt-1 max-w-md text-sm text-[#475569]">
            {hasActiveFilter
              ? "Tidak ada aduan yang sesuai dengan filter pencarian saat ini."
              : "Belum ada pengaduan masyarakat yang masuk ke sistem."}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-5 inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569]">
                <tr>
                  <th className="px-4 py-3.5">Kode Tiket</th>
                  <th className="px-4 py-3.5">Judul & Wilayah</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Pelapor</th>
                  <th className="px-4 py-3.5">Tanggal</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-[#1E3A8A]">
                      {item.ticket_code}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="max-w-xs truncate font-semibold text-[#0F172A]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#475569]">
                        {item.rt_rw} — {item.location}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[#475569]">
                      {item.category_name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-[#0F172A]">
                          {item.reporter_name}
                        </span>
                        {item.is_anonymous && (
                          <span className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[11px] font-medium text-[#475569]">
                            <EyeOff className="h-3 w-3" />
                            <span>Anonim</span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-[#475569]">
                      {formatDateTimeID(item.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <Link
                        href={`/admin/aduan/${item.id}`}
                        className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-[#EFF6FF]"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <p className="font-mono text-xs text-[#475569]">
                Menampilkan {formatNumberID(startIndex)}–{formatNumberID(endIndex)} dari{" "}
                {formatNumberID(meta.total_items)} aduan (Halaman {meta.page} dari{" "}
                {Math.max(meta.total_pages, 1)})
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => {
                    setIsLoading(true);
                    setPage(meta.page - 1);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={meta.page >= meta.total_pages}
                  onClick={() => {
                    setIsLoading(true);
                    setPage(meta.page + 1);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminReportsPage() {
  return (
    <Suspense fallback={<SessionLoader label="Memuat manajemen aduan..." />}>
      <AdminReportsContent />
    </Suspense>
  );
}
