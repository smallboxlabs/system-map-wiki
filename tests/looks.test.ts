// How somebody wants to see a map. The choices are plain functions, so they are tried without a browser. What they do to the picture stands in tests/browser/looks.spec.ts.

import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { aColourForEach, asAFile, type Colour, COLOURS, coloursOf, focusOn, hidesItsWords, hidesSomeNames, isDotted, isCrowded, isPlain, type Looks, looksFrom, looksIn, looksInWords, onThisMap, PLAIN, SEEN_AS, showsSigns, standsOut, whatIsChosen, whatIsDifferent, withLooks } from "../src/browser/looks.ts";
import { type Arrow, level, pageAt, partNamed, read, type Texts } from "../src/core/index.ts";
import { but, canteen, newspaper, roomBooking, webShop } from "./maps.ts";

const { map } = read(canteen);
const looks = (more: Partial<Looks>): Looks => ({ ...PLAIN, ...more });
const part = (name: string) => partNamed(map, name)!;
const arrow = (name: string) => pageAt(map, `arrows/${name}`) as Arrow;

describe("how somebody sees a map", () => {
  test("at first it is plain: with signs and words, without a dotted line, a colour or a junction, and a box says how many it holds when there are many", () => {
    expect(PLAIN).toEqual({ junctions: false, signs: "signs", words: true, names: false, colours: {}, focus: "", circle: "", whole: false });
    expect([showsSigns(PLAIN), isDotted(PLAIN, arrow("keep-people-away")), hidesItsWords(PLAIN, arrow("keep-people-away")), coloursOf(map, PLAIN, part("queue")), looksInWords(map, PLAIN)]).toEqual([true, false, false, [], []]);
  });

  test("the words of an arrow with a sign can be hidden, and those of every other arrow stay, because nothing else says what it does", () => {
    const hides = (name: string) => hidesItsWords(looks({ words: false }), arrow(name));
    expect(["keep-people-away", "fill-the-line", "how-many-will-come"].map(hides)).toEqual([true, true, false]);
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

  test("a box can have the names of everything in it, where some of them don't stand there by themselves", () => {
    const kitchen = (...names: string[]) => read({ ...canteen, ...Object.fromEntries(names.map((name) => [`parts/${name.toLowerCase()}.md`, `---\ninside: kitchen\n---\n# ${name}\n`])) }).map;
    expect([kitchen(), kitchen("Pans", "Plates", "Spoons")].map(hidesSomeNames)).toEqual([false, true]); // two stand in it, and then five
    expect(hidesSomeNames(read(webShop).map)).toBe(true); // there a name is too long to stand beside the door
  });

  test("whatever is open can stand out, or one box or arrow wherever somebody reads, or a circle. Then the rest is pale", () => {
    const seen = (more: Partial<Looks>, open = "", part = "canteen") => {
      const its = standsOut(map, level(map, part), looks(more), open);
      return its && [...its].sort();
    };
    const HANDS = ["arrows/are-paid", "arrows/get-plates-out", "parts/hands", "parts/pace", "parts/wages"];
    expect([seen({}, "parts/hands"), seen({ focus: "1" })]).toEqual([null, null]); // nobody has chosen that, or nothing is open
    expect(seen({ focus: "1" }, "parts/hands")).toEqual(HANDS);
    expect(seen({ focus: "1" }, "arrows/are-paid")).toEqual(["arrows/are-paid", "parts/hands", "parts/wages"]);
    expect([seen({ focus: "hands" }), seen({ focus: "hands" }, "parts/queue")]).toEqual([HANDS, HANDS]);
    expect(seen({ focus: "are-paid" })).toEqual(["arrows/are-paid", "parts/hands", "parts/wages"]);
    expect([seen({ focus: "nobody" }), seen({ focus: "1" }, "parts/canteen"), seen({ focus: "hands" }, "", "kitchen")]).toEqual([null, null, null]);
    const HIRED = seen({ focus: "1" }, "events/somebody-is-hired")!; // a story stands out with its steps
    expect([HIRED.includes("arrows/get-plates-out"), HIRED.includes("parts/hands"), HIRED.includes("parts/weather")]).toEqual([true, true, false]);
    expect(seen({ focus: "somebody-is-hired" })).toEqual(HIRED);

    const PACE = ["arrows/slow-people-down", "arrows/wear-people-out", "parts/pace", "parts/tiredness"];
    expect([seen({ circle: "slow-people-down" }), seen({ circle: "wear-people-out" }), seen({ circle: "slow-people-down", focus: "hands" })]).toEqual([PACE, PACE, PACE]);
    expect([seen({ circle: "are-paid" }), seen({ circle: "nobody" }), seen({ circle: "slow-people-down" }, "", "kitchen")]).toEqual([null, null, null]); // it is on none, or isn't here
    expect(seen({ circle: "nobody", focus: "hands" })).toEqual(HANDS);
  });

  test("a whole group can stand out, with everything that its boxes deal with [system-map: arrows/what-can-i-count-on-here]", () => {
    const seen = (focus: string, part = "canteen") => {
      const its = standsOut(map, level(map, part), looks({ focus }), "parts/weather"); // whatever else is open
      return its && [...its].sort();
    };
    const GUESTS = [
      ...["eat-outside", "fill-the-line", "how-many-will-come", "keep-people-away", "make-everybody-wait", "pay-for-their-lunch", "shorten-the-line"].map((name) => `arrows/${name}`),
      ...["guests", "kitchen", "pace", "queue", "takings", "waiting", "weather"].map((name) => `parts/${name}`),
    ];
    expect(seen("groups/guests")).toEqual(GUESTS);
    expect(seen("guests")).toEqual(["arrows/eat-outside", "arrows/fill-the-line", "arrows/how-many-will-come", "arrows/keep-people-away", "arrows/pay-for-their-lunch", ...["guests", "kitchen", "queue", "takings", "waiting", "weather"].map((name) => `parts/${name}`)]); // a box has that name, too, and comes first
    expect(seen("groups/work")).toEqual(seen("work"));
    expect(seen("work")).toContain("parts/kitchen"); // one of its boxes stands in there
    expect([seen("work", "kitchen")!.includes("parts/dishes"), seen("groups/guests", "kitchen"), seen("money", "kitchen")]).toEqual([true, ["arrows/how-many-will-come", "parts/guests"], null]); // none of the last ones is in that picture
    expect([seen("groups/nobody"), seen("groups/"), seen("groups/hands")]).toEqual([null, null, null]);
    expect(map.groups.map((its) => focusOn(map, its))).toEqual(["groups/guests", "work", "money"]); // so an address says what somebody means
    for (const its of map.groups) expect(onThisMap(map, looks({ focus: focusOn(map, its) })).focus).toBe(focusOn(map, its));
  });

  test("on a small picture everybody sees what belongs together, so only on a larger one it is offered", () => {
    expect([newspaper, roomBooking, webShop, canteen].map((texts) => isCrowded(read(texts).map))).toEqual([false, false, true, true]);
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
    const its = looks({ junctions: true, signs: "both", words: false, names: true, colours: { work: "violet" }, focus: "1", circle: "are-paid", whole: true });
    expect(looksFrom(JSON.parse(JSON.stringify(its)))).toEqual(its);
    expect(looksFrom({ junctions: true, signs: "both", colours: {} })).toMatchObject({ words: true, names: false, focus: "", circle: "", whole: false }); // from before anybody could choose that
  });
  test("is plain where it makes no sense, whoever has written it", () => {
    for (const kept of [null, undefined, 5, "both", [], {}, { junctions: "yes", signs: "stars", names: 1, colours: "green", focus: true, circle: 5, whole: "yes" }, { colours: null }]) expect(looksFrom(kept)).toEqual(PLAIN);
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

describe("at the end of an address [system-map: parts/browser]", () => {
  const says = (more: Partial<Looks>) => withLooks("/", looks(more));

  test("stands what somebody has chosen, and nothing of what is plain anyway", () => {
    expect(says({ junctions: true, signs: "lines", words: false, names: true, colours: { work: "green", guests: "blue", money: "green" }, focus: "hands", whole: true })).toBe("/?junctions=1&signs=lines&words=0&names=1&focus=hands&whole=1&green=work&green=money&blue=guests");
    expect([says({ signs: "both" }), says({ words: false }), says({ names: true }), says({ colours: { work: "pink" } })]).toEqual(["/?signs=both", "/?words=0", "/?names=1", "/?pink=work"]);
    expect([says({ focus: "1" }), says({ focus: "groups/guests" }), says({ circle: "are-paid" }), says({ whole: true })]).toEqual(["/?focus=1", "/?focus=groups/guests", "/?circle=are-paid", "/?whole=1"]);
    expect(says({})).toBe("/?signs=signs"); // that it should be plain, an address can say, too
  });

  test("it comes behind everything else there", () => {
    expect(withLooks("/parts/hands?inside=kitchen", looks({ junctions: true }))).toBe("/parts/hands?inside=kitchen&junctions=1");
    expect([withLooks("/parts/hands", null), withLooks("/", null)]).toEqual(["/parts/hands", "/"]);
  });

  test("an address that says nothing of it leaves it to whoever opens it", () => {
    for (const address of ["/", "/parts/hands", "/parts/hands?inside=kitchen", "/?from=chat&group1=blue&zoom=2", "//"]) expect([address, looksIn(address)]).toEqual([address, null]);
  });

  test("whatever isn't known there looks plain, whoever has written it", () => {
    expect(looksIn("/?junctions=yes&signs=stars&words=few&names=all&whole=half&focus=&circle=0&red=work&green=money&more=1")).toEqual(looks({ colours: { money: "green" } }));
    expect(looksIn("/?junctions=true&words=false&names=true&focus=true&whole=true")).toEqual(looks({ junctions: true, words: false, names: true, focus: "1", whole: true })); // as an AI might write it
    expect([looksIn("/?focus=false"), looksIn("/?focus=0")]).toEqual([PLAIN, PLAIN]);
    expect(looksIn("/?green=work&blue=work")).toEqual(looks({ colours: { work: "blue" } }));
  });

  test("one thing is enough to say there", () => {
    expect(["/?junctions=1", "/?signs=both", "/?words=0", "/?names=1", "/?violet=work"].map(looksIn)).toEqual([looks({ junctions: true }), looks({ signs: "both" }), looks({ words: false }), looks({ names: true }), looks({ colours: { work: "violet" } })]);
    expect(["/?focus=1", "/?focus=hands", "/?circle=are-paid", "/?whole=1"].map(looksIn)).toEqual([looks({ focus: "1" }), looks({ focus: "hands" }), looks({ circle: "are-paid" }), looks({ whole: true })]);
  });

  test("however somebody sees a map, it comes back from there as it was", async () => {
    const group = fc.oneof(fc.constantFrom("work", "money", "green", "inside", "junctions", "names", "constructor", "a-2"), fc.string({ minLength: 1 }));
    const name = fc.constantFrom("", "1", "hands", "are-paid", "a-2", "focus", "groups/guests");
    const any = fc.record({ junctions: fc.boolean(), signs: fc.constantFrom(...SEEN_AS), words: fc.boolean(), names: fc.boolean(), colours: fc.dictionary(group, fc.constantFrom(...COLOURS)), focus: name, circle: name, whole: fc.boolean() });
    await fc.assert(
      fc.property(any, fc.constantFrom("/", "/looks", "/parts/hands?inside=kitchen"), (its, address) => {
        expect(looksIn(withLooks(address, its))).toEqual(its);
      }),
    );
  });

  test("only what makes a difference on this map goes along", () => {
    const all = looks({ junctions: true, signs: "both", words: false, names: true, colours: { work: "green", gone: "blue" }, focus: "gone", circle: "are-paid", whole: true });
    const many = { ...map, parts: map.parts.map((p) => (["queue", "pace", "weather"].includes(p.name) ? { ...p, inside: "kitchen" } : p)) };
    const here = { ...all, colours: { work: "green" }, focus: "", circle: "" };
    expect(onThisMap(many, all)).toEqual(here);
    expect(onThisMap(map, all)).toEqual({ ...here, names: false }); // every name in a box stands there already
    for (const its of [{ focus: "1" }, { focus: "hands" }, { focus: "are-paid" }, { circle: "slow-people-down" }]) expect(onThisMap(map, looks(its))).toEqual(looks(its));
    const shop = read(webShop).map; // without signs and groups
    expect(onThisMap(shop, all)).toEqual(looks({ junctions: true, names: true, whole: true }));
    const rooms = read(roomBooking).map; // every name stands there already
    expect(onThisMap({ ...rooms, arrows: rooms.arrows.slice(0, 1) }, { ...all, whole: false })).toEqual(PLAIN); // and one arrow alone meets none
    expect([isPlain(PLAIN), isPlain(looks({ colours: {} })), isPlain(looks({ words: false })), isPlain(looks({ names: true })), isPlain(looks({ focus: "1" })), isPlain(looks({ whole: true })), isPlain(all)]).toEqual([true, true, false, false, false, false, false]);
  });

  test("as a small file, which names the map and has nothing of it in it but the names of its groups", () => {
    const of = "https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa";
    expect(JSON.parse(asAFile(of, looks({ junctions: true, signs: "lines", words: false, names: true, colours: { work: "green", money: "blue" } })))).toEqual({
      map: of,
      appearance: { junctions: true, arrowStyle: "dotted-lines", arrowWords: false, boxNames: true, groupColours: { work: "green", money: "blue" }, focus: null, circle: null, wholePicture: false },
    });
    expect(JSON.parse(asAFile(of, PLAIN))).toEqual({ map: of, appearance: { junctions: false, arrowStyle: "explicit-signs", arrowWords: true, boxNames: false, groupColours: {}, focus: null, circle: null, wholePicture: false } });
    expect(JSON.parse(asAFile(of, looks({ signs: "both" }))).appearance.arrowStyle).toBe("both");
    const standsOutIn = (more: Partial<Looks>) => {
      const { focus, circle } = (JSON.parse(asAFile(of, looks(more))) as { appearance: { focus: unknown; circle: unknown } }).appearance;
      return [focus, circle];
    };
    expect([standsOutIn({ focus: "hands" }), standsOutIn({ focus: "1" }), standsOutIn({ circle: "are-paid" })]).toEqual([["hands", null], [null, null], [null, "are-paid"]]); // nothing is open there
    expect(JSON.parse(asAFile(of, looks({ whole: true }))).appearance.wholePicture).toBe(true);
  });

  test("and in a few words, for whoever gives on a link that says it", () => {
    const chosen = (more: Partial<Looks>) => whatIsChosen(looks(more));
    expect(chosen({ junctions: true })).toBe("with junctions");
    expect(chosen({ junctions: true, signs: "lines", colours: { work: "green" } })).toBe("with junctions, dotted lines and colours");
    expect(chosen({ signs: "both", words: false })).toBe("with dotted lines, and without words at the arrows");
    expect(chosen({ words: false })).toBe("without words at the arrows");
    expect(chosen({ names: true })).toBe("with all names in the boxes");
    expect([chosen({ focus: "1" }), chosen({ circle: "are-paid" }), chosen({ whole: true })]).toEqual(["with one thing that stands out", "with one circle that stands out", "with the whole picture at once"]);
    expect(chosen({ junctions: true, circle: "are-paid", focus: "hands", whole: true, words: false })).toBe("with junctions, one circle that stands out and the whole picture at once, and without words at the arrows");
    expect(chosen({ signs: "both", colours: { work: "green" }, names: true, words: false })).toBe("with dotted lines, colours and all names in the boxes, and without words at the arrows");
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
  test("and that an arrow has no words in the picture", () => {
    expect(says({ words: false })).toEqual(["What an arrow with a plus or a minus is called doesn't stand in the picture."]);
    expect(says({ words: false }, read(webShop).map)).toEqual([]);
  });
  test("which colour is which group", () => {
    expect(all({ guests: "blue" })).toEqual([`Blue boxes belong to the group "What guests notice".`]);
    expect(all({ guests: "blue", work: "green" })).toEqual([`Green boxes belong to the group "What it takes".`, `Blue boxes belong to the group "What guests notice".`]);
    expect(all({ money: "blue", work: "green" })).toContain("A box with several colours belongs to several groups.");
    expect(all({ money: "blue", work: "blue" })).toEqual([`Blue boxes belong to the groups "What it takes" and "What it brings in, and what it costs", to one of them or to several.`]);
  });
  test("and what shows it in the picture, for whoever looks it up there", () => {
    const shown = (more: Partial<Looks>) => whatIsDifferent(map, looks(more)).map(({ shownBy }) => shownBy);
    expect(shown({ signs: "both", junctions: true, words: false, colours: { work: "green", money: "yellow" }, focus: "1" })).toEqual(["a dotted line", "no words", "green", "yellow", "several colours", "a square", "something pale"]);
    expect(shown({})).toEqual([]);
  });
  test("what stands out, while the rest is pale", () => {
    const now = (more: Partial<Looks>, its: { open?: string; isPale?: boolean } = {}) => looksInWords(map, looks(more), its);
    expect(now({ circle: "slow-people-down" })).toEqual(["Only one circle stands out: Pace → Tiredness → Pace. The rest is pale."]);
    expect(now({ focus: "hands" })).toEqual(['Only "Hands at the counter" and its arrows stand out. The rest is pale.']);
    expect([now({ focus: "1" }, { open: "parts/hands" }), now({ focus: "are-paid" })]).toEqual([now({ focus: "hands" }), ['Only the arrow "Are paid" and its ends stand out. The rest is pale.']]);
    expect(now({ focus: "1" }, { open: "events/somebody-is-hired" })).toEqual(['Only the steps of "Somebody is hired" stand out. The rest is pale.']);
    expect(now({ focus: "groups/guests" })).toEqual(['Only the group "What guests notice" and its arrows stand out. The rest is pale.']);
    expect([now({ focus: "1" }), now({ focus: "1" }, { open: "events/nothing" })]).toEqual(Array(2).fill(["Whatever is open stands out, and the rest is pale then."]));
    for (const its of [{ focus: "1" }, { focus: "hands" }, { circle: "slow-people-down" }]) expect(now(its, { open: "parts/hands", isPale: false })).toEqual([]); // on a picture where none of it is seen
    expect([now({ focus: "gone" }), now({ circle: "are-paid" })]).toEqual([[], []]);
  });
  test("where arrows meet, when they do", () => {
    expect(says({ junctions: true })).toEqual(["Where arrows meet at a small black square, they go on to the same box as one."]);
    expect(looksInWords(map, looks({ junctions: true }), { meet: false })).toEqual([]);
  });
});
