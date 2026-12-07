"use client";

import { useEffect } from "react";

/**
 * Warms the editor chunk while the documents page sits idle, so opening a page
 * from the list does not pay for the editor's ~275 kB (compressed) at that
 * moment.
 *
 * The prefetch is a bet that the next thing the user does is open a page, so it
 * only runs where that bet is cheap: no metered connection, and a link the
 * browser reports as fast. On 3g the same bytes would take about 1.6 s of the
 * user's bandwidth in the background, which is worse than the wait at the click.
 */
export const EditorPrefetch = () => {
  useEffect(() => {
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;

    if (connection?.saveData) return;
    if (connection?.effectiveType && connection.effectiveType !== "4g") return;

    let idleHandle: number | undefined;
    const timer = window.setTimeout(() => {
      const load = () => {
        void import("@/components/editor");
      };

      if ("requestIdleCallback" in window) {
        idleHandle = (
          window as Window & {
            requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
          }
        ).requestIdleCallback(load, { timeout: 4000 });
      } else {
        load();
      }
    }, 1500);

    return () => {
      window.clearTimeout(timer);
      if (idleHandle !== undefined && "cancelIdleCallback" in window) {
        (
          window as Window & { cancelIdleCallback: (handle: number) => void }
        ).cancelIdleCallback(idleHandle);
      }
    };
  }, []);

  return null;
};
