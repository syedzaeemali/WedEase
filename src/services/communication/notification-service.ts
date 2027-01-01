import type { Identity } from "../../domain/auth.ts";
import { newestFirst, openStatuses } from "../../domain/booking.ts";
import type { Notification } from "../../domain/platform.ts";
import type { Note } from "../../domain/wedding.ts";
import type { Needs } from "../system/runtime.ts";

export class NotificationService {
  private readonly identity: Identity;
  private readonly deps: Needs<"notifications" | "notes" | "bookings" | "weddings">;

  constructor(identity: Identity, deps: Needs<"notifications" | "notes" | "bookings" | "weddings">) {
    this.identity = identity;
    this.deps = deps;
  }

  async list(): Promise<Notification[]> {
    return newestFirst((await this.deps.notifications.list()).filter((item) => item.userId === this.identity.id));
  }

  async markAllRead(): Promise<void> {
    for (const item of (await this.list()).filter((notification) => !notification.read)) await this.deps.notifications.save({ ...item, read: true });
  }

  /** Planner notes for the couple's own wedding, or for the weddings a vendor is working on. */
  async listNotes(): Promise<Note[]> {
    const [notes, bookings, weddings] = await Promise.all([this.deps.notes.list(), this.deps.bookings.list(), this.deps.weddings.list()]);
    const ids = this.identity.role === "vendor"
      ? bookings.filter((booking) => booking.vendorId === this.identity.vendorId && openStatuses.includes(booking.status)).map((booking) => booking.weddingId)
      : weddings.filter((wedding) => wedding.coupleId === this.identity.id).map((wedding) => wedding.id);
    return newestFirst(notes.filter((note) => ids.includes(note.weddingId)));
  }
}
