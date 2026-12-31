import type { EffectUse, Motion, Setting, SettingValue } from "@b0wer/contracts";
import { evaluateParam, evaluateSetting, type MusicLevels, silence } from "../params.ts";
import { createShaderPainter, type DrawInput, type RuntimeEffect } from "./shaders.ts";

const paintShader = createShaderPainter();
const canvases = new WeakMap<Element, HTMLCanvasElement>();
const drawnFrames = new WeakMap<HTMLImageElement, string>();

const parseJson = <Value>(text: string | undefined, fallback: Value): Value => {
  if (!text) {
    return fallback;
  }
  try {
    return JSON.parse(text) as Value;
  } catch {
    return fallback;
  }
};

const readNumber = (text: string | undefined, fallback: number): number => {
  const value = Number.parseFloat(text ?? "");
  return Number.isFinite(value) ? value : fallback;
};

const random = (...seeds: ReadonlyArray<number>): number => {
  const mixed = seeds.reduce(
    (hash, seed, index) =>
      Math.imul(hash ^ (Math.floor(seed) + 374761393 * (index + 1)), 668265263),
    2147483647
  );
  const spread = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  return ((spread ^ (spread >>> 16)) >>> 0) / 4294967296;
};

const musicAt = (time: number): MusicLevels => {
  const songs = window.__bowerMusic ?? {};
  return [...document.querySelectorAll<HTMLElement>("audio[data-start], video[data-has-audio]")]
    .flatMap((element) => {
      const { dataset } = element;
      const song = songs[element.getAttribute("src") ?? ""];
      const start = readNumber(dataset["start"], 0);
      const isPlaying = time >= start && time < start + readNumber(dataset["duration"], Infinity);
      if (!song || !isPlaying || dataset["hidden"] !== undefined) {
        return [];
      }
      const sourceTime =
        readNumber(dataset["mediaStart"], 0) +
        (time - start) * readNumber(dataset["playbackRate"], 1);
      const frame = Math.floor(sourceTime * song.rate);
      const level = (band: keyof MusicLevels) => (song.bands[band]?.[frame] ?? 0) / 255;
      return [
        {
          level: level("level"),
          bass: level("bass"),
          mid: level("mid"),
          treble: level("treble"),
          beat: level("beat"),
        },
      ];
    })
    .reduce(
      (loudest, levels) => ({
        level: Math.max(loudest.level, levels.level),
        bass: Math.max(loudest.bass, levels.bass),
        mid: Math.max(loudest.mid, levels.mid),
        treble: Math.max(loudest.treble, levels.treble),
        beat: Math.max(loudest.beat, levels.beat),
      }),
      silence
    );
};

const currentPicture = (
  element: HTMLVideoElement | HTMLImageElement
): HTMLVideoElement | HTMLImageElement => {
  const renderedFrame = document.getElementById(`__render_frame_${element.id}__`);
  if (!(renderedFrame instanceof HTMLImageElement)) {
    return element;
  }
  if (!renderedFrame.complete || renderedFrame.naturalWidth === 0) {
    return element;
  }
  drawnFrames.set(renderedFrame, renderedFrame.src);
  return renderedFrame;
};

const naturalSize = (element: Element, width: number, height: number) => {
  if (element instanceof HTMLVideoElement) {
    return { width: element.videoWidth || width, height: element.videoHeight || height };
  }
  if (element instanceof HTMLImageElement) {
    return { width: element.naturalWidth || width, height: element.naturalHeight || height };
  }
  return { width, height };
};

const drawFitted = (
  context: CanvasRenderingContext2D,
  element: HTMLVideoElement | HTMLImageElement,
  width: number,
  height: number,
  fit = element.style.objectFit || "cover"
): void => {
  const picture = currentPicture(element);
  const natural = naturalSize(picture, width, height);
  const across = width / natural.width;
  const down = height / natural.height;
  const scales: Readonly<Record<string, readonly [number, number]>> = {
    cover: [Math.max(across, down), Math.max(across, down)],
    contain: [Math.min(across, down), Math.min(across, down)],
    fill: [across, down],
  };
  const [scaleX, scaleY] = scales[fit] ?? [across, down];
  const drawnWidth = natural.width * scaleX;
  const drawnHeight = natural.height * scaleY;
  context.drawImage(
    picture,
    (width - drawnWidth) / 2,
    (height - drawnHeight) / 2,
    drawnWidth,
    drawnHeight
  );
};

const newCanvas = (width: number, height: number): HTMLCanvasElement =>
  Object.assign(document.createElement("canvas"), { width, height });

const canvasFor = (element: HTMLElement, width: number, height: number): HTMLCanvasElement => {
  const canvas = canvases.get(element) ?? newCanvas(width, height);
  if (!canvases.has(element)) {
    canvases.set(element, canvas);
    canvas.className = "bower-effects";
    element.before(canvas);
  }
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return canvas;
};

const settingsAt = (
  { settings: definitions }: RuntimeEffect,
  settings: Readonly<Record<string, SettingValue>>,
  time: number,
  music: MusicLevels
) =>
  Object.fromEntries(
    Object.entries(definitions).map(([name, setting]: [string, Setting]) => [
      name,
      evaluateSetting(settings[name] ?? setting.default, time, music),
    ])
  );

const applyEffect = (
  effect: RuntimeEffect,
  input: Omit<DrawInput, "context" | "random">
): HTMLCanvasElement => {
  const output = newCanvas(input.width, input.height);
  const context = output.getContext("2d");
  if (!context) {
    return input.source;
  }
  const complete = { ...input, context, random };
  if (effect.draw) {
    effect.draw(complete);
    return output;
  }
  paintShader(effect, complete);
  return output;
};

const sampleSize = { width: 640, height: 480 };
const shownSampleSize = { width: 192, height: 144 };
const sampleTime = 1;
const sampleMusic: MusicLevels = { level: 0.7, bass: 0.7, mid: 0.7, treble: 0.7, beat: 0.7 };

const shrunk = (picture: HTMLCanvasElement): string => {
  const { width, height } = shownSampleSize;
  const small = newCanvas(width, height);
  small.getContext("2d")?.drawImage(picture, 0, 0, width, height);
  return small.toDataURL("image/jpeg", 0.8);
};

export const sampleEffects = (
  element: HTMLElement | null,
  uses: ReadonlyArray<EffectUse>,
  effects: ReadonlyMap<string, RuntimeEffect>
): Readonly<Record<string, string>> => {
  const { width, height } = sampleSize;
  const source = newCanvas(width, height);
  const context = source.getContext("2d");
  if (!context || !element || !isPicture(element)) {
    return {};
  }
  drawFitted(context, element, width, height, "cover");
  const sampleOf = ({ id, effect: effectId, settings }: EffectUse) => {
    const effect = effects.get(effectId);
    if (!effect) {
      return [];
    }
    try {
      const drawn = applyEffect(effect, {
        source,
        width,
        height,
        time: sampleTime,
        settings: settingsAt(effect, settings, sampleTime, sampleMusic),
      });
      return [[id, shrunk(drawn)] as const];
    } catch {
      return [];
    }
  };
  return Object.fromEntries(uses.flatMap(sampleOf));
};

const motionStyle = (motion: Motion, time: number, music: MusicLevels) => {
  const value = (property: keyof Motion, fallback: number) =>
    evaluateParam(motion[property] ?? fallback, time, music);
  return {
    transform: `translate(${value("x", 0)}px, ${value("y", 0)}px) rotate(${value("rotation", 0)}deg) scale(${value("scale", 1)})`,
    opacity: String(value("opacity", 1)),
  };
};

const isPicture = (element: Element): element is HTMLVideoElement | HTMLImageElement =>
  element instanceof HTMLVideoElement || element instanceof HTMLImageElement;

const removeCanvas = (element: HTMLElement): void => {
  canvases.get(element)?.remove();
  canvases.delete(element);
};

const renderEffects = (
  element: HTMLVideoElement | HTMLImageElement,
  uses: ReadonlyArray<{ readonly effect: RuntimeEffect; readonly use: EffectUse }>,
  time: number,
  music: MusicLevels,
  style: { readonly transform: string; readonly opacity: string }
): void => {
  const width = Math.max(1, Math.round(element.offsetWidth));
  const height = Math.max(1, Math.round(element.offsetHeight));
  const canvas = canvasFor(element, width, height);
  const source = newCanvas(width, height);
  const sourceContext = source.getContext("2d");
  const context = canvas.getContext("2d");
  if (!sourceContext || !context) {
    return;
  }
  drawFitted(sourceContext, element, width, height);
  const result = uses.reduce(
    (current, { effect, use }) =>
      applyEffect(effect, {
        source: current,
        width,
        height,
        time,
        settings: settingsAt(effect, use.settings, time, music),
      }),
    source
  );
  context.clearRect(0, 0, width, height);
  context.drawImage(result, 0, 0);
  Object.assign(canvas.style, {
    left: element.style.left,
    top: element.style.top,
    width: `${width}px`,
    height: `${height}px`,
    zIndex: element.style.zIndex,
    display: "block",
    ...style,
  });
  element.style.opacity = "0";
};

const renderClip = (
  element: HTMLElement,
  time: number,
  music: MusicLevels,
  effects: ReadonlyMap<string, RuntimeEffect>
): void => {
  const { dataset } = element;
  const local = time - readNumber(dataset["start"], 0);
  const isVisible =
    local >= 0 &&
    local < readNumber(dataset["duration"], Infinity) &&
    dataset["hidden"] === undefined;
  if (!isVisible) {
    canvases.get(element)?.style.setProperty("display", "none");
    return;
  }
  const uses = parseJson<ReadonlyArray<EffectUse>>(dataset["effects"], []).flatMap((use) => {
    const effect = effects.get(use.effect);
    return effect && use.enabled ? [{ effect, use }] : [];
  });
  const hasMotion = dataset["motion"] !== undefined;
  const style = motionStyle(parseJson<Motion>(dataset["motion"], {}), local, music);
  if (isPicture(element) && uses.length > 0) {
    renderEffects(element, uses, local, music, style);
    return;
  }
  const hadEffects = canvases.has(element);
  removeCanvas(element);
  if (hasMotion || hadEffects || element.dataset["bowerMoved"]) {
    element.dataset["bowerMoved"] = "true";
    Object.assign(element.style, style);
  }
};

export const renderFrame = (time: number, effects: ReadonlyMap<string, RuntimeEffect>): void => {
  const music = musicAt(time);
  document
    .querySelectorAll<HTMLElement>("[data-composition-id] > [data-start]:not(audio)")
    .forEach((element) => renderClip(element, time, music, effects));
};

const isRenderedFrame = (node: Node): node is HTMLImageElement =>
  node instanceof HTMLImageElement && node.classList.contains("__render_frame__");

export const onRenderedFrame = (redraw: () => void): void => {
  const pictures = new MutationObserver((changes) => {
    const isNew = changes.some(
      ({ target }) => isRenderedFrame(target) && drawnFrames.get(target) !== target.src
    );
    if (isNew) {
      redraw();
    }
  });
  const additions = new MutationObserver((changes) =>
    changes
      .flatMap(({ addedNodes }) => [...addedNodes])
      .filter(isRenderedFrame)
      .forEach((frame) => pictures.observe(frame, { attributeFilter: ["style"] }))
  );
  document
    .querySelectorAll("[data-composition-id]")
    .forEach((root) => additions.observe(root, { childList: true }));
};
