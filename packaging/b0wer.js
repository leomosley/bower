#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const platforms = { darwin: "darwin", linux: "linux", win32: "windows" };
const architectures = { arm64: "aarch64", x64: "x64" };

const isMusl =
  process.platform === "linux" && !process.report.getReport().header.glibcVersionRuntime;
const bunPackage = [
  "@oven/bun",
  platforms[process.platform],
  architectures[process.arch],
  ...(isMusl ? ["musl"] : []),
].join("-");
const program = process.platform === "win32" ? "bun.exe" : "bun";

const resolvePackage = (from, name) => {
  try {
    return createRequire(from).resolve(`${name}/package.json`);
  } catch {
    return null;
  }
};

const findBun = () => {
  const bun = resolvePackage(import.meta.url, "bun");
  const platformBun = bun && resolvePackage(bun, bunPackage);
  const files = [
    platformBun && join(dirname(platformBun), "bin", program),
    bun && join(dirname(bun), "bin", "bun.exe"),
  ];
  return files.find((file) => file && existsSync(file)) ?? null;
};

const run = (bun) => {
  const command = fileURLToPath(new URL("../apps/server/src/cli/bower.ts", import.meta.url));
  const child = spawn(bun, [command, ...process.argv.slice(2)], { stdio: "inherit" });
  process.on("SIGINT", () => undefined);
  process.on("SIGTERM", () => child.kill("SIGTERM"));
  child.on("exit", (code) => process.exit(code ?? 1));
};

const bun = findBun();
if (bun) {
  run(bun);
} else {
  console.error(
    `bower could not find Bun for ${process.platform} ${process.arch}. Install bower again without leaving out optional packages`
  );
  process.exitCode = 1;
}
