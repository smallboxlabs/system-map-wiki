// `/update-map` is one folder that a team copies into its project. So everything it needs stands in it, and is the same as here.

import { execSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { copyOf, opened } from "./a-copy.ts";
import { ownMap, root } from "./maps.ts";

const FOLDER = ".claude/skills/update-map";
const textOf = (file: string) => readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");
const files = readdirSync(path.join(root, FOLDER)).sort();
const skill = textOf(`${FOLDER}/SKILL.md`);

/** Without the examples in it, whose links belong to the pages of a map. */
const words = (text: string) => text.replace(/^```[^]*?^```$/gm, "").replace(/`[^`\n]*`/g, "");
/** The address of a heading, as GitHub makes it. */
const headings = (text: string) => [...words(text).matchAll(/^#+ (.*)$/gm)].map((m) => m[1]!.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-"));

test("the folder has the same format and the same instructions as the app itself [system-map: parts/claude-code]", () => {
  expect(files).toEqual(["SKILL.md", "format.md", "instructions-for-a-new-map.md"]);
  expect(textOf(`${FOLDER}/format.md`)).toBe(textOf("docs/format.md"));
  expect(textOf(`${FOLDER}/instructions-for-a-new-map.md`)).toBe(ownMap["instructions.md"]);
});

test("nothing in it leads out of it, because only this one folder is copied [system-map: parts/claude-code]", () => {
  const links = ["SKILL.md", "format.md"].flatMap((file) => [...words(textOf(`${FOLDER}/${file}`)).matchAll(/\]\(([^)\s]+)\)/g)].map((m) => ({ file, to: m[1]! })));
  expect(links.length).toBeGreaterThan(8);
  const lost = links.filter(({ file, to }) => {
    if (/^https:\/\//.test(to)) return false;
    const [other, heading] = to.split("#") as [string, string?];
    const there = other || file;
    return !files.includes(there) || (heading !== undefined && !headings(textOf(`${FOLDER}/${there}`)).includes(heading));
  });
  expect(lost).toEqual([]);
});

test("it is called what people type, and says when it is meant", () => {
  const facts = parse(/^---\n([^]*?)\n---\n/.exec(skill)![1]!) as Record<string, string>;
  expect(facts.name).toBe(path.basename(FOLDER));
  expect(facts.description).toContain("/update-map");
  expect(facts.description!.length).toBeLessThan(1024);
});

test("Codex gets the same page, and reads at once what is different for it [system-map: parts/claude-code]", () => {
  const [before, after] = skill.split("\n## 1. Look\n") as [string, string];
  const [its] = /^\*\*When you aren't Claude Code,.*$/m.exec(before)!;
  for (const what of ["your own name", "`.agents/skills/update-map`", "`AGENTS.md`"]) expect(its).toContain(what);
  // what it says differently there stands further down for Claude Code, and nowhere else
  expect([...after.matchAll(/`(CLAUDE\.md|\.claude\/[^`]*)`/g)].map((m) => m[1])).toEqual(["CLAUDE.md", ".claude/rules/system-map.md", ".claude/skills/update-map/SKILL.md"]);
  expect(after.match(/[Ss]ign as Claude/g)).toHaveLength(1);
});

test("the two lines that it offers to every project stand in this one too [system-map: parts/claude-code]", () => {
  const [, lines] = /^```markdown\n([^]*?)^```$/m.exec(skill)!;
  expect(textOf(".claude/rules/system-map.md")).toBe(lines);
});

test("the command that it gives for sending an answer sends one, word for word [system-map: arrows/what-has-been-asked]", async () => {
  const command = /`(curl [^`]+)`/.exec(skill)![1]!;
  const { folder, throwAway } = copyOf("examples/room-booking"); // there is a space in its path
  const wiki = await opened(folder);
  try {
    const words = `"No", they said. It's 5 % of $HOME & more: Zoë, naïve, 部屋\n\n## no heading`;
    const file = path.join(folder, "answer.json");
    writeFileSync(file, JSON.stringify({ who: "Claude", words }));
    execSync(command.replace("<file>", file).replace("<address of the wiki>", wiki.address).replace("<name>", "nobody-comes-at-ten-mxmzv340"), { stdio: "pipe" });
    const { questions } = (await (await fetch(`${wiki.address}/api/questions`)).json()) as { questions: { id: string; answers: { who: string; words: string }[] }[] };
    expect(questions.find((q) => q.id === "nobody-comes-at-ten-mxmzv340")!.answers).toEqual([expect.objectContaining({ who: "Claude", words })]);
  } finally {
    await wiki.close();
    throwAway();
  }
});
