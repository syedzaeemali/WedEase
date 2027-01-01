import { shape } from "../lib/guards.ts";

export const userRoles = ["couple", "vendor", "planner", "admin"] as const;
export type UserRole = (typeof userRoles)[number];

/** Shared user model. It never contains credentials. */
export type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  /** Couples, planners and admins only. A vendor account follows VendorProfile.status, so there is one status per account. */
  active: boolean;
  /** Set only for vendor accounts; links the account to its vendor profile. */
  vendorId: string | null;
};

/** Contract consumed by every portal: who is signed in and what they own. */
export type Identity = Omit<User, "active">;

/** Kept apart from User so screens that list users cannot reach password hashes. */
export type Credential = { id: string; salt: string; hash: string };

export const roleHome: Record<UserRole, string> = { couple: "/couple", vendor: "/vendor", planner: "/planner", admin: "/admin" };
export const roleLabel: Record<UserRole, string> = { couple: "Couple", vendor: "Vendor", planner: "Planner", admin: "Admin" };

export function toIdentity({ id, name, email, role, vendorId }: User): Identity {
  return { id, name, email, role, vendorId };
}

export const isUser = shape<User>({ id: "string", name: "string", email: "string", role: userRoles, active: "boolean", vendorId: "string?" });
export const isCredential = shape<Credential>({ id: "string", salt: "string", hash: "string" });
