// How somebody sees a map, as a small file: what the page writes there, what another program or an AI can write, and where such a file leads. All of that is tried without a browser.

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { type Around, asAFile, fileOfLooks, fromALooksFile, leadsTo } from "../src/browser/looks-file.ts";
import { type Looks, looksIn, PLAIN } from "../src/browser/looks.ts";
import { fromOneFile, read } from "../src/core/index.ts";
import { canteen, root } from "./maps.ts";

const looks = (more: Partial<Looks>): Looks => ({ ...PLAIN, ...more });
const [HUB, ADDRESS, KEY] = ["https://systemmapwiki.me", "6Tn4GkBybTYQUi2Vr2ZREa", "PhNBmk2vAVNU3AbWKavfGF"];
const AT = `${HUB}/${ADDRESS}`;
const its = { of: AT, name: "A canteen at noon" };
const appearance = { junctions: false, arrowStyle: "explicit-signs", arrowWords: true, boxNames: false, groupColours: {}, focus: null, circle: null, wholePicture: false };

describe("what the page writes", () => {
  test("names the map, says how it looks, and has nothing of it in it but names", () => {
    expect(JSON.parse(asAFile(its, looks({ junctions: true, signs: "lines", words: false, names: true, colours: { work: "green", money: "blue" } })))).toEqual({
      map: AT,
      name: "A canteen at noon",
      appearance: { junctions: true, arrowStyle: "dotted-lines", arrowWords: false, boxNames: true, groupColours: { work: "green", money: "blue" }, focus: null, circle: null, wholePicture: false },
    });
    expect(JSON.parse(asAFile(its, PLAIN))).toEqual({ map: AT, name: its.name, appearance });
    expect(JSON.parse(asAFile({ of: "", name: "From a file" }, PLAIN))).toEqual({ map: null, name: "From a file", appearance });
    const standsOutIn = (more: Partial<Looks>) => {
      const { focus, circle } = (JSON.parse(asAFile(its, looks(more))) as { appearance: { focus: unknown; circle: unknown } }).appearance;
      return [focus, circle];
    };
    expect([standsOutIn({ focus: "hands" }), standsOutIn({ focus: "1" }), standsOutIn({ circle: "are-paid" })]).toEqual([["hands", null], [null, null], [null, "are-paid"]]); // nothing is open there
  });

  test("is what docs/links.md says for others, letter by letter, and the end of a link there says the same", () => {
    const page = readFileSync(path.join(root, "docs/links.md"), "utf8").replace(/\r\n/g, "\n");
    const [, there] = /^### How a map looks, as a small file$[^]*?\n```json\n([^]*?\n)```\n/m.exec(page)!;
    const its = { of: AT, name: "Booking a meeting room" };
    const seen = looksIn(/`…#\w+(\?junctions=1\S*)`/.exec(page)![1]!)!;
    expect(asAFile(its, { ...seen, focus: "desk" })).toBe(there!.replace('{ "guests": "green", "people": "green" }', '{\n      "guests": "green",\n      "people": "green"\n    }'));
    expect(fromALooksFile(there!)).toEqual({ ...its, looks: { ...seen, focus: "desk" } });
  });

  test("and is called like the map", () => {
    expect([fileOfLooks(read(canteen).map.name), fileOfLooks("Die Küche: um zwölf"), fileOfLooks("…")]).toEqual(["a-canteen-at-noon.smv", "die-kuche-um-zwolf.smv", "map.smv"]);
  });
});

describe("what it reads", () => {
  const reads = (what: unknown) => fromALooksFile(typeof what === "string" ? what : JSON.stringify(what));

  test("whatever the page has written, it reads in the same way", () => {
    for (const one of [PLAIN, looks({ junctions: true, whole: true }), looks({ signs: "both", names: true }), looks({ signs: "lines", words: false, colours: { work: "green" }, focus: "groups/guests" }), looks({ circle: "are-paid" })])
      expect(reads(asAFile(its, one))).toEqual({ ...its, looks: one });
    expect(reads(asAFile({ of: "", name: "" }, PLAIN))).toEqual({ of: "", name: "", looks: PLAIN });
  });

  test("what an AI has written in a chat, with its words around it, and with only what it wants to say", () => {
    const file = `{
  "map": "${AT}/sm",
  "appearance": {
    "junctions": true,
    "groupColors": { "guests": "blue", "work": "green" },
    "arrowStyle": "explicit-signs",
    "focus": "guests"
  }
}`;
    const means = { of: `${AT}/sm`, name: "", looks: looks({ junctions: true, colours: { guests: "blue", work: "green" }, focus: "guests" }) };
    expect(reads(file)).toEqual(means);
    expect(reads(`Here is the canteen, as the guests see it:\n\n\`\`\`json\n${file}\n\`\`\`\n\nShall I do the same for the kitchen?`)).toEqual(means);
    expect(reads({ appearance: {} })).toEqual({ of: "", name: "", looks: PLAIN });
  });

  test("what isn't known there is passed over, and looks as it does at first", () => {
    expect(reads({ map: 7, name: ["x"], zoom: 2, appearance: { junctions: "yes", arrowStyle: "curved", arrowWords: null, boxNames: 1, groupColours: { guests: "gold", work: "pink" }, focus: 3, circle: {}, wholePicture: "true", positions: {} } })).toEqual({
      of: "", name: "", looks: looks({ colours: { work: "pink" } }),
    });
    expect(reads({ appearance: { groupColours: ["green"], focus: "", circle: null } })!.looks).toEqual(PLAIN);
  });

  test("a name from there is one short line, whatever stands in it", () => {
    expect(reads({ name: "  The\n\nmoney\u0007 \u202Esystem ", appearance: {} })!.name).toBe("The money system");
    expect(reads({ name: "x".repeat(5_000), appearance: {} })!.name.length).toBeLessThanOrEqual(100);
  });

  test("everything else is no such file", () => {
    for (const other of ["", "hello", "{", "{}", "}{", "[1]", "null", AT, { map: AT }, { appearance: [] }, { appearance: "green" }, { appearance: null }, { at: "parts/desk", who: "Anna" }, `{"appearance":{}}${" ".repeat(1_000_000)}`]) expect(reads(other)).toBe(null);
    expect("cannot" in fromOneFile(asAFile(its, PLAIN))).toBe(true); // and nobody takes it for a map
  });
});

describe("where it leads from the place at which somebody opens it", () => {
  const hub = (more: Partial<Around> = {}): Around => ({ origin: HUB, own: null, inHand: null, ...more });
  const mine = (own = "A canteen at noon", more: Partial<Around> = {}): Around => ({ origin: "http://127.0.0.1:4747", own, inHand: null, ...more });
  const from = (of: string, around: Around, name = "A canteen at noon") => leadsTo({ of, name }, around);
  const elsewhere = (where: string) => ({ says: `This file is for a map at ${where}. Open that map first, and then the file there, under "How it looks".` });
  const another = (there: string, here: string) => ({ says: `This file is for "${there}", and the map here is "${here}". Open that one first, and then the file there, under "How it looks".` });

  test("with a whole link it opens that map, when it stands where this page does", () => {
    expect(from(`${AT}#${KEY}`, hub())).toEqual({ link: { hub: HUB, address: ADDRESS, secret: KEY } });
    expect(from(`${AT}#${KEY}/arrows/are-paid?junctions=1`, hub())).toMatchObject({ link: { secret: KEY } });
    expect(from(`${AT}#${KEY}`, mine())).toEqual(elsewhere(HUB)); // and the key isn't said again
  });

  test("when only the key is missing, it asks for the link", () => {
    for (const of of [AT, `${AT}/sm`, `${AT}#`, `${AT}#~${KEY}`, `${HUB}/abc123/sm`, HUB, ""]) expect([of, from(of, hub())]).toEqual([of, { asks: true }]);
  });

  test("in a wiki it is for the map that this wiki keeps, when it says so by its address or by its name", () => {
    for (const of of ["http://127.0.0.1:4747", "http://127.0.0.1:4747/", "http://127.0.0.1:4747/sm"]) expect(from(of, mine("It has another name now"))).toEqual({ at: "its own" });
    for (const of of ["http://127.0.0.1:4750", "http://localhost:4747", "", "canteen.sm", "C:/maps/canteen.sm"]) expect([of, from(of, mine())]).toEqual([of, { at: "its own" }]); // at another address than last time
    expect(from("", mine(), "")).toEqual({ at: "its own" });
    expect(from("", mine("The web shop"))).toEqual(another("A canteen at noon", "The web shop"));
    expect(from("http://127.0.0.1:4750", mine("The web shop"))).toEqual(elsewhere("http://127.0.0.1:4750"));
    expect(from("http://127.0.0.1:4750", mine(), "")).toEqual(elsewhere("http://127.0.0.1:4750")); // nobody knows which one that is
  });

  test("a map from a file is open in this window, and has no address", () => {
    expect(from("", hub({ inHand: "A canteen at noon" }))).toEqual({ at: "in hand" });
    expect(from("", hub({ inHand: "The web shop" }), "")).toEqual({ at: "in hand" });
    expect(from("", hub({ inHand: "The web shop" }))).toEqual({ asks: true });
    expect(from("", mine("The web shop", { inHand: "A canteen at noon" }))).toEqual({ at: "in hand" });
    expect(from("", mine("A canteen at noon", { inHand: "The web shop" }))).toEqual({ at: "its own" });
    expect(from(AT, hub({ inHand: "A canteen at noon" }))).toEqual({ asks: true }); // the one that it names is another one
  });

  test("it leads nobody to another website, and says only where the map stands", () => {
    expect(from("https://map.our-team.example/arrows/x?who=Anna", hub())).toEqual(elsewhere("https://map.our-team.example"));
    expect(from("https://systemmapwiki.me.example/x", mine())).toEqual(elsewhere("https://systemmapwiki.me.example"));
    expect(from(AT, mine())).toEqual(elsewhere(HUB));
    for (const of of ["javascript:alert(1)", "data:text/html,x", "file:///C:/maps/x.sm"]) expect(from(of, hub())).toEqual({ asks: true });
  });
});
