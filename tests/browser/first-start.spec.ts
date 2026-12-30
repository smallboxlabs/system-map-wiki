// The first ten minutes with the app as it is built: somebody has no map yet. So it brings one along to try, and what a project needs.

import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { type Page, test as plain } from "@playwright/test";
import { command, opened } from "../a-copy.ts";
import { root } from "../maps.ts";
import { askThere, expect, inThePicture, MAIN, theQuestion, watching } from "./open.ts";

const SKILL = ".claude/skills/update-map";

const test = plain.extend<{ folder: string; watched: (page: Page) => void }>({
  folder: async ({}, use) => {
    const folder = realpathSync.native(mkdtempSync(path.join(tmpdir(), "a new project ")));
    await use(folder);
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  },
  watched: watching,
});

test("in a folder without a map, somebody sees how the app works, and can ask there [system-map: parts/commands]", async ({ page, folder, watched }) => {
  watched(page);
  const temporary = mkdtempSync(path.join(tmpdir(), "for a copy "));
  const wiki = await opened(folder, [], MAIN, undefined, { TMPDIR: temporary, TEMP: temporary, TMP: temporary });
  try {
    await page.goto(wiki.address);
    await expect(page.getByRole("heading", { level: 2, name: "How this wiki works" })).toBeVisible();
    await inThePicture(page, "parts/map").click();
    await askThere(page, "Anna", "Can I try this?");
    await expect(theQuestion(page, "Can I try this?")).toBeVisible();
    expect(readdirSync(folder)).toEqual([]);
  } finally {
    await page.close();
    await wiki.close();
    rmSync(temporary, { recursive: true, force: true, maxRetries: 5 });
  }
});

test("init brings a project the folder that Claude needs [system-map: parts/commands, parts/claude-code]", async ({ folder }) => {
  const { status, says } = await command(folder, ["init", "--yes"], MAIN);
  expect([status, says]).toEqual([0, expect.stringContaining("type /update-map")]);
  const files = readdirSync(path.join(root, SKILL));
  expect(readdirSync(path.join(folder, SKILL)).sort()).toEqual(files.sort());
  for (const file of files) expect(readFileSync(path.join(folder, SKILL, file), "utf8")).toBe(readFileSync(path.join(root, SKILL, file), "utf8"));
});

test("what the page has from others comes with their licenses, also what runs beside it, and each of them once", () => {
  const licenses = readFileSync(path.join(root, "dist/page/licenses.txt"), "utf8");
  const beside = ["yaml", "mdast-util-from-markdown", "mdast-util-gfm", "micromark-extension-gfm", "micromark", "unist-util-visit-parents"];
  for (const theirs of ["react", "react-dom", "scheduler", "@fontsource-variable/inter", "@fontsource-variable/newsreader", ...beside]) expect(licenses.split(`\n## ${theirs} - `)).toHaveLength(2);
  expect(licenses.split("Permission is hereby granted, free of charge").length).toBeGreaterThan(20); // and not only their names
});
