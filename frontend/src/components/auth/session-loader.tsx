"use client";

import { Loader2 } from "lucide-react";

export function SessionLoader({
  label = "Memeriksa sesi...",
}: {
  label?: string;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] px-4">
      <div className="flex items-center gap-3 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-5 py-3.5 text-sm font-medium text-[#475569]">
        <Loader2 className="h-4 w-4 animate-spin text-[#1E3A8A]" />
        <span>{label}</span>
      </div>
    </div>
  );
}
