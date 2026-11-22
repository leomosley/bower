import { join } from "node:path";

const outputDirectory = join(import.meta.dir, "../dist");
const clientDirectory = join(outputDirectory, "client");
const files = await Array.fromAsync(
  new Bun.Glob("**/*").scan({ cwd: clientDirectory, onlyFiles: true })
);
files.sort();

const imports = files.map(
  (file, index) =>
    `import asset${index} from ${JSON.stringify(`./client/${file}`)} with { type: "file" };`
);
const entries = files.map(
  (file, index) => `[${JSON.stringify(`/${file.replaceAll("\\", "/")}`)}, asset${index}]`
);

await Bun.write(
  join(outputDirectory, "assets.ts"),
  `${imports.join("\n")}\nexport const assets = new Map([${entries.join(",\n")}]);\n`
);
