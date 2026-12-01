"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createReport } from "@/lib/reports";
import { ReportForm } from "@/components/user/report-form";

export default function CreateReportPage() {
  const router = useRouter();

  async function handleCreate(formData: FormData) {
    const created = await createReport(formData);
    router.replace(`/aduan/${created.id}?created=1`);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/aduan"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Aduan Saya</span>
        </Link>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#0F172A]">
          Buat Laporan Baru
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Isi rincian permasalahan, lokasi RT/RW, dan unggah foto bukti agar
          segera diverifikasi pihak kelurahan.
        </p>
      </div>

      <ReportForm mode="create" onSubmitForm={handleCreate} cancelHref="/aduan" />
    </div>
  );
}
