import type { Metadata } from "next";
import { PlannerShell } from "../../features/planner/planner-shell";
import { RoleGuard } from "../../features/auth/role-guard";

export const metadata: Metadata = { title: "WedEase | Planner Portal" };

export default function PlannerLayout({ children }: LayoutProps<"/planner">) {
  return <RoleGuard role="planner"><PlannerShell>{children}</PlannerShell></RoleGuard>;
}
