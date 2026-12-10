"use client";

import { useCallback, useRef, useState } from "react";
import { ACTION_DEBOUNCE_MS } from "@/lib/constants";

/**
 * Prevents accidental rapid double-clicks / duplicate concurrent submissions on action buttons.
 */
export function useActionLock(debounceMs = ACTION_DEBOUNCE_MS) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const lastRunRef = useRef<Record<string, number>>({});

  const run = useCallback(
    async <T,>(key: string, fn: () => Promise<T>): Promise<T | undefined> => {
      const now = Date.now();
      if (busyKey === key) return undefined;
      if (now - (lastRunRef.current[key] || 0) < debounceMs) return undefined;
      lastRunRef.current[key] = now;
      setBusyKey(key);
      try {
        return await fn();
      } finally {
        lastRunRef.current[key] = Date.now();
        setBusyKey(null);
      }
    },
    [busyKey, debounceMs]
  );

  return { busyKey, run };
}
