import type { Identity } from "../../features/auth/model.ts";
import { oneOf, ValidationError } from "../../lib/validation.ts";
import { vendorStatuses, type VendorProfile, type VendorStatus } from "../../features/vendor/model.ts";
import type { CollectionRepository } from "../../repositories/shared/collection-repository.ts";
import { requireRole } from "../auth/access-policy.ts";
import type { AuditLog } from "./audit-log.ts";

/** Admins control only the listing status. Editing the profile stays in the Vendor Portal. */
export class VendorAdminService {
  private readonly vendors: CollectionRepository<VendorProfile>;
  private readonly audit: AuditLog;

  constructor(actor: Identity, vendors: CollectionRepository<VendorProfile>, audit: AuditLog) {
    requireRole(actor, "admin");
    this.vendors = vendors;
    this.audit = audit;
  }

  async list(): Promise<VendorProfile[]> {
    return this.vendors.list();
  }

  async setStatus(vendorId: string, status: VendorStatus): Promise<void> {
    oneOf(status, vendorStatuses, "vendor status");
    const vendor = await this.vendors.getById(vendorId);
    if (!vendor) throw new ValidationError("That vendor no longer exists.");
    if (vendor.status === status) return;
    await this.vendors.save({ ...vendor, status });
    await this.audit.record(status === "active" ? "Activated vendor listing" : "Deactivated vendor listing", {
      id: vendor.id, name: vendor.businessName,
    });
  }
}
