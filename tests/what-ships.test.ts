// What is inside the package: all that the app opens when it runs, and nothing that isn't as free as the app itself.

import { execSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { root } from "./maps.ts";

type Lock = { packages: Record<string, { version?: string; license?: string; dependencies?: Record<string, string>; optionalDependencies?: Record<string, string>; peerDependencies?: Record<string, string> }> };
const FREE = ["MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "Apache-2.0"];
const LETTERS = /^@fontsource/;

/** Every package that these need, and the ones that those need. */
function allOf(lock: Lock, names: string[]): string[] {
  const seen = new Set<string>();
  const see = (name: string, from: string) => {
    // the nearest one, as Node finds it
    for (let folder = from; ; folder = folder.slice(0, Math.max(0, folder.lastIndexOf("node_modules/") - 1))) {
      const place = `${folder ? `${folder}/` : ""}node_modules/${name}`;
      const found = lock.packages[place];
      if (found) {
        if (seen.has(place)) return;
        seen.add(place);
        for (const needed of Object.keys({ ...found.dependencies, ...found.optionalDependencies })) see(needed, place);
        return;
      }
      if (!folder) return;
    }
  };
  for (const name of names) see(name, "");
  return [...seen];
}
const notFree = (lock: Lock, names: string[]) =>
  allOf(lock, names).flatMap((place) => {
    const name = place.slice(place.lastIndexOf("node_modules/") + "node_modules/".length);
    const license = lock.packages[place]!.license ?? "nothing";
    return FREE.includes(license) || (LETTERS.test(name) && license === "OFL-1.1") ? [] : [`${name}: ${license}`];
  });

const lock = JSON.parse(readFileSync(path.join(root, "package-lock.json"), "utf8")) as Lock;
const its = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { dependencies: Record<string, string>; license: string; exports: Record<string, string> };
/** What the page is built from is inside the package too. */
const inThePage = readdirSync(path.join(root, "src/browser"), { recursive: true, encoding: "utf8" })
  .filter((f) => /\.(?:tsx?|css)$/.test(f))
  .flatMap((f) => [...readFileSync(path.join(root, "src/browser", f), "utf8").matchAll(/(?:from|import|url\()\s*["']?((?:@[\w-]+\/)?[\w-]+)[^"'\n]*["']?/g)].map((m) => m[1]!))
  .filter((name) => lock.packages[`node_modules/${name}`]);

test("every package that ships is under a license that lets everybody use it", () => {
  expect(its.license).toBe("Apache-2.0");
  const ships = [...Object.keys(its.dependencies), ...inThePage];
  expect(ships).toEqual(expect.arrayContaining(["hono", "yaml", "react", "react-dom", "@fontsource-variable/inter", "@fontsource-variable/newsreader"]));
  expect(allOf(lock, ships).length).toBeGreaterThan(20);
  expect(notFree(lock, ships)).toEqual([]);
});

test("and it would notice one that isn't, however deep it stands", () => {
  const made: Lock = { packages: { "node_modules/a": { license: "MIT", dependencies: { b: "1" } }, "node_modules/a/node_modules/b": { license: "GPL-3.0" }, "node_modules/b": { license: "MIT" }, "node_modules/c": { license: "OFL-1.1" }, "node_modules/d": {} } };
  expect(notFree(made, ["a"])).toEqual(["b: GPL-3.0"]);
  expect(notFree(made, ["b"])).toEqual([]);
  expect(notFree(made, ["c", "d"])).toEqual(["c: OFL-1.1", "d: nothing"]);
});

const made = JSON.parse(execSync("npm pack --dry-run --json --ignore-scripts", { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 50_000_000 })) as Record<string, { files: { path: string }[] }>;
const all = Object.values(made)[0]!.files.map((f) => f.path);

test("another program can open nothing of it but the schemas: the app is a program and no library, so what stands inside can change on any day", () => {
  expect(its.exports).toEqual({ "./package.json": "./package.json", "./docs/schema/*": "./docs/schema/*" });
});

test("whatever the app needs from others comes with it, just as it was tested: nobody can put something else there later", () => {
  const folders = [...new Set(all.flatMap((f) => /^(?:.*\/)?node_modules\/(?:@[^/]+\/)?[^/]+(?=\/package\.json$)/.exec(f)?.[0] ?? []))];
  const theirs = folders.map((f) => `${f} ${(JSON.parse(readFileSync(path.join(root, f, "package.json"), "utf8")) as { version: string }).version}`);
  expect(theirs.sort()).toEqual(allOf(lock, Object.keys(its.dependencies)).map((f) => `${f} ${lock.packages[f]!.version}`).sort());
});

test("the package has the app's own map in it, the folder for a project and the schemas, and nothing that only we need [system-map: parts/files]", () => {
  const inIt = all.filter((f) => !f.startsWith("node_modules/"));
  const wanted = ["system-map", ".claude/skills/update-map", "docs/schema"].flatMap((folder) => readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(root, path.join(f.parentPath, f.name)).split(path.sep).join("/")));
  expect(wanted.length).toBeGreaterThan(30);
  expect(wanted.filter((f) => !inIt.includes(f))).toEqual([]);
  expect(inIt.filter((f) => !wanted.includes(f) && !/^(?:dist\/|(?:package\.json|README\.md|LICENSE)$)/.test(f))).toEqual([]);
});
