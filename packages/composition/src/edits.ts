import type {
  AddMedia,
  Clip,
  ClipChange,
  Composition,
  Edit,
  MediaItem,
  ReplaceMedia,
} from "@b0wer/contracts";
import {
  CompositionProblem,
  type OpenDocument,
  openDocument,
  readComposition,
  saveDocument,
} from "./document.ts";
import { windowEffects, windowMotion } from "./params.ts";
import { freeTrack, lowestTrack } from "./tracks.ts";
import { pixels, seconds, shortestClip, writeBox, writeClip } from "./writers.ts";

export type LinkedMedia = Pick<
  MediaItem,
  "kind" | "name" | "duration" | "width" | "height" | "hasAudio"
> & { readonly src: string };

export type FindMedia = (mediaId: string) => LinkedMedia | undefined;

const stillLength = 3;

const requireClip = (composition: Composition, id: string): Clip => {
  const clip = composition.clips.find((candidate) => candidate.id === id);
  if (!clip) {
    throw new CompositionProblem(`There is no clip called ${id}`);
  }
  return clip;
};

const requireElement = ({ document }: OpenDocument, id: string): HTMLElement => {
  const element = document.getElementById(id);
  if (!element) {
    throw new CompositionProblem(`There is no clip called ${id}`);
  }
  return element;
};

const nextId = (opened: OpenDocument, kind: Clip["kind"], number = 1): string => {
  const id = `${kind}-${number}`;
  return opened.document.getElementById(id) ? nextId(opened, kind, number + 1) : id;
};

const placementFields = ["start", "duration", "track"] as const;

const withFreeTrack = ({ clips }: Composition, clip: Clip, change: ClipChange): ClipChange => {
  const isMoving = placementFields.some((field) => change[field] !== undefined);
  return isMoving ? { ...change, track: freeTrack(clips, { ...clip, ...change }) } : change;
};

const withRetimedDuration = (clip: Clip, change: ClipChange): ClipChange =>
  change.rate !== undefined && change.duration === undefined
    ? { ...change, duration: (clip.duration * clip.rate) / change.rate }
    : change;

const updateClip = (opened: OpenDocument, id: string, change: ClipChange): void => {
  const composition = readComposition(opened);
  const clip = requireClip(composition, id);
  const complete = withFreeTrack(composition, clip, withRetimedDuration(clip, change));
  writeClip(requireElement(opened, id), complete);
};

const cut = (clip: Clip, start: number, end: number): ClipChange => {
  const from = start - clip.start;
  const to = end - clip.start;
  return {
    start,
    duration: end - start,
    mediaStart: clip.mediaStart + from * clip.rate,
    motion: windowMotion(clip.motion, from, to),
    effects: windowEffects(clip.effects, from, to),
  };
};

const trimClip = (opened: OpenDocument, id: string, start: number, end: number): void => {
  const clip = requireClip(readComposition(opened), id);
  const earliest = Math.max(0, clip.start - clip.mediaStart / clip.rate);
  const hasSource = clip.kind === "video" || clip.kind === "audio";
  const from = Math.max(hasSource ? earliest : 0, Math.min(start, end - shortestClip));
  const change = cut(clip, from, Math.max(end, from + shortestClip));
  updateClip(opened, id, hasSource ? change : { ...change, mediaStart: 0 });
};

const splitClip = (opened: OpenDocument, id: string, time: number): void => {
  const clip = requireClip(readComposition(opened), id);
  const end = clip.start + clip.duration;
  if (time <= clip.start + shortestClip || time >= end - shortestClip) {
    throw new CompositionProblem("Move the playhead inside the clip to split it");
  }
  const element = requireElement(opened, id);
  const second = element.cloneNode(true) as HTMLElement;
  second.id = nextId(opened, clip.kind);
  element.after(second);
  writeClip(element, { ...cut(clip, clip.start, time), fadeOut: 0 });
  writeClip(second, { ...cut(clip, time, end), fadeIn: 0 });
};

const duplicateClip = (opened: OpenDocument, id: string): void => {
  const composition = readComposition(opened);
  const clip = requireClip(composition, id);
  const element = requireElement(opened, id);
  const copy = element.cloneNode(true) as HTMLElement;
  copy.id = nextId(opened, clip.kind);
  element.after(copy);
  const placed = { ...clip, id: copy.id, start: clip.start + clip.duration };
  writeClip(copy, { start: placed.start, track: freeTrack(composition.clips, placed) });
};

const createElement = ({ document, root }: OpenDocument, tag: string, id: string): HTMLElement => {
  const element = document.createElement(tag);
  element.id = id;
  element.className = "clip";
  root.append("  ", element, "\n    ");
  return element;
};

const tags = { video: "video", audio: "audio", image: "img" } as const;

const requireMedia = (findMedia: FindMedia, mediaId: string): LinkedMedia => {
  const media = findMedia(mediaId);
  if (!media) {
    throw new CompositionProblem("That file is not in the media store");
  }
  return media;
};

const latestMediaStart = ({ duration, rate }: Clip, media: LinkedMedia): number =>
  Math.max(0, (media.duration ?? 0) - duration * rate);

const replaceMedia = (
  opened: OpenDocument,
  { id, mediaId }: typeof ReplaceMedia.Type,
  findMedia: FindMedia
): void => {
  const media = requireMedia(findMedia, mediaId);
  const clip = requireClip(readComposition(opened), id);
  if (clip.kind !== media.kind) {
    throw new CompositionProblem(`${id} is ${clip.kind}, but ${media.name} is ${media.kind}`);
  }
  const element = requireElement(opened, id);
  element.setAttribute("src", media.src);
  writeClip(element, { name: media.name });
  if (media.kind !== "image") {
    writeClip(element, { mediaStart: Math.min(clip.mediaStart, latestMediaStart(clip, media)) });
  }
  if (media.kind === "video") {
    writeClip(element, { muted: clip.muted || !media.hasAudio });
  }
};

const addMedia = (opened: OpenDocument, edit: typeof AddMedia.Type, findMedia: FindMedia): void => {
  const media = requireMedia(findMedia, edit.mediaId);
  const composition = readComposition(opened);
  const id = nextId(opened, media.kind);
  const element = createElement(opened, tags[media.kind], id);
  const placement = {
    id,
    kind: media.kind,
    start: Math.max(0, edit.start),
    duration: media.duration ?? stillLength,
    track: edit.track ?? lowestTrack(media.kind),
  };
  element.setAttribute("src", media.src);
  writeClip(element, {
    name: media.name,
    start: placement.start,
    duration: placement.duration,
    track: freeTrack(composition.clips, placement),
  });
  if (media.kind === "audio") {
    writeClip(element, { volume: 1, mediaStart: 0 });
    return;
  }
  writeClip(element, {
    box: { x: 0, y: 0, width: composition.width, height: composition.height },
    fit: "cover",
  });
  if (media.kind === "video") {
    element.setAttribute("playsinline", "");
    writeClip(element, { mediaStart: 0, muted: !media.hasAudio });
  }
};

const addText = (opened: OpenDocument, text: string, start: number): void => {
  const composition = readComposition(opened);
  const { width, height } = composition;
  const id = nextId(opened, "text");
  const element = createElement(opened, "div", id);
  const fontSize = Math.round(Math.min(width, height) / 9);
  const placement = { id, kind: "text" as const, start, duration: stillLength, track: 1 };
  element.classList.add("bower-text");
  writeClip(element, {
    text,
    start,
    duration: stillLength,
    track: freeTrack(composition.clips, placement),
    box: { x: 0, y: Math.round((height - fontSize * 1.2) / 2), width, height: fontSize * 1.2 },
    textStyle: {
      fontFamily: "Host Grotesk",
      fontSize,
      fontWeight: 700,
      color: "#ffffff",
      align: "center",
    },
  });
};

const setCanvas = (opened: OpenDocument, width: number, height: number): void => {
  const composition = readComposition(opened);
  const { document, root } = opened;
  root.setAttribute("data-width", String(width));
  root.setAttribute("data-height", String(height));
  root.style.width = pixels(width);
  root.style.height = pixels(height);
  document
    .querySelector('meta[name="viewport"]')
    ?.setAttribute("content", `width=${width}, height=${height}`);
  composition.clips
    .filter(({ kind }) => kind !== "audio")
    .forEach(({ id, box }) => {
      const fillsWidth = box.width === composition.width;
      const fillsHeight = box.height === composition.height;
      writeBox(requireElement(opened, id), {
        x: fillsWidth ? 0 : box.x + (width - composition.width) / 2,
        y: fillsHeight ? 0 : box.y + (height - composition.height) / 2,
        width: fillsWidth ? width : box.width,
        height: fillsHeight ? height : box.height,
      });
    });
};

const applyEdit = (opened: OpenDocument, edit: Edit, findMedia: FindMedia): void => {
  switch (edit._tag) {
    case "AddMedia":
      return addMedia(opened, edit, findMedia);
    case "ReplaceMedia":
      return replaceMedia(opened, edit, findMedia);
    case "AddText":
      return addText(opened, edit.text, Math.max(0, edit.start));
    case "UpdateClip":
      return updateClip(opened, edit.id, edit.change);
    case "SplitClip":
      return splitClip(opened, edit.id, edit.time);
    case "TrimClip":
      return trimClip(opened, edit.id, edit.start, edit.end);
    case "RemoveClips":
      return edit.ids.forEach((id) => requireElement(opened, id).remove());
    case "DuplicateClips":
      return edit.ids.forEach((id) => duplicateClip(opened, id));
    case "SetCanvas":
      return setCanvas(opened, edit.width, edit.height);
  }
};

const fitDuration = (opened: OpenDocument): void => {
  const ends = readComposition(opened).clips.map(({ start, duration }) => start + duration);
  opened.root.setAttribute("data-duration", seconds(Math.max(...ends, 0) || 1));
};

export const applyEdits = (
  html: string,
  edits: ReadonlyArray<Edit>,
  findMedia: FindMedia
): string => {
  const opened = openDocument(html);
  edits.forEach((edit) => applyEdit(opened, edit, findMedia));
  fitDuration(opened);
  return saveDocument(opened);
};
