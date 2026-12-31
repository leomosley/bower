import type { ChatItem, EditorState, ExportState, ProjectEvent } from "@b0wer/contracts";
import { createContext, use, useEffect, useState } from "react";
import { listen } from "./rpc.ts";
import { createStore, type Store, useStore } from "./store.ts";

export interface ProjectState {
  readonly chat: ReadonlyArray<ChatItem> | null;
  readonly editor: EditorState | null;
  readonly reloads: number;
  readonly exporting: ExportState;
}

const emptyState: ProjectState = {
  chat: null,
  editor: null,
  reloads: 0,
  exporting: { _tag: "Idle" },
};

const withItem = (items: ReadonlyArray<ChatItem>, item: ChatItem): ReadonlyArray<ChatItem> =>
  items.some(({ id }) => id === item.id)
    ? items.map((existing) => (existing.id === item.id ? item : existing))
    : [...items, item];

const receive = (state: ProjectState, event: ProjectEvent): ProjectState => {
  switch (event._tag) {
    case "Chat":
      return { ...state, chat: event.items };
    case "ChatItem":
      return { ...state, chat: withItem(state.chat ?? [], event.item) };
    case "Editor":
      return {
        ...state,
        editor: event.editor,
        reloads: event.reload ? state.reloads + 1 : state.reloads,
      };
    case "Export":
      return { ...state, exporting: event.state };
  }
};

export const ProjectStateContext = createContext<Store<ProjectState> | null>(null);

export const useProjectStore = (projectId: string): Store<ProjectState> => {
  const [store] = useState(() => createStore(emptyState));
  useEffect(
    () =>
      listen(
        (client) => client.WatchProject({ projectId }),
        (event) => store.set((state) => receive(state, event))
      ),
    [projectId, store]
  );
  return store;
};

export const useProjectState = <Selected>(select: (state: ProjectState) => Selected): Selected => {
  const store = use(ProjectStateContext);
  if (!store) {
    throw new Error("Project state is used outside a project");
  }
  return useStore(store, select);
};
