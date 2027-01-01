import { isAgreed, netPaid, type Booking } from "../../domain/booking.ts";
import { confirmedGuests } from "../../domain/wedding.ts";
import { ConflictError } from "../../lib/errors.ts";
import type { BookingWorkflow } from "../booking/booking-workflow.ts";
import { timestamp } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";

/** An agreed booking becomes an expense. After a cancellation only the money that was not refunded stays. */
export function keepBudgetInStep(deps: Needs<"expenses" | "payments">): void {
  deps.bus.on("booking.changed", async ({ booking }) => {
    const id = `expense-${booking.id}`;
    const amount = isAgreed(booking) ? booking.totalPrice : netPaid(await deps.payments.list(), booking.id);
    if (amount <= 0) {
      if (await deps.expenses.getById(id)) await deps.expenses.delete(id);
      return;
    }
    await deps.expenses.save({
      id, weddingId: booking.weddingId, category: booking.category, amount, date: booking.eventDate, bookingId: booking.id,
      title: isAgreed(booking) ? `${booking.vendorName}: ${booking.serviceName}` : `${booking.vendorName}: cancellation cost`,
    });
  });
}

/** When one couple secures a vendor, other couples asking for that date hear at once instead of waiting. */
export function closeRivalRequests(deps: Needs<"bookings" | "quotations">): void {
  deps.bus.on("booking.changed", async ({ booking }) => {
    if (booking.status !== "accepted") return;
    const rivals = (await deps.bookings.list()).filter((other) => other.vendorId === booking.vendorId && other.eventDate === booking.eventDate &&
      other.coupleId !== booking.coupleId && (other.status === "requested" || other.status === "quoted"));
    for (const rival of rivals) {
      const open = (await deps.quotations.list()).find((item) => item.bookingId === rival.id && item.status === "sent");
      if (open) await deps.quotations.save({ ...open, status: "rejected" });
      const declined: Booking = { ...rival, status: "declined", statusReason: "The vendor was booked by another couple for this date.", updatedAt: timestamp(deps.clock) };
      await deps.bookings.save(declined);
      await deps.bus.publish({ type: "booking.changed", booking: declined, by: "vendor" });
    }
  });
}

/** Requests that follow the guest list are priced again whenever the confirmed guests change. */
export function followGuestCount(deps: Needs<"bookings" | "guests">, workflow: BookingWorkflow): void {
  deps.bus.on("guests.changed", async ({ weddingId }) => {
    const guests = (await deps.guests.list()).filter((guest) => guest.weddingId === weddingId);
    for (const booking of (await deps.bookings.list()).filter((item) => item.weddingId === weddingId && item.followsGuests && item.status === "requested" && item.eventId)) {
      const count = confirmedGuests(guests, booking.eventId!);
      if (count === 0 || count === booking.quantity) continue;
      try {
        await workflow.reprice(booking, count);
      } catch (error) {
        // The guest is already saved, so the couple is told about the caterer's limit instead of losing the change.
        if (!(error instanceof ConflictError)) throw error;
        await deps.bus.publish({ type: "guests.tooMany", booking, reason: error.message });
      }
    }
  });
}

export function recordAudit(deps: Needs<"audit">): void {
  deps.bus.on("admin.acted", async ({ actorName, action, targetName }) => {
    await deps.audit.save({ id: `audit-${deps.createId()}`, actorName, action, targetName, createdAt: timestamp(deps.clock) });
  });
}

/** Price and refund rules decide money, so the admin can see who changed them. */
export function recordRuleChanges(deps: Needs<"audit">): void {
  deps.bus.on("vendor.rulesChanged", async ({ vendor }) => {
    await deps.audit.save({ id: `audit-${deps.createId()}`, actorName: vendor.businessName, action: "Price and refund rules changed", targetName: vendor.businessName, createdAt: timestamp(deps.clock) });
  });
}

/** Turns events into notices for the people who did not cause them. */
export function sendNotifications(deps: Needs<"notifications" | "users" | "bookings" | "weddings">): void {
  const { bus } = deps;
  const notify = async (userId: string | null | undefined, text: string, href: string, fixedId?: string) => {
    if (!userId) return;
    const id = fixedId ?? `notice-${deps.createId()}`;
    if (fixedId && await deps.notifications.getById(id)) return;
    await deps.notifications.save({ id, userId, text, href, read: false, createdAt: timestamp(deps.clock) });
  };
  const vendorUser = async (vendorId: string) => (await deps.users.list()).find((user) => user.vendorId === vendorId)?.id;
  const toVendor = async (vendorId: string, text: string, href: string, fixedId?: string) => notify(await vendorUser(vendorId), text, href, fixedId);
  const toAdmins = async (text: string, href: string) => {
    for (const admin of (await deps.users.list()).filter((user) => user.role === "admin")) await notify(admin.id, text, href);
  };
  const name = (booking: Booking) => `${booking.serviceName} on ${booking.eventDate}`;

  bus.on("booking.requested", ({ booking }) => toVendor(booking.vendorId, `${booking.coupleName} requested ${name(booking)}.`, "/vendor/bookings"));
  bus.on("booking.changed", async ({ booking, by }) => {
    if (booking.status === "quoted" || booking.status === "requested") return;
    const reason = booking.statusReason ? ` Reason: ${booking.statusReason}` : "";
    if (by === "vendor") await notify(booking.coupleId, `${booking.vendorName}: ${name(booking)} is now ${booking.status}.${reason}`, "/couple/bookings");
    else await toVendor(booking.vendorId, `${booking.coupleName}: ${name(booking)} is now ${booking.status}.${reason}`, "/vendor/bookings");
  });
  bus.on("quotation.sent", ({ booking, quotation }) => notify(booking.coupleId, `${booking.vendorName} sent a quotation for ${name(booking)}. It is valid until ${quotation.validUntil}.`, "/couple/bookings"));
  bus.on("quotation.countered", ({ booking, quotation }) => toVendor(booking.vendorId, `${booking.coupleName} offered Rs. ${quotation.counterAmount?.toLocaleString("en-PK")} for ${name(booking)}.`, "/vendor/bookings"));
  bus.on("quotation.expired", async ({ booking }) => {
    await notify(booking.coupleId, `The quotation from ${booking.vendorName} expired.`, "/couple/bookings");
    await toVendor(booking.vendorId, `Your quotation for ${booking.coupleName} expired. You can send a new one.`, "/vendor/bookings");
  });
  bus.on("payment.received", ({ booking, amount }) => toVendor(booking.vendorId, `${booking.coupleName} paid Rs. ${amount.toLocaleString("en-PK")}.`, "/vendor/bookings"));
  bus.on("payment.refunded", ({ booking, amount }) => notify(booking.coupleId, `Rs. ${amount.toLocaleString("en-PK")} was refunded for ${name(booking)}.`, "/couple/bookings"));
  bus.on("payment.due", ({ booking, instalment }) => notify(booking.coupleId,
    `Reminder: ${instalment.label} for ${booking.vendorName} is due on ${instalment.dueDate}.`, "/couple/bookings", `notice-pay-${instalment.id}`));
  bus.on("payment.overdue", async ({ booking, instalment }) => {
    await notify(booking.coupleId, `${instalment.label} for ${booking.vendorName} is overdue.`, "/couple/bookings");
    await toVendor(booking.vendorId, `${instalment.label} from ${booking.coupleName} is overdue.`, "/vendor/bookings");
  });
  bus.on("message.sent", ({ booking, message, from }) => from === "vendor"
    ? notify(booking.coupleId, `New message from ${message.senderName}.`, "/couple/bookings")
    : toVendor(booking.vendorId, `New message from ${message.senderName}.`, "/vendor/bookings"));
  bus.on("task.assigned", async ({ task, wedding }) => {
    if (task.assignee === "planner") await notify(wedding.plannerId, `Task for you: ${task.title} (${wedding.coupleNames}).`, `/planner/weddings/${wedding.id}`);
    else if (task.assignee !== "couple") await toVendor(task.assignee, `Task for you: ${task.title} (${wedding.coupleNames}).`, "/vendor/tasks");
    else if (wedding.plannerId) await notify(wedding.coupleId, `New task: ${task.title}.`, "/couple/tasks");
  });
  // The ID is fixed, so a reminder is sent once for each task and deadline.
  bus.on("task.due", ({ task, wedding }) => {
    const text = `Reminder: "${task.title}" is due on ${task.deadline}.`;
    const id = `notice-due-${task.id}-${task.deadline}`;
    if (task.assignee === "couple") return notify(wedding.coupleId, text, "/couple/tasks", id);
    if (task.assignee === "planner") return notify(wedding.plannerId, text, `/planner/weddings/${wedding.id}`, id);
    return toVendor(task.assignee, text, "/vendor/tasks", id);
  });
  bus.on("guests.tooMany", ({ booking, reason }) => notify(booking.coupleId, `${booking.vendorName}: ${reason}`, "/couple/bookings"));
  bus.on("planner.requested", ({ wedding, plannerName }) => notify(wedding.coupleId, `${plannerName} asked to plan your wedding.`, "/couple/details"));
  bus.on("planner.answered", ({ wedding, plannerId, accepted }) => notify(plannerId, `${wedding.coupleNames} ${accepted ? "accepted" : "declined"} your request.`, "/planner"));
  bus.on("note.posted", async ({ note, wedding }) => {
    await notify(wedding.coupleId, `${note.authorName} posted a note.`, "/couple/notices");
    const vendors = new Set((await deps.bookings.list()).filter((booking) => booking.weddingId === wedding.id && !["declined", "cancelled", "completed"].includes(booking.status)).map((booking) => booking.vendorId));
    for (const vendorId of vendors) await toVendor(vendorId, `${note.authorName} posted a note for ${wedding.coupleNames}.`, "/vendor/notices");
  });
  bus.on("vendor.registered", ({ vendor }) => toAdmins(`${vendor.businessName} registered and is waiting for review.`, "/admin/vendors"));
  bus.on("vendor.statusChanged", ({ vendor }) => toVendor(vendor.id, `Your vendor account is now ${vendor.status}.`, "/vendor"));
  bus.on("complaint.filed", async ({ complaint }) => {
    await toAdmins(`${complaint.coupleName} filed a complaint about ${complaint.vendorName}.`, "/admin/complaints");
    await toVendor(complaint.vendorId, `${complaint.coupleName} filed a complaint. You can reply to it.`, "/vendor/complaints");
  });
  bus.on("complaint.updated", ({ complaint }) => notify(complaint.coupleId, `Your complaint about ${complaint.vendorName} is ${complaint.status}.`, "/couple/complaints"));
}
