"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Lock } from "lucide-react";
import { ApiError } from "@/lib/api";
import { getReportDetail, updateReport } from "@/lib/reports";
import { ReportForm } from "@/components/user/report-form";
import type { ReportDetail } from "@/types/report";

export default function EditReportPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const reportId = Number(params.id);
  const isValidId = Number.isInteger(reportId) && reportId > 0;

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [isLoading, setIsLoading] = useState(isValidId);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isValidId) {
      return;
    }

    let active = true;

    getReportDetail(reportId)
      .then((detail) => {
        if (active) {
          setReport(detail);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (active) {
          if (err instanceof ApiError) {
            if (err.status === 404) {
              setLoadError("Laporan tidak ditemukan.");
            } else if (err.status === 403) {
              setLoadError("Anda tidak memiliki akses untuk mengubah laporan ini.");
            } else {
              setLoadError(err.message);
            }
          } else {
            setLoadError("Gagal memuat data laporan.");
          }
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
  }, [isValidId, reportId]);

  async function handleUpdate(formData: FormData) {
    if (!report) {
      return;
    }
    await updateReport(report.id, formData);
    router.replace(`/aduan/${report.id}?updated=1`);
  }

  const effectiveError = !isValidId ? "ID laporan tidak valid." : loadError;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="h-5 w-40 animate-pulse rounded bg-[#E2E8F0]" />
        <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
          <div className="h-6 w-1/2 animate-pulse rounded bg-[#E2E8F0]" />
          <div className="mt-6 h-64 w-full animate-pulse rounded bg-[#F1F5F9]" />
        </div>
      </div>
    );
  }

  if (effectiveError || !report) {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-[#FECACA] bg-[#FEF2F2]">
          <AlertCircle className="h-5 w-5 text-[#DC2626]" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-[#0F172A]">
          Tidak Dapat Mengedit Laporan
        </h1>
        <p className="mt-1.5 text-sm text-[#475569]">
          {effectiveError ?? "Data laporan tidak tersedia."}
        </p>
        <Link
          href="/aduan"
          className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-[#FFFFFF] hover:bg-[#1E40AF]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Aduan Saya</span>
        </Link>
      </div>
    );
  }

  if (report.status !== "Menunggu") {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
          <Lock className="h-5 w-5 text-[#1E3A8A]" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-[#0F172A]">
          Laporan Tidak Dapat Diubah
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
          Laporan{" "}
          <span className="font-mono font-semibold text-[#0F172A]">
            {report.ticket_code}
          </span>{" "}
          sudah berstatus{" "}
          <strong className="font-semibold text-[#0F172A]">
            {report.status}
          </strong>{" "}
          sehingga tidak dapat diedit lagi.
        </p>
        <Link
          href={`/aduan/${report.id}`}
          className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-[#FFFFFF] hover:bg-[#1E40AF]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Detail Laporan</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href={`/aduan/${report.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Detail Laporan</span>
        </Link>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Edit Laporan
          </h1>
          <span className="rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1E3A8A]">
            {report.ticket_code}
          </span>
        </div>
        <p className="mt-1 text-sm text-[#475569]">
          Perbarui isi pengaduan selama status laporan masih Menunggu verifikasi.
        </p>
      </div>

      <ReportForm
        mode="edit"
        initialData={report}
        onSubmitForm={handleUpdate}
        cancelHref={`/aduan/${report.id}`}
      />
    </div>
  );
}
