"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, Menu, X } from "lucide-react";
import { useAuth } from "@/context/auth-context";

const NAV_LINKS = [
  { href: "#lacak", label: "Lacak Tiket" },
  { href: "#alur", label: "Alur" },
  { href: "#statistik", label: "Statistik" },
  { href: "#kategori", label: "Kategori" },
];

export function Navbar() {
  const { user, isLoading } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  function renderAuthActions(isMobile: boolean) {
    const closeMenu = () => setMobileOpen(false);

    if (isLoading) {
      return (
        <div
          aria-hidden="true"
          className="h-9 w-28 animate-pulse rounded-md bg-[#E2E8F0]"
        />
      );
    }

    if (user) {
      const targetHref = user.role === "admin" ? "/admin" : "/aduan";
      const label = user.role === "admin" ? "Dashboard Admin" : "Aduan Saya";
      return (
        <Link
          href={targetHref}
          onClick={closeMenu}
          className={`inline-flex items-center justify-center rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF] ${
            isMobile ? "w-full" : ""
          }`}
        >
          {label}
        </Link>
      );
    }

    return (
      <div
        className={
          isMobile ? "flex flex-col gap-2.5" : "flex items-center gap-2.5"
        }
      >
        <Link
          href="/login"
          onClick={closeMenu}
          className="inline-flex items-center justify-center rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
        >
          Masuk
        </Link>
        <Link
          href="/register"
          onClick={closeMenu}
          className="inline-flex items-center justify-center rounded-md bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1E40AF]"
        >
          Daftar
        </Link>
      </div>
    );
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-sm font-bold tracking-tight text-[#0F172A] sm:text-base"
        >
          <Building2 className="h-5 w-5 shrink-0 text-[#1E3A8A]" />
          <span>Layanan Pengaduan Kelurahan</span>
        </Link>

        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-6 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[#475569] transition-colors hover:text-[#0F172A]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:block">{renderAuthActions(false)}</div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
          aria-expanded={mobileOpen}
          className="inline-flex items-center justify-center rounded-md border border-[#E2E8F0] p-2 text-[#0F172A] hover:bg-[#F8FAFC] md:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E2E8F0] bg-[#FFFFFF] px-4 py-4 md:hidden">
          <nav aria-label="Navigasi ponsel" className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2 py-1.5 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 border-t border-[#E2E8F0] pt-4">
            {renderAuthActions(true)}
          </div>
        </div>
      )}
    </header>
  );
}
