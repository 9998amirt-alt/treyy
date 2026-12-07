"use client";

/**
 * Which part of the data changed. Queries only reload for scopes they care
 * about: opening a page updates "recent" and must not refetch every list.
 */
export type DbChangeScope = "all" | "recent";

type Listener = (scope: DbChangeScope, detail?: unknown) => void;

const listeners = new Set<Listener>();

/** Fires after a mutation so mounted queries can reload. */
export function notifyDbChange(scope: DbChangeScope = "all", detail?: unknown) {
  listeners.forEach((listener) => listener(scope, detail));
}

export function onDbChange(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
