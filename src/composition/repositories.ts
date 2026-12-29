import credentialSeed from "../data/auth/credentials.json";
import userSeed from "../data/auth/users.json";
import bookingSeed from "../data/marketplace/bookings.json";
import packageSeed from "../data/marketplace/packages.json";
import serviceSeed from "../data/marketplace/services.json";
import vendorSeed from "../data/marketplace/vendors.json";
import clientSeed from "../data/planner/clients.json";
import eventSeed from "../data/planner/events.json";
import taskSeed from "../data/planner/tasks.json";
import { isAuditEntry, type AuditEntry } from "../features/admin/model";
import { isUser, type Credential, type User } from "../features/auth/model";
import { isBooking, type Booking } from "../features/booking/model";
import { isClient, isPlannerEvent, isPlannerTask, type Client, type PlannerEvent, type PlannerTask } from "../features/planner/model";
import {
  isPricingPackage, isVendorProfile, isVendorService,
  type PricingPackage, type VendorProfile, type VendorService,
} from "../features/vendor/model";
import { BrowserSessionRepository } from "../repositories/auth/session-repository";
import type { ReadRepository } from "../repositories/shared/collection-repository";
import { LocalStorageCollection } from "../repositories/shared/local-storage-collection";
import { MemoryCollection } from "../repositories/shared/memory-collection";

/**
 * Composition root: the one place that picks concrete storage for the shared records.
 * Replacing localStorage with an API means changing this file, not the services or screens.
 */
export const repositories = {
  users: new LocalStorageCollection<User>({ key: "wedease.users.v1", label: "users", seed: userSeed as User[], isValid: isUser }),
  /** Read-only: the demo sign-in details never change. */
  credentials: new MemoryCollection<Credential>(credentialSeed) as ReadRepository<Credential>,
  session: new BrowserSessionRepository(),
  vendors: new LocalStorageCollection<VendorProfile>({ key: "wedease.vendors.v1", label: "vendors", seed: vendorSeed as VendorProfile[], isValid: isVendorProfile }),
  services: new LocalStorageCollection<VendorService>({ key: "wedease.services.v1", label: "services", seed: serviceSeed as VendorService[], isValid: isVendorService }),
  packages: new LocalStorageCollection<PricingPackage>({ key: "wedease.packages.v1", label: "packages", seed: packageSeed, isValid: isPricingPackage }),
  bookings: new LocalStorageCollection<Booking>({ key: "wedease.bookings.v1", label: "bookings", seed: bookingSeed as Booking[], isValid: isBooking }),
  clients: new LocalStorageCollection<Client>({ key: "wedease.planner-clients.v1", label: "clients", seed: clientSeed, isValid: isClient }),
  plannerEvents: new LocalStorageCollection<PlannerEvent>({ key: "wedease.planner-events.v1", label: "events", seed: eventSeed as PlannerEvent[], isValid: isPlannerEvent }),
  plannerTasks: new LocalStorageCollection<PlannerTask>({ key: "wedease.planner-tasks.v1", label: "tasks", seed: taskSeed as PlannerTask[], isValid: isPlannerTask }),
  audit: new LocalStorageCollection<AuditEntry>({ key: "wedease.audit.v1", label: "audit entries", seed: [], isValid: isAuditEntry }),
};
