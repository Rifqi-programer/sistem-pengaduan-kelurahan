"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, Loader2, LogOut, ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/context/auth-context";

interface PlaceholderWorkspaceProps {
  title: string;
  description: string;
}

export function PlaceholderWorkspace({
  title,
  description,
}: PlaceholderWorkspaceProps) {
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (!user) {
    return null;
  }

  const isAdmin = user.role === "admin";

  return (
    <main className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-[#E2E8F0] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F172A]"
          >
            <Building2 className="h-5 w-5 text-[#1E3A8A]" />
            <span>Layanan Pengaduan Kelurahan</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60"
          >
            {isLoggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4 text-[#475569]" />
            )}
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
            <div>
              <h1 className="text-xl font-semibold text-[#0F172A]">{title}</h1>
              <p className="mt-1 text-sm text-[#475569]">{description}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#1E3A8A]">
              {isAdmin ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
              <span>Peran: {user.role}</span>
            </span>
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <dt className="text-xs font-medium text-[#475569]">
                Nama Pengguna
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
                {user.name}
              </dd>
            </div>
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <dt className="text-xs font-medium text-[#475569]">Email</dt>
              <dd className="mt-1 text-sm font-medium text-[#0F172A]">
                {user.email}
              </dd>
            </div>
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <dt className="text-xs font-medium text-[#475569]">Nomor HP</dt>
              <dd className="mt-1 font-mono text-sm font-medium text-[#0F172A]">
                {user.phone}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </main>
  );
}
