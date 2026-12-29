// What can happen to the files of a map: somebody cuts into them, or something stands in the wrong place.

import * as fc from "fast-check";
import type { Texts } from "../src/core/index.ts";
import { tiny, webShop } from "./maps.ts";

// every kind of page, in few words, and an arrow with two starts
const some: Texts = {
  ...tiny,
  "words.md": webShop["words.md"]!,
  "arrows/two-of-them.md": "---\nfrom: [page, desk]\nto: system\nwhen: always\ngets: x\n---\n# Two of them\n\n## What those who ask can count on\n\n- x\n  - Why: y\n",
  "instructions.md": "# How this map is kept\n\n1. Look at [the page](parts/page.md).\n2. Ask.\n",
  "places.json": `{ "system": { "page": [0, 0], "desk": [40, 0] }, "page": {} }`,
};

const cut = fc.record({
  file: fc.oneof({ weight: 6, arbitrary: fc.constantFrom(...Object.keys(some)) }, { weight: 1, arbitrary: fc.constant("places.json") }),
  from: fc.oneof(fc.nat(1500), fc.nat(80)),
  gone: fc.oneof(fc.nat(400), fc.nat(8)),
  more: fc.oneof(
    fc.string({ unit: "binary" }),
    fc.constantFrom("---\n", "# ", "## What the page can count on\n", "  - Why: a\n", "[x](", "`", "\r\n", "\r", "{", "\u0000", "\uFEFF", "inside: page\n", "inside: desk\n", "from: *x\n", "a: !b\n", "| a |\n|---|\n", "[x]: y\n", "<b", "\\", "1e999", "-9e99", "0.5", "null"),
  ),
});

/** A map to which somebody has done something, in one place or in a few. */
export const damaged: fc.Arbitrary<Texts> = fc.array(cut, { minLength: 1, maxLength: 4 }).map((cuts) => {
  const texts = { ...some };
  for (const { file, from, gone, more } of cuts) texts[file] = texts[file]!.slice(0, from) + more + texts[file]!.slice(from + gone);
  return texts;
});
