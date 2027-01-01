import type { ReactNode } from "react";
import { RoleGuard } from "../auth/role-guard";
import { PortalFrame } from "../portal/portal-frame";
import { VendorProvider } from "./vendor-context";

const navigation = [
  { icon: "⌂", label: "Dashboard", href: "/vendor" },
  { icon: "♙", label: "Profile", href: "/vendor/profile" },
  { icon: "✦", label: "Services", href: "/vendor/services" },
  { icon: "◉", label: "Pricing", href: "/vendor/pricing" },
  { icon: "▦", label: "Calendar", href: "/vendor/calendar" },
  { icon: "▤", label: "Bookings", href: "/vendor/bookings" },
  { icon: "☑", label: "Tasks", href: "/vendor/tasks" },
  { icon: "❖", label: "Earnings", href: "/vendor/earnings" },
  { icon: "✉", label: "Notices", href: "/vendor/notices" },
  { icon: "⚑", label: "Complaints", href: "/vendor/complaints" },
];

export function VendorShell({ children }: { children: ReactNode }) {
  return <RoleGuard role="vendor"><PortalFrame portalName="Vendor Portal" navigation={navigation}><VendorProvider>{children}</VendorProvider></PortalFrame></RoleGuard>;
}
