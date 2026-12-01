"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  EyeOff,
  FileText,
  ImagePlus,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  Tag,
  User,
  XCircle,
} from "lucide-react";
import { updateAdminReportStatus } from "@/lib/admin";
import { ApiError } from "@/lib/api";
import { formatDateTimeID, getUploadImageUrl } from "@/lib/format";
import {
  getReportDetail,
  sendReportResponse,
  validateImageFile,
} from "@/lib/reports";
import { SafeImage } from "@/components/ui/safe-image";
import { StatusBadge } from "@/components/ui/status-badge";
import type { ReportDetail, ReportStatus } from "@/types/report";

const ALLOWED_TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  Menunggu: ["Diverifikasi", "Ditolak"],
  Diverifikasi: ["Diproses", "Ditolak"],
  Diproses: ["Selesai"],
  Selesai: [],
  Ditolak: [],
};

const WORKFLOW_STAGES: ReportStatus[] = [
  "Menunggu",
  "Diverifikasi",
  "Diproses",
  "Selesai",
];

const STATUS_CONTEXT_HINT: Record<ReportStatus, string> = {
  Menunggu:
    "Tahap saat ini: Menunggu. Lakukan verifikasi terlebih dahulu sebelum melanjutkan ke Diproses dan Selesai.",
  Diverifikasi:
    "Tahap saat ini: Diverifikasi. Lanjutkan ke Diproses saat laporan mulai ditangani, atau pilih Ditolak bila di luar wewenang.",
  Diproses:
    "Tahap saat ini: Diproses. Ubah status ke Selesai setelah penanganan lapangan dan bukti penyelesaian tuntas.",
  Selesai: "Tahap saat ini: Selesai. Penanganan laporan telah tuntas.",
  Ditolak:
    "Tahap saat ini: Ditolak. Laporan dihentikan dan ditutup dengan alasan penolakan.",
};

export default function AdminReportDetailPage() {
  const params = useParams<{ id: string }>();
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);

  const reportId = Number(params.id);
  const isValidId = Number.isInteger(reportId) && reportId > 0;

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [isLoading, setIsLoading] = useState(isValidId);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState<"" | ReportStatus>("");
  const [statusNote, setStatusNote] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [replyMessage, setReplyMessage] = useState("");
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [replyPreviewUrl, setReplyPreviewUrl] = useState<string | null>(null);
  const [replyFileError, setReplyFileError] = useState<string | null>(null);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [isSendingReply, setIsSendingReply] = useState(false);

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
          const choices = ALLOWED_TRANSITIONS[detail.status] ?? [];
          setNextStatus(choices[0] ?? "");
        }
      })
      .catch((err) => {
        if (active) {
          if (err instanceof ApiError && err.status === 404) {
            setLoadError("Laporan tidak ditemukan.");
          } else if (err instanceof ApiError) {
            setLoadError(err.message);
          } else {
            setLoadError("Gagal memuat detail laporan.");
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

  useEffect(() => {
    return () => {
      if (replyPreviewUrl) {
        URL.revokeObjectURL(replyPreviewUrl);
      }
    };
  }, [replyPreviewUrl]);

  function handleAttachmentChange(e: ChangeEvent<HTMLInputElement>) {
    setReplyFileError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      return;
    }

    const validationError = validateImageFile(file);
    if (validationError) {
      setReplyFileError(validationError);
      if (attachmentInputRef.current) {
        attachmentInputRef.current.value = "";
      }
      return;
    }

    if (replyPreviewUrl) {
      URL.revokeObjectURL(replyPreviewUrl);
    }
    setReplyFile(file);
    setReplyPreviewUrl(URL.createObjectURL(file));
  }

  function handleClearAttachment() {
    if (replyPreviewUrl) {
      URL.revokeObjectURL(replyPreviewUrl);
    }
    setReplyFile(null);
    setReplyPreviewUrl(null);
    setReplyFileError(null);
    if (attachmentInputRef.current) {
      attachmentInputRef.current.value = "";
    }
  }

  async function handleUpdateStatus(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!report) {
      return;
    }
    setStatusError(null);
    setStatusSuccess(null);

    if (!nextStatus) {
      setStatusError("Pilih status tujuan terlebih dahulu.");
      return;
    }
    const trimmedNote = statusNote.trim();
    if (nextStatus === "Ditolak" && !trimmedNote) {
      setStatusError("Alasan penolakan wajib diisi.");
      return;
    }

    setIsUpdatingStatus(true);
    try {
      const logItem = await updateAdminReportStatus(report.id, {
        status: nextStatus,
        note: trimmedNote,
      });

      const updatedChoices = ALLOWED_TRANSITIONS[nextStatus] ?? [];
      setReport((prev) =>
        prev
          ? {
              ...prev,
              status: nextStatus,
              status_logs: [...prev.status_logs, logItem],
            }
          : prev
      );
      setNextStatus(updatedChoices[0] ?? "");
      setStatusNote("");
      setStatusSuccess(`Status laporan berhasil diperbarui menjadi ${nextStatus}.`);
    } catch (err) {
      setStatusError(
        err instanceof ApiError
          ? err.message
          : "Gagal memperbarui status laporan."
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleSendReply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!report) {
      return;
    }
    setReplyError(null);

    const trimmed = replyMessage.trim();
    if (!trimmed) {
      setReplyError("Pesan tanggapan wajib diisi.");
      return;
    }

    const formData = new FormData();
    formData.append("message", trimmed);
    if (replyFile) {
      formData.append("attachment", replyFile);
    }

    setIsSendingReply(true);
    try {
      const created = await sendReportResponse(report.id, formData);
      setReport((prev) =>
        prev
          ? {
              ...prev,
              responses: [...prev.responses, created],
            }
          : prev
      );
      setReplyMessage("");
      handleClearAttachment();
    } catch (err) {
      setReplyError(
        err instanceof ApiError
          ? err.message
          : "Gagal mengirim tanggapan resmi."
      );
    } finally {
      setIsSendingReply(false);
    }
  }

  const effectiveError = !isValidId ? "ID laporan tidak valid." : loadError;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-5 w-48 animate-pulse rounded bg-[#E2E8F0]" />
        <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
          <div className="h-7 w-64 animate-pulse rounded bg-[#E2E8F0]" />
          <div className="mt-5 h-56 w-full animate-pulse rounded bg-[#F1F5F9]" />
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
          Tidak Dapat Membuka Detail Laporan
        </h1>
        <p className="mt-1.5 text-sm text-[#475569]">
          {effectiveError ?? "Data laporan tidak tersedia."}
        </p>
        <Link
          href="/admin/aduan"
          className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-[#FFFFFF] hover:bg-[#1E40AF]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Manajemen Aduan</span>
        </Link>
      </div>
    );
  }

  const allowedNextStatuses = ALLOWED_TRANSITIONS[report.status] ?? [];
  const isFinalStatus = allowedNextStatuses.length === 0;
  const isRejected = report.status === "Ditolak";
  const currentStageIndex = WORKFLOW_STAGES.indexOf(report.status);
  const evidenceUrl = getUploadImageUrl(report.image_path);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <Link
          href="/admin/aduan"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Manajemen Aduan</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <div className="flex flex-wrap items-center gap-2.5 border-b border-[#E2E8F0] pb-4">
              <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-sm font-semibold text-[#1E3A8A]">
                {report.ticket_code}
              </span>
              <StatusBadge status={report.status} />
            </div>

            <h1 className="mt-4 text-xl font-bold text-[#0F172A] sm:text-2xl">
              {report.title}
            </h1>

            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <Tag className="h-4 w-4 text-[#1E3A8A]" />
                <span>{report.category_name}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#1E3A8A]" />
                <span>
                  {report.rt_rw} — {report.location}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#1E3A8A]" />
                <span className="font-mono text-xs">
                  {formatDateTimeID(report.created_at)}
                </span>
              </span>
            </div>

            <div className="mt-5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                  Identitas Pelapor
                </span>
                {report.is_anonymous && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#FFFFFF] px-2 py-0.5 text-xs font-medium text-[#475569]">
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Mode Anonim di Publik</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                <div className="flex items-center gap-2 text-[#0F172A]">
                  <User className="h-4 w-4 shrink-0 text-[#1E3A8A]" />
                  <span className="truncate font-semibold">
                    {report.reporter_name}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#475569]">
                  <Mail className="h-4 w-4 shrink-0 text-[#1E3A8A]" />
                  <span className="truncate">{report.reporter_email}</span>
                </div>
                <div className="flex items-center gap-2 text-[#475569]">
                  <Phone className="h-4 w-4 shrink-0 text-[#1E3A8A]" />
                  <span className="font-mono text-xs sm:text-sm">
                    {report.reporter_phone}
                  </span>
                </div>
              </div>
              {report.is_anonymous && (
                <p className="mt-2.5 text-xs text-[#475569]">
                  Nama pelapor disamarkan sebagai &quot;Anonim&quot; pada
                  halaman publik, namun identitas akun tetap tercatat untuk
                  verifikasi kelurahan.
                </p>
              )}
            </div>

            <div className="mt-5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#475569]">
                <FileText className="h-3.5 w-3.5" />
                <span>Kronologi Laporan</span>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
                {report.description}
              </p>
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                  Foto Bukti Pelapor
                </span>
                {evidenceUrl && (
                  <a
                    href={evidenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A8A] hover:underline"
                  >
                    <span>Buka Ukuran Penuh</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
              <SafeImage
                src={evidenceUrl}
                alt={`Foto bukti ${report.ticket_code}`}
              />
            </div>
          </section>

          <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-4">
              <MessageSquare className="h-4 w-4 text-[#1E3A8A]" />
              <h2 className="text-base font-semibold text-[#0F172A]">
                Ruang Tanggapan Resmi & Bukti Penyelesaian (
                {report.responses.length})
              </h2>
            </div>

            <div className="mt-4 space-y-3">
              {report.responses.length === 0 ? (
                <p className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm text-[#475569]">
                  Belum ada tanggapan pada laporan ini.
                </p>
              ) : (
                report.responses.map((resp) => {
                  const isStaff = resp.sender_role === "admin";
                  const attachmentUrl = getUploadImageUrl(resp.attachment_path);

                  return (
                    <div
                      key={resp.id}
                      className={`rounded-md border p-4 ${
                        isStaff
                          ? "border-[#BFDBFE] bg-[#EFF6FF]"
                          : "border-[#E2E8F0] bg-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#0F172A]">
                            {resp.sender_name}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 text-xs font-medium ${
                              isStaff
                                ? "border-[#93C5FD] bg-[#FFFFFF] text-[#1E3A8A]"
                                : "border-[#E2E8F0] bg-[#FFFFFF] text-[#475569]"
                            }`}
                          >
                            {isStaff ? "Petugas Kelurahan" : "Pelapor"}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-[#475569]">
                          {formatDateTimeID(resp.created_at)}
                        </span>
                      </div>

                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
                        {resp.message}
                      </p>

                      {attachmentUrl && (
                        <div className="mt-3 space-y-1.5">
                          <SafeImage
                            src={attachmentUrl}
                            alt="Foto bukti penyelesaian"
                          />
                          <a
                            href={attachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A8A] hover:underline"
                          >
                            <span>Buka Lampiran Penuh</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleSendReply}
              className="mt-5 space-y-3 border-t border-[#E2E8F0] pt-5"
              noValidate
            >
              {replyError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#DC2626]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{replyError}</span>
                </div>
              )}

              {replyFileError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#DC2626]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{replyFileError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-reply-message"
                  className="mb-1.5 block text-sm font-medium text-[#0F172A]"
                >
                  Kirim Tanggapan Resmi / Klarifikasi
                </label>
                <textarea
                  id="admin-reply-message"
                  rows={3}
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder="Tulis perkembangan penanganan, pertanyaan klarifikasi, atau keterangan penyelesaian..."
                  disabled={isSendingReply}
                  className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A] disabled:bg-[#F8FAFC]"
                />
              </div>

              <input
                ref={attachmentInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAttachmentChange}
                disabled={isSendingReply}
                className="sr-only"
              />

              {replyPreviewUrl && (
                <div className="space-y-2">
                  <SafeImage
                    src={replyPreviewUrl}
                    alt="Pratinjau foto bukti penyelesaian"
                  />
                  <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                    <span className="truncate font-mono">{replyFile?.name}</span>
                    <button
                      type="button"
                      onClick={handleClearAttachment}
                      disabled={isSendingReply}
                      className="font-medium text-[#DC2626] hover:underline"
                    >
                      Hapus Foto
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => attachmentInputRef.current?.click()}
                  disabled={isSendingReply}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60"
                >
                  <ImagePlus className="h-4 w-4 text-[#1E3A8A]" />
                  <span>
                    {replyFile
                      ? "Ganti Foto Penyelesaian"
                      : "Unggah Foto Bukti Penyelesaian (Opsional)"}
                  </span>
                </button>

                <button
                  type="submit"
                  disabled={isSendingReply}
                  className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSendingReply ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Mengirim...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Kirim Tanggapan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>

        <aside className="space-y-6 lg:col-span-5">
          <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Perbarui Status Penanganan
            </h2>
            <p className="mt-1 text-xs text-[#475569]">
              Perubahan status mengikuti alur resmi kelurahan dan tercatat
              otomatis pada linimasa.
            </p>

            <div className="mt-4 space-y-2.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {WORKFLOW_STAGES.map((stage, idx) => {
                  const isPassed =
                    !isRejected &&
                    currentStageIndex !== -1 &&
                    idx < currentStageIndex;
                  const isActive = !isRejected && idx === currentStageIndex;

                  return (
                    <div
                      key={stage}
                      className={`flex items-center justify-center gap-1 rounded border px-2 py-1.5 text-center text-[11px] font-semibold ${
                        isActive
                          ? "border-[#1E3A8A] bg-[#1E3A8A] text-[#FFFFFF]"
                          : isPassed
                            ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]"
                            : "border-[#E2E8F0] bg-[#FFFFFF] text-[#94A3B8]"
                      }`}
                    >
                      {isPassed && <Check className="h-3 w-3 shrink-0" />}
                      <span className="truncate">{stage}</span>
                    </div>
                  );
                })}
              </div>

              {isRejected && (
                <div className="flex items-center gap-1.5 rounded border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-semibold text-[#991B1B]">
                  <XCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>Alur Dihentikan: Ditolak</span>
                </div>
              )}

              <p className="text-xs leading-relaxed text-[#475569]">
                {STATUS_CONTEXT_HINT[report.status]}
              </p>
            </div>

            {statusSuccess && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs text-[#15803D]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{statusSuccess}</span>
              </div>
            )}

            {statusError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#DC2626]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{statusError}</span>
              </div>
            )}

            {isFinalStatus ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#475569]">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]" />
                <span>
                  Status laporan sudah final (
                  <strong className="font-semibold text-[#0F172A]">
                    {report.status}
                  </strong>
                  ) dan tidak dapat diubah lagi.
                </span>
              </div>
            ) : (
              <form onSubmit={handleUpdateStatus} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="next-status"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]"
                  >
                    Status Berikutnya
                  </label>
                  <select
                    id="next-status"
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as ReportStatus)
                    }
                    disabled={isUpdatingStatus}
                    className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A]"
                  >
                    {allowedNextStatuses.map((statusOption) => (
                      <option key={statusOption} value={statusOption}>
                        {statusOption}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="status-note"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]"
                  >
                    Catatan Perubahan{" "}
                    {nextStatus === "Ditolak" ? (
                      <span className="text-[#DC2626]">(Wajib diisi)</span>
                    ) : (
                      <span className="font-normal normal-case">(Opsional)</span>
                    )}
                  </label>
                  <textarea
                    id="status-note"
                    rows={3}
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder={
                      nextStatus === "Ditolak"
                        ? "Tuliskan alasan penolakan secara jelas untuk pelapor..."
                        : "Tambahkan catatan progres atau tindak lanjut petugas..."
                    }
                    disabled={isUpdatingStatus}
                    className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isUpdatingStatus}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isUpdatingStatus && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>
                    {isUpdatingStatus ? "Memperbarui..." : "Simpan Status"}
                  </span>
                </button>
              </form>
            )}
          </section>

          <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Linimasa Riwayat Penanganan
            </h2>
            <p className="mt-1 text-xs text-[#475569]">
              Rekam jejak seluruh perubahan status laporan.
            </p>

            <ol className="mt-5 space-y-5 border-l border-[#E2E8F0] pl-4">
              {report.status_logs.map((entry) => (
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
          </section>
        </aside>
      </div>
    </div>
  );
}
