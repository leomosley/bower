import { createStore } from "./store.ts";

export interface AppNotice {
  readonly id: number;
  readonly message: string;
}

export const notices = createStore<ReadonlyArray<AppNotice>>([]);

const shownFor = 6000;
const counter = { next: 1 };

export const dismissNotice = (id: number): void =>
  notices.set((shown) => shown.filter((notice) => notice.id !== id));

export const showNotice = (message: string): void => {
  const id = counter.next++;
  notices.set((shown) => [
    ...shown.filter((notice) => notice.message !== message),
    { id, message },
  ]);
  setTimeout(() => dismissNotice(id), shownFor);
};
