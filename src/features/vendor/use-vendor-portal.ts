"use client";

import { useMemo } from "react";
import { repositories } from "../../composition/repositories";
import { PackageService } from "../../services/vendor/package-service";
import { ServiceCatalogService } from "../../services/vendor/service-catalog-service";
import { VendorBookingService } from "../../services/vendor/vendor-booking-service";
import { VendorProfileService } from "../../services/vendor/vendor-profile-service";
import { useIdentity } from "../auth/auth-context";

/** Builds the vendor use cases for the signed-in vendor. */
export function useVendorPortal() {
  const identity = useIdentity();
  return useMemo(() => ({
    profile: new VendorProfileService(identity, repositories.vendors),
    services: new ServiceCatalogService(identity, repositories),
    packages: new PackageService(identity, repositories),
    bookings: new VendorBookingService(identity, repositories.bookings),
  }), [identity]);
}
