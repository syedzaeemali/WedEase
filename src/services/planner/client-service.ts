import type { Identity } from "../../features/auth/model.ts";
import { newestFirst, type Booking } from "../../features/booking/model.ts";
import type { Client, ClientDetails, ClientInput, CoupleContact, PlannerEvent, PlannerTask } from "../../features/planner/model.ts";
import { limitedText, validPhone, ValidationError } from "../../lib/validation.ts";
import type { CollectionRepository, ReadRepository } from "../../repositories/shared/collection-repository.ts";
import { AccessDeniedError, requireRole } from "../auth/access-policy.ts";
import type { CoupleDirectory } from "./couple-directory.ts";

type Dependencies = {
  clients: CollectionRepository<Client>;
  events: ReadRepository<PlannerEvent>;
  tasks: ReadRepository<PlannerTask>;
  bookings: ReadRepository<Booking>;
  couples: CoupleDirectory;
  createId?: () => string;
};

export class ClientService {
  private readonly plannerId: string;
  private readonly deps: Dependencies;
  private readonly createId: () => string;

  constructor(identity: Identity, deps: Dependencies) {
    requireRole(identity, "planner");
    this.plannerId = identity.id;
    this.deps = deps;
    this.createId = deps.createId ?? (() => crypto.randomUUID());
  }

  async list(): Promise<ClientDetails[]> {
    const couples = await this.deps.couples.listCouples();
    return (await this.deps.clients.list()).filter((client) => client.plannerId === this.plannerId).map((client) => {
      const contact = couples.find((couple) => couple.id === client.coupleId);
      return { ...client, name: contact?.name ?? "Unavailable couple account", email: contact?.email ?? "" };
    });
  }

  /** Active couples who do not have a planner yet. */
  async listUnassignedCouples(): Promise<CoupleContact[]> {
    const assigned = new Set((await this.deps.clients.list()).map((client) => client.coupleId));
    return (await this.deps.couples.listCouples()).filter((couple) => !assigned.has(couple.id));
  }

  /** Read-only: a planner sees vendor bookings only for couples assigned to them. */
  async listBookings(clientId: string): Promise<Booking[]> {
    const client = await this.getOwn(clientId);
    return newestFirst((await this.deps.bookings.list()).filter((booking) => booking.coupleId === client.coupleId));
  }

  async create(input: ClientInput): Promise<void> {
    if (!(await this.listUnassignedCouples()).some((couple) => couple.id === input.coupleId)) {
      throw new ValidationError("Choose a couple who does not have a planner yet.");
    }
    await this.deps.clients.save({
      id: `client-${this.createId()}`, plannerId: this.plannerId, coupleId: input.coupleId, ...this.validContact(input),
    });
  }

  async update(clientId: string, input: Pick<ClientInput, "phone" | "notes">): Promise<void> {
    const client = await this.getOwn(clientId);
    await this.deps.clients.save({ ...client, ...this.validContact(input) });
  }

  async delete(clientId: string): Promise<void> {
    await this.getOwn(clientId);
    const [events, tasks] = await Promise.all([this.deps.events.list(), this.deps.tasks.list()]);
    if (events.some((event) => event.clientId === clientId) || tasks.some((task) => task.clientId === clientId)) {
      throw new ValidationError("Delete this client's events and tasks first.");
    }
    await this.deps.clients.delete(clientId);
  }

  private validContact(input: Pick<ClientInput, "phone" | "notes">) {
    return { phone: validPhone(input.phone), notes: limitedText(input.notes, "Notes", 600) };
  }

  private async getOwn(clientId: string): Promise<Client> {
    const client = await this.deps.clients.getById(clientId);
    if (!client) throw new ValidationError("That client no longer exists.");
    if (client.plannerId !== this.plannerId) throw new AccessDeniedError();
    return client;
  }
}
