// A box can have a map of its own, which somebody else keeps: what its page says about that, what is wrong there, and what others see of it.

import { describe, expect, test } from "vitest";
import { and, but, lineOf, tiny, webShop } from "../../tests/maps.ts";
import { explanationOf, forOthers, level, pictureOf, read, readSent, type Texts } from "./index.ts";

const AT = "https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa";
const SECRET = "8xYzW2kLmNpQrStUvWxYz1";
const PAGE = "parts/payment-company.md";
const inFormat = (format: string, texts = webShop) => but(texts, "map.json", `"format": 1,`, format);
const leads = (says: string, texts = inFormat(`"format": 2,`)) => but(texts, PAGE, "---\n", `---\nmap: ${says}\n`);
const partOf = (texts: Texts) => read(texts).map.parts.find((p) => p.name === "payment-company")!;

describe("a box with a map of its own [system-map: parts/map]", () => {
  test("its page says where that one stands, and which version somebody has read to draw the box", () => {
    expect(read(leads(`${AT}, version 4`))).toMatchObject({ wrong: [], look: [] });
    expect(partOf(leads(`${AT}, version 4`)).itsMap).toEqual({ at: AT, version: 4 });
    expect(partOf(leads(`"${AT} ,   version 12"`.replace(" ,", ","))).itsMap).toEqual({ at: AT, version: 12 });
    expect(partOf(leads(AT)).itsMap).toEqual({ at: AT, version: null });
    expect(partOf(leads("http://127.0.0.1:8787/6Tn4GkBybTYQUi2Vr2ZREa")).itsMap).toEqual({ at: "http://127.0.0.1:8787/6Tn4GkBybTYQUi2Vr2ZREa", version: null });
    expect(partOf(webShop).itsMap).toBeNull();
  });

  test("a whole link is a mistake, because everybody who gets the project gets this file. And nobody reads the key in what is said about it", () => {
    for (const link of [`${AT}#${SECRET}`, `${AT}#${SECRET}, version 4`, `${AT}/?from=chat%23${SECRET}`, `"${AT} #${SECRET}"`]) {
      const its = leads(link);
      expect(read(its).wrong).toEqual([{ file: PAGE, line: 2, says: expect.stringMatching(/^"map:" is a whole link, and whoever gets this folder could open that map with it\. Write only what stands in front of the #\./) }]);
      expect(JSON.stringify([read(its).wrong, partOf(its)])).not.toContain(SECRET);
    }
  });

  test("so is anything else that is no address of a map", () => {
    for (const says of ["payments", "https://systemmapwiki.me", "https://systemmapwiki.me/", "http://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa", `${AT}x`, `${AT}/parts`, `${AT}, 4`, `${AT}, version 0`, `${AT}, version 1.5`, `${AT}, version four`, "javascript:alert(1)", "https://anna@systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa"]) {
      const its = leads(says);
      expect([says, read(its).wrong]).toEqual([says, [{ file: PAGE, line: 2, says: expect.stringMatching(/^"map:" says where the map of this box stands, such as https:\/\/systemmapwiki\.me\/ and 22 letters/) }]]);
      expect([says, partOf(its).itsMap]).toEqual([says, null]);
    }
  });

  test("nothing of this map stands inside it, or there would be two answers to what is in there", () => {
    const its = and(leads(`${AT}, version 4`), "parts/till.md", "---\ninside: payment-company\nresponsible for: counting\n---\n# Till\n");
    expect(read(its).wrong).toEqual([{ file: PAGE, line: 2, says: `This box has a map of its own, so no part of this one can stand inside it. "till" does.` }]);
    const more = and(its, "parts/safe.md", "---\ninside: payment-company\nresponsible for: keeping\n---\n# Safe\n");
    expect(read(more).wrong.map((w) => w.says)).toEqual([`This box has a map of its own, so no part of this one can stand inside it. "safe" and "till" do.`]);
    // and whoever looks at it all the same sees what stands on this map
    expect(pictureOf(read(more).map, level(read(more).map, "shop")).boxes.find((b) => b.id === "payment-company")).toMatchObject({ holds: ["Safe", "Till"] });
  });

  test("the map doesn't open at it, and it is no overview", () => {
    const opens = but(but(inFormat(`"format": 2,`), "map.json", `"opens": "shop"`, `"opens": "payment-company"`), PAGE, "---\n", `---\nmap: ${AT}\n`);
    expect(read(opens).wrong).toEqual([{ file: PAGE, line: 2, says: "This map opens at this box, and a box with a map of its own is closed here." }]);
    const overview = and(inFormat(`"format": 2,`), "parts/both.md", `---\nresponsible for: x\noverview: yes\nmap: ${AT}\n---\n# Both\n`);
    expect(read(overview).wrong).toEqual([{ file: "parts/both.md", line: 4, says: "An overview only shows separate systems beside each other. So it has no map of its own." }]);
  });
});

describe("the number of the format goes up with it [system-map: arrows/what-does-this-map-mean]", () => {
  const says = `This map has a box with a map of its own, and format 1 doesn't know that. Write "format": 2.`;

  test("an older version of the app would leave the box closed, and nobody would know. So the file has to say it", () => {
    const [one, none] = [leads(AT, webShop), leads(AT, inFormat(""))];
    expect(read(one).wrong).toEqual([{ file: "map.json", line: lineOf(one, "map.json", `"format"`), says }]);
    expect(read(none).wrong).toEqual([{ file: "map.json", line: 1, says }]);
  });

  test("one slip is one mistake: with an address that is none, nobody is told about the number", () => {
    expect(read(leads("payments", webShop)).wrong).toHaveLength(1);
  });

  test("format 2 is fine without such a box, and a higher number is newer than this app", () => {
    expect(read(inFormat(`"format": 2,`))).toMatchObject({ wrong: [], look: [], map: { isNewer: false } });
    expect(read(inFormat(`"format": 3,`))).toMatchObject({ wrong: [{ file: "map.json", says: expect.stringMatching(/^This map is written in format 3, and this app reads formats 1 and 2\. So something on it may be missing here/) }], map: { isNewer: true } });
  });

  test("a map that goes out has the smallest number that fits, so every version of the app reads as much of it as it can", () => {
    const formatOf = (texts: Texts) => (JSON.parse(forOthers({ map: texts, questions: {} }, { withAnswers: false }).map["map.json"]!) as { format: number }).format;
    expect([formatOf(webShop), formatOf(inFormat(`"format": 2,`)), formatOf(leads(AT))]).toEqual([1, 1, 2]);
  });
});

describe("what others see of it", () => {
  test("the box looks like every other one that has something in it, on both sides of a link", () => {
    const its = leads(`${AT}, version 4`);
    for (const map of [read(its).map, readSent(forOthers({ map: its, questions: {} }, { withAnswers: false })).map]) {
      const { boxes, says } = pictureOf(map, level(map, "shop"));
      expect(boxes.find((b) => b.id === "payment-company")).toMatchObject({ holds: ["a map of its own"] });
      expect(boxes.find((b) => b.id === "courier")).toMatchObject({ holds: [] });
      expect(says.door).toBe("look inside");
      expect(map.parts.find((p) => p.name === "payment-company")!.itsMap).toEqual({ at: AT, version: 4 });
    }
  });

  test("an AI that gets the picture in words hears that there is more, and that it doesn't have it [system-map: arrows/what-does-this-map-mean]", () => {
    const text = explanationOf(read(leads(`${AT}, version 4`)).map, [], { part: "shop", open: "", day: "1 January 2027" });
    expect(text).toContain("### The payment company\n\nResponsible for the customer's money, until it is ours.\n\nInside it there is a map of its own, which somebody else keeps. It isn't in this text.");
    expect(text).not.toContain("systemmapwiki.me");
  });

  test("a small map can have one, too", () => {
    const its = { ...tiny, "map.json": tiny["map.json"]!.replace(`"format": 1`, `"format": 2`), "parts/desk.md": tiny["parts/desk.md"]!.replace("---\n", `---\nmap: ${AT}\n`) };
    expect(read(its).wrong).toEqual([]);
  });
});
