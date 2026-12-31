import { expect, test } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bundledSkills, writeSkills } from "../src/skills.ts";

test("updating bower's skills keeps the person's own files", () => {
  const home = mkdtempSync(join(tmpdir(), "bower-skills-"));
  const ownSkill = join(home, "skills/mine/SKILL.md");
  const bowerSkill = join(home, "skills/bower/SKILL.md");
  mkdirSync(join(home, "skills/mine"), { recursive: true });
  writeFileSync(ownSkill, "mine");
  writeFileSync(join(home, "AGENTS.md"), "my notes");
  writeSkills(home);
  writeFileSync(bowerSkill, "old version");
  writeSkills(home);
  expect(readFileSync(ownSkill, "utf8")).toBe("mine");
  expect(readFileSync(join(home, "AGENTS.md"), "utf8")).toBe("my notes");
  expect(readFileSync(bowerSkill, "utf8")).not.toBe("old version");
  expect(existsSync(join(home, ".claude/skills/bower/SKILL.md"))).toBe(true);
  rmSync(home, { recursive: true });
});

test("every skill is named after its folder", () => {
  readdirSync(bundledSkills).forEach((name) =>
    expect(readFileSync(join(bundledSkills, name, "SKILL.md"), "utf8")).toStartWith(
      `---\nname: ${name}\ndescription: `
    )
  );
});
