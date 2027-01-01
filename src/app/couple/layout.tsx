import type { Metadata } from "next";
import { CoupleShell } from "@/features/couple/couple-shell";

export const metadata: Metadata = { title: "WedEase | Couple Portal" };

export default function CoupleLayout({ children }: LayoutProps<"/couple">) {
  return <CoupleShell>{children}</CoupleShell>;
}
