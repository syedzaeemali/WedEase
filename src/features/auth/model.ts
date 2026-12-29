import { hasStrings, isRecord, isStringOrNull } from "../../lib/guards.ts";

export const userRoles = ["couple", "vendor", "planner", "admin"] as const;
export type UserRole = (typeof userRoles)[number];

/** Shared user model. It never contains credentials. */
export type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  /** Set only for vendor accounts; links the account to its vendor profile. */
  vendorId: string | null;
};

/** Contract consumed by every portal: who is signed in and what they own. */
export type Identity = Omit<User, "active">;

/** Kept apart from User so screens that list users cannot reach password hashes. */
export type Credential = { id: string; salt: string; hash: string };

export const roleHome: Record<UserRole, string> = {
  couple: "/couple",
  vendor: "/vendor",
  planner: "/planner",
  admin: "/admin",
};

export const roleLabel: Record<UserRole, string> = {
  couple: "Couple",
  vendor: "Vendor",
  planner: "Planner",
  admin: "Admin",
};

export function toIdentity(user: User): Identity {
  return { id: user.id, name: user.name, email: user.email, role: user.role, vendorId: user.vendorId };
}

export function isUser(value: unknown): value is User {
  return isRecord(value) && hasStrings(value, ["id", "name", "email"]) &&
    userRoles.includes(value.role as UserRole) && typeof value.active === "boolean" && isStringOrNull(value.vendorId);
}
