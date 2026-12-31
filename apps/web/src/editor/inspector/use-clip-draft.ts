import type { Clip, ClipChange } from "@b0wer/contracts";
import { useState } from "react";
import { useSession } from "../session.ts";

export interface ClipEditing {
  readonly clip: Clip;
  readonly show: (change: ClipChange) => void;
  readonly change: (change: ClipChange) => void;
  readonly commit: (change: ClipChange) => void;
}

export const useClipDraft = (saved: Clip): ClipEditing => {
  const session = useSession();
  const [draft, setDraft] = useState<ClipChange>({});
  const clip: Clip = { ...saved, ...draft };
  const show = (change: ClipChange) =>
    session.post({ type: "sync", clips: [{ ...saved, ...change }] });
  return {
    clip,
    show,
    change: (change) => {
      setDraft(change);
      show(change);
    },
    commit: async (change) => {
      setDraft(change);
      await session.edit({ _tag: "UpdateClip", id: saved.id, change });
      setDraft((current) => (current === change ? {} : current));
    },
  };
};
