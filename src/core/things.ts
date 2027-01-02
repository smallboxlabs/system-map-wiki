// What a page of the map says, one thing after the other. So the app can tell what is different since somebody was here last, and where a word stands on a large map.

import type { AnyPage, Block } from "./map.ts";
import { wordsOf } from "./markdown.ts";

/**
 * A fact, by its name, or some words of the page: a heading, a paragraph, a point of a list, a piece of code, or a row of a table. What stands under a point is a thing of its
 * own. "its" is where the page shows it: that piece of the map itself, and for a fact the same as factAs() gives.
 */
export type Thing = { its: object | string; fact: string; words: string };

/** A fact in one line: "when: a parcel is at the door". */
export const factAs = (fact: string, words: string): string => `${fact}: ${words}`;

const facts = (...all: (readonly [fact: string, words: string | readonly string[] | null])[]): Thing[] =>
  all.flatMap(([fact, words]) => [words ?? []].flat().filter(Boolean).map((one) => ({ its: factAs(fact, one), fact, words: one })));

/** The words of these blocks, one thing after the other. */
export const thingsIn = (of: readonly Block[]): Thing[] =>
  of.flatMap((block): Thing[] => {
    const one = (its: object, words: string): Thing[] => (words ? [{ its, fact: "", words }] : []);
    switch (block.is) {
      case "list":
        return block.items.flatMap((item) => thingsIn(item.of));
      case "quote":
        return thingsIn(block.of);
      case "table":
        return block.rows.flatMap((row) => one(row, row.map(wordsOf).join(" | ")));
      case "code":
        return one(block, block.text);
      case "line":
        return [];
      default:
        return one(block, wordsOf(block.of));
    }
  });

/** Everything that its page shows of the page itself. How somebody knows a sentence isn't in it, because that says nothing else about the system. */
export function thingsOn(page: AnyPage): Thing[] {
  const top =
    page.kind === "parts"
      ? facts(["inside", page.inside], ["responsible for", page.responsibleFor], ["what it is", page.whatItIs], ["note", page.note], ["group", page.groups], ["map", page.itsMap && page.itsMap.at], ["talk to", page.talkTo], ["code", page.code])
      : page.kind === "arrows"
        ? facts(["from", page.from], ["to", page.to], ["sign", page.sign], ["delay", page.delay], ["note", page.note], ["when", page.when], ["gets", page.gets])
        : [];
  return [...facts(["title", page.title]), ...top, ...thingsIn(page.before), ...page.sections.flatMap((s) => [...facts(["heading", s.name]), ...thingsIn(s.of)])];
}
