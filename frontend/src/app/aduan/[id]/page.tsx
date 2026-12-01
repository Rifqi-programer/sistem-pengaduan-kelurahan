"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  EyeOff,
  FileText,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Pencil,
  Send,
  Tag,
  Trash2,
  User,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import { formatDateTimeID, getUploadImageUrl } from "@/lib/format";
import {
  deleteReport,
  getReportDetail,
  sendReportResponse,
  validateImageFile,
} from "@/lib/reports";
import { SessionLoader } from "@/components/auth/session-loader";
import { SafeImage } from "@/components/ui/safe-image";
import { StatusBadge } from "@/components/ui/status-badge";
import { DeleteReportModal } from "@/components/user/delete-report-modal";
import type { ReportDetail } from "@/types/report";

function ReportDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const replyFileInputRef = useRef<HTMLInputElement | null>(null);

  const reportId = Number(params.id);
  const isValidId = Number.isInteger(reportId) && reportId > 0;

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [isLoading, setIsLoading] = useState(isValidId);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
        }
      })
      .catch((err) => {
        if (active) {
          if (err instanceof ApiError) {
            if (err.status === 404) {
              setLoadError("Laporan tidak ditemukan.");
            } else if (err.status === 403) {
              setLoadError("Anda tidak memiliki akses ke laporan ini.");
            } else {
              setLoadError(err.message);
            }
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

  function handleReplyFileChange(e: ChangeEvent<HTMLInputElement>) {
    setReplyFileError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      return;
    }

    const validationError = validateImageFile(file);
    if (validationError) {
      setReplyFileError(validationError);
      if (replyFileInputRef.current) {
        replyFileInputRef.current.value = "";
      }
      return;
    }

    if (replyPreviewUrl) {
      URL.revokeObjectURL(replyPreviewUrl);
    }
    setReplyFile(file);
    setReplyPreviewUrl(URL.createObjectURL(file));
  }

  function handleClearReplyFile() {
    if (replyPreviewUrl) {
      URL.revokeObjectURL(replyPreviewUrl);
    }
    setReplyFile(null);
    setReplyPreviewUrl(null);
    setReplyFileError(null);
    if (replyFileInputRef.current) {
      replyFileInputRef.current.value = "";
    }
  }

  async function handleConfirmDelete() {
    if (!report) {
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteReport(report.id);
      setIsDeleteOpen(false);
      router.replace("/aduan");
    } catch (err) {
      if (err instanceof ApiError) {
        setDeleteError(err.message);
      } else {
        setDeleteError("Gagal membatalkan laporan. Silakan coba lagi.");
      }
    } finally {
      setIsDeleting(false);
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
      handleClearReplyFile();
    } catch (err) {
      if (err instanceof ApiError) {
        setReplyError(err.message);
      } else {
        setReplyError("Gagal mengirim tanggapan. Silakan coba lagi.");
      }
    } finally {
      setIsSendingReply(false);
    }
  }

  const effectiveError = !isValidId ? "ID laporan tidak valid." : loadError;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-5 w-40 animate-pulse rounded bg-[#E2E8F0]" />
        <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
          <div className="h-7 w-48 animate-pulse rounded bg-[#E2E8F0]" />
          <div className="mt-4 h-6 w-2/3 animate-pulse rounded bg-[#E2E8F0]" />
          <div className="mt-6 h-56 w-full animate-pulse rounded bg-[#F1F5F9]" />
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
          Tidak Dapat Membuka Laporan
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

  const isCreated = searchParams.get("created") === "1";
  const isUpdated = searchParams.get("updated") === "1";
  const canModify = report.status === "Menunggu";
  const isDiscussionClosed =
    report.status === "Selesai" || report.status === "Ditolak";
  const evidenceUrl = getUploadImageUrl(report.image_path);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/aduan"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Aduan Saya</span>
        </Link>

        {canModify && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/aduan/${report.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              <Pencil className="h-4 w-4 text-[#1E3A8A]" />
              <span>Edit Laporan</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setIsDeleteOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-sm font-semibold text-[#DC2626] hover:bg-[#FEE2E2]"
            >
              <Trash2 className="h-4 w-4" />
              <span>Batalkan Laporan</span>
            </button>
          </div>
        )}
      </div>

      {(isCreated || isUpdated) && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm text-[#15803D]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {isCreated
              ? "Laporan berhasil dikirim. Simpan nomor tiket di bawah untuk memantau progres penanganan."
              : "Perubahan laporan berhasil disimpan."}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <div className="flex flex-wrap items-center gap-2.5 border-b border-[#E2E8F0] pb-4">
              <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-sm font-semibold text-[#1E3A8A]">
                {report.ticket_code}
              </span>
              <StatusBadge status={report.status} />
              {report.is_anonymous && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-medium text-[#475569]">
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Anonim di Publik</span>
                </span>
              )}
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
                <User className="h-4 w-4 text-[#1E3A8A]" />
                <span>{report.reporter_name}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#1E3A8A]" />
                <span className="font-mono text-xs">
                  {formatDateTimeID(report.created_at)}
                </span>
              </span>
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
                  Foto Bukti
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
                Ruang Tanggapan & Diskusi ({report.responses.length})
              </h2>
            </div>

            <div className="mt-4 space-y-3">
              {report.responses.length === 0 ? (
                <p className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm text-[#475569]">
                  Belum ada pesan tanggapan pada laporan ini.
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
                            alt="Lampiran tanggapan"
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

            {isDiscussionClosed ? (
              <div className="mt-5 flex items-center gap-2.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm text-[#475569]">
                <Lock className="h-4 w-4 shrink-0 text-[#475569]" />
                <span>
                  Diskusi telah ditutup karena laporan sudah berstatus{" "}
                  <strong className="font-semibold text-[#0F172A]">
                    {report.status}
                  </strong>
                  .
                </span>
              </div>
            ) : (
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
                    htmlFor="reply-message"
                    className="mb-1.5 block text-sm font-medium text-[#0F172A]"
                  >
                    Tulis Balasan atau Klarifikasi
                  </label>
                  <textarea
                    id="reply-message"
                    rows={3}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder="Tambahkan keterangan atau balas pertanyaan petugas kelurahan..."
                    disabled={isSendingReply}
                    className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A] disabled:bg-[#F8FAFC]"
                  />
                </div>

                <input
                  ref={replyFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleReplyFileChange}
                  disabled={isSendingReply}
                  className="sr-only"
                />

                {replyPreviewUrl && (
                  <div className="space-y-2">
                    <SafeImage
                      src={replyPreviewUrl}
                      alt="Pratinjau lampiran balasan"
                    />
                    <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                      <span className="truncate font-mono">
                        {replyFile?.name}
                      </span>
                      <button
                        type="button"
                        onClick={handleClearReplyFile}
                        disabled={isSendingReply}
                        className="font-medium text-[#DC2626] hover:underline"
                      >
                        Hapus Lampiran
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => replyFileInputRef.current?.click()}
                    disabled={isSendingReply}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60"
                  >
                    <ImagePlus className="h-4 w-4 text-[#1E3A8A]" />
                    <span>
                      {replyFile ? "Ganti Lampiran Foto" : "Lampirkan Foto (Opsional)"}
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
            )}
          </section>
        </div>

        <aside className="lg:col-span-5">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Linimasa Riwayat Penanganan
            </h2>
            <p className="mt-1 text-xs text-[#475569]">
              Catatan perubahan status laporan secara berurutan.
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
          </div>
        </aside>
      </div>

      <DeleteReportModal
        open={isDeleteOpen}
        ticketCode={report.ticket_code}
        isDeleting={isDeleting}
        errorMessage={deleteError}
        onCancel={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export default function ReportDetailPage() {
  return (
    <Suspense fallback={<SessionLoader label="Memuat detail laporan..." />}>
      <ReportDetailContent />
    </Suspense>
  );
}
