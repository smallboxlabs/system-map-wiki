// docs/for-any-ai.md is what an AI reads that can't work on somebody's computer. It writes a whole map like the one that stands there, so that one has to be right.

import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { FACTS } from "../src/core/facts.ts";
import { filledIn, fromOneFile, HOW_TO_MAKE_ONE, level, OPENS_AT, pictureOf, readSent, withAPicture } from "../src/core/index.ts";
import { draw, onTheFrame, wrongIn } from "../src/drawing/index.ts";
import { root } from "./maps.ts";

const page = readFileSync(path.join(root, "docs/for-any-ai.md"), "utf8").replace(/\r\n/g, "\n");
const found = fromOneFile(page);
if ("cannot" in found) throw new Error(found.cannot);
const its = filledIn(found, "2027-01-01"); // an AI can leave the day out, and in this map the questions have none

test("the map in it opens, and there is nothing on it that an AI should do in another way [system-map: arrows/make-a-map-of-this]", () => {
  const { map, questions, wrong, look } = readSent(its);
  expect([wrong, look, its.cutIn]).toEqual([[], [], undefined]); // so every arrow has a promise or a question, too
  expect([map.parts.length, map.arrows.length, questions.length]).toEqual([5, 4, 2]);
  expect(its.map["places.json"]).toBeUndefined(); // the page finds the places
  for (const part of withAPicture(map))
    for (const narrow of [false, true]) {
      const picture = draw({ ...pictureOf(map, level(map, part.name)), narrow });
      expect([...(narrow ? [] : onTheFrame(picture)), ...wrongIn(picture)]).toEqual([]);
    }
});

test("it names only facts that there are, and both addresses", () => {
  const named = (about: string) => [...page.slice(page.indexOf(about), page.indexOf("\n**", page.indexOf(about) + 2)).matchAll(/^- `([a-z ]+)(?:: yes)?`(?: and `([a-z]+)`)?|`([a-z ]+)` (?:is|says) /gm)].flatMap(([, a, b, c]) => [a, b, c]).filter((f) => f !== undefined);
  const [parts, arrows] = [named("**`parts/`"), named("**`arrows/`")];
  expect([...new Set(parts)].sort()).toEqual(["inside", "note", "responsible for", "talk to"]);
  expect([...new Set(arrows)].sort()).toEqual(["aside", "from", "gets", "note", "to", "when"]);
  for (const [names, kind] of [[parts, "parts"], [arrows, "arrows"]] as const) for (const name of names) expect(FACTS[kind].facts).toContain(name);
  expect(page).toContain(OPENS_AT);
  expect(page).toContain(HOW_TO_MAKE_ONE);
});

test("it has only plain letters, because whatever opens the address for an AI can take others for something else", () => {
  expect([...page].filter((one) => one !== "\n" && (one < " " || one > "~"))).toEqual([]);
});
