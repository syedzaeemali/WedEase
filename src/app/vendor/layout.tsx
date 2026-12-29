import type { Metadata } from "next";
import { RoleGuard } from "../../features/auth/role-guard";
import { VendorShell } from "../../features/vendor/vendor-shell";

export const metadata: Metadata = { title: "WedEase | Vendor Portal" };

export default function VendorLayout({ children }: LayoutProps<"/vendor">) {
  return <RoleGuard role="vendor"><VendorShell>{children}</VendorShell></RoleGuard>;
}
