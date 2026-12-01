import { Suspense, type ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { SessionLoader } from "@/components/auth/session-loader";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<SessionLoader />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
