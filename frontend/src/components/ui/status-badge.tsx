import type { ReportStatus } from "@/types/report";

const STATUS_STYLE_MAP: Record<ReportStatus, string> = {
  Menunggu: "border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]",
  Diverifikasi: "border-[#BAE6FD] bg-[#E0F2FE] text-[#075985]",
  Diproses: "border-[#BFDBFE] bg-[#DBEAFE] text-[#1E3A8A]",
  Selesai: "border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]",
  Ditolak: "border-[#FECACA] bg-[#FEE2E2] text-[#991B1B]",
};

interface StatusBadgeProps {
  status: ReportStatus | string;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const styleClass =
    STATUS_STYLE_MAP[status as ReportStatus] ??
    "border-[#E2E8F0] bg-[#F1F5F9] text-[#475569]";

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${styleClass} ${className}`.trim()}
    >
      {status}
    </span>
  );
}
