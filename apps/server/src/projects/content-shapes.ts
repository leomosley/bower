import { parseComposition } from "@b0wer/composition";
import type { ContentShape } from "@b0wer/contracts";
import { readFileSync, statSync } from "node:fs";

interface KnownShape {
  readonly changedAt: number;
  readonly size: number;
  readonly shape: ContentShape | null;
}

const readShape = (file: string): ContentShape | null => {
  try {
    const { width, height, duration, clips } = parseComposition(readFileSync(file, "utf8"));
    return { width, height, duration: clips.length === 0 ? 0 : duration };
  } catch {
    return null;
  }
};

export const makeContentShapes = (): ((file: string) => ContentShape | null) => {
  const known = new Map<string, KnownShape>();
  return (file) => {
    const stats = statSync(file, { throwIfNoEntry: false });
    if (!stats) {
      return null;
    }
    const { mtimeMs: changedAt, size } = stats;
    const last = known.get(file);
    if (last && last.changedAt === changedAt && last.size === size) {
      return last.shape;
    }
    const shape = readShape(file);
    known.set(file, { changedAt, size, shape });
    return shape;
  };
};
