// What stands on a card and in a box comes from the hub, and there a program of somebody else can have written it. So what can't be is none.

import { describe, expect, test } from "vitest";
import { byChance, KEY } from "./letters.ts";
import { type Card, readBox, readCard, textOfBox, textOfCard } from "./packets.ts";

const [secret, map, ask, list] = Array.from({ length: 4 }, () => byChance(KEY)) as [string, string, string, string];
const link: Card = { kind: "link", may: 3, until: 20_000, name: "For the guests", day: "2026-12-31", secret };

describe("a card says what a way in is [system-map: parts/links]", () => {
  test("and is read as it was written", () => {
    for (const its of [link, { ...link, until: null, name: "" }, { ...link, kind: "owner", may: 511, secret: "" } as const]) expect(readCard(textOfCard(its))).toEqual(its);
  });
  test("one with something on it that can't be is none", () => {
    for (const wrong of [{ kind: "king" }, { may: 0 }, { may: "3" }, { may: 1.5 }, { until: "tomorrow" }, { until: undefined }, { name: 7 }, { day: undefined }, { secret: "too short" }, { secret: `${secret}x` }, { secret: null }])
      expect([wrong, readCard(JSON.stringify({ ...link, ...wrong }))]).toEqual([wrong, null]);
    for (const none of ["", "null", "[]", "{}", "a card"]) expect([none, readCard(none)]).toEqual([none, null]);
  });
});

describe("in a box lie the keys of a map", () => {
  test("so many of them as somebody needs for what they may do", () => {
    const keys = { map, ask: { 1: ask }, list };
    expect([1, 3, 511].map((may) => readBox(textOfBox(keys, may)))).toEqual([{ map, ask: {}, list: null }, { map, ask: { 1: ask }, list: null }, keys]);
  });
  test("one without the key of the map is none, and what is no key in it isn't there", () => {
    for (const none of ["", "[]", "{}", `{"map":"too short"}`, JSON.stringify({ ask: { 1: ask } })]) expect([none, readBox(none)]).toEqual([none, null]);
    expect(readBox(JSON.stringify({ map, ask: { 1: ask, 2: "no key", 3: null }, list: 7 }))).toEqual({ map, ask: { 1: ask }, list: null });
    expect(readBox(JSON.stringify({ map, ask: [ask, "x"] }))).toEqual({ map, ask: {}, list: null });
  });
});
