import { Effect } from "effect";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { BowerConfig } from "./config.ts";

export const bundledSkills = resolve(import.meta.dir, "../../../skills");

export const sceneGuides = join(
  dirname(Bun.resolveSync("hyperframes/package.json", import.meta.dir)),
  "dist/skills/hyperframes"
);

export const skillsFolderIn = (home: string): string => join(home, "skills");

const agentsFile = `# bower

This folder belongs to bower, a video editor that runs on this computer. Projects are in \`projects/\`, and a folder of projects in there is a group.

To make or change a video, read [skills/bower/SKILL.md](skills/bower/SKILL.md) first. It explains the \`bower\` command and names the other skills in \`skills/\`.

bower updates its own skills when it starts. Put yours in folders with other names. You can change this file.
`;

const writeMissing = (file: string, text: string): void => {
  if (!existsSync(file)) {
    writeFileSync(file, text);
  }
};

export const writeSkills = (home: string): void => {
  const skillsFolder = skillsFolderIn(home);
  readdirSync(bundledSkills).forEach((name) => {
    const target = join(skillsFolder, name);
    rmSync(target, { recursive: true, force: true });
    cpSync(join(bundledSkills, name), target, { recursive: true });
  });
  const claudeSkills = join(home, ".claude", "skills");
  if (!existsSync(claudeSkills)) {
    mkdirSync(dirname(claudeSkills), { recursive: true });
    rmSync(claudeSkills, { force: true });
    symlinkSync(skillsFolder, claudeSkills, "junction");
  }
  writeMissing(join(home, "AGENTS.md"), agentsFile);
  writeMissing(join(home, "CLAUDE.md"), "@AGENTS.md\n");
};

export const installSkills = Effect.fn("installSkills")(function* () {
  const { home } = yield* BowerConfig;
  yield* Effect.sync(() => writeSkills(home));
  return { skills: skillsFolderIn(home), sceneGuides };
});
