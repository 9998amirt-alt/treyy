"use client";

import { useSyncExternalStore } from "react";

import { DbChangeScope, onDbChange } from "@/lib/db/events";

type Store<T> = {
  data: T | undefined;
  started: boolean;
  listeners: Set<() => void>;
  fetcher: () => Promise<T>;
  reloadOn: DbChangeScope[];
};

const stores = new Map<string, Store<unknown>>();
let listeningToDb = false;

function getStore<T>(key: string, fetcher: () => Promise<T>, reloadOn: DbChangeScope[]): Store<T> {
  let store = stores.get(key) as Store<T> | undefined;

  if (!store) {
    store = { data: undefined, started: false, listeners: new Set(), fetcher, reloadOn };
    stores.set(key, store as Store<unknown>);
  }

  store.fetcher = fetcher;
  store.reloadOn = reloadOn;

  return store;
}

function load<T>(store: Store<T>) {
  store.started = true;

  store
    .fetcher()
    .then((data) => {
      store.data = data;
    })
    .catch((error) => {
      console.error(error);
    })
    .finally(() => {
      store.listeners.forEach((listener) => listener());
    });
}

/**
 * Several components ask for the same row (the document page renders it in
 * three places). One store per key means one server action per page load
 * instead of one per component.
 */
function listenForChanges() {
  if (listeningToDb) return;
  listeningToDb = true;

  onDbChange((scope) => {
    stores.forEach((store) => {
      const typed = store as Store<unknown>;
      if (typed.reloadOn.includes(scope)) load(typed);
    });
  });
}

/** Patch a cached result in place, without asking the server again. */
export function updateSharedQueryData<T>(
  key: string,
  updater: (data: T | undefined) => T | undefined,
) {
  const store = stores.get(key) as Store<T> | undefined;
  if (!store || store.data === undefined) return;

  store.data = updater(store.data);
  store.listeners.forEach((listener) => listener());
}

export function useSharedQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  reloadOn: DbChangeScope[] = ["all"],
  initialData?: T,
): { data: T | undefined } {
  const store = getStore(key, fetcher, reloadOn);

  // A value the server already read (a page that had to fetch the row to
  // decide between rendering and a 404). Starting from it means the first
  // paint is the real content, not a skeleton, and no duplicate round trip
  // goes out to fetch the same row again.
  if (initialData !== undefined && !store.started) {
    store.data = initialData;
    store.started = true;
  }

  const data = useSyncExternalStore(
    (onChange) => {
      listenForChanges();
      store.listeners.add(onChange);

      if (!store.started) load(store);

      return () => {
        store.listeners.delete(onChange);
      };
    },
    () => store.data,
    () => store.data,
  );

  return { data };
}
