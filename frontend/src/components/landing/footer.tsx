import Link from "next/link";
import { Building2 } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-[#FFFFFF] py-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <Building2 className="h-4 w-4 text-[#1E3A8A]" />
            <span>Layanan Pengaduan Masyarakat Tingkat Kelurahan</span>
          </div>
          <p className="mt-1 text-xs text-[#475569]">
            Kanal pelaporan terpusat untuk fasilitas umum, kebersihan,
            infrastruktur, dan pelayanan publik kelurahan.
          </p>
        </div>

        <nav
          aria-label="Navigasi footer"
          className="flex flex-wrap items-center gap-5 text-sm font-medium text-[#475569]"
        >
          <Link href="/" className="hover:text-[#0F172A]">
            Beranda
          </Link>
          <a href="#lacak" className="hover:text-[#0F172A]">
            Lacak Tiket
          </a>
          <Link href="/login" className="hover:text-[#0F172A]">
            Masuk
          </Link>
          <Link href="/register" className="hover:text-[#0F172A]">
            Daftar
          </Link>
        </nav>
      </div>
    </footer>
  );
}
