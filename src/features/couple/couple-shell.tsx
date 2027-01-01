import type { ReactNode } from "react";
import { RoleGuard } from "../auth/role-guard";
import { PortalFrame } from "../portal/portal-frame";
import { CoupleProvider } from "./couple-context";

const navigation = [
  { icon: "⌂", label: "Dashboard", href: "/couple" },
  { icon: "♡", label: "Wedding details", href: "/couple/details" },
  { icon: "▦", label: "Events", href: "/couple/events" },
  { icon: "♧", label: "Guests", href: "/couple/guests" },
  { icon: "✦", label: "Vendors", href: "/couple/vendors" },
  { icon: "▤", label: "My bookings", href: "/couple/bookings" },
  { icon: "❖", label: "Bundles", href: "/couple/bundles" },
  { icon: "◉", label: "Budget", href: "/couple/budget" },
  { icon: "☑", label: "Tasks", href: "/couple/tasks" },
  { icon: "✉", label: "Notices", href: "/couple/notices" },
  { icon: "⚑", label: "Complaints", href: "/couple/complaints" },
];

export function CoupleShell({ children }: { children: ReactNode }) {
  return <RoleGuard role="couple"><PortalFrame portalName="Couple Portal" navigation={navigation}><CoupleProvider>{children}</CoupleProvider></PortalFrame></RoleGuard>;
}
