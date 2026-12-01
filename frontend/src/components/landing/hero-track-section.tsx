"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  FileText,
  Loader2,
  MapPin,
  MessageSquare,
  Search,
  Tag,
  User,
  X,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { ApiError } from "@/lib/api";
import { formatDateTimeID, getUploadImageUrl } from "@/lib/format";
import { trackReportByCode } from "@/lib/public";
import { SafeImage } from "@/components/ui/safe-image";
import { StatusBadge } from "@/components/ui/status-badge";
import type { TrackedReport } from "@/types/report";

export function HeroTrackSection() {
  const { user } = useAuth();

  const [ticketCode, setTicketCode] = useState("");
  const [trackedReport, setTrackedReport] = useState<TrackedReport | null>(
    null
  );
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const reportHref =
    user?.role === "admin"
      ? "/admin"
      : user?.role === "user"
        ? "/aduan"
        : "/login";

  async function handleTrackSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleaned = ticketCode.trim().toUpperCase();
    if (!cleaned) {
      setTrackedReport(null);
      setSearchError("Masukkan nomor tiket pengaduan terlebih dahulu.");
      return;
    }

    setIsSearching(true);
    setSearchError(null);
    setTrackedReport(null);

    try {
      const result = await trackReportByCode(cleaned);
      setTrackedReport(result);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 404) {
          setSearchError(
            `Nomor tiket "${cleaned}" tidak terdaftar dalam sistem.`
          );
        } else {
          setSearchError(err.message);
        }
      } else {
        setSearchError("Gagal melacak nomor tiket. Silakan coba lagi.");
      }
    } finally {
      setIsSearching(false);
    }
  }

  function handleResetTrack() {
    setTicketCode("");
    setTrackedReport(null);
    setSearchError(null);
  }

  return (
    <section className="border-b border-[#E2E8F0] bg-[#FFFFFF]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-block rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#1E3A8A]">
              Layanan Publik Tingkat Kelurahan
            </span>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
              Kanal Resmi Pengaduan Masyarakat Kelurahan
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#475569]">
              Laporkan keluhan fasilitas umum dan layanan administrasi lengkap
              dengan keterangan RT/RW, alamat lokasi, dan foto bukti. Setiap
              laporan mendapat kode tiket untuk memantau progres penanganan
              secara transparan.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={reportHref}
                className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF]"
              >
                <span>Buat Laporan</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#alur"
                className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
              >
                Lihat Alur Pengaduan
              </a>
            </div>
          </div>

          <div
            id="lacak"
            className="scroll-mt-24 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-6 lg:col-span-5"
          >
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Lacak Nomor Tiket
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Cek status terkini dan linimasa penanganan tanpa perlu masuk akun.
            </p>

            <form onSubmit={handleTrackSubmit} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="ticket-code"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]"
                >
                  Nomor Tiket
                </label>
                <div className="flex gap-2">
                  <input
                    id="ticket-code"
                    type="text"
                    value={ticketCode}
                    onChange={(e) => setTicketCode(e.target.value)}
                    placeholder="ADU-2026-0001"
                    disabled={isSearching}
                    className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-sm uppercase text-[#0F172A] placeholder:normal-case placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A] disabled:bg-[#F1F5F9]"
                  />
                  <button
                    type="submit"
                    disabled={isSearching}
                    className="inline-flex shrink-0 items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSearching ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    <span>Lacak</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>

        {isSearching && (
          <div className="mt-8 flex items-center gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm font-medium text-[#475569]">
            <Loader2 className="h-4 w-4 animate-spin text-[#1E3A8A]" />
            <span>Mencari data laporan berdasarkan nomor tiket...</span>
          </div>
        )}

        {searchError && !isSearching && (
          <div
            role="alert"
            className="mt-8 flex items-start justify-between gap-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#DC2626]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{searchError}</span>
            </div>
            <button
              type="button"
              onClick={handleResetTrack}
              aria-label="Tutup pesan error"
              className="rounded p-1 text-[#DC2626] hover:bg-[#FEE2E2]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {trackedReport && !isSearching && (
          <div className="mt-8 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-sm font-semibold text-[#1E3A8A]">
                  {trackedReport.ticket_code}
                </span>
                <StatusBadge status={trackedReport.status} />
              </div>

              <button
                type="button"
                onClick={handleResetTrack}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Tutup</span>
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <div>
                  <h3 className="text-xl font-semibold text-[#0F172A]">
                    {trackedReport.title}
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#475569]">
                    <span className="inline-flex items-center gap-1.5">
                      <Tag className="h-4 w-4 text-[#1E3A8A]" />
                      <span>{trackedReport.category_name}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-[#1E3A8A]" />
                      <span>
                        {trackedReport.rt_rw} — {trackedReport.location}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <User className="h-4 w-4 text-[#1E3A8A]" />
                      <span>Pelapor: {trackedReport.reporter_name}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-[#1E3A8A]" />
                      <span className="font-mono text-xs">
                        {formatDateTimeID(trackedReport.created_at)}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#475569]">
                    <FileText className="h-3.5 w-3.5" />
                    <span>Uraian Laporan</span>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
                    {trackedReport.description}
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#475569]">
                    Foto Bukti Laporan
                  </p>
                  <SafeImage
                    src={getUploadImageUrl(trackedReport.image_path)}
                    alt={`Foto bukti ${trackedReport.ticket_code}`}
                  />
                </div>

                <div>
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                    <MessageSquare className="h-4 w-4 text-[#1E3A8A]" />
                    <span>
                      Tanggapan Resmi ({trackedReport.responses.length})
                    </span>
                  </div>

                  {trackedReport.responses.length === 0 ? (
                    <p className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm text-[#475569]">
                      Belum ada tanggapan resmi untuk laporan ini.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {trackedReport.responses.map((resp) => (
                        <div
                          key={resp.id}
                          className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-[#0F172A]">
                                {resp.sender_name}
                              </span>
                              <span className="rounded border border-[#E2E8F0] bg-[#FFFFFF] px-2 py-0.5 text-xs font-medium text-[#475569]">
                                {resp.sender_role === "admin"
                                  ? "Petugas Kelurahan"
                                  : "Pelapor"}
                              </span>
                            </div>
                            <span className="font-mono text-xs text-[#475569]">
                              {formatDateTimeID(resp.created_at)}
                            </span>
                          </div>
                          <p className="mt-2 whitespace-pre-line text-sm text-[#0F172A]">
                            {resp.message}
                          </p>
                          {resp.attachment_path && (
                            <div className="mt-3">
                              <SafeImage
                                src={getUploadImageUrl(resp.attachment_path)}
                                alt="Foto lampiran tanggapan"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                  <h4 className="text-sm font-semibold text-[#0F172A]">
                    Linimasa Riwayat Penanganan
                  </h4>

                  <ol className="mt-4 space-y-5 border-l border-[#E2E8F0] pl-4">
                    {trackedReport.status_logs.map((entry) => (
                      <li key={entry.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border border-[#1E3A8A] bg-[#FFFFFF]" />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <StatusBadge status={entry.new_status} />
                          <span className="font-mono text-xs text-[#475569]">
                            {formatDateTimeID(entry.created_at)}
                          </span>
                        </div>
                        {entry.note && (
                          <p className="mt-1.5 text-sm text-[#0F172A]">
                            {entry.note}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-[#475569]">
                          Oleh: {entry.changed_by_name}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
