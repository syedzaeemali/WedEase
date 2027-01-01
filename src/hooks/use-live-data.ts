"use client";

import { useEffect, useState } from "react";
import { dataChanges } from "../composition/repositories";

/**
 * Loads data and loads it again whenever saved data changes, in this tab or another one (Observer).
 * `load` must keep the same identity between renders, so wrap it in useCallback.
 */
export function useLiveData<T>(load: () => Promise<T>): { data: T | null; error: string | null } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let latestRun = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function refresh() {
      const run = ++latestRun;
      load().then(
        (value) => { if (run === latestRun) { setData(value); setError(null); } },
        (failure: unknown) => { if (run === latestRun) setError(failure instanceof Error ? failure.message : "The data could not be loaded."); },
      );
    }
    // One action can save several records, so changes close together cause one reload.
    const schedule = () => { clearTimeout(timer); timer = setTimeout(refresh, 30); };
    refresh();
    const unsubscribe = dataChanges.subscribe(schedule);
    return () => { latestRun = -1; clearTimeout(timer); unsubscribe(); };
  }, [load]);

  return { data, error };
}
