import type { EffectDefinition, EffectUse } from "@b0wer/contracts";
import { onRenderedFrame, renderFrame, sampleEffects } from "./clips.ts";
import { builtInEffects } from "./effects.ts";
import type { RuntimeEffect } from "./shaders.ts";

export interface SongLevels {
  readonly rate: number;
  readonly bands: Readonly<Record<string, ReadonlyArray<number>>>;
}

export interface BowerRuntime {
  readonly effect: (effect: RuntimeEffect) => void;
  readonly effects: () => ReadonlyArray<EffectDefinition>;
  readonly render: (time?: number) => void;
  readonly time: () => number;
  readonly samples: (
    element: HTMLElement | null,
    uses: ReadonlyArray<EffectUse>
  ) => Readonly<Record<string, string>>;
}

declare global {
  interface Window {
    bower: BowerRuntime;
    __bowerMusic?: Readonly<Record<string, SongLevels>>;
  }
}

const effects = new Map(builtInEffects.map((effect) => [effect.id, effect]));
const clock = { time: 0 };

window.bower = {
  effect: (effect) => {
    effects.set(effect.id, effect);
  },
  effects: () => [...effects.values()].map(({ id, name, settings }) => ({ id, name, settings })),
  render: (time = clock.time) => {
    clock.time = time;
    renderFrame(time, effects);
  },
  time: () => clock.time,
  samples: (element, uses) => sampleEffects(element, uses, effects),
};

window.addEventListener("hf-seek", (event) => {
  const { detail } = event as CustomEvent<{ readonly time: number }>;
  window.bower.render(detail.time);
});
window.addEventListener("load", () => {
  const redraw = () => window.bower.render();
  onRenderedFrame(redraw);
  document.addEventListener("seeked", redraw, { capture: true });
  document.addEventListener("loadeddata", redraw, { capture: true });
  redraw();
});
