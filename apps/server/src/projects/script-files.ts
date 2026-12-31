export const scriptFiles = (projectPath: string): ReadonlyArray<string> =>
  [...new Bun.Glob("{effects,compositions}/**/*").scanSync(projectPath)].toSorted();
