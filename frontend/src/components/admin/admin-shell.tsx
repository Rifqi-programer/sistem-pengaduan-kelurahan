"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  ShieldCheck,
  Tags,
  X,
} from "lucide-react";
import { RequireAuth } from "@/components/auth/require-auth";
import { useAuth } from "@/context/auth-context";

const ADMIN_NAV_ITEMS = [
  {
    href: "/admin",
    label: "Ringkasan",
    icon: LayoutDashboard,
    match: (path: string) => path === "/admin",
  },
  {
    href: "/admin/aduan",
    label: "Manajemen Aduan",
    icon: ClipboardList,
    match: (path: string) => path.startsWith("/admin/aduan"),
  },
  {
    href: "/admin/kategori",
    label: "Kelola Kategori",
    icon: Tags,
    match: (path: string) => path.startsWith("/admin/kategori"),
  },
];

export function AdminShell({ children }: { children: ReactNode }) {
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

  function renderNavLinks(onNavigate?: () => void) {
    return (
      <nav aria-label="Menu admin" className="space-y-1">
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-[#1E3A8A] font-semibold text-[#FFFFFF]"
                  : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  function renderSidebarFooter(onNavigate?: () => void) {
    return (
      <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
        {user && (
          <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Petugas Kelurahan</span>
            </div>
            <p className="mt-1 truncate text-sm font-semibold text-[#0F172A]">
              {user.name}
            </p>
            <p className="truncate text-xs text-[#475569]">{user.email}</p>
          </div>
        )}

        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
        >
          <span>Lihat Halaman Publik</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60"
        >
          {isLoggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4 text-[#475569]" />
          )}
          <span>Keluar</span>
        </button>
      </div>
    );
  }

  return (
    <RequireAuth allowedRole="admin">
      <div className="min-h-screen bg-[#F8FAFC] lg:flex">
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[#E2E8F0] lg:bg-[#FFFFFF] lg:p-5">
          <div className="space-y-6">
            <Link
              href="/admin"
              className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-4 text-sm font-bold tracking-tight text-[#0F172A]"
            >
              <Building2 className="h-5 w-5 shrink-0 text-[#1E3A8A]" />
              <span>Panel Admin Kelurahan</span>
            </Link>

            {renderNavLinks()}
          </div>

          {renderSidebarFooter()}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF] lg:hidden">
            <div className="flex items-center justify-between px-4 py-3.5">
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 text-sm font-bold tracking-tight text-[#0F172A]"
              >
                <Building2 className="h-5 w-5 text-[#1E3A8A]" />
                <span>Panel Admin Kelurahan</span>
              </Link>

              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
                aria-expanded={mobileOpen}
                className="inline-flex items-center justify-center rounded-md border border-[#E2E8F0] p-2 text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>

            {mobileOpen && (
              <div className="space-y-4 border-t border-[#E2E8F0] bg-[#FFFFFF] px-4 py-4">
                {renderNavLinks(() => setMobileOpen(false))}
                {renderSidebarFooter(() => setMobileOpen(false))}
              </div>
            )}
          </header>

          <main className="flex-1 px-4 py-7 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </RequireAuth>
  );
}
