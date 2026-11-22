export function songCountLabel(count: number) {
  return count === 0 ? "Blank" : `${count} ${count === 1 ? "song" : "songs"}`;
}

export function relativeUpdatedAt(updatedAt: string, now: number) {
  const timestamp = Date.parse(updatedAt);
  if (!Number.isFinite(timestamp)) {
    return "Unknown";
  }
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1_000));
  if (seconds < 60) {
    return "now";
  }
  const units = [
    [31_536_000, "y"],
    [2_592_000, "mo"],
    [604_800, "w"],
    [86_400, "d"],
    [3_600, "h"],
    [60, "m"],
  ] as const;
  for (const [duration, label] of units) {
    if (seconds >= duration) {
      return `${Math.floor(seconds / duration)}${label}`;
    }
  }
  return "now";
}
