/** Removes every WedEase record from this browser. The seed JSON files are used again on the next read. */
export function clearDemoData(): void {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    for (const key of Object.keys(storage)) {
      if (key.startsWith("wedease.")) storage.removeItem(key);
    }
  }
}
