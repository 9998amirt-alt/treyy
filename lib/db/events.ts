"use client";

/**
 * Which part of the data changed. Queries only reload for scopes they care
 * about: opening a page updates "recent" and must not refetch every list.
 */
export type DbChangeScope = "all" | "recent";

type Listener = (scope: DbChangeScope) => void;

const listeners = new Set<Listener>();

/** Fires after a mutation so mounted queries can reload. */
export function notifyDbChange(scope: DbChangeScope = "all") {
  listeners.forEach((listener) => listener(scope));
}

export function onDbChange(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
