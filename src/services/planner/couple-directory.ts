import type { User } from "../../features/auth/model.ts";
import type { CoupleContact } from "../../features/planner/model.ts";
import type { ReadRepository } from "../../repositories/shared/collection-repository.ts";

/** A narrow view of users: planners can look up active couples and nothing else. */
export interface CoupleDirectory {
  listCouples(): Promise<CoupleContact[]>;
}

export class UserCoupleDirectory implements CoupleDirectory {
  private readonly users: ReadRepository<User>;

  constructor(users: ReadRepository<User>) {
    this.users = users;
  }

  async listCouples(): Promise<CoupleContact[]> {
    return (await this.users.list())
      .filter((user) => user.role === "couple" && user.active)
      .map(({ id, name, email }) => ({ id, name, email }));
  }
}
