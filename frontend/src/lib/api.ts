import type { ApiResponse } from "@/types/api";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080"
).replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiFetch<T = undefined>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = new Headers(options.headers);

  if (options.body instanceof FormData) {
    headers.delete("Content-Type");
  } else if (
    typeof options.body === "string" &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      0,
      "Tidak dapat terhubung ke server. Pastikan layanan backend sedang berjalan."
    );
  }

  let parsed: ApiResponse<T> | null = null;
  try {
    parsed = (await response.json()) as ApiResponse<T>;
  } catch {
    parsed = null;
  }

  if (!response.ok || (parsed && !parsed.success)) {
    if (response.status === 429) {
      throw new ApiError(
        429,
        parsed?.message ||
          "Terlalu banyak permintaan. Silakan tunggu beberapa saat sebelum mencoba lagi."
      );
    }

    throw new ApiError(
      response.status,
      parsed?.message || "Terjadi kesalahan saat memproses permintaan."
    );
  }

  if (!parsed) {
    throw new ApiError(response.status, "Respons server tidak valid.");
  }

  return parsed;
}
