"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Send,
  Trash2,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import { getUploadImageUrl } from "@/lib/format";
import { getActiveCategories } from "@/lib/public";
import { validateImageFile } from "@/lib/reports";
import { SafeImage } from "@/components/ui/safe-image";
import type { Category, ReportDetail } from "@/types/report";

interface ReportFormProps {
  mode: "create" | "edit";
  initialData?: ReportDetail;
  onSubmitForm: (formData: FormData) => Promise<void>;
  cancelHref: string;
}

export function ReportForm({
  mode,
  initialData,
  onSubmitForm,
  cancelHref,
}: ReportFormProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoryLoadError, setCategoryLoadError] = useState<string | null>(
    null
  );

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [categoryId, setCategoryId] = useState(
    initialData ? String(initialData.category_id) : ""
  );
  const [rtRw, setRtRw] = useState(initialData?.rt_rw ?? "");
  const [location, setLocation] = useState(initialData?.location ?? "");
  const [description, setDescription] = useState(
    initialData?.description ?? ""
  );
  const [isAnonymous, setIsAnonymous] = useState(
    initialData?.is_anonymous ?? false
  );

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    getActiveCategories()
      .then((list) => {
        if (!active) {
          return;
        }
        const merged = [...list];
        if (
          initialData &&
          !merged.some((item) => item.id === initialData.category_id)
        ) {
          merged.push({
            id: initialData.category_id,
            name: `${initialData.category_name} (Nonaktif)`,
            slug: initialData.category_slug,
            is_active: false,
          });
        }
        setCategories(merged);
      })
      .catch((err) => {
        if (active) {
          setCategoryLoadError(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat daftar kategori."
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingCategories(false);
        }
      });

    return () => {
      active = false;
    };
  }, [initialData]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    const file = e.target.files?.[0] ?? null;

    if (!file) {
      return;
    }

    const validationError = validateImageFile(file);
    if (validationError) {
      setFileError(validationError);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleClearSelectedFile() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitError(null);

    const trimmedTitle = title.trim();
    const trimmedRtRw = rtRw.trim();
    const trimmedLocation = location.trim();
    const trimmedDescription = description.trim();

    if (!trimmedTitle) {
      setSubmitError("Judul masalah wajib diisi.");
      return;
    }
    if (!categoryId) {
      setSubmitError("Kategori pengaduan wajib dipilih.");
      return;
    }
    if (!trimmedRtRw) {
      setSubmitError("Wilayah RT/RW wajib diisi.");
      return;
    }
    if (!trimmedLocation) {
      setSubmitError("Alamat atau patokan lokasi wajib diisi.");
      return;
    }
    if (!trimmedDescription) {
      setSubmitError("Uraian kronologi wajib diisi.");
      return;
    }
    if (mode === "create" && !selectedFile) {
      setSubmitError("Foto bukti wajib diunggah.");
      return;
    }

    const formData = new FormData();
    formData.append("title", trimmedTitle);
    formData.append("category_id", categoryId);
    formData.append("rt_rw", trimmedRtRw);
    formData.append("location", trimmedLocation);
    formData.append("description", trimmedDescription);
    formData.append("is_anonymous", String(isAnonymous));
    if (selectedFile) {
      formData.append("image", selectedFile);
    }

    setIsSubmitting(true);
    try {
      await onSubmitForm(formData);
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Gagal menyimpan laporan. Silakan coba lagi.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const existingImageUrl =
    mode === "edit" && initialData
      ? getUploadImageUrl(initialData.image_path)
      : null;

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8"
      noValidate
    >
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {categoryLoadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{categoryLoadError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="title"
            className="mb-1.5 block text-sm font-medium text-[#0F172A]"
          >
            Judul Masalah <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="title"
            name="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Lampu penerangan jalan padam di Gang Melati"
            disabled={isSubmitting}
            className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A] disabled:bg-[#F8FAFC]"
          />
        </div>

        <div>
          <label
            htmlFor="category_id"
            className="mb-1.5 block text-sm font-medium text-[#0F172A]"
          >
            Kategori Pengaduan <span className="text-[#DC2626]">*</span>
          </label>
          <select
            id="category_id"
            name="category_id"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={isSubmitting || isLoadingCategories}
            className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A] disabled:bg-[#F8FAFC]"
          >
            <option value="">
              {isLoadingCategories
                ? "Memuat kategori..."
                : "Pilih kategori pengaduan"}
            </option>
            {categories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="rt_rw"
            className="mb-1.5 block text-sm font-medium text-[#0F172A]"
          >
            Wilayah RT/RW <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="rt_rw"
            name="rt_rw"
            type="text"
            value={rtRw}
            onChange={(e) => setRtRw(e.target.value)}
            placeholder="RT 03/RW 05"
            disabled={isSubmitting}
            className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A] disabled:bg-[#F8FAFC]"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="location"
            className="mb-1.5 block text-sm font-medium text-[#0F172A]"
          >
            Alamat / Patokan Lokasi <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="location"
            name="location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Contoh: Jl. Kenanga No. 12, depan pos ronda"
            disabled={isSubmitting}
            className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A] disabled:bg-[#F8FAFC]"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="description"
            className="mb-1.5 block text-sm font-medium text-[#0F172A]"
          >
            Uraian Kronologi <span className="text-[#DC2626]">*</span>
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Jelaskan kondisi kejadian, sejak kapan berlangsung, dan dampaknya di lingkungan sekitar."
            disabled={isSubmitting}
            className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A] disabled:bg-[#F8FAFC]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="image"
          className="mb-1.5 block text-sm font-medium text-[#0F172A]"
        >
          Foto Bukti{" "}
          {mode === "create" ? (
            <span className="text-[#DC2626]">*</span>
          ) : (
            <span className="text-xs font-normal text-[#475569]">
              (Opsional, unggah hanya jika ingin mengganti foto lama)
            </span>
          )}
        </label>

        <input
          ref={fileInputRef}
          id="image"
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          disabled={isSubmitting}
          className="sr-only"
        />

        {fileError && (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#DC2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{fileError}</span>
          </div>
        )}

        {previewUrl ? (
          <div className="space-y-3">
            <SafeImage src={previewUrl} alt="Pratinjau foto bukti baru" />
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#475569]">
              <span className="truncate font-mono">
                {selectedFile?.name} (
                {selectedFile
                  ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                  : ""}
                )
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSubmitting}
                  className="rounded border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
                >
                  Ganti Foto
                </button>
                <button
                  type="button"
                  onClick={handleClearSelectedFile}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 font-medium text-[#DC2626] hover:bg-[#FEE2E2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus Pilihan</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {existingImageUrl && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#475569]">
                  Foto bukti saat ini:
                </p>
                <SafeImage
                  src={existingImageUrl}
                  alt={`Foto bukti ${initialData?.ticket_code ?? "laporan"}`}
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSubmitting}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-6 text-center transition-colors hover:border-[#1E3A8A] hover:bg-[#EFF6FF]/40 disabled:opacity-60"
            >
              <ImagePlus className="h-6 w-6 text-[#1E3A8A]" />
              <span className="text-sm font-medium text-[#0F172A]">
                {existingImageUrl
                  ? "Pilih Foto Pengganti"
                  : "Pilih Foto Bukti"}
              </span>
              <span className="text-xs text-[#475569]">
                Format JPG, PNG, atau WebP dengan ukuran maksimal 3 MB
              </span>
            </button>
          </div>
        )}
      </div>

      <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={isAnonymous}
            onChange={(e) => setIsAnonymous(e.target.checked)}
            disabled={isSubmitting}
            className="mt-1 h-4 w-4 rounded border-[#CBD5E1] text-[#1E3A8A] focus:ring-[#1E3A8A]"
          />
          <div>
            <span className="block text-sm font-semibold text-[#0F172A]">
              Kirim sebagai Anonim
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-[#475569]">
              Nama Anda akan disamarkan sebagai &quot;Anonim&quot; pada halaman
              pelacakan publik, namun identitas akun tetap tercatat di sistem
              kelurahan untuk mencegah laporan palsu.
            </span>
          </div>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E2E8F0] pt-5">
        <Link
          href={cancelHref}
          className="inline-flex items-center justify-center rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
        >
          Batal
        </Link>
        <button
          type="submit"
          disabled={isSubmitting || isLoadingCategories}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Menyimpan...</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              <span>
                {mode === "create" ? "Kirim Laporan" : "Simpan Perubahan"}
              </span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
