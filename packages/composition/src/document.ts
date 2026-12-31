import {
  type Clip,
  type ClipKind,
  type Composition,
  EffectUse,
  Fit,
  Motion,
  type TextStyle,
} from "@b0wer/contracts";
import { Option, Schema } from "effect";
import { parseHTML } from "linkedom";

export class CompositionProblem extends Error {
  override readonly name = "CompositionProblem";
}

export interface OpenDocument {
  readonly document: Document;
  readonly root: HTMLElement;
}

const decodeMotion = Schema.decodeUnknownOption(Schema.fromJsonString(Motion));
const decodeEffects = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(EffectUse)));
const decodeFit = Schema.decodeUnknownOption(Fit);
const decodeAlign = Schema.decodeUnknownOption(Schema.Literals(["left", "center", "right"]));

const parseNumber = (value: string | null | undefined, fallback: number): number => {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : fallback;
};

const timedElements = (root: HTMLElement): ReadonlyArray<HTMLElement> =>
  [...root.querySelectorAll<HTMLElement>("[data-start]")].filter((element) => {
    const parent = element.parentElement?.closest("[data-start]");
    return parent === root || !parent;
  });

const giveIds = (root: HTMLElement): void => {
  timedElements(root).forEach((element, index) => {
    if (element.id === "") {
      element.id = `clip-${index + 1}`;
    }
  });
};

export const openDocument = (html: string): OpenDocument => {
  const { document } = parseHTML(html) as unknown as { document: Document };
  const root = document.querySelector<HTMLElement>("[data-composition-id]");
  if (!root) {
    throw new CompositionProblem("The project file has no element with data-composition-id");
  }
  giveIds(root);
  return { document, root };
};

export const clipElements = ({ root }: OpenDocument): ReadonlyArray<HTMLElement> =>
  timedElements(root);

export const saveDocument = ({ document }: OpenDocument): string =>
  `${document.toString().trimEnd()}\n`;

const kindOf = (element: HTMLElement): ClipKind => {
  const byTag: Readonly<Record<string, ClipKind>> = {
    VIDEO: "video",
    AUDIO: "audio",
    IMG: "image",
  };
  const kind = byTag[element.tagName.toUpperCase()];
  if (kind) {
    return kind;
  }
  const isText = !element.hasAttribute("data-composition-src") && element.children.length === 0;
  return isText ? "text" : "scene";
};

const textStyleOf = ({ style }: HTMLElement): TextStyle => ({
  fontFamily: (style.fontFamily || "Host Grotesk").replaceAll(/["']/g, ""),
  fontSize: parseNumber(style.fontSize, 96),
  fontWeight: parseNumber(style.fontWeight, 700),
  color: style.color || "#ffffff",
  align: Option.getOrElse(decodeAlign(style.textAlign), () => "center" as const),
});

const nameOf = (element: HTMLElement, kind: ClipKind): string => {
  const source = element.getAttribute("src") ?? element.getAttribute("data-composition-src");
  const names = {
    text: element.textContent?.trim(),
    scene: source?.split("/").at(-1),
    video: source?.split("/").at(-1),
    audio: source?.split("/").at(-1),
    image: source?.split("/").at(-1),
  };
  return element.getAttribute("data-name") || names[kind] || element.id;
};

const readClip = (element: HTMLElement, canvas: Omit<Composition, "clips">): Clip => {
  const kind = kindOf(element);
  const { style } = element;
  const read = (name: string) => element.getAttribute(`data-${name}`);
  const start = parseNumber(read("start"), 0);
  return {
    id: element.id,
    kind,
    name: nameOf(element, kind),
    start,
    duration: parseNumber(read("duration"), Math.max(0.1, canvas.duration - start)),
    track: parseNumber(read("track-index"), kind === "audio" ? 100 : 0),
    mediaStart: parseNumber(read("media-start"), 0),
    rate: parseNumber(read("playback-rate"), 1),
    volume: parseNumber(read("volume"), 1),
    fadeIn: parseNumber(read("fade-in"), 0),
    fadeOut: parseNumber(read("fade-out"), 0),
    muted: kind === "video" && element.hasAttribute("muted"),
    hidden: element.hasAttribute("data-hidden"),
    box: {
      x: parseNumber(style.left, 0),
      y: parseNumber(style.top, 0),
      width: parseNumber(style.width, canvas.width),
      height: parseNumber(style.height, canvas.height),
    },
    fit: Option.getOrElse(decodeFit(style.objectFit), () => "cover" as const),
    motion: Option.getOrElse(decodeMotion(read("motion")), () => ({})),
    effects: Option.getOrElse(decodeEffects(read("effects")), () => []),
    src: element.getAttribute("src") ?? read("composition-src") ?? null,
    text: kind === "text" ? (element.textContent ?? "") : null,
    textStyle: kind === "text" ? textStyleOf(element) : null,
  };
};

export const readComposition = ({ root }: OpenDocument): Composition => {
  const canvas = {
    width: parseNumber(root.getAttribute("data-width"), 1920),
    height: parseNumber(root.getAttribute("data-height"), 1080),
    duration: parseNumber(root.getAttribute("data-duration"), 0),
  };
  return { ...canvas, clips: timedElements(root).map((element) => readClip(element, canvas)) };
};

export const parseComposition = (html: string): Composition => readComposition(openDocument(html));
