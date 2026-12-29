"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import initialWorkspaceSeed from "../../data/vendor/initial-workspace.json";
import { LocalStorageVendorWorkspaceRepository } from "../../repositories/vendor/local-storage-vendor-repository";
import { VendorWorkspaceService } from "../../services/vendor/vendor-workspace-service";
import type { VendorProfile, VendorServiceInput, VendorWorkspaceState } from "./model";

const seedWorkspace = initialWorkspaceSeed as VendorWorkspaceState;

export function useVendorWorkspace() {
  const service = useMemo(
    () => new VendorWorkspaceService(new LocalStorageVendorWorkspaceRepository(seedWorkspace)),
    [],
  );
  // Null until loaded, so a form can never be edited and then replaced by saved data.
  const [workspace, setWorkspace] = useState<VendorWorkspaceState | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    service.getWorkspace()
      .then((loaded) => { if (mounted) setWorkspace(loaded); })
      .catch((failure: unknown) => {
        if (mounted) setError(failure instanceof Error ? failure.message : "Vendor data could not be loaded.");
      });
    return () => { mounted = false; };
  }, [service]);

  const execute = useCallback(async (operation: () => Promise<VendorWorkspaceState>): Promise<boolean> => {
    setIsBusy(true);
    setError(null);
    try {
      setWorkspace(await operation());
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The change could not be saved.");
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  return {
    workspace,
    isBusy,
    error,
    saveProfile: (profile: VendorProfile) => execute(() => service.updateProfile(profile)),
    saveService: (input: VendorServiceInput, serviceId?: string) => execute(() => service.saveService(input, serviceId)),
    toggleService: (serviceId: string) => execute(() => service.toggleService(serviceId)),
    deleteService: (serviceId: string) => execute(() => service.deleteService(serviceId)),
  };
}
