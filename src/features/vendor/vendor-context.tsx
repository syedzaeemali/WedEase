"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { createVendorServices } from "@/composition/services";
import { useIdentity } from "../auth/auth-context";

const VendorContext = createContext<ReturnType<typeof createVendorServices> | null>(null);

export function VendorProvider({ children }: { children: ReactNode }) {
  const identity = useIdentity();
  const services = useMemo(() => createVendorServices(identity), [identity]);
  return <VendorContext.Provider value={services}>{children}</VendorContext.Provider>;
}

export function useVendor() {
  const services = useContext(VendorContext);
  if (!services) throw new Error("useVendor must be used inside VendorProvider.");
  return services;
}
