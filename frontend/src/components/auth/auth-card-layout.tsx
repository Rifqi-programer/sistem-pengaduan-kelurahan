"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Building2 } from "lucide-react";

interface AuthCardLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthCardLayout({
  title,
  subtitle,
  children,
  footer,
}: AuthCardLayoutProps) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] transition-colors hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
          <div className="mb-6">
            <div className="mb-3 inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#1E3A8A]">
              <Building2 className="h-3.5 w-3.5" />
              <span>Layanan Pengaduan Kelurahan</span>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
              {title}
            </h1>
            <p className="mt-1 text-sm text-[#475569]">{subtitle}</p>
          </div>

          {children}

          <div className="mt-6 border-t border-[#E2E8F0] pt-5 text-center text-sm text-[#475569]">
            {footer}
          </div>
        </div>
      </div>
    </main>
  );
}
