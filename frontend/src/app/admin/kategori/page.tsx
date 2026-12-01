"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  X,
} from "lucide-react";
import {
  createAdminCategory,
  getAdminCategories,
  toggleAdminCategoryStatus,
  updateAdminCategory,
} from "@/lib/admin";
import { ApiError } from "@/lib/api";
import type { Category } from "@/types/report";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [slugInput, setSlugInput] = useState("");
  const [isActiveInput, setIsActiveInput] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;

    getAdminCategories()
      .then((list) => {
        if (active) {
          setCategories(list);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat daftar kategori."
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

  useEffect(() => {
    if (!isModalOpen) {
      return;
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isSaving) {
        setIsModalOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isModalOpen, isSaving]);

  function openCreateModal() {
    setEditingCategory(null);
    setNameInput("");
    setSlugInput("");
    setIsActiveInput(true);
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEditModal(category: Category) {
    setEditingCategory(category);
    setNameInput(category.name);
    setSlugInput(category.slug);
    setIsActiveInput(category.is_active);
    setFormError(null);
    setIsModalOpen(true);
  }

  async function handleSubmitCategory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const trimmedName = nameInput.trim();
    const trimmedSlug = slugInput.trim();
    if (!trimmedName) {
      setFormError("Nama kategori wajib diisi.");
      return;
    }

    setIsSaving(true);
    try {
      if (editingCategory) {
        const updated = await updateAdminCategory(editingCategory.id, {
          name: trimmedName,
          slug: trimmedSlug || undefined,
          is_active: isActiveInput,
        });
        setCategories((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        setActionSuccess(`Kategori "${updated.name}" berhasil diperbarui.`);
      } else {
        const created = await createAdminCategory({
          name: trimmedName,
          is_active: isActiveInput,
        });
        setCategories((prev) => [...prev, created]);
        setActionSuccess(`Kategori "${created.name}" berhasil ditambahkan.`);
      }
      setActionError(null);
      setIsModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Gagal menyimpan kategori."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleStatus(category: Category) {
    setTogglingId(category.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await toggleAdminCategoryStatus(
        category.id,
        !category.is_active
      );
      setCategories((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setActionSuccess(
        `Kategori "${updated.name}" berhasil ${
          updated.is_active ? "diaktifkan" : "dinonaktifkan"
        }.`
      );
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : "Gagal memperbarui status kategori."
      );
    } finally {
      setTogglingId(null);
    }
  }

  function handleRetry() {
    setIsLoading(true);
    setLoadError(null);
    setReloadKey((prev) => prev + 1);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Kelola Kategori Aduan
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Tambah, ubah, atau nonaktifkan kategori tanpa menghapus riwayat
            laporan yang sudah terhubung.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF]"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Kategori</span>
        </button>
      </div>

      {actionSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm text-[#15803D]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {isLoading ? (
        <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="space-y-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-11 w-full animate-pulse rounded bg-[#F1F5F9]"
              />
            ))}
          </div>
        </div>
      ) : loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 text-sm text-[#DC2626]">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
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
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569]">
                <tr>
                  <th className="px-4 py-3.5">ID</th>
                  <th className="px-4 py-3.5">Nama Kategori</th>
                  <th className="px-4 py-3.5">Slug</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                {categories.map((cat) => {
                  const isBusy = togglingId === cat.id;
                  return (
                    <tr key={cat.id} className="hover:bg-[#F8FAFC]">
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-[#475569]">
                        #{cat.id}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-[#0F172A]">
                        {cat.name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-[#475569]">
                        {cat.slug}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                            cat.is_active
                              ? "border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]"
                              : "border-[#E2E8F0] bg-[#F1F5F9] text-[#475569]"
                          }`}
                        >
                          {cat.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(cat)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                          >
                            <Pencil className="h-3.5 w-3.5 text-[#1E3A8A]" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(cat)}
                            disabled={isBusy}
                            className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                              cat.is_active
                                ? "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2]"
                                : "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7]"
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Power className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {cat.is_active ? "Nonaktifkan" : "Aktifkan"}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 px-4"
        >
          <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <h2
                id="category-modal-title"
                className="text-base font-semibold text-[#0F172A]"
              >
                {editingCategory ? "Edit Kategori" : "Tambah Kategori Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={isSaving}
                aria-label="Tutup modal"
                className="rounded p-1 text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCategory} className="mt-4 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#DC2626]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="category-name"
                  className="mb-1.5 block text-sm font-medium text-[#0F172A]"
                >
                  Nama Kategori
                </label>
                <input
                  id="category-name"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Contoh: Fasilitas Taman Warga"
                  disabled={isSaving}
                  className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A]"
                />
              </div>

              {editingCategory && (
                <div>
                  <label
                    htmlFor="category-slug"
                    className="mb-1.5 block text-sm font-medium text-[#0F172A]"
                  >
                    Slug
                  </label>
                  <input
                    id="category-slug"
                    type="text"
                    value={slugInput}
                    onChange={(e) => setSlugInput(e.target.value)}
                    placeholder="otomatis-dari-nama"
                    disabled={isSaving}
                    className="w-full rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-sm text-[#0F172A] placeholder:font-sans placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A]"
                  />
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                <input
                  type="checkbox"
                  checked={isActiveInput}
                  onChange={(e) => setIsActiveInput(e.target.checked)}
                  disabled={isSaving}
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#1E3A8A] focus:ring-[#1E3A8A]"
                />
                <span className="text-sm font-medium text-[#0F172A]">
                  Kategori aktif untuk pengaduan baru
                </span>
              </label>

              <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSaving}
                  className="rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-[#FFFFFF] hover:bg-[#1E40AF] disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isSaving ? "Menyimpan..." : "Simpan"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
