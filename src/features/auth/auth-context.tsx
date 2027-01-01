"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { dataChanges } from "../../composition/repositories";
import { authService } from "../../composition/services";
import type { Identity } from "../../domain/auth";

type AuthState = {
  /** Undefined while the saved session is being checked; null when signed out. */
  identity: Identity | null | undefined;
  signIn: (email: string, password: string) => Promise<Identity>;
  signOut: () => void;
};

const AuthContext = createContext<AuthState | null>(null);
const IdentityContext = createContext<Identity | null>(null);

function sameIdentity(left: Identity | null | undefined, right: Identity | null): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState<Identity | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      authService.getCurrentIdentity().catch(() => null).then((current) => {
        if (active) setIdentity((previous) => sameIdentity(previous, current) ? previous : current);
      });
    };
    refresh();
    // An admin may suspend this account while it is signed in.
    const unsubscribe = dataChanges.subscribe(refresh);
    return () => { active = false; unsubscribe(); };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const signedIn = await authService.signIn(email, password);
    setIdentity(signedIn);
    return signedIn;
  }, []);

  const signOut = useCallback(() => {
    authService.signOut();
    setIdentity(null);
  }, []);

  const value = useMemo(() => ({ identity, signIn, signOut }), [identity, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider.");
  return auth;
}

/** Rendered by RoleGuard only, after the role has been checked. */
export function IdentityProvider({ identity, children }: { identity: Identity; children: ReactNode }) {
  return <IdentityContext.Provider value={identity}>{children}</IdentityContext.Provider>;
}

/** The signed-in user for portal code. It is never null inside a RoleGuard. */
export function useIdentity(): Identity {
  const identity = useContext(IdentityContext);
  if (!identity) throw new Error("useIdentity must be used inside RoleGuard.");
  return identity;
}
