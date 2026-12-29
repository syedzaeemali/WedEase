"use client";

import { useCallback, useLayoutEffect, useState } from "react";

/** Runs one change at a time and keeps its busy, error and success state for the screen. */
export function useAction() {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = useCallback(async (operation: () => Promise<void>, successMessage: string): Promise<boolean> => {
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      await operation();
      setNotice(successMessage);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The change could not be saved.");
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  // Next.js keeps visited pages alive in the background, so old messages are cleared when a page is left.
  useLayoutEffect(() => () => { setError(null); setNotice(null); }, []);

  return { isBusy, error, notice, run };
}
