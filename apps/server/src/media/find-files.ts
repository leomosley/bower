import type { DroppedFile } from "@b0wer/contracts";
import type { Dirent } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const skippedFolders = new Set(["node_modules", "Library", "AppData", "snap", "go"]);
const batchSize = 24;

const readFolder = (folder: string): Promise<ReadonlyArray<Dirent>> =>
  readdir(folder, { withFileTypes: true }).catch(() => []);

const isSameFile = async (path: string, file: DroppedFile): Promise<boolean> => {
  const found = await stat(path).catch(() => null);
  return found?.size === file.size && Math.abs(found.mtimeMs - file.lastModified) < 2000;
};

interface Search {
  readonly folders: ReadonlyArray<string>;
  readonly seen: ReadonlySet<string>;
  readonly found: ReadonlyMap<DroppedFile, string>;
}

const searchBatch = async (
  { folders, seen, found }: Search,
  wanted: ReadonlyArray<DroppedFile>
): Promise<Search> => {
  const batch = folders.slice(0, batchSize);
  const listings = await Promise.all(
    batch.map(async (folder) => ({ folder, entries: await readFolder(folder) }))
  );
  const nextFolders = listings.flatMap(({ folder, entries }) =>
    entries
      .filter(
        (entry) =>
          entry.isDirectory() && !entry.name.startsWith(".") && !skippedFolders.has(entry.name)
      )
      .map(({ name }) => join(folder, name))
      .filter((path) => !seen.has(path))
  );
  const candidates = listings.flatMap(({ folder, entries }) =>
    wanted
      .filter((file) => !found.has(file) && entries.some(({ name }) => name === file.name))
      .map((file) => ({ file, path: join(folder, file.name) }))
  );
  const checked = await Promise.all(
    candidates.map(async ({ file, path }) => ({ file, path, same: await isSameFile(path, file) }))
  );
  return {
    folders: [...folders.slice(batchSize), ...nextFolders],
    seen: new Set([...seen, ...batch]),
    found: new Map([
      ...checked.filter(({ same }) => same).map(({ file, path }) => [file, path] as const),
      ...found,
    ]),
  };
};

export const findDroppedFiles = async (
  roots: ReadonlyArray<string>,
  wanted: ReadonlyArray<DroppedFile>,
  timeLimit = 4000
): Promise<ReadonlyMap<DroppedFile, string>> => {
  const deadline = Date.now() + timeLimit;
  let search: Search = { folders: [...new Set(roots)], seen: new Set(), found: new Map() };
  while (search.folders.length > 0 && search.found.size < wanted.length && Date.now() < deadline) {
    search = await searchBatch(search, wanted);
  }
  return search.found;
};
