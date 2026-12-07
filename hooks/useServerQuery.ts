"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { onDbChange } from "@/lib/db/events";

/**
 * Reads data through a server action and re-runs it whenever the deps change
 * or any mutation happens, which is what Convex's live queries gave us.
 *
 * Returns `undefined` while the first load is in flight, matching
 * `useQuery`'s "loading" state so the existing skeletons keep working.
 */
export function useServerQuery<T>(
  fetcher: () => Promise<T>,
  deps: unknown[] = [],
  enabled = true,
) {
  const [state, setState] = useState<{ data: T | undefined; loading: boolean }>(
    { data: undefined, loading: true },
  );
  const [nonce, setNonce] = useState(0);

  // Effects run in declaration order, so this refresh lands before the query
  // effect below reads the ref: no ref reads during render.
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  useEffect(() => {
    if (!enabled) return;

    let alive = true;

    const load = async () => {
      try {
        const result = await fetcherRef.current();
        if (alive) setState({ data: result, loading: false });
      } catch (error) {
        console.error(error);
        if (alive) setState((previous) => ({ ...previous, loading: false }));
      }
    };

    void load();

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, enabled]);

  // Scoped events ("recent") are handled by the query that owns them.
  useEffect(
    () =>
      onDbChange((scope) => {
        if (scope === "all") reload();
      }),
    [reload],
  );

  return { data: state.data, loading: state.loading, reload };
}
