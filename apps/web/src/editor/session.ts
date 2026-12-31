import type { EffectSamples, ToPreview } from "@b0wer/composition/preview";
import { editorSource } from "@b0wer/composition/preview";
import type { ClipKind, Edit, EffectDefinition } from "@b0wer/contracts";
import type { HyperframesPlayer } from "@hyperframes/player";
import { createContext, use } from "react";
import { call } from "../app/rpc.ts";
import { createStore, type Store, useStore } from "../app/store.ts";

export type DetailsPanel = "text" | "adjust" | "effects" | "sound";

export interface EditorSession {
  readonly projectId: string;
  readonly time: Store<number>;
  readonly isPlaying: Store<boolean>;
  readonly selected: Store<ReadonlyArray<string>>;
  readonly zoom: Store<number>;
  readonly timelineSpace: Store<number>;
  readonly panels: Store<Readonly<Partial<Record<ClipKind, DetailsPanel>>>>;
  readonly effects: Store<ReadonlyArray<EffectDefinition>>;
  readonly samples: Store<{ readonly clipId: string; readonly pictures: EffectSamples }>;
  readonly pictureProblem: Store<string | null>;
  readonly usePlayer: (player: HyperframesPlayer | null) => void;
  readonly post: (message: ToPreview) => void;
  readonly seek: (time: number) => void;
  readonly play: (length: number) => void;
  readonly pause: () => void;
  readonly edit: (...edits: ReadonlyArray<Edit>) => Promise<void>;
}

export const postTo = (player: HyperframesPlayer, message: ToPreview): void =>
  player.iframeElement.contentWindow?.postMessage({ source: editorSource, message }, "*");

const frameLength = 1 / 30;

export const createSession = (projectId: string): EditorSession => {
  const active: { player: HyperframesPlayer | null } = { player: null };
  const time = createStore(0);
  const isPlaying = createStore(false);

  const seek = (next: number) => {
    const target = Math.max(0, next);
    time.set(() => target);
    active.player?.seek(target, { keepPlaying: isPlaying.get() });
  };

  return {
    projectId,
    time,
    isPlaying,
    selected: createStore<ReadonlyArray<string>>([]),
    zoom: createStore(60),
    timelineSpace: createStore(0),
    panels: createStore<Readonly<Partial<Record<ClipKind, DetailsPanel>>>>({}),
    effects: createStore<ReadonlyArray<EffectDefinition>>([]),
    samples: createStore<{ readonly clipId: string; readonly pictures: EffectSamples }>({
      clipId: "",
      pictures: {},
    }),
    pictureProblem: createStore<string | null>(null),
    usePlayer: (player) => {
      active.player = player;
    },
    post: (message) => {
      if (active.player) {
        postTo(active.player, message);
      }
    },
    seek,
    play: (length) => {
      if (time.get() >= length - frameLength) {
        seek(0);
      }
      isPlaying.set(() => true);
      active.player?.play();
    },
    pause: () => {
      isPlaying.set(() => false);
      active.player?.pause();
    },
    edit: async (...edits) => {
      await call((client) => client.EditProject({ projectId, edits }));
    },
  };
};

export const EditorSessionContext = createContext<EditorSession | null>(null);

export const useSession = (): EditorSession => {
  const session = use(EditorSessionContext);
  if (!session) {
    throw new Error("The editor session is used outside the editor");
  }
  return session;
};

export const useSelected = (): ReadonlyArray<string> =>
  useStore(useSession().selected, (selected) => selected);
