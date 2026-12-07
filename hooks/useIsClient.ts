"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * True only after hydration.
 *
 * Replaces the `useState(false)` + `useEffect(() => setMounted(true))` flag,
 * which triggers a second render pass and is rejected by the React compiler
 * lint rules.
 */
export const useIsClient = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
