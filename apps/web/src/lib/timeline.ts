import type { Editor } from "~/lib/editor-api";

export function timelineSlots(editor: Editor) {
  let start = 0;
  return editor.slots.flatMap((slot) => {
    const song = editor.songs.find((song) => song.id === slot.songId);
    if (!song || !song.durationMs) {
      return [];
    }
    const entry = { ...slot, song, start, end: start + song.durationMs / 1000 };
    start = entry.end;
    return [entry];
  });
}

export type TimelineSlot = ReturnType<typeof timelineSlots>[number];

export function slotAtTime(slots: readonly TimelineSlot[], time: number) {
  return (
    slots.find((slot) => time >= slot.start && time < slot.end) ??
    (time >= (slots.at(-1)?.end ?? 0) ? slots.at(-1) : undefined)
  );
}

export function formatTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const remainder = total % 60;
  return `${hours ? `${hours}:` : ""}${hours ? String(minutes).padStart(2, "0") : minutes}:${String(remainder).padStart(2, "0")}`;
}
