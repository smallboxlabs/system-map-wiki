// At which port the wiki of each map stands on this computer.

import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { portsIn } from "./index.ts";

const made: string[] = [];
afterAll(() => made.forEach((f) => rmSync(f, { recursive: true, force: true, maxRetries: 5 })));
const empty = () => {
  const folder = realpathSync.native(mkdtempSync(path.join(tmpdir(), "a home ü ")));
  made.push(folder);
  return folder;
};
const aProject = () => {
  const folder = empty();
  mkdirSync(path.join(folder, "system-map", "parts"), { recursive: true });
  return folder;
};

describe("the port of each map [system-map: arrows/what-stands-there-now]", () => {
  test("is kept in the home folder, and every other map on this computer has another one", async () => {
    const [home, one, two] = [empty(), aProject(), aProject()];
    expect(await portsIn(home).of(one)).toEqual({ its: null, others: [] });
    expect(readdirSync(home)).toEqual([]); // whoever only looks writes nothing
    await portsIn(home).keep(one, 4747);
    await portsIn(home).keep(two, 4750);
    expect(await portsIn(home).of(one)).toEqual({ its: 4747, others: [4750] });
    expect(await portsIn(home).of(two)).toEqual({ its: 4750, others: [4747] });
    expect(await portsIn(home).of("")).toEqual({ its: null, others: [4747, 4750] }); // for what stands in no folder
    expect([readdirSync(one), readdirSync(two)]).toEqual([["system-map"], ["system-map"]]);
  });

  test("stays the one that a map has got first", async () => {
    const [home, one] = [empty(), aProject()];
    await portsIn(home).keep(one, 4750);
    await portsIn(home).keep(one, 4747);
    expect(await portsIn(home).of(one)).toEqual({ its: 4750, others: [] });
    expect(readdirSync(path.join(home, readdirSync(home)[0]!))).toEqual([".gitignore", "4750"]);
  });

  test("only whoever owns it can read which maps there are, where a computer knows such a thing", async (t) => {
    if (process.platform === "win32") return t.skip();
    const home = empty();
    await portsIn(home).keep(aProject(), 4747);
    expect(statSync(path.join(home, readdirSync(home)[0]!, "4747")).mode & 0o777).toBe(0o600);
  });

  test("a map that is gone has none any more, and another one can have it", async () => {
    const [home, one, two] = [empty(), aProject(), aProject()];
    await portsIn(home).keep(one, 4747);
    rmSync(path.join(one, "system-map"), { recursive: true });
    expect(existsSync(one)).toBe(true);
    expect(await portsIn(home).of(two)).toEqual({ its: null, others: [] });
    await portsIn(home).keep(two, 4747);
    expect(await portsIn(home).of(two)).toEqual({ its: 4747, others: [] });
    expect(await portsIn(home).of(one)).toEqual({ its: null, others: [4747] });
  });

  test("with them it knows in which folders of this computer maps stand, as long as they are there", async () => {
    const [home, one, two] = [empty(), aProject(), aProject()];
    expect(await portsIn(home).folders()).toEqual([]);
    await portsIn(home).keep(two, 4750);
    await portsIn(home).keep(one, 4747);
    expect(await portsIn(home).folders()).toEqual([one, two]);
    rmSync(path.join(one, "system-map"), { recursive: true });
    expect(await portsIn(home).folders()).toEqual([two]);
  });

  test("whatever else stands there is passed over", async () => {
    const [home, one, two] = [empty(), aProject(), aProject()];
    await portsIn(home).keep(one, 4749);
    const folder = path.join(home, readdirSync(home)[0]!);
    for (const [name, says] of [["4747", ""], ["4748", "nowhere"], ["4750", path.join(one, "..")], ["1023", two], ["65536", two], ["99999", two], ["80", two], ["47x", two], ["notes.txt", two]] as const) writeFileSync(path.join(folder, name), says);
    mkdirSync(path.join(folder, "4751"));
    expect(await portsIn(home).of(one)).toEqual({ its: 4749, others: [] });
  });
});
