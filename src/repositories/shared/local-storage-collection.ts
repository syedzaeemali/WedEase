import { ChangeNotifier } from "./change-notifier.ts";
import type { ChangeSource, CollectionRepository, Entity } from "./collection-repository.ts";

export type StoragePort = Pick<Storage, "getItem" | "setItem">;
export type StorageEventSource = {
  addEventListener(type: "storage", listener: (event: StorageEvent) => void): void;
  removeEventListener(type: "storage", listener: (event: StorageEvent) => void): void;
};

export class StorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "StorageError";
  }
}

type CollectionOptions<T extends Entity> = {
  key: string;
  label: string;
  seed: T[];
  isValid: (value: unknown) => value is T;
  getStorage?: () => StoragePort;
  getEvents?: () => StorageEventSource;
};

/**
 * Adapter: makes the browser's string-based localStorage fit CollectionRepository.
 * It is also an Observer subject. Saves in this tab notify directly; saves in other
 * tabs of the same browser arrive through the browser's "storage" event.
 */
export class LocalStorageCollection<T extends Entity> implements CollectionRepository<T>, ChangeSource {
  private readonly key: string;
  private readonly label: string;
  private readonly seed: T[];
  private readonly isValid: (value: unknown) => value is T;
  private readonly getStorage: () => StoragePort;
  private readonly getEvents: () => StorageEventSource;
  private readonly notifier = new ChangeNotifier();

  constructor(options: CollectionOptions<T>) {
    this.key = options.key;
    this.label = options.label;
    this.seed = options.seed;
    this.isValid = options.isValid;
    this.getStorage = options.getStorage ?? (() => window.localStorage);
    this.getEvents = options.getEvents ?? (() => window);
  }

  async list(): Promise<T[]> {
    return this.read();
  }

  async getById(id: string): Promise<T | null> {
    return this.read().find((record) => record.id === id) ?? null;
  }

  async save(record: T): Promise<void> {
    const records = this.read();
    const index = records.findIndex((current) => current.id === record.id);
    if (index === -1) records.push(record);
    else records[index] = record;
    this.write(records);
  }

  async delete(id: string): Promise<void> {
    this.write(this.read().filter((record) => record.id !== id));
  }

  subscribe(listener: () => void): () => void {
    const events = this.getEvents();
    const onStorage = (event: StorageEvent) => {
      if (event.key === this.key || event.key === null) listener();
    };
    const unsubscribe = this.notifier.subscribe(listener);
    events.addEventListener("storage", onStorage);
    return () => {
      unsubscribe();
      events.removeEventListener("storage", onStorage);
    };
  }

  private read(): T[] {
    let parsed: unknown;
    try {
      const serialized = this.getStorage().getItem(this.key);
      if (serialized === null) return structuredClone(this.seed);
      parsed = JSON.parse(serialized);
    } catch (error) {
      throw new StorageError(`Saved ${this.label} could not be read from this browser.`, { cause: error });
    }
    if (!Array.isArray(parsed) || !parsed.every(this.isValid)) {
      throw new StorageError(`Saved ${this.label} have an unsupported shape.`);
    }
    return parsed;
  }

  private write(records: T[]): void {
    try {
      this.getStorage().setItem(this.key, JSON.stringify(records));
    } catch (error) {
      throw new StorageError(`The ${this.label} could not be saved in this browser.`, { cause: error });
    }
    this.notifier.notify();
  }
}
