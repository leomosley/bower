import type { Box, Clip, ClipChange } from "@b0wer/contracts";
import { editorSource, type FromPreview, previewSource, type ToPreview } from "../preview.ts";
import { writeClip } from "../writers.ts";

const selection: { id: string | null; viewScale: number } = { id: null, viewScale: 1 };

const post = (message: FromPreview): void =>
  window.parent.postMessage({ source: previewSource, message }, "*");

const outline = Object.assign(document.createElement("div"), { id: "bower-outline" });
const handle = document.createElement("div");
outline.append(handle);

const clipElements = (): ReadonlyArray<HTMLElement> => [
  ...document.querySelectorAll<HTMLElement>("[data-composition-id] > [data-start]:not(audio)"),
];

const selectedElement = (): HTMLElement | undefined =>
  clipElements().find(({ id }) => id === selection.id);

const isShowing = (element: HTMLElement): boolean =>
  getComputedStyle(element).visibility !== "hidden" && getComputedStyle(element).display !== "none";

const boxOf = (element: HTMLElement): Box => ({
  x: element.offsetLeft,
  y: element.offsetTop,
  width: element.offsetWidth,
  height: element.offsetHeight,
});

const drawOutline = (): void => {
  const element = selectedElement();
  if (!element || !isShowing(element)) {
    outline.style.display = "none";
    return;
  }
  const box = boxOf(element);
  const line = 2 / selection.viewScale;
  const grip = 10 / selection.viewScale;
  Object.assign(outline.style, {
    display: "block",
    position: "absolute",
    zIndex: "100000",
    pointerEvents: "none",
    left: `${box.x}px`,
    top: `${box.y}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    transform: element.style.transform,
    boxShadow: `inset 0 0 0 ${line}px #0ea5e9`,
  });
  Object.assign(handle.style, {
    position: "absolute",
    right: `${line * 2}px`,
    bottom: `${line * 2}px`,
    width: `${grip}px`,
    height: `${grip}px`,
    background: "#ffffff",
    boxShadow: `0 0 0 ${line}px #0ea5e9`,
    borderRadius: `${line}px`,
    pointerEvents: "auto",
    cursor: "nwse-resize",
  });
};

const isHit = (element: HTMLElement, x: number, y: number): boolean => {
  const bounds = element.getBoundingClientRect();
  return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
};

const clipAt = (x: number, y: number): HTMLElement | undefined =>
  clipElements()
    .filter((element) => isShowing(element) && isHit(element, x, y))
    .toSorted((left, right) => Number(right.style.zIndex) - Number(left.style.zIndex))[0];

const moved = (box: Box, x: number, y: number): ClipChange => ({
  box: { ...box, x: Math.round(box.x + x), y: Math.round(box.y + y) },
});

const resized = (element: HTMLElement, box: Box, fontSize: number, x: number): ClipChange => {
  const scale = Math.max(0.05, (box.width + x * 2) / box.width);
  const width = Math.round(box.width * scale);
  const height = Math.round(box.height * scale);
  const next = {
    x: Math.round(box.x + (box.width - width) / 2),
    y: Math.round(box.y + (box.height - height) / 2),
    width,
    height,
  };
  if (!element.classList.contains("bower-text")) {
    return { box: next };
  }
  const { fontFamily, fontWeight, color, textAlign } = element.style;
  return {
    box: next,
    textStyle: {
      fontFamily: fontFamily.replaceAll(/["']/g, ""),
      fontSize: Math.max(4, Math.round(fontSize * scale)),
      fontWeight: Number(fontWeight) || 400,
      color,
      align: textAlign === "left" || textAlign === "right" ? textAlign : "center",
    },
  };
};

const follow = (
  down: PointerEvent,
  element: HTMLElement,
  changeFor: (x: number, y: number) => ClipChange
): void => {
  const stop = new AbortController();
  const latest: { change: ClipChange | null } = { change: null };
  window.addEventListener(
    "pointermove",
    (move) => {
      const x = move.clientX - down.clientX;
      const y = move.clientY - down.clientY;
      if (!latest.change && Math.hypot(x, y) * selection.viewScale < 4) {
        return;
      }
      latest.change = changeFor(x, y);
      writeClip(element, latest.change);
      window.bower.render();
      drawOutline();
    },
    { signal: stop.signal }
  );
  window.addEventListener(
    "pointerup",
    () => {
      stop.abort();
      if (latest.change) {
        post({ type: "change", id: element.id, change: latest.change });
      }
    },
    { signal: stop.signal }
  );
};

const select = (id: string | null): void => {
  selection.id = id;
  drawOutline();
};

window.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) {
    return;
  }
  const selected = selectedElement();
  if (event.target === handle && selected) {
    const fontSize = Number.parseFloat(selected.style.fontSize) || 0;
    const box = boxOf(selected);
    follow(event, selected, (x) => resized(selected, box, fontSize, x));
    return;
  }
  const element = clipAt(event.clientX, event.clientY);
  select(element?.id ?? null);
  post({ type: "pick", id: element?.id ?? null });
  if (element) {
    const box = boxOf(element);
    follow(event, element, (x, y) => moved(box, x, y));
  }
});

const syncClip = (clip: Clip): void => {
  const element = document.getElementById(clip.id);
  if (!element) {
    return;
  }
  const { volume, fadeIn, fadeOut, box, fit, motion, effects, text, textStyle } = clip;
  writeClip(element, {
    volume,
    fadeIn,
    fadeOut,
    ...(clip.kind === "audio" ? {} : { box, fit, motion, effects }),
    ...(text === null ? {} : { text }),
    ...(textStyle === null ? {} : { textStyle }),
  });
};

const whenDrawable = (element: HTMLElement | null, draw: () => void): void => {
  const isWaiting =
    element instanceof HTMLVideoElement && element.readyState < HTMLMediaElement.HAVE_CURRENT_DATA;
  if (isWaiting) {
    element.addEventListener("loadeddata", draw, { once: true });
    return;
  }
  draw();
};

const receivers: {
  readonly [Type in ToPreview["type"]]: (message: Extract<ToPreview, { type: Type }>) => void;
} = {
  sync: ({ clips }) => {
    clips.forEach(syncClip);
    window.bower.render();
    drawOutline();
  },
  select: ({ id }) => select(id),
  sample: ({ id, uses }) => {
    const element = document.getElementById(id);
    whenDrawable(element, () =>
      post({ type: "samples", id, pictures: window.bower.samples(element, uses) })
    );
  },
  view: ({ scale }) => {
    selection.viewScale = scale;
    drawOutline();
  },
};

window.addEventListener("message", ({ data }) => {
  if (data?.source !== editorSource) {
    return;
  }
  const message = data.message as ToPreview;
  const receive = receivers[message.type] as (message: ToPreview) => void;
  receive(message);
});

window.addEventListener("error", ({ message }) => post({ type: "problem", message }));
window.addEventListener("hf-seek", drawOutline);
window.addEventListener("load", () => {
  document.querySelector("[data-composition-id]")?.append(outline);
  post({ type: "loaded", effects: window.bower.effects() });
});
