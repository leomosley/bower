import { useSyncExternalStore } from "react";

export interface Store<Value> {
  readonly get: () => Value;
  readonly set: (change: (value: Value) => Value) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

export const createStore = <Value>(initial: Value): Store<Value> => {
  const listeners = new Set<() => void>();
  let current = initial;
  return {
    get: () => current,
    set: (change) => {
      const next = change(current);
      if (Object.is(next, current)) {
        return;
      }
      current = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

export const useStore = <Value, Selected>(
  { get, subscribe }: Store<Value>,
  select: (value: Value) => Selected
): Selected =>
  useSyncExternalStore(
    subscribe,
    () => select(get()),
    () => select(get())
  );
