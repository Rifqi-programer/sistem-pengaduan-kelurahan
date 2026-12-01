"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  FilePlus2,
  Inbox,
  MapPin,
  RefreshCw,
  Tag,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import { formatDateTimeID, getUploadImageUrl } from "@/lib/format";
import { getMyReports } from "@/lib/reports";
import { SafeImage } from "@/components/ui/safe-image";
import { StatusBadge } from "@/components/ui/status-badge";
import type { PaginatedReports, ReportStatus } from "@/types/report";

const STATUS_FILTERS: Array<{ label: string; value: "" | ReportStatus }> = [
  { label: "Semua", value: "" },
  { label: "Menunggu", value: "Menunggu" },
  { label: "Diverifikasi", value: "Diverifikasi" },
  { label: "Diproses", value: "Diproses" },
  { label: "Selesai", value: "Selesai" },
  { label: "Ditolak", value: "Ditolak" },
];

const PAGE_LIMIT = 10;

export default function MyReportsPage() {
  const [statusFilter, setStatusFilter] = useState<"" | ReportStatus>("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [data, setData] = useState<PaginatedReports | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getMyReports({
      status: statusFilter || undefined,
      page,
      limit: PAGE_LIMIT,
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
              : "Gagal memuat daftar aduan Anda."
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
  }, [statusFilter, page, reloadKey]);

  function handleSelectStatus(nextStatus: "" | ReportStatus) {
    if (nextStatus === statusFilter && page === 1) {
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    setStatusFilter(nextStatus);
    setPage(1);
  }

  function handleChangePage(nextPage: number) {
    setIsLoading(true);
    setErrorMessage(null);
    setPage(nextPage);
  }

  function handleRetry() {
    setIsLoading(true);
    setErrorMessage(null);
    setReloadKey((prev) => prev + 1);
  }

  const items = data?.items ?? [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Aduan Saya
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Pantau status penanganan dan tanggapan petugas kelurahan untuk
            laporan Anda.
          </p>
        </div>

        <Link
          href="/aduan/buat"
          className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF]"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>Buat Laporan Baru</span>
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-4">
        {STATUS_FILTERS.map((filter) => {
          const isActive = statusFilter === filter.value;
          return (
            <button
              key={filter.label}
              type="button"
              onClick={() => handleSelectStatus(filter.value)}
              className={`rounded-md border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                isActive
                  ? "border-[#1E3A8A] bg-[#1E3A8A] text-[#FFFFFF]"
                  : "border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5"
            >
              <div className="flex items-center gap-3">
                <div className="h-6 w-32 animate-pulse rounded bg-[#E2E8F0]" />
                <div className="h-6 w-24 animate-pulse rounded bg-[#E2E8F0]" />
              </div>
              <div className="mt-4 h-5 w-3/4 animate-pulse rounded bg-[#E2E8F0]" />
              <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-[#F1F5F9]" />
            </div>
          ))}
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
            {statusFilter
              ? `Tidak ada aduan dengan status ${statusFilter}`
              : "Belum ada pengaduan"}
          </h2>
          <p className="mt-1 max-w-md text-sm text-[#475569]">
            {statusFilter
              ? "Coba pilih filter status lain atau tampilkan seluruh aduan Anda."
              : "Anda belum pernah mengirim pengaduan. Sampaikan keluhan pertama Anda untuk ditindaklanjuti pihak kelurahan."}
          </p>
          <div className="mt-5">
            {statusFilter ? (
              <button
                type="button"
                onClick={() => handleSelectStatus("")}
                className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                Tampilkan Semua Aduan
              </button>
            ) : (
              <Link
                href="/aduan/buat"
                className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#1E40AF]"
              >
                <FilePlus2 className="h-4 w-4" />
                <span>Buat Laporan Pertama</span>
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((report) => (
            <article
              key={report.id}
              className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5"
            >
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="w-full shrink-0 sm:w-44">
                  <SafeImage
                    src={getUploadImageUrl(report.image_path)}
                    alt={`Foto bukti ${report.ticket_code}`}
                    imageClassName="h-40 w-full object-cover sm:h-32"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1E3A8A]">
                        {report.ticket_code}
                      </span>
                      <StatusBadge status={report.status} />
                      {report.is_anonymous && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs font-medium text-[#475569]">
                          <EyeOff className="h-3 w-3" />
                          <span>Anonim</span>
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2.5 text-base font-semibold text-[#0F172A] sm:text-lg">
                      <Link
                        href={`/aduan/${report.id}`}
                        className="hover:text-[#1E3A8A] hover:underline"
                      >
                        {report.title}
                      </Link>
                    </h2>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#475569] sm:text-sm">
                      <span className="inline-flex items-center gap-1.5">
                        <Tag className="h-3.5 w-3.5 text-[#1E3A8A]" />
                        <span>{report.category_name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#1E3A8A]" />
                        <span>
                          {report.rt_rw} — {report.location}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#475569]">
                      <Clock className="h-3.5 w-3.5 text-[#475569]" />
                      <span>{formatDateTimeID(report.created_at)}</span>
                    </span>

                    <Link
                      href={`/aduan/${report.id}`}
                      className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-[#EFF6FF]"
                    >
                      Lihat Detail
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {meta && meta.total_pages > 1 && !isLoading && !errorMessage && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3">
          <p className="font-mono text-xs text-[#475569]">
            Halaman {meta.page} dari {meta.total_pages} ({meta.total_items}{" "}
            aduan)
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={meta.page <= 1}
              onClick={() => handleChangePage(meta.page - 1)}
              className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={meta.page >= meta.total_pages}
              onClick={() => handleChangePage(meta.page + 1)}
              className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
