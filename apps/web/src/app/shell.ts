import type { MediaItem, ProjectSummary, Shell, Theme } from "@b0wer/contracts";
import { useMemo } from "react";
import { listen } from "./rpc.ts";
import { createStore, useStore } from "./store.ts";

const themeKey = "bower-theme";

const showTheme = (theme: Theme): void => {
  document.documentElement.dataset["theme"] = theme;
  localStorage.setItem(themeKey, theme);
};

export const shell = createStore<Shell | null>(null);

export const startShell = (): (() => void) => {
  document.documentElement.dataset["theme"] = localStorage.getItem(themeKey) ?? "system";
  return listen(
    (client) => client.WatchShell(),
    (next) => {
      showTheme(next.theme);
      shell.set(() => next);
    }
  );
};

export const projectListed = (projectId: string): Promise<void> =>
  new Promise((resolve) => {
    const isListed = () => shell.get()?.projects.some(({ id }) => id === projectId) ?? false;
    if (isListed()) {
      resolve();
      return;
    }
    const stop = shell.subscribe(() => {
      if (isListed()) {
        stop();
        resolve();
      }
    });
  });

export const useShell = <Selected>(select: (value: Shell) => Selected): Selected =>
  useStore(shell, (value) => {
    if (!value) {
      throw new Error("The shell is used before it has loaded");
    }
    return select(value);
  });

export const useProject = (projectId: string): ProjectSummary | undefined =>
  useShell(({ projects }) => projects.find(({ id }) => id === projectId));

export interface LinkedItem extends MediaItem {
  readonly src: string;
}

export const useProjectMedia = ({
  media: links,
}: Pick<ProjectSummary, "media">): ReadonlyArray<LinkedItem> => {
  const store = useShell((value) => value.media);
  return useMemo(
    () =>
      links.flatMap(({ id, src }) => {
        const item = store.find((candidate) => candidate.id === id);
        return item ? [{ ...item, src }] : [];
      }),
    [store, links]
  );
};
