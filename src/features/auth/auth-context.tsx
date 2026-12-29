"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { repositories } from "../../composition/repositories";
import { AuthService } from "../../services/auth/auth-service";
import { Pbkdf2PasswordVerifier } from "../../services/auth/password-hasher";
import type { Identity } from "./model";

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
  const service = useMemo(
    () => new AuthService(repositories.users, repositories.credentials, repositories.session, new Pbkdf2PasswordVerifier()),
    [],
  );
  const [identity, setIdentity] = useState<Identity | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      service.getCurrentIdentity().catch(() => null).then((current) => {
        if (active) setIdentity((previous) => sameIdentity(previous, current) ? previous : current);
      });
    };
    refresh();
    // An admin may deactivate this account while it is signed in.
    const unsubscribe = repositories.users.subscribe(refresh);
    return () => { active = false; unsubscribe(); };
  }, [service]);

  const signIn = useCallback(async (email: string, password: string) => {
    const signedIn = await service.signIn(email, password);
    setIdentity(signedIn);
    return signedIn;
  }, [service]);

  const signOut = useCallback(() => {
    service.signOut();
    setIdentity(null);
  }, [service]);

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
