"use client";

import type { ReactNode } from "react";
import { PortalShell } from "@/components/ui/portal-shell";
import { useAuth, useIdentity } from "../auth/auth-context";

const navigation = [
  { icon: "⌂", label: "Dashboard", href: "/vendor" },
  { icon: "♙", label: "Profile", href: "/vendor/profile" },
  { icon: "✦", label: "Services", href: "/vendor/services" },
  { icon: "◉", label: "Pricing & Packages", href: "/vendor/pricing" },
  { icon: "▤", label: "Bookings", href: "/vendor/bookings" },
  { icon: "⚙", label: "Settings", href: "/vendor/settings" },
];

export function VendorShell({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const identity = useIdentity();
  return <PortalShell portalName="Vendor Portal" navigation={navigation} userName={identity.name} onSignOut={signOut}>{children}</PortalShell>;
}
