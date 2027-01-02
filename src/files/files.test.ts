// In a real project in a temporary folder.

import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, test } from "vitest";
import { type Files, findProject, openProject } from "./index.ts";
import { whileBusy } from "./keep.ts";

const made: string[] = [];
afterAll(() => made.forEach((f) => rmSync(f, { recursive: true, force: true, maxRetries: 5 })));

const MAP = { "system-map/map.json": "{}", "system-map/parts/desk.md": "# Desk\n", "system-map/parts/page.md": "# Page\r\n", "src/deep/er/desk.ts": "" };

function project(files: Record<string, string> = MAP, called = "a map ü "): { folder: string; files: Files } {
  const folder = realpathSync.native(mkdtempSync(path.join(tmpdir(), called)));
  made.push(folder);
  put(folder, files);
  return { folder, files: openProject(folder) };
}
function put(folder: string, files: Record<string, string>) {
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(folder, f)), { recursive: true });
    writeFileSync(path.join(folder, f), text);
  }
}
const inWiki = (folder: string) => readdirSync(path.join(folder, ".system-map-wiki")).sort();
const question = (folder: string, name: string) => readFileSync(path.join(folder, ".system-map-wiki", name), "utf8");
const write = (files: Files, file: string, becomes: string | null) => files.keep(() => ({ change: { file, becomes } }));

describe.concurrent("which project is it?", () => {
  test("the one in this folder, or the nearest above it", () => {
    const { folder } = project({ ...MAP, "examples/small/system-map/parts/a.md": "# A\n", "examples/small/src/a.ts": "" });
    expect(findProject(folder)).toBe(folder);
    expect(findProject(path.join(folder, "src", "deep", "er"))).toBe(folder);
    expect(findProject(path.join(folder, "system-map", "parts"))).toBe(folder);
    expect(findProject(path.join(folder, "examples", "small", "src"))).toBe(path.join(folder, "examples", "small"));
  });
  test("none, when nobody has made a map", () => {
    const { folder } = project({ "src/a.ts": "", "system-map/notes.txt": "not a map" });
    expect(findProject(path.join(folder, "src"))).toBe(null);
  });
});

describe("what stands there? [system-map: arrows/what-stands-there-now]", () => {
  test("the map's texts and the questions, as they are, and nothing of the code", async () => {
    const { files } = project({ ...MAP, ".system-map-wiki/why-7f3a.json": "{ }\r\n" });
    expect(await files.read()).toEqual({ map: { "map.json": "{}", "parts/desk.md": "# Desk\n", "parts/page.md": "# Page\r\n" }, questions: { "why-7f3a.json": "{ }\r\n" } });
  });

  test("no questions, as long as nobody has asked, and reading makes nothing", async () => {
    const { folder, files } = project();
    expect((await files.read()).questions).toEqual({});
    expect(readdirSync(folder).sort()).toEqual(["src", "system-map"]);
  });

  test("not what begins with a dot, and not what a link leads to", async (t) => {
    const { folder, files } = project({ ...MAP, "system-map/.obsidian/a.md": "x", "system-map/.b.md": "x", ".system-map-wiki/.gitignore": "*\n", ".system-map-wiki/.writing": "x" });
    const { map, questions } = await files.read();
    expect([Object.keys(map), questions]).toEqual([["map.json", "parts/desk.md", "parts/page.md"], {}]);
    try {
      symlinkSync(project({ "secret.md": "theirs" }).folder, path.join(folder, "system-map/events"), "junction");
    } catch {
      return t.skip();
    }
    expect(Object.keys((await files.read()).map)).toEqual(["map.json", "parts/desk.md", "parts/page.md"]);
  });
});

describe("has anything changed? [system-map: arrows/what-stands-there-now]", () => {
  test("a look says so, whatever it was, on the map or with the questions", async () => {
    const { folder, files } = project();
    const at = (f: string) => path.join(folder, f);
    const seen = [files.look()];
    const changed = () => {
      expect(files.look()).toBe(files.look());
      expect(seen).not.toContain(files.look());
      seen.push(files.look());
    };
    await new Promise((done) => setTimeout(done, 25)); // the clock of some disks goes in steps of ten thousandths of a second, and the file was made a moment ago
    writeFileSync(at("system-map/parts/desk.md"), "# Dusk\n"); // as long as before
    changed();
    put(folder, { "system-map/events/two-ask.md": "# Two ask\n" });
    changed();
    unlinkSync(at("system-map/parts/page.md"));
    changed();
    put(folder, { ".system-map-wiki/why-7f3a.json": "{}" });
    changed();
    unlinkSync(at(".system-map-wiki/why-7f3a.json"));
    writeFileSync(at("src/deep/er/desk.ts"), "something else"); // the code is nobody's business here
    writeFileSync(at(".system-map-wiki/.writing"), "x");
    expect(files.look()).toBe(seen[3]);
  });

  test("in a few thousandths of a second, with 200 pages and 200 questions", () => {
    const { files } = project(Object.fromEntries(Array.from({ length: 200 }, (_, i) => [[`system-map/parts/p${i}.md`, `# ${i}\n`], [`.system-map-wiki/q-${i}.json`, "{}"]]).flat()));
    files.look();
    const times = Array.from({ length: 15 }, () => {
      const start = performance.now();
      files.look();
      return performance.now() - start;
    }).sort((a, b) => a - b);
    expect(times[3]).toBeLessThan(80); // about 10 on a quiet computer
  });
});

describe.concurrent("write this down [system-map: arrows/keep-this]", () => {
  test("a new question, a longer one, and one that goes, and nothing else is left behind", async () => {
    const { folder, files } = project();
    expect(await write(files, "why-7f3a.json", "Ä 記事 🙂\r\n")).toEqual({ change: { file: "why-7f3a.json", becomes: "Ä 記事 🙂\r\n" } });
    expect(question(folder, "why-7f3a.json")).toBe("Ä 記事 🙂\r\n");
    await write(files, "why-7f3a.json", "longer than it was before\n");
    expect(question(folder, "why-7f3a.json")).toBe("longer than it was before\n");
    expect(inWiki(folder)).toEqual([".gitignore", "why-7f3a.json"]);
    await write(files, "why-7f3a.json", null);
    await write(files, "gone-already-1.json", null);
    expect(inWiki(folder)).toEqual([".gitignore"]);
  });

  test("git passes the questions over, and nobody had to tell it", async () => {
    const { folder, files } = project();
    execFileSync("git", ["init", "-q"], { cwd: folder });
    await write(files, "why-7f3a.json", "{}");
    const seen = () => execFileSync("git", ["status", "--short", "--untracked-files=all"], { cwd: folder, encoding: "utf8" });
    expect(seen()).not.toContain("system-map-wiki");
    writeFileSync(path.join(folder, ".system-map-wiki/.gitignore"), ""); // the open questions of a small map belong to it, so whoever wants them there empties this file, and nothing fills it again
    await write(files, "and-then-7f3b.json", "{}");
    expect(seen()).toContain(".system-map-wiki/and-then-7f3b.json");
  });

  test("whoever says what to write has seen what stands there now, and can still say no", async () => {
    const { folder, files } = project({ ...MAP, ".system-map-wiki/why-7f3a.json": "one" });
    await files.keep(({ map, questions }) => ({ change: { file: "why-7f3a.json", becomes: `${questions["why-7f3a.json"]} ${Object.keys(map).length}` } }));
    expect(question(folder, "why-7f3a.json")).toBe("one 3");
    expect(await files.keep(() => ({ cannot: "It is gone.", now: 5 }))).toEqual({ cannot: "It is gone.", now: 5 });
    expect(question(folder, "why-7f3a.json")).toBe("one 3");
  });

  test("never into the map's folder, and nowhere else either [system-map: parts/wiki]", async () => {
    const { folder, files } = project();
    const stands = () => readdirSync(path.join(folder, "system-map"), { recursive: true, encoding: "utf8" }).sort().map((f) => [f, statSync(path.join(folder, "system-map", f)).mtimeMs]);
    const before = stands();
    await write(files, "why-7f3a.json", "{}");
    for (const file of ["../system-map/map.json", "../x.json", "a/b.json", "/x.json", "C:/x.json", "C:x.json", "parts\\x.json", "x.json\0", ".writing", ".x.json", "x.md", "X.json", "", "x"]) await expect(write(files, file, "x")).rejects.toThrow(/no name for a question/);
    await expect(write(files, "../system-map/map.json", null)).rejects.toThrow(/no name for a question/);
    expect(stands()).toEqual(before);
    expect(readdirSync(folder).sort()).toEqual([".system-map-wiki", "src", "system-map"]);
    expect(inWiki(folder)).toEqual([".gitignore", "why-7f3a.json"]);
  });

  test("nor through a link that leads somewhere else", async (t) => {
    const { folder, files } = project();
    const elsewhere = project({ "a.md": "theirs" }).folder;
    try {
      symlinkSync(elsewhere, path.join(folder, ".system-map-wiki"), "junction");
    } catch {
      return t.skip();
    }
    await expect(write(files, "why-7f3a.json", "x")).rejects.toThrow(/leads to another folder/);
    expect(readdirSync(elsewhere)).toEqual(["a.md"]);
  });

  test("when the disk refuses, it says so, and nothing is half written", async () => {
    const { folder, files } = project();
    mkdirSync(path.join(folder, ".system-map-wiki/why-1.json"), { recursive: true }); // where the file should be is a folder
    await expect(write(files, "why-1.json", "x")).rejects.toThrow();
    expect(inWiki(folder)).toEqual([".gitignore", "why-1.json"]);
    await write(files, "why-2.json", "x");
    expect(question(folder, "why-2.json")).toBe("x");
    const { folder: full, files: refused } = project({ ...MAP, ".system-map-wiki": "a file, where the folder should be" });
    await expect(write(refused, "why-1.json", "x")).rejects.toThrow();
    expect(readFileSync(path.join(full, ".system-map-wiki"), "utf8")).toBe("a file, where the folder should be");
  });

  test("a crash in the middle: what it left behind is thrown away after ten seconds, and not before", async () => {
    const { folder, files } = project({ ...MAP, ".system-map-wiki/.writing": "", ".system-map-wiki/.writing-from-a-crash": "half a pa" });
    const hold = path.join(folder, ".system-map-wiki/.writing");
    const start = performance.now();
    setTimeout(() => rmSync(hold), 300); // somebody else is writing, and is done soon
    await write(files, "a-1.json", "x");
    expect(performance.now() - start).toBeGreaterThan(250);
    expect(existsSync(`${hold}-from-a-crash`)).toBe(true);

    const longAgo = new Date(Date.now() - 11_000);
    writeFileSync(hold, "");
    for (const f of [hold, `${hold}-from-a-crash`]) utimesSync(f, longAgo, longAgo);
    await write(files, "b-1.json", "x");
    expect(inWiki(folder)).toEqual([".gitignore", "a-1.json", "b-1.json"]);
  });

  test("whoever was so slow that somebody else took over begins again, with what stands there by then", async () => {
    const { folder, files } = project({ ...MAP, ".system-map-wiki/why-1.json": "0" });
    let rounds = 0;
    await files.keep(({ questions }) => {
      if (rounds++ === 0) {
        writeFileSync(path.join(folder, ".system-map-wiki/.writing"), "somebody else");
        writeFileSync(path.join(folder, ".system-map-wiki/why-1.json"), "theirs");
        setTimeout(() => rmSync(path.join(folder, ".system-map-wiki/.writing")), 100);
      }
      return { change: { file: "why-1.json", becomes: `${questions["why-1.json"]} and mine` } };
    });
    expect([rounds, question(folder, "why-1.json")]).toEqual([2, "theirs and mine"]);
  });
});

describe.concurrent("when the disk says no", () => {
  const no = (code: string) => Object.assign(new Error(code), { code });
  const busy = (times: number, code: string) => {
    const act = () => {
      if (act.tries++ < times) throw no(code);
      return "done";
    };
    act.tries = 0;
    return act;
  };

  test("on Windows, a file that somebody else has open is tried again until it goes, and not for ever", async (t) => {
    if (process.platform !== "win32") return t.skip();
    for (const code of ["EPERM", "EACCES", "EBUSY"]) expect(await whileBusy(busy(3, code))).toBe("done");
    await expect(whileBusy(busy(Infinity, "EBUSY"), 60)).rejects.toThrow("EBUSY");
  });

  test("on Windows, it is tried again also when the whole computer stood still for longer than that", async (t) => {
    if (process.platform !== "win32") return t.skip();
    const twice = busy(2, "EPERM");
    const slow = () => {
      for (const until = Date.now() + 15; Date.now() < until; ); // nothing else gets its turn
      return twice();
    };
    expect(await whileBusy(slow, 10)).toBe("done");
  });

  test("everything else is said at once", async () => {
    for (const code of process.platform === "win32" ? ["ENOSPC", "EROFS"] : ["ENOSPC", "EROFS", "EPERM", "EBUSY"]) {
      const act = busy(3, code);
      await expect(whileBusy(act)).rejects.toThrow(code);
      expect(act.tries).toBe(1);
    }
  });
});

describe.concurrent("several programs at the same moment", () => {
  const program = (code: string, ...args: string[]) =>
    new Promise<string>((done, failed) => {
      const p = spawn(process.execPath, ["--input-type=module-typescript", "-e", `import { openProject } from ${JSON.stringify(new URL("index.ts", import.meta.url).href)};\n${code}`, "--", ...args], { cwd: fileURLToPath(new URL("../..", import.meta.url)), stdio: ["ignore", "pipe", "pipe"] });
      let [said, wrong] = ["", ""];
      p.stdout.on("data", (d) => (said += d));
      p.stderr.on("data", (d) => (wrong += d));
      p.on("close", (status) => (status === 0 ? done(said) : failed(new Error(wrong || `It ended with ${status}`))));
    });

  test("on Windows, somebody else has the files open that have to go: it waits until they are done, also in a folder with letters of any language", async (t) => {
    if (process.platform !== "win32") return t.skip();
    for (const called of ["a map ü ", "地図 карта "]) {
      const { folder } = project({ ...MAP, ".system-map-wiki/.link": "an address\n", ".system-map-wiki/why-1.json": "[]" }, called);
      const theirs = [".link", "why-1.json"].map((name) => path.join(folder, ".system-map-wiki", name));
      const holds = spawn("powershell", ["-NoProfile", "-Command", "$open = $env:ITS.Split('|') | % { [IO.File]::Open($_, 'Open', 'Read', 'None') }; [Console]::Out.WriteLine('open'); Start-Sleep -Milliseconds 900; $open | % { $_.Close() }"], { env: { ...process.env, ITS: theirs.join("|") }, stdio: ["ignore", "pipe", "inherit"] });
      await new Promise((done) => holds.stdout.once("data", done));
      await program(`const files = openProject(process.argv.at(-1)); await files.keepAddress(null); await files.keep(() => ({ change: { file: "why-1.json", becomes: null } }));`, folder);
      expect([called, inWiki(folder)]).toEqual([called, [".gitignore"]]);
    }
  });

  test("four answer one question 15 times each, no answer is lost, and nobody reads half a file [system-map: arrows/keep-this, arrows/save-this]", async () => {
    const { folder, files } = project({ ...MAP, ".system-map-wiki/why-1.json": "[]" });
    const add = `
      const [folder, name] = process.argv.slice(-2);
      const files = openProject(folder);
      for (let i = 0; i < 15; i++) await files.keep(({ questions }) => ({ change: { file: "why-1.json", becomes: JSON.stringify([...JSON.parse(questions["why-1.json"]), name + i]) } }));`;
    let running = true;
    const all = Promise.all(["a", "b", "c", "d"].map((name) => program(add, folder, name))).finally(() => (running = false));
    let most = 0;
    while (running) {
      const answers = JSON.parse((await files.read()).questions["why-1.json"]!) as string[];
      expect(answers.length).toBeGreaterThanOrEqual(most);
      most = answers.length;
      await new Promise((done) => setTimeout(done, 5));
    }
    await all;
    const answers = JSON.parse(question(folder, "why-1.json")) as string[];
    expect(answers).toHaveLength(60);
    for (const name of ["a", "b", "c", "d"]) expect(answers.filter((l) => l.startsWith(name))).toEqual(Array.from({ length: 15 }, (_, i) => `${name}${i}`));
    expect(inWiki(folder)).toEqual([".gitignore", "why-1.json"]);
  });

  test("a reading is the whole map as it stood at one moment [system-map: arrows/is-there-anything-new]", async () => {
    // somebody changes the first page and then the last one, again and again, and there are 200 pages in between
    const pages = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`system-map/parts/m${i}.md`, "# M\n"]));
    const { folder, files } = project({ ...pages, "system-map/parts/a.md": "0", "system-map/parts/z.md": "0" });
    const change = `
      import { existsSync, writeFileSync } from "node:fs";
      const folder = process.argv.at(-1);
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      for (let i = 1; !existsSync(folder + "/enough"); i++) {
        writeFileSync(folder + "/system-map/parts/a.md", String(i));
        await wait(1);
        writeFileSync(folder + "/system-map/parts/z.md", String(i));
        await wait(120);
      }`;
    let running = true;
    const writer = program(change, folder).finally(() => (running = false));
    const seen = new Set<number>();
    try {
      while (running && seen.size < 15) {
        const { map } = await files.read();
        const [first, last] = [Number(map["parts/a.md"] || NaN), Number(map["parts/z.md"] || NaN)];
        if (Number.isNaN(first) || Number.isNaN(last)) continue; // a file is empty for a moment before it is written: seen again a moment later
        expect([0, 1]).toContain(first - last);
        seen.add(first);
      }
    } finally {
      writeFileSync(path.join(folder, "enough"), "");
    }
    await writer;
    expect(seen.size).toBe(15);
  });
});
