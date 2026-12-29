import { buildReport, type ReportFilters, type SystemReport } from "../../features/admin/model.ts";
import type { Identity, User } from "../../features/auth/model.ts";
import type { Booking } from "../../features/booking/model.ts";
import type { VendorProfile } from "../../features/vendor/model.ts";
import { ValidationError } from "../../lib/validation.ts";
import type { ReadRepository } from "../../repositories/shared/collection-repository.ts";
import { requireRole } from "../auth/access-policy.ts";

type ReportSources = { users: ReadRepository<User>; vendors: ReadRepository<VendorProfile>; bookings: ReadRepository<Booking> };

export class ReportService {
  private readonly sources: ReportSources;

  constructor(actor: Identity, sources: ReportSources) {
    requireRole(actor, "admin");
    this.sources = sources;
  }

  async getReport(filters?: ReportFilters): Promise<SystemReport> {
    if (filters?.from && filters.to && filters.from > filters.to) throw new ValidationError("The start date must be before the end date.");
    const [users, vendors, bookings] = await Promise.all([
      this.sources.users.list(), this.sources.vendors.list(), this.sources.bookings.list(),
    ]);
    return buildReport(users, vendors, bookings, filters);
  }
}
