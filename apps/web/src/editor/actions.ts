import type { Composition } from "@b0wer/contracts";
import { call } from "../app/rpc.ts";
import type { EditorSession } from "./session.ts";

const isUnderPlayhead = (
  { start, duration }: { readonly start: number; readonly duration: number },
  time: number
): boolean => time > start && time < start + duration;

export const togglePlaying = (session: EditorSession, { duration }: Composition): void =>
  session.isPlaying.get() ? session.pause() : session.play(duration);

export const splitClips = (session: EditorSession, { clips }: Composition): void => {
  const time = session.time.get();
  const selected = session.selected.get();
  const wanted = clips.filter(
    (clip) => isUnderPlayhead(clip, time) && (selected.length === 0 || selected.includes(clip.id))
  );
  if (wanted.length > 0) {
    void session.edit(...wanted.map(({ id }) => ({ _tag: "SplitClip" as const, id, time })));
  }
};

export const removeSelected = (session: EditorSession): void => {
  const ids = session.selected.get();
  if (ids.length > 0) {
    session.selected.set(() => []);
    void session.edit({ _tag: "RemoveClips", ids });
  }
};

export const duplicateSelected = (session: EditorSession): void => {
  const ids = session.selected.get();
  if (ids.length > 0) {
    void session.edit({ _tag: "DuplicateClips", ids });
  }
};

export const addText = (session: EditorSession): void =>
  void session.edit({ _tag: "AddText", text: "Your text", start: session.time.get() });

export const undo = ({ projectId }: EditorSession): void =>
  void call((client) => client.Undo({ projectId }));

export const redo = ({ projectId }: EditorSession): void =>
  void call((client) => client.Redo({ projectId }));
