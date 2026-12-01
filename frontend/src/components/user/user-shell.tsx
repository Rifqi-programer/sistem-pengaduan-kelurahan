"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  FilePlus2,
  ListChecks,
  Loader2,
  LogOut,
  Menu,
  User,
  X,
} from "lucide-react";
import { RequireAuth } from "@/components/auth/require-auth";
import { useAuth } from "@/context/auth-context";

export function UserShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  }

  const isCreateActive = pathname === "/aduan/buat";
  const isListActive = pathname === "/aduan" || (!isCreateActive && pathname.startsWith("/aduan/"));

  return (
    <RequireAuth allowedRole="user">
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] overflow-x-hidden">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-bold tracking-tight text-[#0F172A] sm:text-base"
            >
              <Building2 className="h-5 w-5 shrink-0 text-[#1E3A8A]" />
              <span>Layanan Pengaduan Kelurahan</span>
            </Link>

            <nav
              aria-label="Navigasi warga"
              className="hidden items-center gap-1 md:flex"
            >
              <Link
                href="/aduan"
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isListActive
                    ? "bg-[#EFF6FF] font-semibold text-[#1E3A8A]"
                    : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                }`}
              >
                <ListChecks className="h-4 w-4" />
                <span>Aduan Saya</span>
              </Link>
              <Link
                href="/aduan/buat"
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isCreateActive
                    ? "bg-[#EFF6FF] font-semibold text-[#1E3A8A]"
                    : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                }`}
              >
                <FilePlus2 className="h-4 w-4" />
                <span>Buat Laporan</span>
              </Link>
            </nav>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {user && (
              <div className="inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-sm text-[#0F172A]">
                <User className="h-4 w-4 text-[#1E3A8A]" />
                <span className="max-w-[180px] truncate font-medium">
                  {user.name}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-1.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60"
            >
              {isLoggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4 text-[#475569]" />
              )}
              <span>Keluar</span>
            </button>
          </div>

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
            {user && (
              <div className="mb-3 flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]">
                <User className="h-4 w-4 shrink-0 text-[#1E3A8A]" />
                <span className="truncate font-medium">{user.name}</span>
              </div>
            )}

            <nav aria-label="Navigasi warga ponsel" className="flex flex-col gap-1.5">
              <Link
                href="/aduan"
                onClick={() => setMobileOpen(false)}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium ${
                  isListActive
                    ? "bg-[#EFF6FF] font-semibold text-[#1E3A8A]"
                    : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                }`}
              >
                <ListChecks className="h-4 w-4" />
                <span>Aduan Saya</span>
              </Link>
              <Link
                href="/aduan/buat"
                onClick={() => setMobileOpen(false)}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium ${
                  isCreateActive
                    ? "bg-[#EFF6FF] font-semibold text-[#1E3A8A]"
                    : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                }`}
              >
                <FilePlus2 className="h-4 w-4" />
                <span>Buat Laporan</span>
              </Link>
            </nav>

            <div className="mt-4 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60"
              >
                {isLoggingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4 text-[#475569]" />
                )}
                <span>Keluar</span>
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
    </RequireAuth>
  );
}
