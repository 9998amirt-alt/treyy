"use client";

type Listener = () => void;

const listeners = new Set<Listener>();

/** Fires after any mutation so mounted queries can reload. */
export function notifyDbChange() {
  listeners.forEach((listener) => listener());
}

export function onDbChange(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
