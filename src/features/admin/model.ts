import { hasStrings, isRecord } from "../../lib/guards.ts";
import type { User, UserRole } from "../auth/model.ts";
import { countByStatus, type Booking, type BookingStatus } from "../booking/model.ts";
import type { VendorCategory, VendorProfile } from "../vendor/model.ts";

export type AuditEntry = {
  id: string;
  at: string;
  actorId: string;
  actorName: string;
  action: string;
  targetId: string;
  targetName: string;
};

export type ReportFilters = { category: VendorCategory | "All"; from: string; to: string };
export type SystemReport = {
  usersByRole: Record<UserRole, number>;
  inactiveUsers: number;
  activeVendors: number;
  inactiveVendors: number;
  bookings: number;
  bookingsByStatus: Record<BookingStatus, number>;
  /** Price snapshots of confirmed and completed bookings. It is booked value, not money received. */
  bookedValue: number;
  topVendors: { vendorId: string; name: string; bookings: number; value: number }[];
};

export const noReportFilters: ReportFilters = { category: "All", from: "", to: "" };

/** Pure calculation: every number comes from saved records. */
export function buildReport(users: User[], vendors: VendorProfile[], bookings: Booking[], filters: ReportFilters = noReportFilters): SystemReport {
  const usersByRole: Record<UserRole, number> = { couple: 0, vendor: 0, planner: 0, admin: 0 };
  for (const user of users) usersByRole[user.role] += 1;

  const includedVendors = vendors.filter((vendor) => filters.category === "All" || vendor.category === filters.category);
  const vendorIds = new Set(includedVendors.map((vendor) => vendor.id));
  const included = bookings.filter((booking) => vendorIds.has(booking.vendorId) &&
    (!filters.from || booking.eventDate >= filters.from) && (!filters.to || booking.eventDate <= filters.to));
  const agreed = included.filter((booking) => booking.status === "confirmed" || booking.status === "completed");

  return {
    usersByRole,
    inactiveUsers: users.filter((user) => !user.active).length,
    activeVendors: includedVendors.filter((vendor) => vendor.status === "active").length,
    inactiveVendors: includedVendors.filter((vendor) => vendor.status === "inactive").length,
    bookings: included.length,
    bookingsByStatus: countByStatus(included),
    bookedValue: agreed.reduce((total, booking) => total + booking.totalPrice, 0),
    topVendors: includedVendors.map((vendor) => {
      const own = agreed.filter((booking) => booking.vendorId === vendor.id);
      return { vendorId: vendor.id, name: vendor.businessName, bookings: own.length, value: own.reduce((total, booking) => total + booking.totalPrice, 0) };
    }).filter((vendor) => vendor.bookings > 0).sort((left, right) => right.value - left.value).slice(0, 5),
  };
}

export function isAuditEntry(value: unknown): value is AuditEntry {
  return isRecord(value) && hasStrings(value, ["id", "at", "actorId", "actorName", "action", "targetId", "targetName"]);
}
