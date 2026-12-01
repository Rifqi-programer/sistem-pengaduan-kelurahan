"use client";

import { useEffect } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";

interface DeleteReportModalProps {
  open: boolean;
  ticketCode: string;
  isDeleting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteReportModal({
  open,
  ticketCode,
  isDeleting,
  errorMessage,
  onCancel,
  onConfirm,
}: DeleteReportModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isDeleting) {
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isDeleting, onCancel]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 px-4"
    >
      <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#FECACA] bg-[#FEF2F2]">
              <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
            </div>
            <h2
              id="delete-modal-title"
              className="text-base font-semibold text-[#0F172A]"
            >
              Batalkan Laporan?
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            aria-label="Tutup dialog"
            className="rounded p-1 text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#475569]">
          Laporan dengan kode tiket{" "}
          <span className="font-mono font-semibold text-[#0F172A]">
            {ticketCode}
          </span>{" "}
          beserta foto buktinya akan dihapus permanen. Tindakan ini tidak dapat
          dibatalkan.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mt-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60"
          >
            Kembali
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex items-center gap-2 rounded-md bg-[#DC2626] px-4 py-2 text-sm font-semibold text-[#FFFFFF] hover:bg-[#B91C1C] disabled:opacity-60"
          >
            {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isDeleting ? "Membatalkan..." : "Ya, Batalkan Laporan"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
