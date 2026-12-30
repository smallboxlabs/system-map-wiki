// A team's build runs the newest version of the app. When that one finds more than the one before, the build stops over a map that nobody has touched. So
// what has passed once is kept here as it was, letter by letter, and it has to pass for as long as the number of the format stays.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { read, type Texts } from "../src/core/index.ts";
import { root } from "./maps.ts";

/** One map, and for each try one line that stood in it as well: in which file, before which line, and its words. */
type Try = [file: string, before: number, words: string];
type Kept = { version: string; map: Texts; "one more line": Try[] };
const folder = path.join(root, "tests/passed");
const all = readdirSync(folder).map((f): Kept => JSON.parse(readFileSync(path.join(folder, f), "utf8")));

describe.each(all)("what $version let through [system-map: parts/map]", ({ map, "one more line": tries }) => {
  test("the map as it was", () => expect(read(map).wrong).toEqual([]));

  test("and with something odd in it", () => {
    expect(tries.length).toBeGreaterThan(100);
    const wrongWith = (some: Try[]) => read({ ...map, ...Object.fromEntries(some.map(([file, before, words]) => [file, map[file]!.split("\n").toSpliced(before - 1, 0, words).join("\n")])) }).wrong;
    const rounds: Try[][] = []; // in each of them one for every file, all at once: that takes a second, and one after the other takes six
    for (const one of tries) (rounds.find((round) => round.every(([file]) => file !== one[0])) ?? rounds[rounds.push([]) - 1]!).push(one);
    const wrong = rounds.filter((round) => wrongWith(round).length).flatMap((round) => round.flatMap((one) => wrongWith([one]).map(({ says }) => [...one, says])));
    expect(wrong).toEqual([]);
  });
});

test("there is at least the first version", () => expect(all.map((a) => a.version)).toContain("0.1.0"));
