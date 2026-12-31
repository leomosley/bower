import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { scriptFiles } from "./script-files.ts";

interface KnownEdit {
  readonly stamp: string;
  readonly fingerprint: string;
}

const editFiles = (projectPath: string): ReadonlyArray<string> => [
  "index.html",
  ...scriptFiles(projectPath),
];

const stampOf = (projectPath: string, files: ReadonlyArray<string>): string =>
  files
    .map((file) => {
      const { mtimeMs, size } = statSync(join(projectPath, file));
      return `${file}:${mtimeMs}:${size}`;
    })
    .join("\n");

const fingerprintOf = (projectPath: string, files: ReadonlyArray<string>): string =>
  files
    .reduce(
      (hash, file) => hash.update(`${file}\0`).update(readFileSync(join(projectPath, file))),
      new Bun.CryptoHasher("sha256")
    )
    .digest("hex");

export const makeEditFingerprints = (): ((projectPath: string) => string | null) => {
  const known = new Map<string, KnownEdit>();
  return (projectPath) => {
    try {
      const files = editFiles(projectPath);
      const stamp = stampOf(projectPath, files);
      const last = known.get(projectPath);
      if (last?.stamp === stamp) {
        return last.fingerprint;
      }
      const fingerprint = fingerprintOf(projectPath, files);
      known.set(projectPath, { stamp, fingerprint });
      return fingerprint;
    } catch {
      return null;
    }
  };
};
