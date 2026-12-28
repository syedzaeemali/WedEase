"use client";

import initialWorkspaceSeed from "../../data/couple/initial-workspace.json";
import initialEngagementSeed from "../../data/couple/initial-engagement.json";
import packageSeed from "../../data/couple/packages.json";
import taskTemplateSeed from "../../data/couple/task-templates.json";
import vendorSeed from "../../data/couple/vendors.json";
import type { BundlePackage, CoupleEngagementState, VendorComplaintInput } from "./engagement-model";
import type { Vendor, VendorSearchFilters } from "./vendor-model";
import type { TaskAction } from "../../services/couple/task-lifecycle";
import type { TaskTemplate } from "../../services/couple/task-template-factory";
import { LocalStorageCoupleEngagementRepository } from "../../repositories/couple/local-storage-engagement-repository";
import { CoupleEngagementService } from "../../services/couple/couple-engagement-service";
import { SeedVendorCatalogRepository } from "../../repositories/couple/seed-vendor-catalog-repository";
import { VendorDirectoryService } from "../../services/couple/vendor-directory-service";
import { VendorPricingStrategyRegistry } from "../../services/couple/vendor-pricing-strategy";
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

const seedWorkspace = initialWorkspaceSeed as CoupleWorkspaceState;
const seedEngagement = initialEngagementSeed as CoupleEngagementState;
const bundleCatalog = packageSeed as BundlePackage[];
const taskTemplateCatalog = taskTemplateSeed as TaskTemplate[];
const vendorCatalogSeed = vendorSeed as Vendor[];

export function useCoupleWorkspace() {
  const repository = useMemo(() => new LocalStorageCoupleWorkspaceRepository(seedWorkspace), []);
  const service = useMemo(() => new CouplePlanningService(repository), [repository]);
  const engagementRepository = useMemo(
    () => new LocalStorageCoupleEngagementRepository(seedEngagement),
    [],
  );
  const engagementService = useMemo(
    () => new CoupleEngagementService(engagementRepository, bundleCatalog),
    [engagementRepository],
  );
  const vendorCatalogRepository = useMemo(() => new SeedVendorCatalogRepository(vendorCatalogSeed), []);
  const vendorPricing = useMemo(() => new VendorPricingStrategyRegistry(), []);
  const vendorDirectoryService = useMemo(
    () => new VendorDirectoryService(vendorCatalogRepository, vendorPricing),
    [vendorCatalogRepository, vendorPricing],
  );
  const [workspace, setWorkspace] = useState<CoupleWorkspaceState>(() => structuredClone(seedWorkspace));
  const [engagement, setEngagement] = useState<CoupleEngagementState>(() => structuredClone(seedEngagement));
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let mounted = true;
    void Promise.allSettled([service.getWorkspace(), engagementService.getState()])
      .then(([workspaceResult, engagementResult]) => {
        if (!mounted) return;
        const failures: string[] = [];
        if (workspaceResult.status === "fulfilled") {
          setWorkspace(workspaceResult.value);
        } else {
          failures.push(workspaceResult.reason instanceof Error ? workspaceResult.reason.message : "Wedding workspace data could not be loaded.");
        }
        if (engagementResult.status === "fulfilled") {
          setEngagement(engagementResult.value);
        } else {
          failures.push(engagementResult.reason instanceof Error ? engagementResult.reason.message : "Package and complaint data could not be loaded.");
        }
        if (failures.length) setError(failures.join(" "));
      })
      .finally(() => { if (mounted) setIsLoading(false); });
    return () => { mounted = false; };
  }, [engagementService, service]);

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

  const executeEngagement = useCallback(async (
    operation: () => Promise<CoupleEngagementState>,
  ): Promise<boolean> => {
    setIsBusy(true);
    setError(null);
    try {
      setEngagement(await operation());
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The package or complaint could not be saved.");
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const searchVendors = useCallback(
    (filters: VendorSearchFilters) => vendorDirectoryService.search(filters),
    [vendorDirectoryService],
  );

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? workspace.tasks.filter((task) => task.title.toLowerCase().includes(query)) : workspace.tasks;
  }, [search, workspace.tasks]);
  const taskProgress = getTaskProgress(workspace.tasks);
  const guestCounts = getGuestCounts(workspace.guests);
  const spent = getTotalExpenses(workspace.expenses);

  return {
    workspace,
    engagement,
    bundles: bundleCatalog,
    taskTemplates: taskTemplateCatalog,
    searchVendors,
    isLoading,
    isBusy,
    error,
    search,
    setSearch,
    filteredTasks,
    completed: taskProgress.completed,
    progress: taskProgress.percent,
    spent,
    confirmed: guestCounts.confirmed,
    pending: guestCounts.pending,
    declined: guestCounts.declined,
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
    startTask: (taskId: string) => execute(() => service.startTask(taskId)),
    toggleTask: (taskId: string) => execute(() => service.toggleTask(taskId)),
    deleteTask: (taskId: string) => execute(() => service.deleteTask(taskId)),
    updateBudget: (amount: number) => execute(() => service.updateBudget(amount)),
    updateExpense: (expenseId: string, amount: number) => execute(() => service.updateExpense(expenseId, amount)),
    updateExpenseBudget: (expenseId: string, amount: number) => execute(() => service.updateExpenseBudget(expenseId, amount)),
    selectBundle: (bundleId: string | null) => executeEngagement(() => engagementService.selectBundle(bundleId)),
    fileComplaint: (input: VendorComplaintInput) => executeEngagement(() => engagementService.fileComplaint(input)),
  };
}
