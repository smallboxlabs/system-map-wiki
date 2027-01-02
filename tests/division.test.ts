import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { pageAt, read } from "../src/core/index.ts";
import { againstTheMap } from "./division.ts";
import { ownMap, root } from "./maps.ts";

const { map } = read(ownMap);
const code = Object.fromEntries(
  readdirSync(path.join(root, "src"), { recursive: true, encoding: "utf8" })
    .map((f) => `src/${f.split(path.sep).join("/")}`)
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    .map((f) => [f, readFileSync(path.join(root, f), "utf8")]),
);

test("no part uses another one without an arrow on the app's own map [system-map: parts/core, parts/drawing, parts/files, parts/links]", () => {
  expect(Object.keys(code).length).toBeGreaterThan(20);
  expect(againstTheMap(code, map)).toEqual([]);
});

test("every part of the map that has code is there, and nothing in src belongs to none", () => {
  for (const part of map.parts.filter((p) => p.code.some((c) => c.startsWith("src/")))) expect([part.name, Object.keys(code).some((f) => f.startsWith(`${part.code[0]}/`))]).toEqual([part.name, true]);
});

test("every page that a test names stands on the app's own map", () => {
  const tests = ["src", "tests"].flatMap((folder) => readdirSync(path.join(root, folder), { recursive: true, encoding: "utf8" }).map((f) => path.join(folder, f))).filter((f) => /\.(test|spec)\.ts$/.test(f));
  const named = tests.flatMap((f) => [...readFileSync(path.join(root, f), "utf8").matchAll(/\[system-map:\s([^\]]+)\]/g)].flatMap((m) => m[1]!.split(", ").map((page) => `${page} in ${f}`)));
  expect(named.length).toBeGreaterThan(30);
  expect(named.filter((n) => !pageAt(map, n.split(" in ")[0]!))).toEqual([]);
});

test("no file of a map here is called like one that an agent takes for its instructions", () => {
  // on Windows "claude.md" is the same file as "CLAUDE.md", and Claude Code gives its words to Claude as instructions
  const files = ["system-map", "examples", "tests/maps"].flatMap((folder) => readdirSync(path.join(root, folder), { recursive: true, encoding: "utf8" }));
  expect(files.length).toBeGreaterThan(60);
  expect(files.filter((f) => /^(claude|claude\.local|agents|gemini)\.md$/i.test(path.basename(f)))).toEqual([]);
});

describe("and it would notice", () => {
  const notice = (file: string, text: string) => againstTheMap({ [file]: text }, map);
  test.each([
    ["src/drawing/x.ts", `import { read } from "../core/index.ts";`, /no arrow from drawing to core/],
    ["src/core/x.ts", `export * from "../files/index.ts";`, /no arrow from core to files/],
    ["src/files/x.ts", `const x = await import("../core/index.ts");`, /no arrow from files to core/],
    ["src/browser/x.tsx", `import type { Answer } from "../server/index.ts";`, /over the network only/],
    ["src/browser/x.tsx", `import { openProject } from "../files/index.ts";`, /no arrow from browser to files/],
    ["src/server/x.ts", `import { parse } from "../core/markdown.ts";`, /behind the door of core/],
    ["src/server/x.ts", `import { readFileSync } from "node:fs";`, /only files opens a file/],
    ["src/files/x.ts", `import { rmSync } from "node:fs";`, /can end the whole program/],
    ["src/files/x.ts", `import * as disk from "node:fs/promises"; await disk.cp(a, b);`, /can end the whole program/],
    ["src/files/x.ts", `import { spawn } from "node:child_process";`, /nothing else here starts another program/],
    ["src/commands/run.ts", `import { spawnSync } from "node:child_process";`, /nothing else here starts another program/],
    ["src/commands/x.ts", `import { createServer } from "node:http";`, /only server listens/],
    ["src/core/x.ts", `import path from "node:path";`, /core has only plain functions/],
    ["src/core/x.ts", `export const today = () => new Date().toISOString();`, /says new Date\(\)/],
    ["src/drawing/x.ts", `const x = Math.random();`, /says Math\.random/],
    ["src/drawing/x.ts", `import x from "yaml";`, /drawing uses nothing/],
    ["src/server/x.ts", `const who = "Claude";`, /knows about Claude/],
    ["src/commands/x.ts", `const x = await fetch("https://example.com");`, /only links sends something away/],
    ["src/links/x.ts", `import { openProject } from "../files/index.ts";`, /no arrow from links to files/],
    ["src/links/x.ts", `import { read } from "../core/index.ts";`, /no arrow from links to core/],
    ["src/helpers/x.ts", ``, /belongs to no part/],
    ["src/core/x.ts", `import { x } from "../helpers/x.ts";`, /belongs to no part/],
  ])("%s: %s", (file, text, says) => {
    expect(notice(file, text)).toEqual([expect.stringMatching(says)]);
  });
  test("a comment is no code, and an address in quotes is no comment", () => {
    expect(notice("src/core/x.ts", `// import x from "node:fs"; Claude\n/* new Date() */ export const a = "https://example.com"; // Math.random()`)).toEqual([]);
    expect(notice("src/core/x.ts", `const a = "https://example.com"; const b = Math.random();`)).toHaveLength(1);
  });
});
