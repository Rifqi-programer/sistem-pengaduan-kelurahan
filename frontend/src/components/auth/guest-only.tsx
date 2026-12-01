"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { SessionLoader } from "@/components/auth/session-loader";

export function getHomePathForRole(role: "user" | "admin"): string {
  return role === "admin" ? "/admin" : "/aduan";
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(getHomePathForRole(user.role));
    }
  }, [isLoading, user, router]);

  if (isLoading || user) {
    return <SessionLoader />;
  }

  return <>{children}</>;
}
