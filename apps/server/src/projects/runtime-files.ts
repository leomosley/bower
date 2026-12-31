import { emptyComposition, runtimeFolder } from "@b0wer/composition";
import { BowerError } from "@b0wer/contracts";
import { getHyperframeRuntimeScript } from "@hyperframes/core/runtime-script";
import { Context, Effect, Layer } from "effect";
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";

const fonts = [
  { family: "Host Grotesk", name: "host-grotesk", file: "host-grotesk-latin-wght-normal" },
  {
    family: "Instrument Serif",
    name: "instrument-serif",
    file: "instrument-serif-latin-400-normal",
  },
  { family: "Anton", name: "anton", file: "anton-latin-400-normal" },
  { family: "Space Mono", name: "space-mono", file: "space-mono-latin-700-normal" },
  { family: "Caveat", name: "caveat", file: "caveat-latin-wght-normal" },
] as const;

const resolveFrom = (specifier: string) => Bun.resolveSync(specifier, import.meta.dir);

const fontPath = ({ name, file }: (typeof fonts)[number]): string => {
  const scope = file.includes("wght") ? "@fontsource-variable" : "@fontsource";
  return resolveFrom(`${scope}/${name}/files/${file}.woff2`);
};

const fontFaces = fonts
  .map(
    ({ family, file }) =>
      `@font-face {\n  font-family: "${family}";\n  src: url("${file}.woff2") format("woff2");\n  font-weight: ${file.includes("wght") ? "300 800" : "100 900"};\n}\n`
  )
  .join("");

const projectSettings = {
  $schema: "https://hyperframes.heygen.com/schema/hyperframes.json",
  paths: {
    blocks: "compositions",
    components: "compositions/components",
    assets: "media",
  },
};

const foldersNotCopied: ReadonlySet<string> = new Set([runtimeFolder, "renders"]);

const writeWhenChanged = (path: string, content: string): void => {
  if (!existsSync(path) || readFileSync(path, "utf8") !== content) {
    writeFileSync(path, content);
  }
};

const bundle = async (entry: string): Promise<string> => {
  const result = await Bun.build({
    entrypoints: [resolveFrom(entry)],
    target: "browser",
    format: "iife",
    minify: true,
  });
  const output = result.outputs[0];
  if (!result.success || !output) {
    throw new Error(`Could not bundle ${entry}`);
  }
  return output.text();
};

const gsapFile = (): string => {
  const hyperframes = dirname(resolveFrom("hyperframes/package.json"));
  const [file] = [...new Bun.Glob("dist/vendor/npm/gsap@*/dist/gsap.min.js").scanSync(hyperframes)];
  if (!file) {
    throw new Error("HyperFrames did not come with GSAP");
  }
  return join(hyperframes, file);
};

export class RuntimeFiles extends Context.Service<
  RuntimeFiles,
  {
    readonly create: (folder: string) => Effect.Effect<void, BowerError>;
    readonly copy: (source: string, folder: string) => Effect.Effect<void, BowerError>;
    readonly refresh: (folder: string) => Effect.Effect<void, BowerError>;
    readonly previewScript: string;
    readonly hyperframesScript: string;
  }
>()("bower/RuntimeFiles") {
  static readonly layer = Layer.effect(
    RuntimeFiles,
    Effect.gen(function* () {
      const [runtime, previewScript] = yield* Effect.promise(() =>
        Promise.all([
          bundle("@b0wer/composition/runtime"),
          bundle("@b0wer/composition/runtime/preview"),
        ])
      );
      const styles = readFileSync(resolveFrom("@b0wer/composition/runtime/bower.css"), "utf8");
      const gsap = gsapFile();
      const fontFiles = fonts.map(fontPath);

      const write = (folder: string): void => {
        const target = join(folder, runtimeFolder);
        mkdirSync(target, { recursive: true });
        writeWhenChanged(join(target, "bower.js"), runtime);
        writeWhenChanged(join(target, "bower.css"), `${fontFaces}${styles}`);
        [gsap, ...fontFiles]
          .map((file) => ({ file, copy: join(target, basename(file)) }))
          .filter(({ copy }) => !existsSync(copy))
          .forEach(({ file, copy }) => copyFileSync(file, copy));
        if (!existsSync(join(target, "music.js"))) {
          writeFileSync(join(target, "music.js"), "window.__bowerMusic = {};\n");
        }
      };

      const attempt = (work: () => void) =>
        Effect.try({
          try: work,
          catch: () => new BowerError({ message: "bower could not write the project files" }),
        });

      return RuntimeFiles.of({
        previewScript,
        hyperframesScript: getHyperframeRuntimeScript(),
        refresh: (folder) => attempt(() => write(folder)),
        copy: (source, folder) =>
          attempt(() => {
            cpSync(source, folder, {
              recursive: true,
              verbatimSymlinks: true,
              filter: (path) => !foldersNotCopied.has(relative(source, path)),
            });
            write(folder);
          }),
        create: (folder) =>
          attempt(() => {
            mkdirSync(join(folder, "media"), { recursive: true });
            mkdirSync(join(folder, "effects"), { recursive: true });
            writeFileSync(
              join(folder, "index.html"),
              emptyComposition({ width: 1080, height: 1920 })
            );
            writeFileSync(
              join(folder, "hyperframes.json"),
              `${JSON.stringify(projectSettings, null, 2)}\n`
            );
            write(folder);
          }),
      });
    })
  );
}
