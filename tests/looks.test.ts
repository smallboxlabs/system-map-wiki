// How somebody wants to see a map. The choices are plain functions, so they are tried without a browser. What they do to the picture stands in tests/browser/looks.spec.ts.

import { describe, expect, test } from "vitest";
import { aColourForEach, type Colour, COLOURS, coloursOf, isDotted, type Looks, looksFrom, looksInWords, PLAIN, showsSigns, whatIsDifferent } from "../src/browser/looks.ts";
import { type Arrow, pageAt, partNamed, read, type Texts } from "../src/core/index.ts";
import { but, canteen, webShop } from "./maps.ts";

const { map } = read(canteen);
const looks = (more: Partial<Looks>): Looks => ({ ...PLAIN, ...more });
const part = (name: string) => partNamed(map, name)!;
const arrow = (name: string) => pageAt(map, `arrows/${name}`) as Arrow;

describe("how somebody sees a map", () => {
  test("at first it is plain: with signs, without a dotted line, a colour or a junction", () => {
    expect(PLAIN).toEqual({ junctions: false, signs: "signs", colours: {} });
    expect([showsSigns(PLAIN), isDotted(PLAIN, arrow("keep-people-away")), coloursOf(map, PLAIN, part("queue")), looksInWords(map, PLAIN)]).toEqual([true, false, [], []]);
  });

  test("a minus is a sign, a dotted line, or both. A plus never has a dotted line", () => {
    const seen = (signs: Looks["signs"]) => [showsSigns(looks({ signs })), isDotted(looks({ signs }), arrow("keep-people-away")), isDotted(looks({ signs }), arrow("fill-the-line")), isDotted(looks({ signs }), arrow("how-many-will-come"))];
    expect([seen("signs"), seen("lines"), seen("both")]).toEqual([[true, false, false, false], [false, true, false, false], [true, true, false, false]]);
  });

  test("a box has the colour of its group, and of each of its groups when there are several", () => {
    const its = looks({ colours: { guests: "blue", work: "green", money: "yellow" } });
    expect(["queue", "hands", "weather"].map((name) => coloursOf(map, its, part(name)))).toEqual([["blue"], ["green", "yellow"], []]);
    expect(coloursOf(map, looks({ colours: { work: "pink", money: "pink" } }), part("hands"))).toEqual(["pink"]);
    expect(coloursOf(map, looks({ colours: { money: "pink", nothing: "green" } }), part("hands"))).toEqual(["pink"]);
    const turned = read(but(canteen, "parts/hands.md", "[work, money]", "[money, work]")).map; // the order is the one in which everybody sees the groups, whatever its page says
    expect(coloursOf(turned, its, partNamed(turned, "hands")!)).toEqual(["green", "yellow"]);
  });

  test("every group can get a colour at once, and with five of them no two have the same", () => {
    expect(aColourForEach(map)).toEqual({ guests: "green", work: "pink", money: "blue" });
    const many = { ...map, groups: "abcdefg".split("").map((name) => ({ name, title: name })) };
    expect(new Set(Object.values(aColourForEach(many)).slice(0, 5)).size).toBe(5);
    expect(Object.values(aColourForEach(many)).filter((its) => COLOURS.includes(its))).toHaveLength(7); // and then they begin again
  });
});

describe("what a browser has kept", () => {
  test("comes back as it was", () => {
    const its = looks({ junctions: true, signs: "both", colours: { work: "violet" } });
    expect(looksFrom(JSON.parse(JSON.stringify(its)))).toEqual(its);
  });
  test("is plain where it makes no sense, whoever has written it", () => {
    for (const kept of [null, undefined, 5, "both", [], {}, { junctions: "yes", signs: "stars", colours: "green" }, { colours: null }]) expect(looksFrom(kept)).toEqual(PLAIN);
    expect(looksFrom({ junctions: true, signs: "neon", colours: { work: "red", money: "green", guests: 5 }, more: 1 })).toEqual(looks({ junctions: true, colours: { money: "green" } }));
  });
  test("a group can have any name, also one that means something in JavaScript", () => {
    const named = (texts: Texts) => read(texts).map;
    const odd = named(but(but(canteen, "map.json", `"work"`, `"constructor"`), "parts/pace.md", "group: work", "group: constructor"));
    expect(odd.groups.map((g) => g.name)).toContain("constructor");
    expect(coloursOf(odd, PLAIN, partNamed(odd, "pace")!)).toEqual([]);
    expect(coloursOf(odd, looks({ colours: looksFrom({ colours: { constructor: "green" } }).colours }), partNamed(odd, "pace")!)).toEqual(["green"]);
  });
});

describe("what looks different, in sentences", () => {
  const says = (more: Partial<Looks>, its = map) => looksInWords(its, looks(more));
  const all = (colours: Record<string, Colour>) => says({ colours });

  test("how a minus is seen", () => {
    expect(says({ signs: "lines" })).toEqual(["A dotted line is a minus. Every other line is a plus, or its page says nothing of a plus or a minus."]);
    expect(says({ signs: "both" })).toEqual(["The line of a minus is dotted, too."]);
    const every = { ...map, arrows: map.arrows.filter((a) => a.sign) };
    expect(says({ signs: "lines" }, every)).toEqual(["A dotted line is a minus. Every other line is a plus."]);
    expect(says({ signs: "lines" }, read(webShop).map)).toEqual([]); // no arrow there has a sign
    expect(says({ signs: "lines", junctions: true }, every)[0]).toBe("A dotted line is a minus. Every other line is a plus. Behind a square, a line without dots can stand for both."); // a plus and a minus can meet there
    expect(looksInWords(every, looks({ signs: "lines", junctions: true }), { meet: false })).toEqual(["A dotted line is a minus. Every other line is a plus."]);
  });
  test("which colour is which group", () => {
    expect(all({ guests: "blue" })).toEqual([`Blue boxes belong to the group "What guests notice".`]);
    expect(all({ guests: "blue", work: "green" })).toEqual([`Green boxes belong to the group "What it takes".`, `Blue boxes belong to the group "What guests notice".`]);
    expect(all({ money: "blue", work: "green" })).toContain("A box with several colours belongs to several groups.");
    expect(all({ money: "blue", work: "blue" })).toEqual([`Blue boxes belong to the groups "What it takes" and "What it brings in, and what it costs", to one of them or to several.`]);
  });
  test("and what shows it in the picture, for whoever looks it up there", () => {
    const shown = (more: Partial<Looks>) => whatIsDifferent(map, looks(more)).map(({ shownBy }) => shownBy);
    expect(shown({ signs: "both", junctions: true, colours: { work: "green", money: "yellow" } })).toEqual(["a dotted line", "green", "yellow", "several colours", "a square"]);
    expect(shown({})).toEqual([]);
  });
  test("where arrows meet, when they do", () => {
    expect(says({ junctions: true })).toEqual(["Where arrows meet at a small black square, they go on to the same box as one."]);
    expect(looksInWords(map, looks({ junctions: true }), { meet: false })).toEqual([]);
  });
});
