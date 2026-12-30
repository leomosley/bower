export interface FolderFile {
  readonly path: string;
  readonly changedAt: number;
}

const settledAfter = 1500;

export const filesToRead = (
  files: ReadonlyArray<FolderFile>,
  failedVersions: ReadonlyMap<string, number>,
  now: number
): ReadonlyArray<FolderFile> =>
  files.filter(
    ({ path, changedAt }) =>
      now - changedAt > settledAfter && failedVersions.get(path) !== changedAt
  );
