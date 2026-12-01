"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { getAdminDashboard } from "@/lib/admin";
import { ApiError } from "@/lib/api";
import { formatNumberID } from "@/lib/format";
import type { AdminDashboardData } from "@/types/admin";

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    getAdminDashboard()
      .then((dashboard) => {
        if (active) {
          setData(dashboard);
          setErrorMessage(null);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat ringkasan dashboard."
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
  }, [reloadKey]);

  function handleRetry() {
    setIsLoading(true);
    setErrorMessage(null);
    setReloadKey((prev) => prev + 1);
  }

  const totalCategoryReports = data
    ? data.category_distribution.reduce((sum, item) => sum + item.total, 0)
    : 0;

  const kpiCards = data
    ? [
        {
          label: "Laporan Masuk Hari Ini",
          value: data.today_count,
          hint: "Aduan baru yang masuk hari ini",
          icon: CalendarDays,
        },
        {
          label: "Menunggu Verifikasi",
          value: data.waiting_count,
          hint: "Perlu segera ditinjau petugas",
          icon: Clock3,
        },
        {
          label: "Sedang Diproses",
          value: data.in_progress_count,
          hint: `${formatNumberID(data.verified_count)} aduan berstatus Diverifikasi`,
          icon: Wrench,
        },
        {
          label: "Selesai Bulan Ini",
          value: data.completed_this_month_count,
          hint: "Laporan tuntas pada bulan berjalan",
          icon: CheckCircle2,
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Ringkasan Layanan Kelurahan
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Pantau jumlah aduan masuk, antrean verifikasi, dan distribusi
            laporan per kategori.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/aduan?status=Menunggu"
            className="inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
          >
            <ClipboardCheck className="h-4 w-4 text-[#1E3A8A]" />
            <span>Verifikasi Menunggu</span>
          </Link>
          <Link
            href="/admin/aduan"
            className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF]"
          >
            <span>Kelola Semua Aduan</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5"
              >
                <div className="h-4 w-32 animate-pulse rounded bg-[#E2E8F0]" />
                <div className="mt-4 h-9 w-20 animate-pulse rounded bg-[#E2E8F0]" />
                <div className="mt-3 h-3.5 w-40 animate-pulse rounded bg-[#F1F5F9]" />
              </div>
            ))}
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <div className="h-5 w-56 animate-pulse rounded bg-[#E2E8F0]" />
            <div className="mt-5 space-y-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-8 w-full animate-pulse rounded bg-[#F1F5F9]"
                />
              ))}
            </div>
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
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#475569]">
                      {card.label}
                    </span>
                    <Icon className="h-4 w-4 text-[#1E3A8A]" />
                  </div>
                  <p className="mt-3 font-mono text-3xl font-bold tracking-tight text-[#0F172A]">
                    {formatNumberID(card.value)}
                  </p>
                  <p className="mt-2 text-xs text-[#475569]">{card.hint}</p>
                </div>
              );
            })}
          </div>

          <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Distribusi Laporan per Kategori
                </h2>
                <p className="mt-0.5 text-xs text-[#475569]">
                  Proporsi jumlah laporan berdasarkan seluruh kategori layanan.
                </p>
              </div>
              <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-xs font-semibold text-[#0F172A]">
                Total: {formatNumberID(totalCategoryReports)}
              </span>
            </div>

            {!data || data.category_distribution.length === 0 ? (
              <p className="mt-5 text-sm text-[#475569]">
                Belum ada data distribusi kategori yang tersedia.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {data.category_distribution.map((item) => {
                  const exactPct =
                    totalCategoryReports > 0
                      ? (item.total / totalCategoryReports) * 100
                      : 0;
                  const sharePct = Math.round(exactPct);
                  const barWidth =
                    exactPct > 0 ? Math.min(100, Math.max(exactPct, 2)) : 0;

                  return (
                    <div key={item.category_id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium text-[#0F172A]">
                          {item.category_name}
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#475569]">
                          {formatNumberID(item.total)} ({sharePct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div
                          style={{ width: `${barWidth}%` }}
                          className="h-full rounded-full bg-[#1E3A8A] transition-all"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
