import { readFileSync } from "node:fs";
import type { Identity } from "../src/domain/auth.ts";
import type { BookingRequestInput, QuotationInput } from "../src/domain/booking.ts";
import type { Repositories } from "../src/repositories/ports.ts";
import { MemoryCollection } from "../src/repositories/shared/memory-collection.ts";
import type { SessionRepository } from "../src/repositories/auth/session-repository.ts";
import { AccountAdminService } from "../src/services/admin/account-admin-service.ts";
import { CategoryService } from "../src/services/admin/category-service.ts";
import { ReportService } from "../src/services/admin/report-service.ts";
import { AuthService } from "../src/services/auth/auth-service.ts";
import type { PasswordHasher } from "../src/services/auth/password-hasher.ts";
import { RegistrationService } from "../src/services/auth/registration-service.ts";
import { BookingWorkflow } from "../src/services/booking/booking-workflow.ts";
import { CoupleBookingService } from "../src/services/booking/couple-booking-service.ts";
import { VendorBookingService } from "../src/services/booking/vendor-booking-service.ts";
import { ComplaintService } from "../src/services/communication/complaint-service.ts";
import { MessageService } from "../src/services/communication/message-service.ts";
import { NotificationService } from "../src/services/communication/notification-service.ts";
import { EventBus } from "../src/services/events/event-bus.ts";
import { registerSubscribers } from "../src/services/events/register-subscribers.ts";
import { BundleService } from "../src/services/marketplace/bundle-service.ts";
import { ReviewService } from "../src/services/marketplace/review-service.ts";
import { VendorDirectoryService } from "../src/services/marketplace/vendor-directory-service.ts";
import { PlannerService } from "../src/services/planner/planner-service.ts";
import { PriceCalculator } from "../src/services/pricing/price-calculator.ts";
import { DemoClock } from "../src/services/system/clock.ts";
import { DailyRules } from "../src/services/system/daily-rules.ts";
import { CatalogService } from "../src/services/vendor/catalog-service.ts";
import { VendorProfileService } from "../src/services/vendor/vendor-profile-service.ts";
import { BudgetService } from "../src/services/wedding/budget-service.ts";
import { EventService } from "../src/services/wedding/event-service.ts";
import { GuestService } from "../src/services/wedding/guest-service.ts";
import { TaskService } from "../src/services/wedding/task-service.ts";
import { WeddingService } from "../src/services/wedding/wedding-service.ts";

export const seed = (name: string) => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), "utf8"));

const plainPasswords: PasswordHasher = {
  verify: async (password, credential) => credential.hash === password,
  create: async (id, password) => ({ id, salt: "", hash: password }),
};

/** The whole app in memory: same services, same subscribers and same seed files, on 1 January 2027. */
export function createWorld() {
  const memory = (name: string) => new MemoryCollection<never>(seed(name));
  const repositories = {
    users: memory("users"), credentials: new MemoryCollection(seed("credentials").map((item: { id: string }) => ({ ...item, hash: "password" }))),
    categories: memory("categories"), vendors: memory("vendors"), services: memory("services"), packages: memory("packages"),
    blockedDates: memory("availability"), reviews: memory("reviews"), bundles: memory("bundles"), bookings: memory("bookings"), quotations: memory("quotations"),
    instalments: memory("payment_schedules"), payments: memory("payments"), messages: memory("messages"), weddings: memory("weddings"), events: memory("events"),
    tables: memory("tables"), guests: memory("guests"), tasks: memory("tasks"), budgets: memory("budget"), expenses: memory("expenses"), notes: memory("notes"),
    complaints: memory("complaints"), notifications: memory("notifications"), audit: memory("audit_log"),
  } as unknown as Repositories;
  let offset = 0;
  let ids = 0;
  let userId: string | null = null;
  const clock = new DemoClock({ load: () => offset, save: (days) => { offset = days; } }, () => new Date(2027, 0, 1, 12));
  const deps = { ...repositories, clock, bus: new EventBus(), createId: () => `new-${++ids}` };
  const prices = new PriceCalculator();
  const workflow = new BookingWorkflow(deps, prices);
  registerSubscribers(deps, workflow);
  const session: SessionRepository = { getUserId: () => userId, setUserId: (id) => { userId = id; }, clear: () => { userId = null; } };
  const rules = new DailyRules(deps);

  return {
    deps, prices, workflow, rules,
    auth: new AuthService({ ...repositories, session, passwords: plainPasswords }),
    registration: new RegistrationService(deps, plainPasswords),
    advance: async (days: number) => { clock.advance(days); await rules.run(); },
    couple(id = ayesha) {
      const bookings = new CoupleBookingService(id, deps, prices, workflow);
      return {
        bookings, wedding: new WeddingService(id, deps), events: new EventService(id, deps), guests: new GuestService(id, deps),
        tasks: new TaskService(id, deps, seed("task_templates")), budget: new BudgetService(id, deps), directory: new VendorDirectoryService(deps, prices),
        bundles: new BundleService(id, deps, prices, bookings), reviews: new ReviewService(id, deps), messages: new MessageService(id, deps),
        complaints: new ComplaintService(id, deps), notices: new NotificationService(id, deps),
      };
    },
    vendor(id = wildflower) {
      return {
        bookings: new VendorBookingService(id, deps, prices, workflow), profile: new VendorProfileService(id, deps), catalog: new CatalogService(id, deps),
        tasks: new TaskService(id, deps), messages: new MessageService(id, deps), complaints: new ComplaintService(id, deps), notices: new NotificationService(id, deps),
      };
    },
    planner(id = sana) {
      return { planner: new PlannerService(id, deps, new VendorDirectoryService(deps, prices)), events: new EventService(id, deps), tasks: new TaskService(id, deps, seed("task_templates")) };
    },
    admin() {
      return { accounts: new AccountAdminService(admin, deps), categories: new CategoryService(admin, deps), complaints: new ComplaintService(admin, deps), reports: new ReportService(admin, deps) };
    },
  };
}

function person(id: string): Identity {
  const user = seed("users").find((item: { id: string }) => item.id === id);
  if (!user) throw new Error(`No demo user ${id}`);
  return { id: user.id, name: user.name, email: user.email, role: user.role, vendorId: user.vendorId };
}

export const ayesha = person("user-couple-ayesha");
export const hina = person("user-couple-hina");
export const wildflower = person("user-wildflower");
export const noor = person("user-noor");
export const sana = person("user-planner-sana");
export const bilal = person("user-planner-bilal");
export const admin = person("user-admin");

export const request = (changes: Partial<BookingRequestInput> = {}): BookingRequestInput => ({
  vendorId: "wildflower-decor", serviceId: "service-wildflower-stage", packageId: null, eventId: null, eventDate: "2027-05-10",
  quantity: 1, followsGuests: false, notes: "", acceptOverBudget: true, ...changes,
});
export const quote = (changes: Partial<QuotationInput> = {}): QuotationInput => ({ baseAmount: 100_000, extras: [], discountPercent: 0, validDays: 14, note: "", ...changes });
