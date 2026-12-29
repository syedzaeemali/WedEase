export type Entity = { id: string };

/** Interface segregation: consumers ask only for the capability they use. */
export interface ReadRepository<T extends Entity> {
  list(): Promise<T[]>;
  getById(id: string): Promise<T | null>;
}

export interface WriteRepository<T extends Entity> {
  /** Creates the record, or replaces the record with the same ID. */
  save(record: T): Promise<void>;
  delete(id: string): Promise<void>;
}

/** Observer subject: tells subscribers that saved data changed. Returns an unsubscribe function. */
export interface ChangeSource {
  subscribe(listener: () => void): () => void;
}

export interface CollectionRepository<T extends Entity> extends ReadRepository<T>, WriteRepository<T> {}
