import { $ } from "bun";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import workspace from "../package.json";
import server from "../apps/server/package.json";
import composition from "../packages/composition/package.json";
import contracts from "../packages/contracts/package.json";

type Dependencies = Readonly<Record<string, string>>;

const root = resolve(import.meta.dir, "..");
const output = join(root, "dist/npm");
const { version } = workspace;
const bunVersion = workspace.packageManager.replace("bun@", "");

const copy = (path: string, target = path): void =>
  cpSync(join(root, path), join(output, target), { recursive: true });

const writeJson = (path: string, content: object) =>
  Bun.write(join(output, path), `${JSON.stringify(content, null, 2)}\n`);

const pinWorkspace = (dependencies: Dependencies): Dependencies =>
  Object.fromEntries(
    Object.entries(dependencies).map(([name, range]) => [
      name,
      range.startsWith("workspace:") ? version : range,
    ])
  );

const bundled = [
  { folder: "packages/composition", manifest: composition },
  { folder: "packages/contracts", manifest: contracts },
];

rmSync(output, { recursive: true, force: true });
await $`bun run build`.cwd(root);

mkdirSync(output, { recursive: true });
["LICENSE", "README.md", "skills", "apps/server/src", "apps/server/migrations"].forEach((path) =>
  copy(path)
);
copy("apps/web/dist/client");
copy("packaging/b0wer.js", "bin/b0wer.js");

await Promise.all(
  bundled.map(({ folder, manifest: { name, type, exports } }) => {
    copy(join(folder, "src"), join("node_modules", name, "src"));
    return writeJson(join("node_modules", name, "package.json"), {
      name,
      version,
      type,
      exports,
    });
  })
);

await writeJson("package.json", {
  name: "b0wer",
  version,
  description: "An agent first video editor that runs on your computer",
  license: "MIT",
  repository: { type: "git", url: "git+https://github.com/leomosley/bower.git" },
  type: "module",
  bin: { b0wer: "bin/b0wer.js" },
  files: ["apps", "bin", "skills"],
  engines: { node: ">=22" },
  dependencies: pinWorkspace({
    ...contracts.dependencies,
    ...composition.dependencies,
    ...server.dependencies,
    bun: bunVersion,
  }),
  bundleDependencies: bundled.map(({ manifest }) => manifest.name),
});

await $`npm pack --pack-destination ..`.cwd(output);
