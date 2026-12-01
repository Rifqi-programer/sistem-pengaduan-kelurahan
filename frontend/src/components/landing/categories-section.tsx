"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Droplets,
  FileCheck2,
  FolderKanban,
  Lightbulb,
  Route,
  ShieldAlert,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import { getActiveCategories } from "@/lib/public";
import type { Category } from "@/types/report";

const CATEGORY_METADATA: Record<
  string,
  { icon: LucideIcon; summary: string }
> = {
  "infrastruktur-jalan": {
    icon: Route,
    summary:
      "Jalan lingkungan berlubang, trotoar rusak, jembatan kecil, atau akses gang.",
  },
  "saluran-air-dan-drainase": {
    icon: Droplets,
    summary:
      "Selokan tersumbat, genangan air, gorong-gorong rusak, atau luapan drainase.",
  },
  "kebersihan-lingkungan": {
    icon: Trash2,
    summary:
      "Penumpukan sampah liar, pengangkutan sampah terhambat, dan kebersihan fasilitas umum.",
  },
  "penerangan-jalan-umum": {
    icon: Lightbulb,
    summary:
      "Lampu penerangan jalan mati, tiang miring, atau area gelap yang perlu penerangan.",
  },
  ketertiban: {
    icon: ShieldAlert,
    summary:
      "Gangguan ketertiban lingkungan, parkir liar di akses warga, dan pelanggaran fasilitas umum.",
  },
  "layanan-administrasi": {
    icon: FileCheck2,
    summary:
      "Kendala pelayanan surat pengantar, administrasi kependudukan, atau antrean loket kelurahan.",
  },
};

export function CategoriesSection() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getActiveCategories()
      .then((data) => {
        if (active) {
          setCategories(data);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof ApiError
              ? err.message
              : "Daftar kategori layanan sementara tidak dapat dimuat."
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
  }, []);

  return (
    <section
      id="kategori"
      className="scroll-mt-20 border-b border-[#E2E8F0] bg-[#F8FAFC] py-12 sm:py-14"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8">
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
            Daftar Kategori Layanan
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Jenis permasalahan fasilitas umum dan pelayanan publik yang dapat
            dilaporkan ke pihak kelurahan.
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5"
              >
                <div className="h-8 w-8 animate-pulse rounded bg-[#E2E8F0]" />
                <div className="mt-4 h-5 w-40 animate-pulse rounded bg-[#E2E8F0]" />
                <div className="mt-2 h-4 w-full animate-pulse rounded bg-[#F1F5F9]" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 text-sm text-[#475569]">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{errorMessage}</span>
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-sm text-[#475569]">
            Belum ada kategori layanan aktif yang tersedia saat ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => {
              const meta = CATEGORY_METADATA[cat.slug];
              const Icon = meta?.icon ?? FolderKanban;
              const summary =
                meta?.summary ??
                `Pelaporan warga terkait layanan dan permasalahan ${cat.name.toLowerCase()}.`;

              return (
                <div
                  key={cat.id}
                  className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                    <Icon className="h-4 w-4 text-[#1E3A8A]" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#0F172A]">
                    {cat.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                    {summary}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
