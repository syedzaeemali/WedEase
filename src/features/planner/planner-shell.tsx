import type { ReactNode } from "react";
import { RoleGuard } from "../auth/role-guard";
import { PortalFrame } from "../portal/portal-frame";
import { PlannerProvider } from "./planner-context";

const navigation = [
  { icon: "⌂", label: "Weddings", href: "/planner" },
  { icon: "▦", label: "Schedule", href: "/planner/schedule" },
  { icon: "✉", label: "Notices", href: "/planner/notices" },
];

export function PlannerShell({ children }: { children: ReactNode }) {
  return <RoleGuard role="planner"><PortalFrame portalName="Planner Portal" navigation={navigation}><PlannerProvider>{children}</PlannerProvider></PortalFrame></RoleGuard>;
}
