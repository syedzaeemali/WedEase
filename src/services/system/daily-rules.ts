import { instalmentLifecycle, quotationLifecycle } from "../../domain/booking.ts";
import { move } from "../../domain/lifecycle.ts";
import { getTaskStatus } from "../../domain/wedding.ts";
import { daysBetween } from "../../lib/dates.ts";
import { timestamp, today } from "./clock.ts";
import type { Needs } from "./runtime.ts";

const reminderDays = 3;

/** Rules that depend only on the date. They run when a portal opens and when the demo clock moves. Running twice changes nothing. */
export class DailyRules {
  private readonly deps: Needs<"quotations" | "bookings" | "instalments" | "tasks" | "weddings">;
  private latest: Promise<void> = Promise.resolve();

  constructor(deps: Needs<"quotations" | "bookings" | "instalments" | "tasks" | "weddings">) {
    this.deps = deps;
  }

  /** Runs wait for each other, so two calls at once cannot send the same notice twice. */
  run(): Promise<void> {
    this.latest = this.latest.catch(() => undefined).then(() => this.runAll());
    return this.latest;
  }

  private async runAll(): Promise<void> {
    await this.expireQuotations();
    await this.flagOverduePayments();
    await this.remindAboutPayments();
    await this.remindAboutTasks();
  }

  /** The vendor can send a new quotation, so the booking goes back to "requested". */
  private async expireQuotations(): Promise<void> {
    const now = today(this.deps.clock);
    for (const quotation of (await this.deps.quotations.list()).filter((item) => item.status === "sent" && item.validUntil < now)) {
      await this.deps.quotations.save({ ...quotation, status: move(quotationLifecycle, "quotation", quotation.status, "expired") });
      const booking = await this.deps.bookings.getById(quotation.bookingId);
      if (booking?.status !== "quoted") continue;
      const reopened = { ...booking, status: "requested" as const, updatedAt: timestamp(this.deps.clock) };
      await this.deps.bookings.save(reopened);
      await this.deps.bus.publish({ type: "quotation.expired", quotation, booking: reopened });
    }
  }

  private async flagOverduePayments(): Promise<void> {
    const now = today(this.deps.clock);
    for (const instalment of (await this.deps.instalments.list()).filter((item) => item.status === "scheduled" && item.dueDate < now)) {
      await this.deps.instalments.save({ ...instalment, status: move(instalmentLifecycle, "payment", instalment.status, "overdue") });
      const booking = await this.deps.bookings.getById(instalment.bookingId);
      if (booking) await this.deps.bus.publish({ type: "payment.overdue", booking, instalment });
    }
  }

  private async remindAboutPayments(): Promise<void> {
    const now = today(this.deps.clock);
    for (const instalment of (await this.deps.instalments.list()).filter((item) => item.status === "scheduled" && daysBetween(now, item.dueDate) <= reminderDays)) {
      const booking = await this.deps.bookings.getById(instalment.bookingId);
      if (booking) await this.deps.bus.publish({ type: "payment.due", booking, instalment });
    }
  }

  private async remindAboutTasks(): Promise<void> {
    const now = today(this.deps.clock);
    const [tasks, weddings] = await Promise.all([this.deps.tasks.list(), this.deps.weddings.list()]);
    for (const task of tasks) {
      const wedding = weddings.find((item) => item.id === task.weddingId);
      if (!wedding || !task.deadline || daysBetween(now, task.deadline) > reminderDays) continue;
      if (getTaskStatus(task, tasks.filter((item) => item.weddingId === task.weddingId)) === "Done") continue;
      await this.deps.bus.publish({ type: "task.due", task, wedding });
    }
  }
}
