import { Suspense } from "react";
import { LoadingState } from "@/components/ui/feedback";
import { CoupleComplaints } from "@/features/couple/components/couple-complaints";

/** The form reads the address bar, so it needs a Suspense boundary. */
export default function CoupleComplaintsPage() {
  return <Suspense fallback={<LoadingState />}><CoupleComplaints /></Suspense>;
}
