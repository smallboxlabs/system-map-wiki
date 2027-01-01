// What a map can say besides who asks whom: which boxes belong together, what a box is when it does nothing itself, and how one thing changes another.

import { describe, expect, test } from "vitest";
import { and, but, canteen, lineOf, webShop } from "../../tests/maps.ts";
import { type Arrow, explanationOf, forOthers, influenceInShort, influenceOf, level, pageAt, paperOf, partNamed, pictureOf, read, readSent, type Texts } from "./index.ts";

const mapOf = (texts: Texts) => read(texts).map;
const arrowOf = (texts: Texts, name: string) => pageAt(mapOf(texts), `arrows/${name}`) as Arrow;
const [HANDS, LINE, AWAY] = ["parts/hands.md", "arrows/fill-the-line.md", "arrows/keep-people-away.md"];
const wrong = (texts: Texts) => read(texts).wrong;
const look = (texts: Texts) => read(texts).look;

describe("groups: boxes that belong together, wherever they stand [system-map: arrows/what-does-this-map-mean]", () => {
  test("the map names them, and they come in the order in which they stand there", () => {
    expect(mapOf(canteen).groups).toEqual([{ name: "guests", title: "What guests notice" }, { name: "work", title: "What it takes" }, { name: "money", title: "What it brings in, and what it costs" }]);
    expect(mapOf(webShop).groups).toEqual([]);
  });

  test("a box says to which it belongs: to one, to several, or to none", () => {
    const groupsOf = (name: string, texts = canteen) => partNamed(mapOf(texts), name)!.groups;
    expect([groupsOf("queue"), groupsOf("hands"), groupsOf("weather"), groupsOf("shop", webShop)]).toEqual([["guests"], ["work", "money"], [], []]);
    expect(groupsOf("hands", but(canteen, HANDS, "[work, money]", "[work, money, work]"))).toEqual(["work", "money"]);
  });

  test("a group that nobody has named is a mistake, and it says which one could be meant", () => {
    const its = but(canteen, HANDS, "[work, money]", "[work, mony]");
    expect(wrong(its)).toEqual([{ file: HANDS, line: 4, says: `"group": "mony" names no group. Did you mean money? The names of the groups stand in map.json, under "groups".` }]);
    expect(partNamed(mapOf(its), "hands")!.groups).toEqual(["work"]); // nobody could choose a colour for the other one
  });

  test("a group in which nothing stands is only worth a look", () => {
    const its = but(canteen, "map.json", `"guests":`, `"taste": "What it tastes like",\n    "guests":`);
    expect(read(its)).toMatchObject({ wrong: [], look: [{ file: "map.json", line: 8, says: `Nothing on this map belongs to the group "taste".` }] });
  });

  test("names of groups that can't be read", () => {
    const groups = (says: string) => but(canteen, "map.json", /"groups": \{[\s\S]*?\n  \}/, `"groups": ${says}`);
    const at = (its: Texts) => wrong(its).filter((w) => w.file === "map.json");
    for (const says of ["5", `["guests"]`, `"guests"`, "null"]) expect([says, at(groups(says))]).toEqual([says, [{ file: "map.json", line: 7, says: `"groups" can't be read. It has a name for every group, such as "true-cost": "True cost".` }]]);
    const one = (name: string) => `"${name}" in "groups" can't be read. In front stands a name in small letters, digits and hyphens, and behind it what people read, such as "true-cost": "True cost".`;
    for (const [name, says] of [["Guests", `"x"`], ["the guests", `"x"`], ["", `"x"`], ["guests", "5"], ["guests", `" "`], ["guests", "null"]] as const)
      expect([name, at(groups(`{ "${name}": ${says}, "work": "x", "money": "y" }`))]).toEqual([name, [{ file: "map.json", line: 7, says: one(name) }]]);
  });

  test("names that every object in JavaScript has are names like others", () => {
    const its = but(but(canteen, "map.json", `"guests":`, `"constructor": "What is built",\n    "guests":`), HANDS, "[work, money]", "constructor");
    expect(read(its)).toMatchObject({ wrong: [], look: [] });
    expect(wrong(but(canteen, HANDS, "[work, money]", "constructor"))).toHaveLength(1);
  });
});

describe("what a box is, when it isn't responsible for anything", () => {
  test("a price does nothing, so its box says what it is", () => {
    expect(partNamed(mapOf(canteen), "queue")).toMatchObject({ responsibleFor: "", whatItIs: "how many stand in line" });
    expect(partNamed(mapOf(canteen), "kitchen")).toMatchObject({ responsibleFor: "having enough ready at noon", whatItIs: "" });
    expect(pictureOf(mapOf(canteen), level(mapOf(canteen), "canteen")).boxes.map((b) => [b.id, b.duty])).toEqual(expect.arrayContaining([["queue", "how many stand in line"], ["kitchen", "having enough ready at noon"]]));
  });

  test("it says one of the two, and never both", () => {
    const page = "parts/queue.md";
    expect(wrong(but(canteen, page, /^what it is: .*\n/m, ""))).toEqual([{ file: page, line: 1, says: `The page doesn't say "responsible for:". That has to be there, or "what it is:".` }]);
    expect(wrong(but(canteen, page, "what it is:", "responsible for: lines\nwhat it is:"))).toEqual([{ file: page, line: 4, says: "A box says what it is responsible for, or what it is, and never both." }]);
  });
});

describe("how one thing changes another [system-map: arrows/what-does-this-map-mean]", () => {
  test("a sign, and that it takes time", () => {
    expect(arrowOf(canteen, "fill-the-line")).toMatchObject({ sign: "plus", delay: "", gets: "" });
    expect(arrowOf(canteen, "keep-people-away")).toMatchObject({ sign: "minus", delay: "about a week, until people have told each other" });
    expect(arrowOf(canteen, "wear-people-out")).toMatchObject({ sign: "plus", delay: "yes" });
    expect(arrowOf(canteen, "how-many-will-come")).toMatchObject({ sign: null, delay: "" });
    expect(arrowOf(but(canteen, "arrows/wear-people-out.md", "delay: yes", "delay: no"), "wear-people-out").delay).toBe("");
  });

  test("a sign is plus or minus, and nobody guesses another one", () => {
    for (const says of ["+", "positive", "more", "Plus", "none"]) {
      const its = but(canteen, LINE, "sign: plus", `sign: "${says}"`);
      expect([says, wrong(its), arrowOf(its, "fill-the-line").sign]).toEqual([says, [{ file: LINE, line: 4, says: `"sign:" is plus or minus, and isn't there when nobody knows it.` }], null]);
    }
  });

  test("with a sign, what is different afterwards is said already. Without one, the arrow has to say what comes back", () => {
    expect(wrong(but(canteen, LINE, "sign: plus\n", ""))).toEqual([{ file: LINE, line: 1, says: `The page doesn't say "gets:". That has to be there, or "sign:".` }]);
    expect(wrong(but(canteen, LINE, "sign: plus", "sign: plus\ngets: a longer line"))).toEqual([]);
  });

  test("why it is so has to stand there, and not what can be counted on: nobody promises it", () => {
    expect(look(canteen)).toEqual([]);
    const silent = but(canteen, LINE, /\n\nThey come[\s\S]*$/, "\n");
    expect(look(silent)).toEqual([{ file: LINE, line: 1, says: "Nobody can read here why the one changes the other. Say it in a sentence under the title. When nobody knows it, ask at this arrow." }]);
  });

  test("in words, for whoever doesn't see the picture", () => {
    const says = (name: string, texts = canteen) => influenceOf(mapOf(texts), arrowOf(texts, name));
    expect(says("fill-the-line")).toEqual([`Plus: when "Guests" goes up or down, "Queue" goes the same way.`]);
    expect(says("keep-people-away")).toEqual([`Minus: when "Waiting" goes up or down, "Guests" goes the other way.`, "It takes time: about a week, until people have told each other."]);
    expect(says("wear-people-out")).toEqual([`Plus: when "Pace" goes up or down, "Tiredness" goes the same way.`, "It takes time until it shows."]);
    expect(says("fill-the-line", but(canteen, LINE, "from: guests", "from: [guests, weather]"))[0]).toBe(`Plus: when "Guests" or "Weather" goes up or down, "Queue" goes the same way.`);
    expect(says("how-many-will-come")).toEqual([]);
  });

  test("and in a few words, for a list", () => {
    const short = (name: string) => influenceInShort(pageAt(mapOf(canteen), `arrows/${name}`) as Arrow);
    expect(["fill-the-line", "keep-people-away", "how-many-will-come"].map(short)).toEqual(["plus", "minus, and it takes time", ""]);
    expect(influenceInShort({ ...(pageAt(mapOf(canteen), "arrows/how-many-will-come") as Arrow), delay: "a week" })).toBe("it takes time");
  });
});

describe("the number of the format", () => {
  const inFormatOne = but(webShop, "map.json", `"format": 1,`, `"format": 1,\n  "groups": { "money": "Money" },`);

  test("an app that knows only format 1 would take any of it for a mistake, so the file has to say 2", () => {
    const old = but(canteen, "map.json", `"format": 2`, `"format": 1`);
    const has = "a group, a box that says what it is, an arrow with a sign and an arrow with a delay";
    expect(wrong(old)).toEqual([{ file: "map.json", line: 2, says: `This map has ${has}, and format 1 doesn't know that. Write "format": 2.` }]);
    const pay = "arrows/take-the-money.md";
    expect(wrong(but(webShop, pay, "gets:", "delay: yes\ngets:"))).toEqual([{ file: "map.json", line: 2, says: `This map has an arrow with a delay, and format 1 doesn't know that. Write "format": 2.` }]);
  });

  test("names of groups alone have passed in format 1 once, as something that nobody reads. So they always pass", () => {
    const says = `"groups" is nothing that this file can say in format 1. In format 2 it names the groups of a map.`;
    expect(read(inFormatOne)).toMatchObject({ wrong: [], look: [{ file: "map.json", line: 3, says }], map: { groups: [] } });
    expect(wrong(but(inFormatOne, "map.json", `{ "money": "Money" }`, "5"))).toEqual([]);
  });
});

describe("what goes along when somebody sends the map", () => {
  const sent = (texts: Texts) => forOthers({ map: texts, questions: {} }, { withAnswers: false });
  const formatOf = (texts: Texts) => (JSON.parse(sent(texts).map["map.json"]!) as { format: number }).format;

  test("all of it, and it means the same on the other side", () => {
    const there = readSent(sent(canteen));
    expect(there).toMatchObject({ wrong: [], look: [] });
    expect(there.map).toEqual(mapOf(canteen));
  });

  test("the smallest number that fits", () => {
    expect([formatOf(canteen), formatOf(but(webShop, "map.json", `"format": 1`, `"format": 2`))]).toEqual([2, 1]);
    const named = but(webShop, "map.json", `"format": 1,`, `"format": 2,\n  "groups": { "money": "Money" },`);
    expect([formatOf(named), readSent(sent(named)).map.groups]).toEqual([2, [{ name: "money", title: "Money" }]]);
  });
});

describe("what the picture hears of it", () => {
  const picture = (texts: Texts, part: string) => pictureOf(mapOf(texts), level(mapOf(texts), part));
  const drawn = (texts: Texts, name: string, part = "canteen") => picture(texts, part).arrows.find((a) => a.id === `arrows/${name}`)!;

  test("a sign and a delay", () => {
    expect([drawn(canteen, "fill-the-line"), drawn(canteen, "keep-people-away"), drawn(canteen, "how-many-will-come")].map(({ sign, isLate }) => [sign, isLate])).toEqual([["+", false], ["−", true], ["", false]]);
  });

  test("which arrows may meet: the same kind, and only when they really end at the same box", () => {
    const meets = (texts: Texts, ...names: string[]) => new Set(names.map((name) => drawn(texts, name).meets)).size === 1;
    expect(meets(canteen, "bring-in", "take-away")).toBe(true); // a plus and a minus
    expect(meets(canteen, "keep-people-away", "how-many-will-come")).toBe(false); // the second one is no influence, and is beside the main way
    const inside = (one: string, other: string) => but(but(canteen, "arrows/bring-in.md", "to: left-over", `to: ${one}`), "arrows/take-away.md", "to: left-over", `to: ${other}`);
    expect(meets(inside("dishes", "dishes"), "bring-in", "take-away")).toBe(true);
    expect(meets(inside("dishes", "pots"), "bring-in", "take-away")).toBe(false); // both are seen at the kitchen, and lead to two boxes in it
  });
});

describe("in the text for an AI", () => {
  const text = (texts: Texts, part: string) => explanationOf(mapOf(texts), [], { part, open: "", day: "1 January 2027" });
  const its = text(canteen, "canteen");

  test("it says how to read a sign, a delay and a group, and for each arrow and box what it has", () => {
    for (const says of [
      "- A plus or a minus at an arrow says how one thing changes another, as long as everything else stays as it is.",
      "- Two short strokes across an arrow say that it takes time until it shows.",
      "- A group is a name for boxes that belong together in some way.",
      `### Guests → Queue: "Fill the line"\n\nPlus: when "Guests" goes up or down, "Queue" goes the same way.`,
      "It takes time: about a week, until people have told each other.",
      "### Queue\n\nHow many stand in line.\n\nIt belongs to the group \"What guests notice\".",
      `It belongs to the groups "What it takes" and "What it brings in, and what it costs".`,
    ]) expect(its).toContain(says);
  });

  test("and how the picture looks that goes with it, when somebody has chosen that", () => {
    const looks = ["Green boxes belong to the group \"What it takes\".", "A dotted line is a minus."];
    expect(explanationOf(mapOf(canteen), [], { part: "canteen", open: "", day: "1 January 2027", looks })).toContain(`- In that picture: ${looks.join(" ")}\n`);
    expect(its).not.toContain("In that picture");
  });

  test("a map without any of it reads as before", () => expect(text(webShop, "shop")).not.toMatch(/group|strokes|plus or a minus/i));
});

test("the first page of a PDF says how to read a sign, a delay and a group, when the map has them", () => {
  const how = (texts: Texts, picture: string) => paperOf(read(texts).map, [], [picture]).howToRead.join("\n");
  expect(how(canteen, "canteen")).toMatch(/A plus or a minus at an arrow says[^]*Two short strokes across an arrow say[^]*A group is a name for boxes/);
  expect(how(webShop, "shop")).not.toMatch(/group|strokes|plus or a minus/i);
});

test("the line at which a mistake stands is the one in the file", () => expect(lineOf(canteen, AWAY, "delay:")).toBe(5));

test("a map that says it all in one page more still holds together", () => expect(wrong(and(canteen, "parts/rain.md", "---\nwhat it is: how wet it is outside\ngroup: guests\n---\n# Rain\n"))).toEqual([]));
