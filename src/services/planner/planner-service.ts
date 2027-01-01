import type { Identity } from "../../domain/auth.ts";
import { isAgreed, openStatuses, newestFirst, type Booking } from "../../domain/booking.ts";
import { confirmedGuests, mealTotals, summariseBudget, withTables, type BudgetSummary, type EventDetails, type MealPreference, type Note, type Wedding, type WeddingEvent } from "../../domain/wedding.ts";
import { ConflictError, NotFoundError } from "../../lib/errors.ts";
import { requiredText, validEmail } from "../../lib/validation.ts";
import { requireRole, requireWedding } from "../auth/access-policy.ts";
import type { VendorDirectoryService, VendorListing } from "../marketplace/vendor-directory-service.ts";
import { timestamp } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";

export type WeddingOverview = {
  wedding: Wedding;
  budget: BudgetSummary;
  guests: { total: number; confirmed: number };
  events: (EventDetails & { confirmedGuests: number; meals: Record<MealPreference, number> })[];
  bookings: Booking[];
  notes: Note[];
};
export type Clash = { date: string; text: string };
type PlannerNeeds = Needs<"weddings" | "users" | "events" | "tables" | "guests" | "budgets" | "expenses" | "bookings" | "notes">;

/** What a planner can see and do for the weddings they were accepted for. */
export class PlannerService {
  private readonly planner: Identity;
  private readonly deps: PlannerNeeds;
  private readonly directory: VendorDirectoryService;

  constructor(planner: Identity, deps: PlannerNeeds, directory: VendorDirectoryService) {
    requireRole(planner, "planner");
    this.planner = planner;
    this.deps = deps;
    this.directory = directory;
  }

  async listWeddings(): Promise<Wedding[]> {
    return (await this.deps.weddings.list()).filter((wedding) => wedding.plannerId === this.planner.id);
  }

  async listPendingRequests(): Promise<string[]> {
    return (await this.deps.weddings.list()).filter((wedding) => wedding.requestedPlannerId === this.planner.id).map((wedding) => wedding.coupleNames);
  }

  /** The planner must already know the couple's email. Couples are never listed for browsing. */
  async requestWedding(coupleEmail: string): Promise<void> {
    const email = validEmail(coupleEmail).toLowerCase();
    const couple = (await this.deps.users.list()).find((user) => user.role === "couple" && user.active && user.email.toLowerCase() === email);
    const wedding = couple ? (await this.deps.weddings.list()).find((item) => item.coupleId === couple.id) : null;
    if (!wedding) throw new NotFoundError("couple account");
    if (wedding.plannerId) throw new ConflictError("This couple already has a planner.");
    if (wedding.requestedPlannerId) throw new ConflictError("This couple is already answering a planner request.");
    const next = { ...wedding, requestedPlannerId: this.planner.id };
    await this.deps.weddings.save(next);
    await this.deps.bus.publish({ type: "planner.requested", wedding: next, plannerName: this.planner.name });
  }

  async getOverview(weddingId: string): Promise<WeddingOverview> {
    const wedding = await requireWedding(this.deps.weddings, this.planner, weddingId);
    const [events, tables, guests, budgets, expenses, bookings, notes] = await Promise.all([
      this.deps.events.list(), this.deps.tables.list(), this.deps.guests.list(), this.deps.budgets.list(), this.deps.expenses.list(), this.deps.bookings.list(), this.deps.notes.list(),
    ]);
    const mine = <T extends { weddingId: string }>(items: T[]) => items.filter((item) => item.weddingId === weddingId);
    const people = mine(guests);
    return {
      wedding, budget: summariseBudget(mine(budgets), mine(expenses)),
      guests: { total: people.length, confirmed: people.filter((guest) => guest.status === "Confirmed").length },
      events: mine(events).sort((left, right) => left.date.localeCompare(right.date))
        .map((event) => ({ ...withTables(event, tables), confirmedGuests: confirmedGuests(people, event.id), meals: mealTotals(people, event.id) })),
      bookings: newestFirst(mine(bookings)), notes: newestFirst(mine(notes)),
    };
  }

  async listEvents(): Promise<(WeddingEvent & { coupleNames: string })[]> {
    const weddings = await this.listWeddings();
    return (await this.deps.events.list()).flatMap((event) => {
      const wedding = weddings.find((item) => item.id === event.weddingId);
      return wedding ? [{ ...event, coupleNames: wedding.coupleNames }] : [];
    }).sort((left, right) => left.date.localeCompare(right.date));
  }

  /** Best-rated vendors who are free that day and fit what is left in the category budget. */
  async suggestVendors(eventId: string, category: string): Promise<{ budgetLeft: number | null; vendors: VendorListing[] }> {
    const event = await this.deps.events.getById(eventId);
    if (!event) throw new NotFoundError("event");
    const { budget, guests } = await this.getOverview(event.weddingId);
    const line = budget.lines.find((item) => item.category === category);
    const budgetLeft = line && line.budget > 0 ? line.remaining : null;
    if (budgetLeft !== null && budgetLeft <= 0) return { budgetLeft, vendors: [] };
    const found = await this.directory.search({
      query: "", category, city: "All", eventDate: event.date, guestCount: Math.max(guests.confirmed, 1), hours: 4, maxPrice: budgetLeft,
    });
    const sameCityFirst = (listing: VendorListing) => listing.vendor.city === event.city ? 0 : 1;
    return {
      budgetLeft,
      vendors: found.filter((listing) => listing.isAvailable)
        .sort((left, right) => sameCityFirst(left) - sameCityFirst(right) || (right.rating ?? 0) - (left.rating ?? 0) || left.estimatedPrice - right.estimatedPrice),
    };
  }

  /** Notes reach the couple and every vendor with an open booking in the wedding. */
  async postNote(weddingId: string, text: string): Promise<void> {
    const wedding = await requireWedding(this.deps.weddings, this.planner, weddingId);
    const note: Note = { id: `note-${this.deps.createId()}`, weddingId, authorName: this.planner.name, text: requiredText(text, "Note", 600), createdAt: timestamp(this.deps.clock) };
    await this.deps.notes.save(note);
    await this.deps.bus.publish({ type: "note.posted", note, wedding });
  }

  async findClashes(): Promise<Clash[]> {
    const events = (await this.listEvents()).filter((event) => event.status !== "cancelled");
    const ids = new Set(events.map((event) => event.id));
    const bookings = (await this.deps.bookings.list()).filter((booking) => booking.eventId !== null && ids.has(booking.eventId) && (isAgreed(booking) || openStatuses.includes(booking.status)));
    return findClashes(events, bookings);
  }
}

/** Pure rule: same place at the same time, or one vendor at two events that overlap. */
export function findClashes(events: (WeddingEvent & { coupleNames: string })[], bookings: Booking[]): Clash[] {
  const clashes: Clash[] = [];
  const title = (event: (typeof events)[number]) => `${event.name} (${event.coupleNames})`;
  events.forEach((first, index) => {
    for (const second of events.slice(index + 1)) {
      const overlap = first.date === second.date && first.startTime < second.endTime && second.startTime < first.endTime;
      if (!overlap) continue;
      if (first.venue.trim().toLowerCase() === second.venue.trim().toLowerCase() && first.city.trim().toLowerCase() === second.city.trim().toLowerCase()) {
        clashes.push({ date: first.date, text: `${title(first)} and ${title(second)} use ${first.venue} at the same time.` });
      }
      const vendorsOf = (eventId: string) => bookings.filter((booking) => booking.eventId === eventId);
      for (const booking of vendorsOf(first.id)) {
        if (vendorsOf(second.id).some((other) => other.vendorId === booking.vendorId)) {
          clashes.push({ date: first.date, text: `${booking.vendorName} is booked for ${title(first)} and ${title(second)}, which overlap.` });
        }
      }
    }
  });
  return clashes.filter((clash, index) => clashes.findIndex((other) => other.text === clash.text) === index);
}


