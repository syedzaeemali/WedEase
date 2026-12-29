import type { ChangeSource } from "./collection-repository.ts";

/** Observer pattern: keeps the subscriber list so repositories do not know who is listening. */
export class ChangeNotifier implements ChangeSource {
  private readonly listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  notify(): void {
    for (const listener of [...this.listeners]) listener();
  }
}
