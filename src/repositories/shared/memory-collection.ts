import { ChangeNotifier } from "./change-notifier.ts";
import type { ChangeSource, CollectionRepository, Entity } from "./collection-repository.ts";

/** Substitutes for LocalStorageCollection (LSP). Used by tests; both pass the same contract test. */
export class MemoryCollection<T extends Entity> implements CollectionRepository<T>, ChangeSource {
  private records: T[];
  private readonly notifier = new ChangeNotifier();

  constructor(seed: T[] = []) {
    this.records = structuredClone(seed);
  }

  async list(): Promise<T[]> {
    return structuredClone(this.records);
  }

  async getById(id: string): Promise<T | null> {
    return structuredClone(this.records.find((record) => record.id === id) ?? null);
  }

  async save(record: T): Promise<void> {
    const copy = structuredClone(record);
    this.records = this.records.some((current) => current.id === record.id)
      ? this.records.map((current) => current.id === record.id ? copy : current)
      : [...this.records, copy];
    this.notifier.notify();
  }

  async delete(id: string): Promise<void> {
    this.records = this.records.filter((record) => record.id !== id);
    this.notifier.notify();
  }

  subscribe(listener: () => void): () => void {
    return this.notifier.subscribe(listener);
  }
}
