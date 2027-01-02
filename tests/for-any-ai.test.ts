// docs/for-any-ai.md is what an AI reads that can't work on somebody's computer. It writes a whole map like the one that stands there, so that one has to be right.

import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { onThisMap, PLAIN } from "../src/browser/looks.ts";
import { fromALooksFile } from "../src/browser/looks-file.ts";
import { FACTS } from "../src/core/facts.ts";
import { filledIn, fromOneFile, HOW_TO_MAKE_ONE, level, OPENS_AT, pictureOf, read, readSent, withAPicture } from "../src/core/index.ts";
import { draw, onTheFrame, wrongIn } from "../src/drawing/index.ts";
import { canteen, root } from "./maps.ts";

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
  const [parts, arrows, changes] = [named("**`parts/`"), named("**`arrows/`"), named("**When the question is what changes what")];
  expect([...new Set(parts)].sort()).toEqual(["inside", "note", "responsible for", "talk to"]);
  expect([...new Set(arrows)].sort()).toEqual(["aside", "from", "gets", "note", "to", "when"]);
  expect(changes).toEqual(["what it is", "sign", "delay", "group"]);
  for (const [names, kind] of [[[...parts, "what it is", "group"], "parts"], [[...arrows, "sign", "delay"], "arrows"]] as const) for (const name of names) expect(FACTS[kind].facts).toContain(name);
  expect(page).toContain(OPENS_AT);
  expect(page).toContain(HOW_TO_MAKE_ONE);
});

test("a map of what changes what opens as the page says it, and wants a reason at every arrow [system-map: arrows/make-a-map-of-this]", () => {
  const page = (facts: string[], words: string) => ["---", ...facts, "---", words, ""].join("\n");
  const given = {
    "map.json": JSON.stringify({ format: 2, name: "A canteen", opens: "canteen", responsible: "nobody has said yet", keptBy: "ChatGPT", groups: { work: "What it takes" } }),
    "parts/canteen.md": page(["responsible for: a warm lunch"], "# Canteen\n\nThe queue is long."),
    "parts/hands.md": page(["inside: canteen", "what it is: how many people serve", "group: work"], "# Hands"),
    "parts/waiting.md": page(["inside: canteen", "what it is: how long somebody stands there"], "# Waiting"),
    "arrows/shorten-it.md": page(["from: hands", "to: waiting", "sign: minus", "delay: about a week"], "# Shorten it\n\nMore plates get out in a minute."),
  };
  expect([readSent({ map: given, questions: {} })].map(({ wrong, look }) => [wrong, look])).toEqual([[[], []]]);
  const silent = { ...given, "arrows/shorten-it.md": page(["from: hands", "to: waiting", "sign: minus"], "# Shorten it") };
  expect(readSent({ map: silent, questions: {} }).look.map(({ file }) => file)).toEqual(["system-map/arrows/shorten-it.md"]);
});

test("the small file in it opens, and all that it names is on a map like that [system-map: arrows/make-a-map-of-this]", () => {
  const [, small] = /^## The same map, seen in another way$[^]*?\n```json\n([^]*?)\n```\n/m.exec(page)!;
  const { name, looks } = fromALooksFile(small!)!;
  const map = read(canteen).map;
  expect(name).toBe(map.name);
  expect(looks).toEqual({ ...PLAIN, junctions: true, signs: "lines", colours: { guests: "blue", work: "yellow" }, focus: "queue" });
  expect(onThisMap(map, looks)).toEqual(looks); // nothing is passed over
});

test("it has only plain letters, because whatever opens the address for an AI can take others for something else", () => {
  expect([...page].filter((one) => one !== "\n" && (one < " " || one > "~"))).toEqual([]);
});
