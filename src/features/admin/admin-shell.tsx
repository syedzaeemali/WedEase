"use client";

import type { ReactNode } from "react";
import { PortalShell } from "@/components/ui/portal-shell";
import { useAuth, useIdentity } from "../auth/auth-context";

const navigation = [
  { icon: "⌂", label: "Dashboard", href: "/admin" },
  { icon: "♙", label: "Users", href: "/admin/users" },
  { icon: "✦", label: "Vendors", href: "/admin/vendors" },
  { icon: "▤", label: "Reports", href: "/admin/reports" },
  { icon: "◷", label: "Audit Log", href: "/admin/audit" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const identity = useIdentity();
  return <PortalShell portalName="Admin Portal" navigation={navigation} userName={identity.name} onSignOut={signOut}>{children}</PortalShell>;
}
