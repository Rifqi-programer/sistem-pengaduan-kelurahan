"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Inbox,
  RefreshCw,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import { formatNumberID } from "@/lib/format";
import { getPublicStats } from "@/lib/public";
import type { PublicStats } from "@/types/report";

export function StatsSection() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    getPublicStats()
      .then((data) => {
        if (active) {
          setStats(data);
          setErrorMessage(null);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof ApiError
              ? err.message
              : "Data statistik sementara tidak dapat dimuat."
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

  const cards = stats
    ? [
        {
          label: "Total Aduan Masuk",
          value: stats.total,
          hint: "Seluruh laporan yang diterima kelurahan",
          icon: Inbox,
        },
        {
          label: "Sedang Diproses",
          value: stats.in_progress,
          hint: "Mencakup status Menunggu, Diverifikasi, & Diproses",
          icon: Clock3,
        },
        {
          label: "Selesai Ditangani",
          value: stats.completed,
          hint: "Laporan yang telah tuntas diselesaikan",
          icon: CheckCircle2,
        },
      ]
    : [];

  return (
    <section
      id="statistik"
      className="scroll-mt-20 border-b border-[#E2E8F0] bg-[#F8FAFC] py-12 sm:py-14"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Statistik Transparansi Kelurahan
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Ringkasan langsung penanganan aduan masyarakat dari database
              layanan.
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6"
              >
                <div className="h-4 w-36 animate-pulse rounded bg-[#E2E8F0]" />
                <div className="mt-4 h-9 w-24 animate-pulse rounded bg-[#E2E8F0]" />
                <div className="mt-3 h-3.5 w-48 animate-pulse rounded bg-[#F1F5F9]" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 text-sm text-[#475569]">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 text-[#DC2626]" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Coba Lagi</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6"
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
        )}
      </div>
    </section>
  );
}
