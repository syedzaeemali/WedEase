import type { Metadata } from "next";
import { VendorShell } from "@/features/vendor/vendor-shell";

export const metadata: Metadata = { title: "WedEase | Vendor Portal" };

export default function VendorLayout({ children }: LayoutProps<"/vendor">) {
  return <VendorShell>{children}</VendorShell>;
}
