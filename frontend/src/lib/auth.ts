import { apiFetch } from "@/lib/api";
import type { LoginPayload, RegisterPayload, User } from "@/types/auth";

export async function registerUser(payload: RegisterPayload): Promise<User> {
  const res = await apiFetch<User>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!res.data) {
    throw new Error("Data pengguna tidak ditemukan pada respons registrasi.");
  }
  return res.data;
}

export async function loginUser(payload: LoginPayload): Promise<User> {
  const res = await apiFetch<User>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!res.data) {
    throw new Error("Data pengguna tidak ditemukan pada respons login.");
  }
  return res.data;
}

export async function logoutUser(): Promise<void> {
  await apiFetch("/api/auth/logout", {
    method: "POST",
  });
}

export async function getCurrentUser(): Promise<User> {
  const res = await apiFetch<User>("/api/auth/me", {
    method: "GET",
  });
  if (!res.data) {
    throw new Error("Data pengguna tidak tersedia.");
  }
  return res.data;
}
