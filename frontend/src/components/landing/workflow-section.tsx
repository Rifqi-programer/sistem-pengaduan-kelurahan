import { CheckCircle2, ClipboardCheck, FileEdit, Wrench } from "lucide-react";

const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "Tulis Laporan",
    description:
      "Warga masuk akun lalu mengisi judul, kategori, keterangan RT/RW, alamat lokasi, kronologi, serta foto bukti.",
    icon: FileEdit,
  },
  {
    number: "02",
    title: "Diverifikasi",
    description:
      "Petugas kelurahan memeriksa kelengkapan detail lokasi dan keabsahan aduan yang masuk.",
    icon: ClipboardCheck,
  },
  {
    number: "03",
    title: "Sedang Diproses",
    description:
      "Laporan ditindaklanjuti di lapangan atau diteruskan ke unit terkait, disertai ruang klarifikasi dua arah.",
    icon: Wrench,
  },
  {
    number: "04",
    title: "Selesai",
    description:
      "Petugas mengunggah tanggapan akhir beserta foto bukti penyelesaian dan memperbarui status menjadi selesai.",
    icon: CheckCircle2,
  },
];

export function WorkflowSection() {
  return (
    <section
      id="alur"
      className="scroll-mt-20 border-b border-[#E2E8F0] bg-[#FFFFFF] py-12 sm:py-14"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8">
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
            Alur Pengaduan Layanan
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Empat tahapan penanganan resmi agar warga dapat memantau setiap
            perkembangan laporan.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="flex flex-col rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#1E3A8A]">
                    {step.number}
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#FFFFFF]">
                    <Icon className="h-4 w-4 text-[#1E3A8A]" />
                  </div>
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#0F172A]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
