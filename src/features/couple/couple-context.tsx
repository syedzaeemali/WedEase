"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { Loaded } from "@/components/ui/feedback";
import { createCoupleServices } from "@/composition/services";
import type { Wedding } from "@/domain/wedding";
import { useLiveData } from "@/hooks/use-live-data";
import { useIdentity } from "../auth/auth-context";

type CoupleState = { services: ReturnType<typeof createCoupleServices>; wedding: Wedding };
const CoupleContext = createContext<CoupleState | null>(null);

/** Gives every couple page the signed-in couple's services and wedding. */
export function CoupleProvider({ children }: { children: ReactNode }) {
  const identity = useIdentity();
  const services = useMemo(() => createCoupleServices(identity), [identity]);
  const load = useCallback(() => services.wedding.get(), [services]);
  const state = useLiveData(load);
  return <Loaded state={state}>{(wedding) => <CoupleContext.Provider value={{ services, wedding }}>{children}</CoupleContext.Provider>}</Loaded>;
}

export function useCouple(): CoupleState {
  const state = useContext(CoupleContext);
  if (!state) throw new Error("useCouple must be used inside CoupleProvider.");
  return state;
}
