// docs/format.md shows real pages. They have to be the ones that stand in the examples.

import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { FACTS } from "../src/core/facts.ts";
import { askedIn, newspaper, oldAndNew, ownMap, root, roomBooking } from "./maps.ts";

const format = readFileSync(path.join(root, "docs/format.md"), "utf8").replace(/\r\n/g, "\n");

test("every example in the format is a file of the room booking, or the beginning of one", () => {
  const files = Object.values({ ...roomBooking, ...askedIn("examples/room-booking") });
  const shown = [...format.matchAll(/^```(?:markdown|json)\n([^]*?)^```$/gm)].map((m) => m[1]!);
  expect(shown.length).toBe(5);
  for (const text of shown) expect([text.slice(0, 60), files.some((file) => file.startsWith(text))]).toEqual([text.slice(0, 60), true]);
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
