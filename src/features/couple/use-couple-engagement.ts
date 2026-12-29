"use client";

import { useMemo } from "react";
import initialEngagementSeed from "../../data/couple/initial-engagement.json";
import packageSeed from "../../data/couple/packages.json";
import { LocalStorageCoupleEngagementRepository } from "../../repositories/couple/local-storage-engagement-repository";
import { CoupleEngagementService } from "../../services/couple/couple-engagement-service";
import { useIdentity } from "../auth/auth-context";
import type { BundlePackage, CoupleEngagementState } from "./engagement-model";

export const bundleCatalog = packageSeed as BundlePackage[];

/** Builds the package and complaint use cases for the signed-in couple. */
export function useCoupleEngagement(): CoupleEngagementService {
  const { id } = useIdentity();
  return useMemo(() => {
    const repository = new LocalStorageCoupleEngagementRepository(initialEngagementSeed as CoupleEngagementState, undefined, id);
    return new CoupleEngagementService(repository, bundleCatalog);
  }, [id]);
}
