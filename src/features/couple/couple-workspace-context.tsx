"use client";

import { createContext, useContext, type ReactNode } from "react";
import { LoadingState } from "@/components/ui/feedback";
import { useIdentity } from "../auth/auth-context";
import { useCoupleWorkspace } from "./use-couple-workspace";

type CoupleWorkspace = ReturnType<typeof useCoupleWorkspace>;
const CoupleWorkspaceContext = createContext<CoupleWorkspace | null>(null);

/** One planning workspace shared by all couple pages, so moving between pages does not reload it. */
export function CoupleWorkspaceProvider({ children }: { children: ReactNode }) {
  const identity = useIdentity();
  const workspace = useCoupleWorkspace(identity.id);
  return (
    <CoupleWorkspaceContext.Provider value={workspace}>
      {workspace.isLoading ? <LoadingState>Loading your saved wedding workspace…</LoadingState> : children}
    </CoupleWorkspaceContext.Provider>
  );
}

export function useWorkspace(): CoupleWorkspace {
  const workspace = useContext(CoupleWorkspaceContext);
  if (!workspace) throw new Error("useWorkspace must be used inside CoupleWorkspaceProvider.");
  return workspace;
}
