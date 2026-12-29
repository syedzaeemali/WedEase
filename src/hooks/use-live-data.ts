"use client";

import { useEffect, useState } from "react";
import type { ChangeSource } from "../repositories/shared/collection-repository";

/**
 * Loads data and reloads it whenever one of the sources reports a change (Observer).
 * `load` and `sources` must keep the same identity between renders.
 */
export function useLiveData<T>(load: () => Promise<T>, sources: readonly ChangeSource[]): { data: T | null; error: string | null } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let latestRun = 0;
    function refresh() {
      const run = ++latestRun;
      load().then(
        (value) => { if (run === latestRun) { setData(value); setError(null); } },
        (failure: unknown) => { if (run === latestRun) setError(failure instanceof Error ? failure.message : "The data could not be loaded."); },
      );
    }
    refresh();
    const unsubscribers = sources.map((source) => source.subscribe(refresh));
    return () => {
      latestRun = -1;
      for (const unsubscribe of unsubscribers) unsubscribe();
    };
  }, [load, sources]);

  return { data, error };
}
