"use client";

import { useEffect, useState } from "react";
import { LoadingState, Messages } from "@/components/ui/feedback";
import { useAction } from "@/hooks/use-action";
import { BudgetManager } from "./components/budget-manager";
import { EventManager } from "./components/event-manager";
import { GuestManager } from "./components/guest-manager";
import { TaskManager } from "./components/task-manager";
import { VendorDirectory } from "./components/vendor-directory";
import { VendorServicesManager } from "./components/vendor-services-manager";
import { WeddingProfileForm } from "./components/wedding-profile-form";
import { useWorkspace } from "./couple-workspace-context";
import type { CoupleEngagementState } from "./engagement-model";
import { bundleCatalog, useCoupleEngagement } from "./use-couple-engagement";

/** These containers connect the shared workspace to components that only receive props. */

export function DetailsPage() {
  const { workspace, error, saveProfile } = useWorkspace();
  return <><Messages error={error} /><WeddingProfileForm key={JSON.stringify(workspace.profile)} profile={workspace.profile} onSave={saveProfile} /></>;
}

export function EventsPage() {
  const { workspace, error, saveEvent, deleteEvent } = useWorkspace();
  return <><Messages error={error} /><EventManager events={workspace.events} onSave={saveEvent} onDelete={deleteEvent} /></>;
}

export function GuestsPage() {
  const { workspace, error, saveGuest, deleteGuest } = useWorkspace();
  return <><Messages error={error} /><GuestManager guests={workspace.guests} events={workspace.events} onSave={saveGuest} onDelete={deleteGuest} /></>;
}

export function BudgetPage() {
  const { workspace, error, spent, isBusy, updateBudget, updateExpense, updateExpenseBudget } = useWorkspace();
  return (
    <>
      <Messages error={error} />
      <BudgetManager budget={workspace.budget} spent={spent} expenses={workspace.expenses} isBusy={isBusy}
        onUpdateBudget={updateBudget} onUpdateExpense={updateExpense} onUpdateExpenseBudget={updateExpenseBudget} />
    </>
  );
}

export function TasksPage() {
  const { workspace, error, taskTemplates, isBusy, addTask, applyTaskTemplate, transitionTask, deleteTask } = useWorkspace();
  return (
    <>
      <Messages error={error} />
      <TaskManager tasks={workspace.tasks} events={workspace.events} templates={taskTemplates} isBusy={isBusy}
        onAddTask={addTask} onApplyTemplate={applyTaskTemplate} onTransitionTask={transitionTask} onDeleteTask={deleteTask} />
    </>
  );
}

export function VendorsPage() {
  const { workspace, error } = useWorkspace();
  return (
    <>
      <Messages error={error} />
      <VendorDirectory events={workspace.events} />
    </>
  );
}

export function PackagesPage() {
  const service = useCoupleEngagement();
  const [engagement, setEngagement] = useState<CoupleEngagementState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { isBusy, error, run } = useAction();

  useEffect(() => {
    let mounted = true;
    service.getState().then(
      (saved) => { if (mounted) setEngagement(saved); },
      (failure: unknown) => { if (mounted) setLoadError(failure instanceof Error ? failure.message : "Package and complaint data could not be loaded."); },
    );
    return () => { mounted = false; };
  }, [service]);

  if (loadError) return <Messages error={loadError} />;
  if (!engagement) return <LoadingState />;
  return (
    <>
      <Messages error={error} />
      <VendorServicesManager bundles={bundleCatalog} engagement={engagement} isBusy={isBusy}
        onSelectBundle={(bundleId) => run(async () => setEngagement(await service.selectBundle(bundleId)), "Package choice saved.")}
        onFileComplaint={(input) => run(async () => setEngagement(await service.fileComplaint(input)), "Complaint saved.")} />
    </>
  );
}
