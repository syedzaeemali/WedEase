"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { buttonClass } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/feedback";
import { Panel } from "@/components/ui/panel";
import { canAccessPortal } from "../../services/auth/access-policy";
import { IdentityProvider, useAuth } from "./auth-context";
import { roleHome, roleLabel, type UserRole } from "../../domain/auth";

/** Wraps a portal layout. Portal content is not rendered until the session and role are checked. */
export function RoleGuard({ role, children }: { role: UserRole; children: ReactNode }) {
  const { identity } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (identity === null) router.replace("/login");
  }, [identity, router]);

  if (!identity) {
    return <main className="p-8"><LoadingState>{identity === null ? "Taking you to sign in…" : "Checking your session…"}</LoadingState></main>;
  }
  if (!canAccessPortal(identity, role)) {
    return (
      <main className="mx-auto w-full max-w-xl p-8">
        <Panel title="Access denied">
          <p className="mb-5 text-sm text-gray-700">
            You are signed in as {identity.name} ({roleLabel[identity.role]}). This page is only for the {roleLabel[role]} role.
          </p>
          <Link href={roleHome[identity.role]} className={buttonClass()}>Go to your portal</Link>
        </Panel>
      </main>
    );
  }
  // The key drops all portal state when a different user signs in.
  return <IdentityProvider key={identity.id} identity={identity}>{children}</IdentityProvider>;
}
