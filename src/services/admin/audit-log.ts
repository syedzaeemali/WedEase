import type { AuditEntry } from "../../features/admin/model.ts";
import type { Identity } from "../../features/auth/model.ts";
import type { CollectionRepository } from "../../repositories/shared/collection-repository.ts";
import { requireRole } from "../auth/access-policy.ts";

/** Append-only from the app's point of view: it offers no edit or delete. */
export class AuditLog {
  private readonly actor: Identity;
  private readonly entries: CollectionRepository<AuditEntry>;
  private readonly createId: () => string;
  private readonly now: () => string;

  constructor(
    actor: Identity,
    entries: CollectionRepository<AuditEntry>,
    createId: () => string = () => crypto.randomUUID(),
    now: () => string = () => new Date().toISOString(),
  ) {
    requireRole(actor, "admin");
    this.actor = actor;
    this.entries = entries;
    this.createId = createId;
    this.now = now;
  }

  async record(action: string, target: { id: string; name: string }): Promise<void> {
    await this.entries.save({
      id: `audit-${this.createId()}`, at: this.now(), actorId: this.actor.id, actorName: this.actor.name,
      action, targetId: target.id, targetName: target.name,
    });
  }

  async list(): Promise<AuditEntry[]> {
    return (await this.entries.list()).sort((left, right) => right.at.localeCompare(left.at));
  }
}
