"use client";

import type { ReactNode } from "react";
import { PortalShell } from "@/components/ui/portal-shell";
import { useAuth, useIdentity } from "../auth/auth-context";

const navigation = [
  { icon: "⌂", label: "Dashboard", href: "/planner" },
  { icon: "♡", label: "Clients", href: "/planner/clients" },
  { icon: "▦", label: "Events", href: "/planner/events" },
  { icon: "☑", label: "Tasks", href: "/planner/tasks" },
  { icon: "◷", label: "Schedule", href: "/planner/schedule" },
];

export function PlannerShell({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const identity = useIdentity();
  return <PortalShell portalName="Planner Portal" navigation={navigation} userName={identity.name} onSignOut={signOut}>{children}</PortalShell>;
}
