import { Suspense } from "react";
import { LoadingState } from "@/components/ui/feedback";
import { VendorDetailsView } from "@/features/couple/components/vendor-details";

export default function CoupleVendorPage({ params }: PageProps<"/couple/vendors/[vendorId]">) {
  return (
    <Suspense fallback={<LoadingState />}>
      {params.then(({ vendorId }) => <VendorDetailsView key={vendorId} vendorId={decodeURIComponent(vendorId)} />)}
    </Suspense>
  );
}
