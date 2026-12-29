import type { Metadata } from "next";
import VendorPortal from "../../features/vendor/vendor-portal";

export const metadata: Metadata = {
  title: "WedEase | Vendor Portal",
  description: "Manage your business profile, services, and pricing.",
};

export default function VendorPage() {
  return <VendorPortal />;
}
