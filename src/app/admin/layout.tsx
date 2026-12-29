import type { Metadata } from "next";
import { AdminShell } from "../../features/admin/admin-shell";
import { RoleGuard } from "../../features/auth/role-guard";

export const metadata: Metadata = { title: "WedEase | Admin Portal" };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <RoleGuard role="admin"><AdminShell>{children}</AdminShell></RoleGuard>;
}
