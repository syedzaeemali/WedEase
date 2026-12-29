import type { Identity, User } from "../../features/auth/model.ts";
import { ValidationError } from "../../lib/validation.ts";
import type { CollectionRepository } from "../../repositories/shared/collection-repository.ts";
import { requireRole } from "../auth/access-policy.ts";
import type { AuditLog } from "./audit-log.ts";

export class UserAdminService {
  private readonly actor: Identity;
  private readonly users: CollectionRepository<User>;
  private readonly audit: AuditLog;

  constructor(actor: Identity, users: CollectionRepository<User>, audit: AuditLog) {
    requireRole(actor, "admin");
    this.actor = actor;
    this.users = users;
    this.audit = audit;
  }

  async list(): Promise<User[]> {
    return this.users.list();
  }

  async setActive(userId: string, active: boolean): Promise<void> {
    // The signed-in admin always stays active, so at least one admin can always sign in.
    if (userId === this.actor.id) throw new ValidationError("You cannot change the status of your own account.");
    const user = await this.users.getById(userId);
    if (!user) throw new ValidationError("That user no longer exists.");
    if (user.active === active) return;
    await this.users.save({ ...user, active });
    await this.audit.record(active ? "Activated user" : "Deactivated user", user);
  }
}
