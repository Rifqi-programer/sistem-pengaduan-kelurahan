import { Suspense, type ReactNode } from "react";
import { SessionLoader } from "@/components/auth/session-loader";
import { UserShell } from "@/components/user/user-shell";

export default function AduanLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<SessionLoader />}>
      <UserShell>{children}</UserShell>
    </Suspense>
  );
}
