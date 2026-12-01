"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { getHomePathForRole } from "@/components/auth/guest-only";
import { SessionLoader } from "@/components/auth/session-loader";
import type { UserRole } from "@/types/auth";

interface RequireAuthProps {
  allowedRole?: UserRole;
  children: ReactNode;
}

export function RequireAuth({ allowedRole, children }: RequireAuthProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) {
      return;
    }
    if (!user) {
      router.replace("/login");
      return;
    }
    if (allowedRole && user.role !== allowedRole) {
      router.replace(getHomePathForRole(user.role));
    }
  }, [isLoading, user, allowedRole, router]);

  if (isLoading || !user || (allowedRole && user.role !== allowedRole)) {
    return <SessionLoader />;
  }

  return <>{children}</>;
}
