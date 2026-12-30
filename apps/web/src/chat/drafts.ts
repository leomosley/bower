import { createStore, useStore } from "../app/store.ts";

export interface Draft {
  readonly text: string;
  readonly mediaIds: ReadonlyArray<string>;
}

export const emptyDraft: Draft = { text: "", mediaIds: [] };

const drafts = createStore<Readonly<Record<string, Draft>>>({});

export const useDraft = (
  projectId: string
): readonly [Draft, (change: (draft: Draft) => Draft) => void] => {
  const draft = useStore(drafts, (all) => all[projectId] ?? emptyDraft);
  const change = (next: (draft: Draft) => Draft) =>
    drafts.set((all) => ({ ...all, [projectId]: next(all[projectId] ?? emptyDraft) }));
  return [draft, change];
};
