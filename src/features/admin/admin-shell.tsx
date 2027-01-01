import type { ReactNode } from "react";
import { RoleGuard } from "../auth/role-guard";
import { PortalFrame } from "../portal/portal-frame";
import { AdminProvider } from "./admin-context";

const navigation = [
  { icon: "⌂", label: "Dashboard", href: "/admin" },
  { icon: "✦", label: "Vendors", href: "/admin/vendors" },
  { icon: "♙", label: "Accounts", href: "/admin/users" },
  { icon: "❖", label: "Categories", href: "/admin/categories" },
  { icon: "▤", label: "Weddings and bookings", href: "/admin/monitor" },
  { icon: "⚑", label: "Complaints", href: "/admin/complaints" },
  { icon: "◉", label: "Reports", href: "/admin/reports" },
  { icon: "☑", label: "Audit log", href: "/admin/audit" },
  { icon: "✉", label: "Notices", href: "/admin/notices" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  return <RoleGuard role="admin"><PortalFrame portalName="Admin Portal" navigation={navigation}><AdminProvider>{children}</AdminProvider></PortalFrame></RoleGuard>;
}
