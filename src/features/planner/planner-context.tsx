"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { createPlannerServices } from "@/composition/services";
import { useIdentity } from "../auth/auth-context";

const PlannerContext = createContext<ReturnType<typeof createPlannerServices> | null>(null);

export function PlannerProvider({ children }: { children: ReactNode }) {
  const identity = useIdentity();
  const services = useMemo(() => createPlannerServices(identity), [identity]);
  return <PlannerContext.Provider value={services}>{children}</PlannerContext.Provider>;
}

export function usePlanner() {
  const services = useContext(PlannerContext);
  if (!services) throw new Error("usePlanner must be used inside PlannerProvider.");
  return services;
}
