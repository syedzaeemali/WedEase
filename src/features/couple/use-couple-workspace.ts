"use client";

import initialWorkspaceSeed from "../../data/couple/initial-workspace.json";
import blankWorkspaceSeed from "../../data/couple/blank-workspace.json";
import taskTemplateSeed from "../../data/couple/task-templates.json";
import type { TaskAction } from "../../services/couple/task-lifecycle";
import type { TaskTemplate } from "../../services/couple/task-template-factory";
import { LocalStorageCoupleWorkspaceRepository } from "../../repositories/couple/local-storage-workspace-repository";
import { CouplePlanningService } from "../../services/couple/couple-planning-service";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getBudgetUsage,
  getGuestCounts,
  getTaskProgress,
  getTotalExpenses,
  type CoupleWorkspaceState,
  type GuestInput,
  type TaskDetails,
  type WeddingEventInput,
  type WeddingProfile,
} from "./model";

/** Only this demo account starts with sample planning data. Every other couple starts empty. */
const sampleCoupleId = "user-couple-ayesha";

function getSeed(coupleId: string): CoupleWorkspaceState {
  return (coupleId === sampleCoupleId ? initialWorkspaceSeed : blankWorkspaceSeed) as CoupleWorkspaceState;
}

const taskTemplateCatalog = taskTemplateSeed as TaskTemplate[];

export function useCoupleWorkspace(coupleId: string) {
  const repository = useMemo(() => new LocalStorageCoupleWorkspaceRepository(getSeed(coupleId), undefined, coupleId), [coupleId]);
  const service = useMemo(() => new CouplePlanningService(repository), [repository]);
  const [workspace, setWorkspace] = useState<CoupleWorkspaceState>(() => structuredClone(getSeed(coupleId)));
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    service.getWorkspace()
      .then((saved) => { if (mounted) setWorkspace(saved); })
      .catch((failure: unknown) => {
        if (mounted) setError(failure instanceof Error ? failure.message : "Wedding workspace data could not be loaded.");
      })
      .finally(() => { if (mounted) setIsLoading(false); });
    return () => { mounted = false; };
  }, [service]);

  const execute = useCallback(async (operation: () => Promise<CoupleWorkspaceState>): Promise<boolean> => {
    setIsBusy(true);
    setError(null);
    try {
      const updated = await operation();
      setWorkspace(updated);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The change could not be saved.");
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const taskProgress = getTaskProgress(workspace.tasks);
  const guestCounts = getGuestCounts(workspace.guests);
  const spent = getTotalExpenses(workspace.expenses);

  return {
    workspace,
    taskTemplates: taskTemplateCatalog,
    isLoading,
    isBusy,
    error,
    completed: taskProgress.completed,
    progress: taskProgress.percent,
    spent,
    confirmed: guestCounts.confirmed,
    pending: guestCounts.pending,
    budgetUsage: getBudgetUsage(spent, workspace.budget),
    remainingBudget: workspace.budget - spent,
    saveProfile: (profile: WeddingProfile) => execute(() => service.updateWeddingProfile(profile)),
    saveEvent: (event: WeddingEventInput, eventId?: string) => execute(() => service.saveEvent(event, eventId)),
    deleteEvent: (eventId: string) => execute(() => service.deleteEvent(eventId)),
    saveGuest: (guest: GuestInput, guestId?: string) => execute(() => service.saveGuest(guest, guestId)),
    deleteGuest: (guestId: string) => execute(() => service.deleteGuest(guestId)),
    addTask: (title: string, details?: TaskDetails) => execute(() => service.addTask(title, details)),
    applyTaskTemplate: (eventId: string) => execute(() => service.applyTaskTemplate(eventId, taskTemplateCatalog)),
    transitionTask: (taskId: string, action: TaskAction) => execute(() => service.transitionTask(taskId, action)),
    deleteTask: (taskId: string) => execute(() => service.deleteTask(taskId)),
    updateBudget: (amount: number) => execute(() => service.updateBudget(amount)),
    updateExpense: (expenseId: string, amount: number) => execute(() => service.updateExpense(expenseId, amount)),
    updateExpenseBudget: (expenseId: string, amount: number) => execute(() => service.updateExpenseBudget(expenseId, amount)),
  };
}
