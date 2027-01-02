// What is different on a map since somebody was here last.

import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { and, but, canteen, newspaper, oldAndNew, ownMap, roomBooking, tiny, withWindowsLineEnds } from "../../tests/maps.ts";
import { type AnyPage, asItIs, type AsItWas, differentSince, factAs, newOn, pageAt, read, type SystemMap, type Texts, withThisAsItIs } from "./index.ts";
import { wordsOf } from "./markdown.ts";

const mapOf = (texts: Texts): SystemMap => read(texts).map;
/** What a page that comes back says of a map that was the one thing, and is the other now. */
const between = (was: Texts, now: Texts) => {
  const { pages, words, gone } = differentSince(mapOf(now), asItIs(mapOf(was)));
  return { pages: pages.map(({ page, isNew }) => (isNew ? `${page.page} (new)` : page.page)), words: words.map(({ word }) => word), gone };
};
const NOTHING = { pages: [], words: [], gone: 0 };
/** The words of what is new on a page, and whether something is gone from it. */
function onPage(was: Texts, now: Texts, name: string): { says: string[]; lost: number } | null {
  const map = mapOf(now);
  const its = newOn(pageAt(map, name)!, asItIs(mapOf(was)));
  return its && { says: [...its.its].map((one) => (typeof one === "string" ? one : Array.isArray(one) ? one.map(wordsOf).join(" | ") : wordsOf([one as AnyPage["before"][number]]))), lost: its.lost };
}
const DESK = "parts/desk.md";

describe("what is different on a map since somebody was here last [system-map: parts/core]", () => {
  test("nothing, when the map is the same one, also when its files have other line ends", () => {
    for (const map of [tiny, roomBooking, newspaper, oldAndNew, canteen, ownMap]) expect([between(map, map), between(map, withWindowsLineEnds(map))]).toEqual([NOTHING, NOTHING]);
  });

  test("a sentence that says something else. Its page is different, and the sentence is what is new there", () => {
    const now = but(tiny, DESK, "One yes.", "One yes, and then no.");
    expect(between(tiny, now)).toEqual({ ...NOTHING, pages: ["parts/desk"] });
    expect(onPage(tiny, now, "parts/desk")).toEqual({ says: ["One yes, and then no."], lost: 1 });
    expect(onPage(tiny, now, "parts/page")).toEqual({ says: [], lost: 0 });
  });

  test("what stands under a point is a thing of its own, so the point above it stays as it was", () => {
    expect(onPage(tiny, but(tiny, DESK, "one has to be the first", "somebody is the first"), "parts/desk")).toEqual({ says: ["Why: somebody is the first."], lost: 1 });
    expect(onPage(tiny, and(tiny, DESK, "  - Turned down: two yeses.\n"), "parts/desk")).toEqual({ says: ["Turned down: two yeses."], lost: 0 });
  });

  test("only words count. Bold letters, where a link leads, another order, another heading over it, and how somebody knows it are no difference", () => {
    const was = and(tiny, DESK, "- The [page](page.md) says it.\n- Ben is asked.\n");
    expect(between(was, but(was, DESK, "One yes.", "**One** yes."))).toEqual(NOTHING);
    expect(between(was, but(was, DESK, "(page.md)", "(../arrows/a-room.md)"))).toEqual(NOTHING);
    expect(between(was, but(was, DESK, "- The [page](page.md) says it.\n- Ben is asked.\n", "- Ben is asked.\n- The [page](page.md) says it.\n"))).toEqual(NOTHING);
    expect(between(was, and(was, DESK, "  - Known from: Ben, 3 December 2026\n"))).toEqual(NOTHING);
    const moved = but(was, DESK, "- Ben is asked.\n", "\n## When it goes wrong\n\n- Ben is asked.\n");
    expect(onPage(was, moved, "parts/desk")).toEqual({ says: [factAs("heading", "When it goes wrong")], lost: 0 });
  });

  test("something that is only gone", () => {
    const now = but(tiny, DESK, "  - Why: one has to be the first.\n", "");
    expect(between(tiny, now)).toEqual({ ...NOTHING, pages: ["parts/desk"] });
    expect(onPage(tiny, now, "parts/desk")).toEqual({ says: [], lost: 1 });
  });

  test("each fact that a page shows, and each of several alone", () => {
    const fact = (file: string, old: string, now: string, page = file.replace(".md", "")) => onPage(canteen, but(canteen, file, old, now), page)?.says;
    expect(onPage(tiny, but(tiny, DESK, "talk to: Ben", "talk to: Nora"), "parts/desk")?.says).toEqual(["talk to: Nora"]);
    expect(onPage(tiny, but(tiny, DESK, "inside: system\n", ""), "parts/desk")).toEqual({ says: [], lost: 1 });
    expect(onPage(tiny, but(tiny, DESK, "talk to: Ben", "code: [src/desk.ts, src/yes.ts]"), "parts/desk")?.says).toEqual(["code: src/desk.ts", "code: src/yes.ts"]);
    expect(onPage(tiny, but(tiny, "arrows/a-room.md", "gets: yes or no", "gets: a yes\nwhen: somebody asks"), "arrows/a-room")?.says).toEqual(["when: somebody asks", "gets: a yes"]);
    expect(fact("arrows/keep-people-away.md", "sign: minus", "sign: plus")).toEqual(["sign: plus"]);
    expect(between(tiny, but(tiny, DESK, "# Desk", "# The desk"))).toEqual({ ...NOTHING, pages: ["parts/desk"] });
  });

  test("every one of them: when it says something else, that is what is new, and nothing besides", () => {
    const all: Record<string, readonly (readonly [fact: string, was: string, now: string])[]> = {
      "parts/pots.md": [["inside", "kitchen", "canteen"], ["responsible for", "food", "enough food"], ["note", "at noon", "at eleven"], ["group", "work", "money"], ["talk to", "the cook", "Nora"], ["code", "src/pots.ts", "src/pans.ts"], ["map", "https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa", "https://systemmapwiki.me/7Tn4GkBybTYQUi2Vr2ZREa"]],
      "parts/dishes.md": [["what it is", "how many there are", "how many different ones there are"]],
      "arrows/keep-people-away.md": [["from", "waiting", "queue"], ["to", "guests", "hands"], ["sign", "minus", "plus"], ["delay", "a week", "a month"], ["note", "slowly", "fast"], ["when", "it is full", "it is empty"], ["gets", "nothing", "a smile"]],
    };
    for (const [file, facts] of Object.entries(all)) {
      const page = (now = "") => ({ ...canteen, [file]: `---\n${facts.map(([fact, was, next]) => `${fact}: ${fact === now ? next : was}`).join("\n")}\n---\n# It\n` });
      for (const [fact, , next] of facts) expect([fact, onPage(page(), page(fact), file.replace(".md", ""))]).toEqual([fact, { says: [`${fact}: ${next}`], lost: 1 }]);
    }
  });

  test("the same sentence once more is no difference. Nobody is sent to a page on which nothing can be seen", () => {
    const twice = and(tiny, DESK, "\nOne yes.\n");
    expect([between(tiny, twice), between(twice, tiny)]).toEqual([NOTHING, NOTHING]);
  });

  test("a row of a table, a piece of code, and what somebody quotes", () => {
    const was = and(tiny, DESK, "\n| room | size |\n| --- | --- |\n| 4 | small |\n\n```\nyes\n```\n");
    expect(onPage(was, but(was, DESK, "| 4 | small |\n", "| 4 | small |\n| 5 | large |\n"), "parts/desk")).toEqual({ says: ["5 | large"], lost: 0 });
    expect(onPage(was, but(was, DESK, "```\nyes\n```", "```\nno\n```"), "parts/desk")).toEqual({ says: ["no"], lost: 1 });
    expect(onPage(was, and(was, DESK, "\n> Whoever comes first, sits first.\n"), "parts/desk")).toEqual({ says: ["Whoever comes first, sits first."], lost: 0 });
  });

  test("a place that wasn't there is new as a whole. Of one that is gone nobody knows more than that", () => {
    const more = { ...tiny, "parts/door.md": "---\nresponsible for: who comes in\n---\n# Door\n" };
    expect(between(tiny, more)).toEqual({ ...NOTHING, pages: ["parts/door (new)"] });
    expect(onPage(tiny, more, "parts/door")).toBe(null);
    expect(between(more, tiny)).toEqual({ ...NOTHING, gone: 1 });
    expect(differentSince(mapOf(tiny), withThisAsItIs(asItIs(mapOf(more)), mapOf(tiny)))).toEqual(NOTHING); // and it is said once
  });

  test("a word of the map that is new, or that means something else", () => {
    const [was, now] = [{ ...tiny, "words.md": "- **desk**: who says yes.\n- **room**: where people meet.\n" }, { ...tiny, "words.md": "- **desk**: who says yes or no.\n- **room**: where people meet.\n- **hour**: sixty minutes.\n" }];
    expect(mapOf(now).words.map(({ word }) => word)).toEqual(["desk", "room", "hour"]);
    expect(between(was, now)).toEqual({ ...NOTHING, words: ["desk", "hour"] });
    expect(between(tiny, now)).toEqual({ ...NOTHING, words: ["desk", "room", "hour"] });
  });

  test("what somebody has seen by now isn't different any more, one page after the other", () => {
    const was = asItIs(mapOf({ ...tiny, "words.md": "- **desk**: who says yes.\n" }));
    const now = mapOf({ ...but(but(tiny, DESK, "One yes.", "Two."), "arrows/a-room.md", "said once", "said twice"), "words.md": "- **desk**: who says no.\n" });
    const left = (its: AsItWas) => (({ pages, words }) => [...pages.map(({ page }) => page.page), ...words.map(({ word }) => word)])(differentSince(now, its));
    expect(left(was)).toEqual(["parts/desk", "arrows/a-room", "desk"]);
    const one = withThisAsItIs(was, now, pageAt(now, "parts/desk"));
    expect(left(one)).toEqual(["arrows/a-room", "desk"]);
    const two = withThisAsItIs(one, now);
    expect(left(two)).toEqual(["arrows/a-room"]);
    expect(withThisAsItIs(two, now, pageAt(now, "arrows/a-room"))).toEqual(asItIs(now));
  });

  test("no word of the map stands in it, and no name of a page", () => {
    const kept = JSON.stringify(asItIs(mapOf(roomBooking)));
    expect(kept).toMatch(/^\{("[a-z\d]{1,7}":\[("[a-z\d]{1,7}",?)*\],?)+\}$/);
    for (const word of ["desk", "room", "colleague", "parts"]) expect(kept).not.toContain(word);
  });

  test("these numbers stay as they are. When this fails, COUNTED_AS has to go up, or a whole map looks different to everybody who comes back", () => {
    expect(asItIs(mapOf({ "map.json": tiny["map.json"]!, [DESK]: tiny[DESK]! }))).toEqual({ "1qcr17b": ["7mmb1a", "9uapa", "zbg35x", "17w3xtr", "1dilry6", "wklmb6", "1cuqqt8"], pq4mtm: [] });
  });

  test("whatever somebody writes into one point, it is that page alone, and that point alone", async () => {
    const words = fc.array(fc.constantFrom("a", "yes", "no", "Room", "4", "é", "and"), { minLength: 1, maxLength: 6 }).map((all) => `So ${all.join(" ")}.`);
    await fc.assert(
      fc.property(words, words, (one, other) => {
        const [was, now] = [but(tiny, DESK, "One yes.", one), but(tiny, DESK, "One yes.", other)];
        expect(onPage(was, now, "parts/desk")).toEqual(one === other ? { says: [], lost: 0 } : { says: [other], lost: 1 });
        expect(between(was, now).pages).toEqual(one === other ? [] : ["parts/desk"]);
      }),
      { numRuns: 60 },
    );
  });
});
