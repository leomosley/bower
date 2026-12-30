import type { DrawInput, RuntimeEffect } from "./shaders.ts";

const characterSets: Readonly<Record<string, string>> = {
  Letters: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&/[]{}+-?!%#",
  Numbers: "0123456789",
  Shades: " .:-=+*#%@",
  Binary: "01",
};

const pickCharacter = (
  characters: string,
  isOrdered: boolean,
  light: number,
  chance: number
): string => {
  const position = isOrdered ? light : chance;
  return (
    characters[Math.min(characters.length - 1, Math.floor(position * characters.length))] ?? " "
  );
};

const sample = ({ source }: DrawInput, columns: number, rows: number): Uint8ClampedArray => {
  const canvas = Object.assign(document.createElement("canvas"), { width: columns, height: rows });
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return new Uint8ClampedArray(columns * rows * 4);
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, columns, rows);
  return context.getImageData(0, 0, columns, rows).data;
};

const drawCharacters = (input: DrawInput): void => {
  const { context, width, height, time, settings, random } = input;
  const columns = Math.max(2, Math.round(Number(settings["columns"])));
  const cell = width / columns;
  const rows = Math.max(1, Math.round(height / cell));
  const pixels = sample(input, columns, rows);
  const set = String(settings["characters"]);
  const characters = characterSets[set] ?? characterSets["Letters"] ?? "";
  context.fillStyle = String(settings["background"]);
  context.fillRect(0, 0, width, height);
  context.font = `700 ${cell}px "Space Mono", monospace`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  Array.from({ length: columns * rows }, (_, index) => index).forEach((index) => {
    const [red = 0, green = 0, blue = 0] = pixels.subarray(index * 4, index * 4 + 3);
    const light = (red * 0.2126 + green * 0.7152 + blue * 0.0722) / 255;
    if (light <= Number(settings["threshold"])) {
      return;
    }
    const column = index % columns;
    const row = Math.floor(index / columns);
    const tick = Math.floor(time * Number(settings["refresh"]) + random(column, row));
    const usesPicture = settings["color"] === "Picture";
    context.globalAlpha = usesPicture ? 1 : Math.min(1, 0.22 + light * 1.15);
    context.fillStyle = usesPicture ? `rgb(${red} ${green} ${blue})` : String(settings["ink"]);
    context.fillText(
      pickCharacter(characters, set === "Shades", light, random(column, row, tick)),
      (column + 0.5) * cell,
      ((row + 0.54) * height) / rows
    );
  });
  context.globalAlpha = 1;
};

export const textCharacters: RuntimeEffect = {
  id: "characters",
  name: "Text characters",
  settings: {
    columns: { type: "number", label: "Columns", min: 4, max: 160, step: 1, default: 54 },
    threshold: {
      type: "number",
      label: "Cut dark areas",
      min: 0,
      max: 1,
      step: 0.01,
      default: 0.1,
    },
    refresh: { type: "number", label: "Changes a second", min: 0, max: 30, step: 1, default: 6 },
    characters: {
      type: "choice",
      label: "Characters",
      options: Object.keys(characterSets),
      default: "Letters",
    },
    color: { type: "choice", label: "Colour from", options: ["Ink", "Picture"], default: "Ink" },
    ink: { type: "color", label: "Ink", default: "#ffffff" },
    background: { type: "color", label: "Background", default: "#000000" },
  },
  draw: drawCharacters,
};
