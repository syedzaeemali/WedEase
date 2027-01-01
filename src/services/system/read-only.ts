import type { Repositories } from "../../repositories/ports.ts";
import type { ReadRepository } from "../../repositories/shared/collection-repository.ts";

/** Interface segregation: a service that only reads asks for repositories without save or delete. */
export type ReadOnly<K extends keyof Repositories> = {
  [Name in K]: Repositories[Name] extends ReadRepository<infer T> ? ReadRepository<T> : never;
};
