"use client";

import { useMemo } from "react";
import { repositories } from "../../composition/repositories";
import { BookingFactory } from "../../services/booking/booking-factory";
import { BookingRequestService } from "../../services/couple/booking-request-service";
import { VendorDirectoryService } from "../../services/couple/vendor-directory-service";
import { VendorPricingStrategyRegistry } from "../../services/couple/vendor-pricing-strategy";
import { useIdentity } from "../auth/auth-context";

/** Builds vendor browsing and booking use cases for the signed-in couple. */
export function useCoupleMarketplace() {
  const identity = useIdentity();
  return useMemo(() => {
    const pricing = new VendorPricingStrategyRegistry();
    return {
      pricing,
      directory: new VendorDirectoryService(repositories, pricing),
      bookings: new BookingRequestService(identity, { ...repositories, factory: new BookingFactory(), pricing }),
    };
  }, [identity]);
}
