// docs/format.md shows real pages. They have to be the ones that stand in the examples.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { FACTS } from "../src/core/facts.ts";
import { command, copyOf } from "./a-copy.ts";
import { askedIn, canteen, newspaper, oldAndNew, ownMap, root, roomBooking } from "./maps.ts";

const format = readFileSync(path.join(root, "docs/format.md"), "utf8").replace(/\r\n/g, "\n");

const shown = [...format.matchAll(/^```(?:markdown|json)\n([^]*?)^```$/gm)].map((m) => m[1]!);
const toDo = shown.filter((text) => text.startsWith("["));

test("every example in the format is a file of the room booking, or the beginning of one", () => {
  const files = Object.values({ ...roomBooking, ...askedIn("examples/room-booking") });
  expect(shown.length - toDo.length).toBe(5);
  for (const text of shown.filter((text) => !toDo.includes(text))) expect([text.slice(0, 60), files.some((file) => file.startsWith(text))]).toEqual([text.slice(0, 60), true]);
});

test("what it shows of groups, and of how one thing changes another, stands in the canteen", () => {
  const some = [...format.matchAll(/^```yaml\n([^]*?)^```$/gm)].map((m) => m[1]!).filter((text) => !text.includes("\nmap: "));
  expect(some).toHaveLength(2);
  for (const text of some) expect([text, Object.values(canteen).filter((file) => file.includes(text))]).toEqual([text, [expect.any(String)]]);
});

test("and the one with what to do is something that can be done there [system-map: parts/commands]", async () => {
  const { folder, throwAway } = copyOf("examples/room-booking");
  try {
    writeFileSync(path.join(folder, "to-ask.json"), toDo.join());
    expect(await command(folder, ["questions", "to-ask.json"])).toMatchObject({ status: 0, complains: "", says: expect.stringMatching(/^Asked at .*\nAnswered: .*\nDeleted: .*\n/) });
  } finally {
    throwAway();
  }
});

test("the examples have the same instructions as the app's own map [system-map: parts/instructions]", () => {
  expect(ownMap["instructions.md"]).toMatch(/^# How this map is made and kept\n/);
  for (const map of [newspaper, roomBooking, oldAndNew]) expect(map["instructions.md"]).toBe(ownMap["instructions.md"]);
});

test("its tables name every fact, and no other", () => {
  const inTables = [...format.matchAll(/^\| Fact \| What it says \|\n\|---\|---\|\n((?:\|.*\n)+)/gm)].map((m) => [...m[1]!.matchAll(/^\| (.*?) \|/gm)].flatMap((row) => [...row[1]!.matchAll(/`([^`]+)`/g)].map((f) => f[1]!)).sort());
  const known = (kind: keyof typeof FACTS) => [...FACTS[kind].facts].sort();
  expect(inTables).toEqual([known("parts"), known("arrows")]);
});
