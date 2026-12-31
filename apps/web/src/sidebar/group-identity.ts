const groupColors = [
  "text-group-red",
  "text-group-orange",
  "text-group-amber",
  "text-group-yellow",
  "text-group-lime",
  "text-group-green",
  "text-group-emerald",
  "text-group-teal",
  "text-group-cyan",
  "text-group-sky",
  "text-group-blue",
  "text-group-indigo",
  "text-group-violet",
  "text-group-purple",
  "text-group-fuchsia",
  "text-group-pink",
  "text-group-rose",
] as const;

type GroupColor = (typeof groupColors)[number];

const singleGlyphScripts = /^[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Hangul}]/u;

const upperInitial = (glyph: string): string => [...glyph.toUpperCase()][0] ?? glyph;

export const groupMonogram = (name: string): string => {
  const words = (name.normalize("NFKC").match(/[\p{L}\p{N}]+/gu) ?? []).map((word) => [...word]);
  const [firstWord = ["G"]] = words;
  const [first = "G", ...others] = firstWord;
  if (singleGlyphScripts.test(first)) {
    return first;
  }
  const lastInitial = words.length > 1 ? words.at(-1)?.[0] : others.at(-1);
  const second = others.find((glyph) => /\p{N}/u.test(glyph)) ?? lastInitial ?? first;
  return `${upperInitial(first)}${upperInitial(second)}`;
};

export const groupColor = (name: string): GroupColor => {
  const index = [...name.normalize("NFKC").trim().toLowerCase()].reduce(
    (total, glyph) => (total * 31 + (glyph.codePointAt(0) ?? 0)) % groupColors.length,
    0
  );
  return groupColors[index] ?? "text-group-blue";
};
