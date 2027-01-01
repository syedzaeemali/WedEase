import assert from "node:assert/strict";
import { test } from "node:test";
import type { ChangeSource, CollectionRepository } from "../src/repositories/shared/collection-repository.ts";
import { LocalStorageCollection, StorageError, type StorageEventSource } from "../src/repositories/shared/local-storage-collection.ts";
import { MemoryCollection } from "../src/repositories/shared/memory-collection.ts";

type Item = { id: string; name: string };
const seed: Item[] = [{ id: "a", name: "First" }];
const isItem = (value: unknown): value is Item => typeof value === "object" && value !== null && "id" in value && "name" in value;

function makeBrowser() {
  const values = new Map<string, string>();
  const listeners = new Set<(event: StorageEvent) => void>();
  const events: StorageEventSource = {
    addEventListener: (_type, listener) => { listeners.add(listener); },
    removeEventListener: (_type, listener) => { listeners.delete(listener); },
  };
  return {
    values, listeners,
    open: () => new LocalStorageCollection<Item>({
      key: "items", label: "items", seed, isValid: isItem, getEvents: () => events,
      getStorage: () => ({ getItem: (key) => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } }),
    }),
  };
}

const implementations: Record<string, () => CollectionRepository<Item> & ChangeSource> = {
  LocalStorageCollection: () => makeBrowser().open(),
  MemoryCollection: () => new MemoryCollection(seed),
};

// The same contract runs against both classes: evidence for Liskov substitution.
for (const [name, create] of Object.entries(implementations)) {
  test(`${name} creates, replaces, reads and deletes records`, async () => {
    const repository = create();
    assert.deepEqual(await repository.list(), seed);
    await repository.save({ id: "b", name: "Second" });
    await repository.save({ id: "a", name: "Changed" });
    assert.deepEqual(await repository.list(), [{ id: "a", name: "Changed" }, { id: "b", name: "Second" }]);
    await repository.delete("a");
    assert.equal(await repository.getById("a"), null);
    assert.equal(seed[0].name, "First");
  });

  test(`${name} returns copies that cannot change saved data`, async () => {
    const repository = create();
    (await repository.list())[0].name = "Changed outside";
    assert.equal((await repository.getById("a"))?.name, "First");
  });

  test(`${name} notifies subscribers until they unsubscribe`, async () => {
    const repository = create();
    let calls = 0;
    const unsubscribe = repository.subscribe(() => { calls += 1; });
    await repository.save({ id: "b", name: "Second" });
    await repository.delete("b");
    assert.equal(calls, 2);
    unsubscribe();
    await repository.save({ id: "c", name: "Third" });
    assert.equal(calls, 2);
  });
}

test("localStorage collection keeps data for a new instance and reacts to other tabs", async () => {
  const browser = makeBrowser();
  const first = browser.open();
  await first.save({ id: "b", name: "Second" });
  assert.equal((await browser.open().getById("b"))?.name, "Second");
  let calls = 0;
  const unsubscribe = first.subscribe(() => { calls += 1; });
  for (const listener of browser.listeners) listener({ key: "items" } as StorageEvent);
  for (const listener of browser.listeners) listener({ key: "another-key" } as StorageEvent);
  assert.equal(calls, 1);
  unsubscribe();
  assert.equal(browser.listeners.size, 0);
});

test("localStorage collection rejects damaged data instead of overwriting it", async () => {
  for (const damaged of ["{bad json", '[{"unexpected":true}]']) {
    const browser = makeBrowser();
    browser.values.set("items", damaged);
    await assert.rejects(browser.open().save({ id: "x", name: "X" }), StorageError);
    assert.equal(browser.values.get("items"), damaged);
  }
});
