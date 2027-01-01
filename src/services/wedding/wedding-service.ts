import type { Identity } from "../../domain/auth.ts";
import type { Wedding, WeddingDetailsInput } from "../../domain/wedding.ts";
import { ConflictError, NotFoundError } from "../../lib/errors.ts";
import { limitedText, requiredText, validDate } from "../../lib/validation.ts";
import { requireRole } from "../auth/access-policy.ts";
import type { Needs } from "../system/runtime.ts";

/** The couple's own wedding record: details and the choice of planner. */
export class WeddingService {
  private readonly couple: Identity;
  private readonly deps: Needs<"weddings" | "users">;

  constructor(couple: Identity, deps: Needs<"weddings" | "users">) {
    requireRole(couple, "couple");
    this.couple = couple;
    this.deps = deps;
  }

  async get(): Promise<Wedding> {
    const wedding = (await this.deps.weddings.list()).find((item) => item.coupleId === this.couple.id);
    if (!wedding) throw new NotFoundError("wedding");
    return wedding;
  }

  async getPlanners(): Promise<{ current: string | null; requested: string | null }> {
    const wedding = await this.get();
    const name = async (id: string | null) => id ? (await this.deps.users.getById(id))?.name ?? null : null;
    return { current: await name(wedding.plannerId), requested: await name(wedding.requestedPlannerId) };
  }

  async updateDetails(input: WeddingDetailsInput): Promise<void> {
    await this.deps.weddings.save({
      ...(await this.get()),
      weddingName: requiredText(input.weddingName, "Wedding name", 120),
      coupleNames: requiredText(input.coupleNames, "Couple names", 120),
      date: validDate(input.date, "Wedding date"),
      venue: requiredText(input.venue, "Wedding venue", 120),
      city: requiredText(input.city, "Wedding city", 80),
      requirements: limitedText(input.requirements, "Requirements", 1000),
    });
  }

  /** Nothing about the wedding is visible to a planner until the couple says yes here. */
  async answerPlanner(accept: boolean): Promise<void> {
    const wedding = await this.get();
    const plannerId = wedding.requestedPlannerId;
    if (!plannerId) throw new ConflictError("There is no planner request to answer.");
    const next = { ...wedding, requestedPlannerId: null, plannerId: accept ? plannerId : wedding.plannerId };
    await this.deps.weddings.save(next);
    await this.deps.bus.publish({ type: "planner.answered", wedding: next, plannerId, accepted: accept });
  }

  async removePlanner(): Promise<void> {
    await this.deps.weddings.save({ ...(await this.get()), plannerId: null });
  }
}
