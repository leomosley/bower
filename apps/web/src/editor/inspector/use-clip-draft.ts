import type { Clip, ClipChange } from "@b0wer/contracts";
import { useState } from "react";
import { useSession } from "../session.ts";

export interface ClipEditing {
  readonly clip: Clip;
  readonly change: (change: ClipChange) => void;
  readonly commit: (change: ClipChange) => void;
}

export const useClipDraft = (saved: Clip): ClipEditing => {
  const session = useSession();
  const [draft, setDraft] = useState<ClipChange>({});
  const clip: Clip = { ...saved, ...draft };
  return {
    clip,
    change: (change) => {
      setDraft(change);
      session.post({ type: "sync", clips: [{ ...saved, ...change }] });
    },
    commit: async (change) => {
      setDraft(change);
      await session.edit({ _tag: "UpdateClip", id: saved.id, change });
      setDraft((current) => (current === change ? {} : current));
    },
  };
};
