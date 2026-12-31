import type { Box, ClipChange, TextStyle } from "@b0wer/contracts";

export const shortestClip = 0.05;

const round = (value: number): number => Math.round(value * 10_000) / 10_000;
export const seconds = (value: number): string => String(round(Math.max(0, value)));
export const pixels = (value: number): string => `${round(value)}px`;

const setFlag = (element: HTMLElement, name: string, on: boolean): void => {
  if (on) {
    element.setAttribute(name, "");
    return;
  }
  element.removeAttribute(name);
};

const setJson = (element: HTMLElement, name: string, value: object): void => {
  const isEmpty = Object.keys(value).length === 0;
  if (isEmpty) {
    element.removeAttribute(name);
    return;
  }
  element.setAttribute(name, JSON.stringify(value));
};

export const writeBox = ({ style }: HTMLElement, box: Box): void => {
  style.left = pixels(box.x);
  style.top = pixels(box.y);
  style.width = pixels(box.width);
  style.height = pixels(box.height);
};

const writeTextStyle = ({ style }: HTMLElement, text: TextStyle): void => {
  style.fontFamily = `"${text.fontFamily.replaceAll(/["\\]/g, "")}"`;
  style.fontSize = pixels(text.fontSize);
  style.fontWeight = String(text.fontWeight);
  style.color = text.color;
  style.textAlign = text.align;
};

const writeMuted = (element: HTMLElement, muted: boolean): void => {
  setFlag(element, "muted", muted);
  if (muted) {
    element.removeAttribute("data-has-audio");
    return;
  }
  element.setAttribute("data-has-audio", "true");
};

type ClipValues = Required<ClipChange>;
type Writers = {
  readonly [Field in keyof ClipValues]: (element: HTMLElement, value: ClipValues[Field]) => void;
};

const writers: Writers = {
  name: (element, value) => element.setAttribute("data-name", value),
  start: (element, value) => element.setAttribute("data-start", seconds(value)),
  duration: (element, value) =>
    element.setAttribute("data-duration", seconds(Math.max(shortestClip, value))),
  track: (element, value) => {
    element.setAttribute("data-track-index", String(value));
    element.style.zIndex = String(value);
  },
  mediaStart: (element, value) => element.setAttribute("data-media-start", seconds(value)),
  rate: (element, value) => element.setAttribute("data-playback-rate", String(round(value))),
  volume: (element, value) => element.setAttribute("data-volume", seconds(value)),
  fadeIn: (element, value) => element.setAttribute("data-fade-in", seconds(value)),
  fadeOut: (element, value) => element.setAttribute("data-fade-out", seconds(value)),
  muted: writeMuted,
  hidden: (element, value) => setFlag(element, "data-hidden", value),
  box: writeBox,
  fit: (element, value) => {
    element.style.objectFit = value;
  },
  motion: (element, value) => setJson(element, "data-motion", value),
  effects: (element, value) => setJson(element, "data-effects", value),
  text: (element, value) => {
    element.textContent = value;
  },
  textStyle: writeTextStyle,
};

export const writeClip = (element: HTMLElement, change: ClipChange): void => {
  const write = <Field extends keyof ClipChange>(field: Field): void => {
    const value: Partial<ClipValues>[Field] = change[field];
    if (value !== undefined) {
      writers[field](element, value);
    }
  };
  (Object.keys(change) as ReadonlyArray<keyof ClipChange>).forEach(write);
};
