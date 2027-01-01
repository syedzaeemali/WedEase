import type { Repositories } from "../../repositories/ports.ts";
import type { BookingWorkflow } from "../booking/booking-workflow.ts";
import type { Runtime } from "../system/runtime.ts";
import { closeRivalRequests, followGuestCount, keepBudgetInStep, recordAudit, recordRuleChanges, sendNotifications } from "./subscribers.ts";

/** The app and the tests call this once, so both have the same reactions. */
export function registerSubscribers(deps: Repositories & Runtime, workflow: BookingWorkflow): void {
  keepBudgetInStep(deps);
  closeRivalRequests(deps);
  followGuestCount(deps, workflow);
  recordAudit(deps);
  recordRuleChanges(deps);
  sendNotifications(deps);
}
