"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { createAdminServices } from "@/composition/services";
import { useIdentity } from "../auth/auth-context";

const AdminContext = createContext<ReturnType<typeof createAdminServices> | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const identity = useIdentity();
  const services = useMemo(() => createAdminServices(identity), [identity]);
  return <AdminContext.Provider value={services}>{children}</AdminContext.Provider>;
}

export function useAdmin() {
  const services = useContext(AdminContext);
  if (!services) throw new Error("useAdmin must be used inside AdminProvider.");
  return services;
}
