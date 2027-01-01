import { Suspense } from "react";
import { LoadingState } from "@/components/ui/feedback";
import { WeddingWorkspace } from "@/features/planner/components/wedding-workspace";

export default function PlannerWeddingPage({ params }: PageProps<"/planner/weddings/[weddingId]">) {
  return (
    <Suspense fallback={<LoadingState />}>
      {params.then(({ weddingId }) => <WeddingWorkspace key={weddingId} weddingId={decodeURIComponent(weddingId)} />)}
    </Suspense>
  );
}
