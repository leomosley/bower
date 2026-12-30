import type { Composition } from "@b0wer/contracts";
import { type RefObject, useEffect, useRef } from "react";
import {
  duplicateSelected,
  redo,
  removeSelected,
  splitClips,
  togglePlaying,
  undo,
} from "./actions.ts";
import type { EditorSession } from "./session.ts";

const typingPlaces =
  "input, textarea, select, dialog, [contenteditable], [role=menu], [role=dialog], [role=slider]";

const frame = 1 / 30;

type Shortcut = (session: EditorSession, composition: Composition) => void;

const step =
  (length: number): Shortcut =>
  (session) =>
    session.seek(session.time.get() + length);

const shortcuts: Readonly<Record<string, Shortcut>> = {
  " ": togglePlaying,
  s: splitClips,
  Delete: removeSelected,
  Backspace: removeSelected,
  Escape: (session) => session.selected.set(() => []),
  ArrowLeft: step(-frame),
  ArrowRight: step(frame),
  "shift+ArrowLeft": step(-1),
  "shift+ArrowRight": step(1),
  Home: (session) => session.seek(0),
  End: (session, { duration }) => session.seek(duration),
  "mod+z": undo,
  "mod+shift+z": redo,
  "mod+y": redo,
  "mod+d": duplicateSelected,
};

const nameOf = ({ key, ctrlKey, metaKey, shiftKey }: KeyboardEvent): string =>
  [
    ...(ctrlKey || metaKey ? ["mod"] : []),
    ...(shiftKey ? ["shift"] : []),
    key.length === 1 ? key.toLowerCase() : key,
  ].join("+");

export const useShortcuts = (
  root: RefObject<HTMLElement | null>,
  session: EditorSession,
  composition: Composition
): void => {
  const latest = useRef(composition);
  latest.current = composition;
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      const { target } = event;
      const shortcut = shortcuts[nameOf(event)];
      const isHere =
        target === document.body ||
        (target instanceof HTMLElement &&
          root.current?.contains(target) &&
          !target.closest(typingPlaces));
      const isShown = (root.current?.clientHeight ?? 0) > 0;
      if (shortcut && isHere && isShown && !event.defaultPrevented) {
        event.preventDefault();
        shortcut(session, latest.current);
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [root, session]);
};
