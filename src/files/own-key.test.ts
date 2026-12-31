// Somebody's own key, the address that a project has in the hub, and the files of a map that somebody wants again.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, test } from "vitest";
import { bringMap, keyFileIn, linkFileIn, openProject, rememberedIn, ticketsFileIn } from "./index.ts";

const made: string[] = [];
afterAll(() => made.forEach((f) => rmSync(f, { recursive: true, force: true, maxRetries: 5 })));
const empty = () => {
  const folder = realpathSync.native(mkdtempSync(path.join(tmpdir(), "a home ü ")));
  made.push(folder);
  return folder;
};

describe("somebody's own key [system-map: arrows/where-is-my-key]", () => {
  test("is made once, in one file in the home folder, and never written over", async () => {
    const home = empty();
    const file = keyFileIn(home);
    expect(await file.read()).toBe(null);
    expect(readdirSync(home)).toEqual([]);
    expect(await file.make("the first")).toBe("the first");
    expect(await file.make("another")).toBe("the first");
    expect(await keyFileIn(home).read()).toBe("the first");
    expect(readdirSync(home)).toEqual([path.basename(file.place)]);
    expect(path.dirname(file.place)).toBe(home);
  });
  test("only whoever owns it can read it, where a computer knows such a thing", async (t) => {
    if (process.platform === "win32") return t.skip();
    const file = keyFileIn(empty());
    await file.make("mine");
    expect(statSync(file.place).mode & 0o777).toBe(0o600);
  });
  test("when several programs make it in the same moment, all of them get the same one", async () => {
    const home = empty();
    const code = `const { keyFileIn } = await import(${JSON.stringify(pathToFileURL(path.join(import.meta.dirname, "index.ts")).href)}); process.stdout.write(await keyFileIn(process.argv[1]).make(process.argv[2]));`;
    const said = await Promise.all(
      Array.from({ length: 6 }, (_, i) => new Promise<string>((done) => {
        const program = spawn(process.execPath, ["--input-type=module", "-e", code, home, `key ${i}`], { stdio: ["ignore", "pipe", "inherit"] });
        let says = "";
        program.stdout.on("data", (d) => (says += d));
        program.on("close", () => done(says));
      })),
    );
    expect(new Set(said).size).toBe(1);
    expect(said[0]).toMatch(/^key \d$/);
  });
  test("a home folder that isn't there, or can't be written, says so", async () => {
    await expect(keyFileIn(path.join(empty(), "nowhere")).make("x")).rejects.toThrow("ENOENT");
  });
});

describe("a link to ask that somebody else has sent [system-map: arrows/where-is-my-key, parts/files]", () => {
  test("stands in the home folder, each in a file of its own, and a newer one takes its place", async () => {
    const home = empty();
    const [one, two] = ["6Tn4GkBybTYQUi2Vr2ZREa", "7Tn4GkBybTYQUi2Vr2ZREa"].map((address) => linkFileIn(home, address));
    expect([await one!.read(), readdirSync(home)]).toEqual([null, []]); // asking makes nothing
    await one!.keep("the first link");
    await two!.keep("another");
    await one!.keep("a newer link");
    expect([await linkFileIn(home, "6Tn4GkBybTYQUi2Vr2ZREa").read(), await two!.read()]).toEqual(["a newer link", "another"]);
    expect(readdirSync(path.join(home, ".system-map-wiki-links")).sort()).toEqual([".gitignore", "6Tn4GkBybTYQUi2Vr2ZREa", "7Tn4GkBybTYQUi2Vr2ZREa"]);
  });
  test("only whoever owns it can read it, where a computer knows such a thing", async (t) => {
    if (process.platform === "win32") return t.skip();
    const home = empty();
    await linkFileIn(home, "6Tn4GkBybTYQUi2Vr2ZREa").keep("mine");
    expect(statSync(path.join(home, ".system-map-wiki-links/6Tn4GkBybTYQUi2Vr2ZREa")).mode & 0o777).toBe(0o600);
  });
  test("beside these links stands the key for the tickets, and it has nothing to do with somebody's own one", async () => {
    const home = empty();
    await linkFileIn(home, "6Tn4GkBybTYQUi2Vr2ZREa").keep("a link");
    const file = ticketsFileIn(home);
    expect(await file.read()).toBe(null);
    expect([await file.make("the first"), await file.make("another"), await ticketsFileIn(home).read()]).toEqual(["the first", "the first", "the first"]);
    expect([await keyFileIn(home).read(), path.dirname(file.place)]).toEqual([null, path.join(home, ".system-map-wiki-links")]);
  });
  test("the project knows only which map it is, beside the questions and never as one of them", async () => {
    const folder = empty();
    bringMap(folder, { "system-map": { "map.json": "{}" } });
    const files = openProject(folder);
    expect([await files.askAt(), existsSync(path.join(folder, ".system-map-wiki"))]).toEqual([null, false]);
    await files.keepAskAt("6Tn4GkBybTYQUi2Vr2ZREa");
    expect([await openProject(folder).askAt(), await files.address(), (await files.read()).questions]).toEqual(["6Tn4GkBybTYQUi2Vr2ZREa", null, {}]);
    expect(readdirSync(path.join(folder, ".system-map-wiki")).sort()).toEqual([".ask", ".gitignore"]);
  });
});

describe("what a computer remembers of the maps that were sent [system-map: parts/files]", () => {
  const ADDRESS = "6Tn4GkBybTYQUi2Vr2ZREa";
  test("stands in the home folder, one file for each map, and is gone when nobody needs it any more", async () => {
    const home = empty();
    const remembered = rememberedIn(home);
    await remembered.keep(ADDRESS, null);
    expect([await remembered.read(ADDRESS), await remembered.all(), readdirSync(home)]).toEqual([null, [], []]); // asking makes nothing
    await remembered.keep(ADDRESS, "the first");
    await remembered.keep(ADDRESS, "the second");
    await remembered.keep(ADDRESS.replace("6", "7"), "another");
    expect([await rememberedIn(home).read(ADDRESS), readdirSync(path.join(home, ".system-map-wiki-sent")).sort()]).toEqual(["the second", [".gitignore", `${ADDRESS}.json`, `${ADDRESS.replace("6", "7")}.json`]]);
    expect((await remembered.all()).sort()).toEqual([ADDRESS, ADDRESS.replace("6", "7")]);
    await remembered.keep(ADDRESS, null);
    expect([await remembered.read(ADDRESS), await remembered.all()]).toEqual([null, [ADDRESS.replace("6", "7")]]);
  });
  test("only whoever owns it can read it, where a computer knows such a thing", async (t) => {
    if (process.platform === "win32") return t.skip();
    const home = empty();
    await rememberedIn(home).keep(ADDRESS, "mine");
    expect(statSync(path.join(home, `.system-map-wiki-sent/${ADDRESS}.json`)).mode & 0o777).toBe(0o600);
  });
});

describe("the address that a project has in the hub", () => {
  const MAP = { "system-map": { "map.json": "{}" } };
  test("stands beside the questions, is none, and git passes it over", async () => {
    const folder = empty();
    bringMap(folder, MAP);
    const files = openProject(folder);
    expect(await files.address()).toBe(null);
    expect(existsSync(path.join(folder, ".system-map-wiki"))).toBe(false); // asking makes nothing
    await files.keepAddress("6Tn4GkBybTYQUi2Vr2ZREa");
    expect([await openProject(folder).address(), await files.version()]).toEqual(["6Tn4GkBybTYQUi2Vr2ZREa", null]);
    await files.keepAddress("6Tn4GkBybTYQUi2Vr2ZREa", "7f3a");
    expect([await files.address(), await openProject(folder).version()]).toEqual(["6Tn4GkBybTYQUi2Vr2ZREa", "7f3a"]);
    expect((await files.read()).questions).toEqual({});
    expect(readdirSync(path.join(folder, ".system-map-wiki")).sort()).toEqual([".gitignore", ".link"]);
    await files.keepAddress(null);
    await files.keepAddress(null);
    expect(await files.address()).toBe(null);
    expect(readdirSync(path.join(folder, ".system-map-wiki"))).toEqual([".gitignore"]);
  });
  test("goes nowhere through a link that leads somewhere else", async (t) => {
    const [folder, elsewhere] = [empty(), empty()];
    try {
      symlinkSync(elsewhere, path.join(folder, ".system-map-wiki"), "junction");
    } catch {
      return t.skip();
    }
    await expect(openProject(folder).keepAddress("6Tn4GkBybTYQUi2Vr2ZREa")).rejects.toThrow("Nothing is written there.");
    expect(readdirSync(elsewhere)).toEqual([]);
  });
});

describe("the files of a map that somebody wants again", () => {
  const SENT = { "system-map": { "map.json": "{}", "parts/desk.md": "# Desk\r\n" }, ".system-map-wiki": { "why-7f3a.json": "{ }" } };
  test("come into a folder that has no map yet", async () => {
    const folder = empty();
    writeFileSync(path.join(folder, "notes.txt"), "mine");
    bringMap(folder, SENT);
    expect(await openProject(folder).read()).toEqual({ map: SENT["system-map"], questions: SENT[".system-map-wiki"] });
    expect(readFileSync(path.join(folder, "notes.txt"), "utf8")).toBe("mine");
  });
  test("and nothing is written where one stands", () => {
    for (const there of ["system-map", ".system-map-wiki"]) {
      const folder = empty();
      mkdirSync(path.join(folder, there));
      expect(() => bringMap(folder, SENT)).toThrow(`There is a folder ${there} here already, and nothing is written over it.`);
      expect(readdirSync(path.join(folder, there))).toEqual([]);
      expect(readdirSync(folder)).toEqual([there]);
    }
  });
  test("under the names that a map has, never anywhere else, and never as a file that an AI or a program takes for its own", () => {
    const folder = path.join(empty(), "inner");
    mkdirSync(folder);
    const orders = ["claude.md", "CLAUDE.md", "agents.md", "gemini.md", "claude.local.md", "parts/claude.md", "arrows/agents.md", "events/gemini.md", "skills.md", "parts/settings.json"];
    const bad = [...orders, "../out.md", "../../out.md", "parts/../../out.md", "/out.md", "C:/out.md", "parts\\..\\..\\out.md", ".git/config", ".gitignore", "parts/.hidden.md", "out.exe", "parts/a/b.md", "CON.md:x", "con .md", "", "parts/"];
    const all = Object.fromEntries(bad.map((name) => [name, "x"]));
    bringMap(folder, { "system-map": { "map.json": "{}", "parts/agents-in-the-field.md": "# A", "settings.json": "{}", "why-7f3a.json": "{}", ...all }, ".system-map-wiki": { ...all, "why-7f3a.json": "{}" } });
    expect(readdirSync(path.dirname(folder))).toEqual(["inner"]);
    const come = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(folder, path.join(f.parentPath, f.name)).replaceAll("\\", "/"));
    expect(come.sort()).toEqual([".system-map-wiki/.gitignore", ".system-map-wiki/why-7f3a.json", "system-map/map.json", "system-map/parts/agents-in-the-field.md"]);
    expect(readFileSync(path.join(folder, ".system-map-wiki/.gitignore"), "utf8")).toBe("*\n"); // that one is ours, and not theirs
  });
});
