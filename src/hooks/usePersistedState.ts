import { useEffect, useState } from "react";

/**
 * useState persisted to sessionStorage so navigation between routes
 * preserves filters (dates, dropdowns, etc.). Dates are serialized as ISO.
 */
export function usePersistedState<T>(key: string, initial: T | (() => T)) {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw != null) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && (parsed as any).__date) {
          return new Date((parsed as any).v) as unknown as T;
        }
        return parsed as T;
      }
    } catch {}
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });

  useEffect(() => {
    try {
      const toStore =
        state instanceof Date
          ? { __date: true, v: state.toISOString() }
          : state;
      sessionStorage.setItem(key, JSON.stringify(toStore));
    } catch {}
  }, [key, state]);

  return [state, setState] as const;
}
