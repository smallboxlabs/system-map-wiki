// The add-on for Claude Code is only text. It tells Claude how a small map is made, and which commands of this app to run. So what it says about them has to be true.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { run } from "../src/commands/run.ts";
import { root } from "./maps.ts";

const textOf = (file: string) => readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");
const jsonOf = (file: string) => JSON.parse(textOf(file)) as Record<string, any>;
const pages = readdirSync(path.join(root, "add-on"), { recursive: true, encoding: "utf8" }).map((f) => `add-on/${f.replaceAll("\\", "/")}`).filter((f) => f.endsWith(".md"));
const SKILLS = ["make", "together", "link"];
const COPIES = { "add-on/skills/make/format.md": "docs/format.md", "add-on/skills/make/making-a-map.md": "docs/making-a-map.md" };
const ours = pages.filter((f) => !Object.hasOwn(COPIES, f));
const factsOf = (file: string) => parse(/^---\n([^]*?)\n---\n/.exec(textOf(file))![1]!) as Record<string, any>;
const its = jsonOf("add-on/.claude-plugin/plugin.json");
const { version } = jsonOf("package.json");

test("it has three skills and a reader, and the pages for everybody as the app itself has them [system-map: parts/claude-code]", () => {
  expect(pages.sort()).toEqual(["add-on/README.md", "add-on/agents/reader.md", ...SKILLS.map((skill) => `add-on/skills/${skill}/SKILL.md`), ...Object.keys(COPIES)].sort());
  for (const [copy, its] of Object.entries(COPIES)) expect([copy, textOf(copy)]).toEqual([copy, textOf(its)]);
});

test("every link in it leads to a page that comes along, or to one on the web, also in a Claude Code that has only this folder", () => {
  const links = pages.flatMap((file) => [...textOf(file).replace(/^```[^]*?^```$/gm, "").replace(/`[^`\n]*`/g, "").matchAll(/\]\(([^)\s]+)\)/g)].map((m) => ({ file, to: m[1]! })));
  expect(links.length).toBeGreaterThan(12);
  expect(links.filter(({ file, to }) => !to.startsWith("https://") && !to.startsWith("#") && !pages.includes(path.posix.join(path.posix.dirname(file), to.split("#")[0]!)))).toEqual([]);
});

test("the page for every AI names no version, no agent and no command that only one of them has [system-map: parts/claude-code]", () => {
  const page = textOf("docs/making-a-map.md");
  expect(page).not.toMatch(/@\d|system-map:|Claude Code|\/update-map/);
  expect(page.match(/Claude/g)).toHaveLength(1); // "a person, Claude, or any other AI"
});

test("whoever types its name in Claude Code gets it from this repository, in the version that belongs to this app", () => {
  const list = jsonOf(".claude-plugin/marketplace.json");
  expect(list.plugins).toEqual([expect.objectContaining({ name: its.name, source: "./add-on" })]);
  expect(its.version).toBe(version);
  expect(textOf("add-on/README.md")).toContain(`/plugin install ${its.name} --marketplace smallboxlabs/system-map-wiki`);
  for (const skill of SKILLS) {
    const facts = factsOf(`add-on/skills/${skill}/SKILL.md`);
    expect(facts.name).toBe(skill);
    expect(facts.description.length).toBeLessThan(1024);
    expect(textOf("add-on/README.md")).toContain(`/${its.name}:${skill}`);
  }
});

test("every command in it is one that this version knows, with this number [system-map: parts/commands]", async () => {
  const GET_IT = "npx system-map-wiki add-on"; // the one line without a number: it always gets the newest. It isn't tried here, because it would really start Claude Code
  expect(textOf("add-on/README.md").split(GET_IT)).toHaveLength(2);
  const withoutThose = (text: string) => text.replace(GET_IT, "").replace("Where they say `npx system-map-wiki`, type", "");
  const told = ours.flatMap((file) => [...withoutThose(textOf(file)).matchAll(/npx (?:-y )?system-map-wiki(@[\d.]+)?((?: [\w<>=-]+)*)/g)].map((m) => ({ file, number: m[1], behind: (m[2] ?? "").trim() })));
  expect(told.length).toBeGreaterThan(6);
  expect(told.filter((t) => t.number !== `@${version}` || t.behind.startsWith("add-on"))).toEqual([]);
  for (const { file, behind } of told) {
    const said: string[] = [];
    const say = (text: string) => void said.push(text);
    const words = behind.replace(/<[^>]*>/g, "7fa8bc1").split(" ").filter(Boolean);
    // in a folder without a map, and with a home where nobody has sent anything, so nothing opens and nothing goes anywhere
    if (words.length) await run(words[0] === "open" ? ["help"] : words, { folder: path.parse(root).root, home: path.join(root, "tests/nobody"), today: () => "2026-12-30", say, complain: say, paste: async () => "" });
    expect(said.join("\n"), `${file}: ${behind}`).not.toContain("isn't anything it knows");
  }
});

test("what goes without asking only looks, or writes questions beside the map: nothing in it sends something, or takes a map away", () => {
  const goes = SKILLS.flatMap((skill) => (factsOf(`add-on/skills/${skill}/SKILL.md`)["allowed-tools"] as string).split(", "));
  const app = (word: string) => `Bash(${`npx -y system-map-wiki@${version} ${word}`.trim()})`;
  const onAMap = ["Read(${CLAUDE_PLUGIN_ROOT}/**)", ...["check", "", "questions", "questions to-ask.json"].map(app)]; // without the first one somebody is asked whether Claude may read our own pages. For a team's map the last two do nothing
  expect(goes).toEqual([...onAMap, ...onAMap, app("link"), app("links")]);
  // and what stands for a yes needs one first: on 30 December 2026 a fresh Claude took a map back in the same turn in which it had looked which one it was
  expect(textOf("add-on/skills/link/SKILL.md")).toContain("never type it in the same turn");
});

test("the reader has only the map: it can look at files, and is told nothing of the project [system-map: arrows/make-a-map-of-this]", () => {
  const facts = factsOf("add-on/agents/reader.md");
  expect(facts.name).toBe("reader");
  expect(facts.tools.split(", ").sort()).toEqual(["Glob", "Read"]);
  expect(facts.omitClaudeMd).toBe(true);
  expect(textOf("add-on/skills/make/SKILL.md")).toContain(`\`${its.name}:${facts.name}\``);
});
