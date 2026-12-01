import { API_BASE_URL } from "@/lib/api";

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

const timeFormatter = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

const numberFormatter = new Intl.NumberFormat("id-ID");

export function formatDateTimeID(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  const datePart = dateFormatter.format(parsed);
  const timePart = timeFormatter.format(parsed).replace(".", ":");
  return `${datePart}, ${timePart} WIB`;
}

export function formatNumberID(value: number): string {
  return numberFormatter.format(value);
}

export function getUploadImageUrl(path?: string | null): string | null {
  const trimmed = path?.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `${API_BASE_URL}${trimmed.startsWith("/") ? trimmed : `/${trimmed}`}`;
}
