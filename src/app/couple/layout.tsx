import type { Metadata } from "next";
import { RoleGuard } from "../../features/auth/role-guard";
import { CoupleShell } from "../../features/couple/couple-shell";

export const metadata: Metadata = { title: "WedEase | Couple Portal" };

export default function CoupleLayout({ children }: LayoutProps<"/couple">) {
  return <RoleGuard role="couple"><CoupleShell>{children}</CoupleShell></RoleGuard>;
}
