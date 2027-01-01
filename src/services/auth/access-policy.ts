import type { Identity, UserRole } from "../../domain/auth.ts";
import type { Wedding } from "../../domain/wedding.ts";
import { AccessDeniedError, NotFoundError } from "../../lib/errors.ts";
import type { ReadRepository } from "../../repositories/shared/collection-repository.ts";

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

/** A wedding is open to its couple and to the planner the couple accepted. */
export function canManageWedding(identity: Identity, wedding: Wedding): boolean {
  return (identity.role === "couple" && wedding.coupleId === identity.id) ||
    (identity.role === "planner" && wedding.plannerId === identity.id);
}

export async function requireWedding(weddings: ReadRepository<Wedding>, identity: Identity, weddingId: string): Promise<Wedding> {
  const wedding = await weddings.getById(weddingId);
  if (!wedding) throw new NotFoundError("wedding");
  if (!canManageWedding(identity, wedding)) throw new AccessDeniedError();
  return wedding;
}
