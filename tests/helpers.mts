import { readFileSync } from "node:fs";
import type { Identity, User } from "../src/features/auth/model.ts";
import type { Booking } from "../src/features/booking/model.ts";
import type { Client, PlannerEvent, PlannerTask } from "../src/features/planner/model.ts";
import type { PricingPackage, VendorProfile, VendorService } from "../src/features/vendor/model.ts";
import type { AuditEntry } from "../src/features/admin/model.ts";
import { MemoryCollection } from "../src/repositories/shared/memory-collection.ts";

export function readSeed<T>(path: string): T[] {
  return JSON.parse(readFileSync(new URL(`../src/data/${path}`, import.meta.url), "utf8")) as T[];
}

/** Fresh in-memory copies of the demo data, so tests never share state or touch a browser. */
export function makeRepositories() {
  return {
    users: new MemoryCollection<User>(readSeed("auth/users.json")),
    vendors: new MemoryCollection<VendorProfile>(readSeed("marketplace/vendors.json")),
    services: new MemoryCollection<VendorService>(readSeed("marketplace/services.json")),
    packages: new MemoryCollection<PricingPackage>(readSeed("marketplace/packages.json")),
    bookings: new MemoryCollection<Booking>(readSeed("marketplace/bookings.json")),
    clients: new MemoryCollection<Client>(readSeed("planner/clients.json")),
    events: new MemoryCollection<PlannerEvent>(readSeed("planner/events.json")),
    tasks: new MemoryCollection<PlannerTask>(readSeed("planner/tasks.json")),
    audit: new MemoryCollection<AuditEntry>(),
  };
}

const identity = (id: string, role: Identity["role"], vendorId: string | null = null): Identity =>
  ({ id, name: id, email: `${id}@wedease.example`, role, vendorId });

export const ayesha = identity("user-couple-ayesha", "couple");
export const hina = identity("user-couple-hina", "couple");
export const wildflower = identity("user-wildflower", "vendor", "wildflower-decor");
export const noor = identity("user-noor", "vendor", "noor-catering");
export const sana = identity("user-planner-sana", "planner");
export const bilal = identity("user-planner-bilal", "planner");
export const admin = identity("user-admin", "admin");

/** Noon local time on 1 January 2027. */
export const fixedNow = () => new Date(2027, 0, 1, 12);

export function sequence(prefix: string): () => string {
  let next = 0;
  return () => `${prefix}-${++next}`;
}
