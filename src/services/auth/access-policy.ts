import type { Identity, UserRole } from "../../features/auth/model.ts";

export class AccessDeniedError extends Error {
  constructor(message = "You do not have permission to do that.") {
    super(message);
    this.name = "AccessDeniedError";
  }
}

/** Each portal belongs to exactly one role. */
export function canAccessPortal(identity: Identity, portal: UserRole): boolean {
  return identity.role === portal;
}

/** Services call this too, so hiding a page is never the only check. */
export function requireRole(identity: Identity, role: UserRole): void {
  if (!canAccessPortal(identity, role)) throw new AccessDeniedError();
}

export function requireVendorId(identity: Identity): string {
  requireRole(identity, "vendor");
  if (!identity.vendorId) throw new AccessDeniedError("This account is not linked to a vendor profile.");
  return identity.vendorId;
}
