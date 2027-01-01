import type { Metadata } from "next";
import { PlannerShell } from "@/features/planner/planner-shell";

export const metadata: Metadata = { title: "WedEase | Planner Portal" };

export default function PlannerLayout({ children }: LayoutProps<"/planner">) {
  return <PlannerShell>{children}</PlannerShell>;
}
