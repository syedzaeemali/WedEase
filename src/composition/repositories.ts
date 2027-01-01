import audit from "../data/audit_log.json";
import blockedDates from "../data/availability.json";
import bookings from "../data/bookings.json";
import budgets from "../data/budget.json";
import bundles from "../data/bundles.json";
import categories from "../data/categories.json";
import complaints from "../data/complaints.json";
import credentials from "../data/credentials.json";
import events from "../data/events.json";
import expenses from "../data/expenses.json";
import guests from "../data/guests.json";
import messages from "../data/messages.json";
import notes from "../data/notes.json";
import notifications from "../data/notifications.json";
import packages from "../data/packages.json";
import instalments from "../data/payment_schedules.json";
import payments from "../data/payments.json";
import quotations from "../data/quotations.json";
import reviews from "../data/reviews.json";
import services from "../data/services.json";
import tables from "../data/tables.json";
import tasks from "../data/tasks.json";
import users from "../data/users.json";
import vendors from "../data/vendors.json";
import weddings from "../data/weddings.json";
import { isCredential, isUser } from "../domain/auth";
import { isBooking, isInstalment, isMessage, isPayment, isQuotation } from "../domain/booking";
import { isAuditEntry, isComplaint, isNotification } from "../domain/platform";
import { isBlockedDate, isBundle, isCategory, isPricingPackage, isReview, isVendorProfile, isVendorService } from "../domain/vendor";
import { isBudgetCategory, isExpense, isGuest, isNote, isTask, isWedding, isWeddingEvent, isWeddingTable } from "../domain/wedding";
import { BrowserSessionRepository } from "../repositories/auth/session-repository";
import type { Repositories } from "../repositories/ports";
import type { ChangeSource, Entity } from "../repositories/shared/collection-repository";
import { LocalStorageCollection } from "../repositories/shared/local-storage-collection";
import { BrowserClockStorage } from "../repositories/system/clock-storage";

const sources: ChangeSource[] = [];

/** JSON seeds are typed as plain strings, so each collection checks them with the same guard as saved data. */
function collection<T extends Entity>(name: string, seed: unknown[], isValid: (value: unknown) => value is T): LocalStorageCollection<T> {
  const created = new LocalStorageCollection<T>({ key: `wedease.v2.${name}`, label: name, seed: seed.filter(isValid), isValid });
  sources.push(created);
  return created;
}

/** The one place that picks concrete storage. Moving to a server means changing this file, not the services or screens. */
export const repositories: Repositories = {
  users: collection("users", users, isUser),
  credentials: collection("credentials", credentials, isCredential),
  categories: collection("categories", categories, isCategory),
  vendors: collection("vendors", vendors, isVendorProfile),
  services: collection("services", services, isVendorService),
  packages: collection("packages", packages, isPricingPackage),
  blockedDates: collection("availability", blockedDates, isBlockedDate),
  reviews: collection("reviews", reviews, isReview),
  bundles: collection("bundles", bundles, isBundle),
  bookings: collection("bookings", bookings, isBooking),
  quotations: collection("quotations", quotations, isQuotation),
  instalments: collection("payment_schedules", instalments, isInstalment),
  payments: collection("payments", payments, isPayment),
  messages: collection("messages", messages, isMessage),
  weddings: collection("weddings", weddings, isWedding),
  events: collection("events", events, isWeddingEvent),
  tables: collection("tables", tables, isWeddingTable),
  guests: collection("guests", guests, isGuest),
  tasks: collection("tasks", tasks, isTask),
  budgets: collection("budget", budgets, isBudgetCategory),
  expenses: collection("expenses", expenses, isExpense),
  notes: collection("notes", notes, isNote),
  complaints: collection("complaints", complaints, isComplaint),
  notifications: collection("notifications", notifications, isNotification),
  audit: collection("audit_log", audit, isAuditEntry),
};

export const session = new BrowserSessionRepository();
export const clockStorage = new BrowserClockStorage();
sources.push(clockStorage);

/** One signal for "some saved data changed", in this tab or another one. */
export const dataChanges: ChangeSource = {
  subscribe(listener) {
    const unsubscribers = sources.map((source) => source.subscribe(listener));
    return () => { for (const unsubscribe of unsubscribers) unsubscribe(); };
  },
};

/** Removes every WedEase record from this browser. The seed files are used again on the next read. */
export function clearDemoData(): void {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    for (const key of Object.keys(storage)) if (key.startsWith("wedease.")) storage.removeItem(key);
  }
}
