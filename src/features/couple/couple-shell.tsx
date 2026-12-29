"use client";

import type { ReactNode } from "react";
import { PortalShell } from "@/components/ui/portal-shell";
import { useAuth, useIdentity } from "../auth/auth-context";
import { CoupleWorkspaceProvider } from "./couple-workspace-context";

const navigation = [
  { icon: "⌂", label: "Dashboard", href: "/couple" },
  { icon: "♡", label: "Wedding Details", href: "/couple/details" },
  { icon: "▦", label: "Events", href: "/couple/events" },
  { icon: "♧", label: "Guests & RSVPs", href: "/couple/guests" },
  { icon: "✦", label: "Vendors", href: "/couple/vendors" },
  { icon: "▤", label: "My Bookings", href: "/couple/bookings" },
  { icon: "❖", label: "Packages & Complaints", href: "/couple/packages" },
  { icon: "◉", label: "Budget", href: "/couple/budget" },
  { icon: "☑", label: "Tasks", href: "/couple/tasks" },
];

export function CoupleShell({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const identity = useIdentity();
  return (
    <PortalShell portalName="Couple Portal" navigation={navigation} userName={identity.name} onSignOut={signOut}>
      <CoupleWorkspaceProvider>{children}</CoupleWorkspaceProvider>
    </PortalShell>
  );
}
