import { Suspense } from "react";
import { LoadingState } from "@/components/ui/feedback";
import { ClientDetailsView } from "@/features/planner/components/client-details";

export default function PlannerClientPage({ params }: PageProps<"/planner/clients/[clientId]">) {
  return (
    <Suspense fallback={<LoadingState />}>
      {params.then(({ clientId }) => <ClientDetailsView key={clientId} clientId={decodeURIComponent(clientId)} />)}
    </Suspense>
  );
}
