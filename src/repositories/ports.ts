import type { Credential, User } from "../domain/auth.ts";
import type { Booking, Instalment, Message, Payment, Quotation } from "../domain/booking.ts";
import type { AuditEntry, Complaint, Notification } from "../domain/platform.ts";
import type { BlockedDate, Bundle, Category, PricingPackage, Review, VendorProfile, VendorService } from "../domain/vendor.ts";
import type { BudgetCategory, Expense, Guest, Note, Task, Wedding, WeddingEvent, WeddingTable } from "../domain/wedding.ts";
import type { CollectionRepository, ReadRepository } from "./shared/collection-repository.ts";

/** Every saved collection, by interface only. Services pick the ones they need with `Pick<Repositories, ...>`. */
export type Repositories = {
  users: CollectionRepository<User>;
  credentials: CollectionRepository<Credential>;
  categories: CollectionRepository<Category>;
  vendors: CollectionRepository<VendorProfile>;
  services: CollectionRepository<VendorService>;
  packages: CollectionRepository<PricingPackage>;
  blockedDates: CollectionRepository<BlockedDate>;
  reviews: CollectionRepository<Review>;
  bundles: ReadRepository<Bundle>;
  bookings: CollectionRepository<Booking>;
  quotations: CollectionRepository<Quotation>;
  instalments: CollectionRepository<Instalment>;
  payments: CollectionRepository<Payment>;
  messages: CollectionRepository<Message>;
  weddings: CollectionRepository<Wedding>;
  events: CollectionRepository<WeddingEvent>;
  tables: CollectionRepository<WeddingTable>;
  guests: CollectionRepository<Guest>;
  tasks: CollectionRepository<Task>;
  budgets: CollectionRepository<BudgetCategory>;
  expenses: CollectionRepository<Expense>;
  notes: CollectionRepository<Note>;
  complaints: CollectionRepository<Complaint>;
  notifications: CollectionRepository<Notification>;
  audit: CollectionRepository<AuditEntry>;
};
