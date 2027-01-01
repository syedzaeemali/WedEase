import type { Identity } from "../../domain/auth.ts";
import { bookingStatuses, netPaid, newestFirst, type Booking, type BookingStatus } from "../../domain/booking.ts";
import type { AuditEntry } from "../../domain/platform.ts";
import type { Wedding } from "../../domain/wedding.ts";
import { ValidationError } from "../../lib/errors.ts";
import { requireRole } from "../auth/access-policy.ts";
import type { ReadOnly } from "../system/read-only.ts";

export type PlatformSummary = { customers: number; vendors: number; planners: number; weddings: number; bookings: number; revenue: number; waitingVendors: number; openComplaints: number };
export type ReportFilters = { from: string; to: string };
export type PlatformReport = {
  revenueByCategory: { name: string; value: number }[];
  topVendors: { name: string; value: number; bookings: number }[];
  bookingsByMonth: { name: string; value: number }[];
  bookingsByStatus: { name: BookingStatus; value: number }[];
};
export type WeddingRow = Wedding & { plannerName: string | null; bookings: number; events: number };

/** Reads records for the admin and changes nothing. */
export class ReportService {
  private readonly sources: ReadOnly<"users" | "vendors" | "weddings" | "events" | "bookings" | "payments" | "complaints" | "audit">;

  constructor(admin: Identity, sources: ReadOnly<"users" | "vendors" | "weddings" | "events" | "bookings" | "payments" | "complaints" | "audit">) {
    requireRole(admin, "admin");
    this.sources = sources;
  }

  async getSummary(): Promise<PlatformSummary> {
    const [users, vendors, weddings, bookings, payments, complaints] = await Promise.all([
      this.sources.users.list(), this.sources.vendors.list(), this.sources.weddings.list(), this.sources.bookings.list(), this.sources.payments.list(), this.sources.complaints.list(),
    ]);
    return {
      customers: users.filter((user) => user.role === "couple").length, planners: users.filter((user) => user.role === "planner").length,
      vendors: vendors.filter((vendor) => vendor.status === "approved").length, weddings: weddings.length, bookings: bookings.length, revenue: netPaid(payments),
      waitingVendors: vendors.filter((vendor) => vendor.status === "registered" || vendor.status === "under review").length,
      openComplaints: complaints.filter((complaint) => complaint.status !== "Resolved").length,
    };
  }

  /** Revenue is money received minus refunds. The dates filter the event date of each booking. */
  async getReport({ from, to }: ReportFilters): Promise<PlatformReport> {
    if (from && to && from > to) throw new ValidationError("The start date must be before the end date.");
    const [allBookings, payments] = await Promise.all([this.sources.bookings.list(), this.sources.payments.list()]);
    const bookings = allBookings.filter((booking) => (!from || booking.eventDate >= from) && (!to || booking.eventDate <= to));
    const sumBy = (key: (booking: Booking) => string, value: (booking: Booking) => number) => {
      const totals = new Map<string, number>();
      for (const booking of bookings) totals.set(key(booking), (totals.get(key(booking)) ?? 0) + value(booking));
      return [...totals].map(([name, total]) => ({ name, value: total }));
    };
    const revenue = (booking: Booking) => netPaid(payments, booking.id);
    const highest = (left: { value: number }, right: { value: number }) => right.value - left.value;
    return {
      revenueByCategory: sumBy((booking) => booking.category, revenue).filter((row) => row.value > 0).sort(highest),
      topVendors: sumBy((booking) => booking.vendorName, revenue).filter((row) => row.value > 0).sort(highest).slice(0, 5)
        .map((row) => ({ ...row, bookings: bookings.filter((booking) => booking.vendorName === row.name).length })),
      bookingsByMonth: sumBy((booking) => booking.createdAt.slice(0, 7), () => 1).sort((left, right) => left.name.localeCompare(right.name)),
      bookingsByStatus: bookingStatuses.map((name) => ({ name, value: bookings.filter((booking) => booking.status === name).length })),
    };
  }

  async listWeddings(): Promise<WeddingRow[]> {
    const [weddings, users, bookings, events] = await Promise.all([this.sources.weddings.list(), this.sources.users.list(), this.sources.bookings.list(), this.sources.events.list()]);
    return weddings.map((wedding) => ({
      ...wedding, plannerName: users.find((user) => user.id === wedding.plannerId)?.name ?? null,
      bookings: bookings.filter((booking) => booking.weddingId === wedding.id).length, events: events.filter((event) => event.weddingId === wedding.id).length,
    }));
  }

  async listBookings(): Promise<Booking[]> {
    return newestFirst(await this.sources.bookings.list());
  }

  async listAudit(): Promise<AuditEntry[]> {
    return newestFirst(await this.sources.audit.list());
  }
}
