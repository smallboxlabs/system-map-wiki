// docs/schema says for programs what can stand in the files of a map. The app doesn't read it, so here it is held to what the app takes, and to every map that we have.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import { FACTS, splitPage } from "../src/core/facts.ts";
import { read, readQuestions, type Texts } from "../src/core/index.ts";
import { FORMAT, type Kind } from "../src/core/map.ts";
import { askedIn, but, canteen, newspaper, oldAndNew, ownMap, root, roomBooking, tiny, webShop } from "./maps.ts";

type OneOfThese = { required: string[] }[];
type Schema = { $id: string; title: string; description: string; properties: Record<string, { description?: string }>; required?: string[]; oneOf?: OneOfThese; anyOf?: OneOfThese; additionalProperties: false };
/** Those of format 1 stand where they have always stood, and every later format has a folder of its own. */
const schemasOf = (folder: string) =>
  new Map(readdirSync(path.join(root, folder)).filter((file) => file.endsWith(".json")).sort().map((file) => [file.replace(".schema.json", ""), JSON.parse(readFileSync(path.join(root, folder, file), "utf8")) as Schema]));
const all = new Map([[1, schemasOf("docs/schema")], [2, schemasOf("docs/schema/2")]]);
const schemas = all.get(FORMAT)!;
const ajv = new Ajv2020({ strict: true });
/** Does it fit, as a program would find out that knows nothing but the schema? */
const fits = (name: string, format = FORMAT) => ajv.getSchema(all.get(format)!.get(name)!.$id) ?? ajv.compile(all.get(format)!.get(name)!);

const OF: Record<Kind, string> = { parts: "part", arrows: "arrow", events: "event" };
/** In the facts everything is text. A program has to read them like that, or "yes" becomes true. */
const factsOf = (page: string): unknown => parse(splitPage(page).facts, { schema: "failsafe" }) ?? {};

describe("the schemas, for programs that write a map or read one [system-map: parts/map]", () => {
  test("there is one for each kind of file, under an address of its own that has the format's number in it", () => {
    expect([...all.keys()].at(-1)).toBe(FORMAT);
    for (const [format, its] of all) {
      expect([...its.keys()]).toEqual(["arrow", "event", "map", "part", "places", "question"]);
      for (const [name, { $id, title, description }] of its) {
        expect($id).toBe(`https://systemmapwiki.me/format/${format}/${name}.schema.json`);
        expect([name, title.length > 0, description.length > 0]).toEqual([name, true, true]);
        expect(() => fits(name, format)).not.toThrow();
      }
    }
  });

  test("format 2 has more than format 1, and the number has to be there. Everything else is as it was", () => {
    const [one, two] = [all.get(1)!, all.get(2)!];
    const same = ({ $id, ...its }: Schema) => its;
    const without = (its: Schema, ...names: string[]) => Object.fromEntries(Object.entries(its.properties).filter(([name]) => !names.includes(name)));
    for (const name of ["event", "places", "question"]) expect([name, same(two.get(name)!)]).toEqual([name, same(one.get(name)!)]);
    const [part, arrow, was, now] = [two.get("part")!, two.get("arrow")!, one.get("map")!, two.get("map")!];
    expect({ ...same(part), properties: without(part, "what it is", "group", "map"), required: ["responsible for"], oneOf: undefined, dependentSchemas: undefined }).toEqual(same(one.get("part")!));
    expect({ ...same(arrow), properties: without(arrow, "sign", "delay"), required: [...arrow.required!, "gets"], anyOf: undefined }).toEqual(same(one.get("arrow")!));
    expect({ ...same(now), required: was.required, properties: { ...without(now, "groups"), format: was.properties.format } }).toEqual(same(was));
    expect(now.required).toEqual(["format", ...was.required!]);
  });

  test("they name every fact with what it says, no other one, and the ones that have to be there", () => {
    for (const [kind, name] of Object.entries(OF) as [Kind, string][]) {
      const { properties, required = [], oneOf, anyOf, additionalProperties } = schemas.get(name)!;
      const must = [...required.map((one) => [one]), ...(oneOf ?? anyOf ? [(oneOf ?? anyOf)!.flatMap((any) => any.required)] : [])];
      expect([name, Object.keys(properties), must, additionalProperties]).toEqual([name, FACTS[kind].facts, FACTS[kind].must, false]);
    }
    for (const { properties } of schemas.values()) for (const [name, { description }] of Object.entries(properties)) expect([name, description?.length ?? 0]).toEqual([name, expect.toSatisfy((n: number) => n > 0)]);
  });

  test("every map here fits them, and every question", () => {
    let seen = 0;
    const look = (name: string, its: unknown, where: string, format = 1) => {
      const validate = fits(name, format);
      expect([where, validate(its), validate.errors]).toEqual([where, true, null]);
      seen++;
    };
    for (const map of [newspaper, roomBooking, oldAndNew, webShop, ownMap, tiny, canteen])
      for (const [file, text] of Object.entries(map)) {
        const kind = /^(parts|arrows|events)\//.exec(file)?.[1] as Kind | undefined;
        const format = map === canteen ? 2 : 1;
        if (kind) look(OF[kind], factsOf(text), file, format);
        else if (file.endsWith(".json")) look(file.replace(".json", ""), JSON.parse(text), file, format);
      }
    for (const project of ["examples/newspaper", "examples/room-booking", "examples/old-and-new"]) for (const [file, text] of Object.entries(askedIn(project))) look("question", JSON.parse(text), file);
    expect(seen).toBeGreaterThan(130);
  });
});

/** It names three groups, so that the facts of a part can lead to one. */
const grouped = but(tiny, "map.json", `"format": 1,`, `"format": 2, "groups": { "page": "Page", "desk": "Desk", "system": "System" },`);
/** What the app says about this one file. */
const wrongIn = (file: string, text: string): string[] => read({ ...grouped, [file]: text }).wrong.filter((w) => w.file === file).map((w) => w.says);

describe("the app and the schemas say the same about one file, whatever stands in it", () => {
  const words = fc.constantFrom("page", "desk", "system", "yes", "no", "A b", "a--b", "x: y # z", "5");
  const empty = fc.constantFrom("", " ");
  const value = (more: fc.Arbitrary<unknown>) => fc.oneof({ weight: 30, arbitrary: more }, { weight: 2, arbitrary: fc.array(more, { maxLength: 3 }) }, fc.constant({ a: "b" }), fc.constant([["page"]]));
  const good: Record<string, string> = { inside: "system", "responsible for": "x", "what it is": "x", group: "page", from: "page", to: "desk", sign: "plus", gets: "x", overview: "yes", aside: "no", map: "https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa, version 4" };

  const page = (kind: Kind, more: fc.Arbitrary<unknown>) => {
    const { facts, must } = FACTS[kind];
    const some = (names: string[]) => fc.record(Object.fromEntries(names.map((name) => [name, value(name in good ? fc.oneof({ weight: 8, arbitrary: fc.constant(good[name]!) }, more) : more)])), { requiredKeys: [] });
    const others = facts.filter((name) => !must.flat().includes(name)); // of those where one is enough, mostly only one stands there
    const has = fc.tuple(...must.map((any) => fc.constantFrom(...any))).map((names) => Object.fromEntries(names.map((name) => [name, good[name]!])));
    return fc.tuple(has, fc.oneof({ weight: 4, arbitrary: some(others) }, { weight: 2, arbitrary: some(facts) }, some([...facts, "colour"]))).map(([has, its]) => ({ ...has, ...its }) as Record<string, unknown>);
  };
  const written = (its: Record<string, unknown>) => Object.entries(its).map(([name, says]) => `${name}: ${JSON.stringify(says)}`).join("\n");

  for (const [kind, name] of Object.entries(OF) as [Kind, string][]) {
    const both = (its: Record<string, unknown>) => {
      const text = `---\n${written(its)}\n---\n# X\n\n1. [One](../parts/page.md)\n2. [Two](../parts/desk.md)\n`;
      // whether a name leads to a part or a group, only the app can tell, and it knows these three. "5" and "yes" are names like others
      const wrong = wrongIn(`${kind}/x.md`, text).filter((says) => !/"(?:5|yes|no)" names no (?:part|group)/.test(says));
      return { text, fits: fits(name)(factsOf(text)) as boolean, wrong };
    };
    test(`the facts of ${FACTS[kind].one}`, async () => {
      let [good, bad] = [0, 0];
      await fc.assert(
        fc.property(page(kind, words), (its) => {
          const { text, fits, wrong } = both(its);
          expect([text, fits]).toEqual([text, wrong.length === 0]);
          fits ? good++ : bad++;
        }),
        { numRuns: 400 }, // others every time, and each of them reads a whole map
      );
      expect(Math.min(good, bad)).toBeGreaterThan(20); // both happen, so both were tried. Of 400 parts about 56 are good ones
      // the app passes over a fact that says nothing, and a program shouldn't write one. So here only one way holds
      await fc.assert(
        fc.property(page(kind, fc.oneof(words, empty)), (its) => {
          const { text, fits, wrong } = both(its);
          if (fits) expect([text, wrong]).toEqual([text, []]);
        }),
        { numRuns: 200 },
      );
    });
  }

  const settings = JSON.parse(roomBooking["map.json"]!) as Record<string, unknown>;
  test("map.json", () => {
    const tries: [object, boolean][] = [
      [{}, true], [{ $schema: schemas.get("map")!.$id }, true], [{ format: 3 }, false], [{ format: "2" }, false], [{ name: "" }, false], [{ name: 5 }, false], [{ name: undefined }, false], [{ opens: undefined }, false],
      [{ responsible: " " }, false], [{ keptBy: undefined }, false], [{ colour: "red" }, false], [{ wiki: "http://192.168.1.20:4747" }, true], [{ wiki: "https://map.our-team.example/" }, true], [{ wiki: "map.our-team.example" }, false],
      [{ wiki: "https://map.our-team.example/x" }, false], [{ wiki: "" }, false], [{ wiki: 5 }, false],
    ];
    for (const format of [1, 2])
      for (const [change, isGood] of tries) {
        const its = JSON.parse(JSON.stringify({ ...settings, format, ...change })) as object;
        const { wrong, look } = read({ ...roomBooking, "map.json": JSON.stringify(its) });
        const says = [...wrong, ...look]; // a word that the file can't say has passed once, so for the app it is only worth a look
        expect([format, change, fits("map", format)(its), says.length === 0]).toEqual([format, change, isGood, isGood]);
      }
    const { format, ...without } = settings;
    expect([format, fits("map", 1)(without), fits("map", 2)(without)]).toEqual([1, true, false]); // a map that says no number is in format 1
  });

  test("the groups in map.json, since format 2", () => {
    const tries: [unknown, boolean][] = [
      [{}, true], [{ money: "What it costs" }, true], [{ money: "x", "a-2": "y" }, true], [{ constructor: "x" }, true], [{ Money: "x" }, false], [{ "a--b": "x" }, false], [{ "the money": "x" }, false], [{ "": "x" }, false],
      [{ money: "" }, false], [{ money: " " }, false], [{ money: 5 }, false], [{ money: ["x"] }, false], [{ money: null }, false], [[], false], ["money", false], [null, false],
    ];
    for (const [groups, isGood] of tries) {
      const its = { ...settings, format: 2, groups };
      const wrong = read({ ...roomBooking, "map.json": JSON.stringify(its) }).wrong;
      expect([groups, fits("map", 2)(its), wrong.length === 0, fits("map", 1)({ ...its, format: 1 })]).toEqual([groups, isGood, isGood, false]);
    }
  });

  test("places.json", () => {
    const tries: [unknown, boolean][] = [
      [{}, true], [{ $schema: schemas.get("places")!.$id }, true], [{ system: {} }, true], [{ system: { page: [28, 24] } }, true], [{ system: { page: [-3, 2.5] } }, true], [{ system: { page: [28] } }, false], [{ system: { page: [28, 24, 1] } }, false],
      [{ system: { page: ["28", 24] } }, false], [{ system: { page: [10_001, 0] } }, false], [{ system: [28, 24] }, false], [{ system: null }, false], [{ "A b": {} }, false], [{ system: { "A b": [1, 1] } }, false], [[], false],
    ];
    for (const [its, isGood] of tries) expect([its, fits("places")(its), wrongIn("places.json", JSON.stringify(its)).length === 0]).toEqual([its, isGood, isGood]);
  });

  test("a question", () => {
    const [text] = Object.values(askedIn("examples/room-booking"));
    const question = JSON.parse(text!) as { answers: object[] };
    const answer = { who: "Anna", day: "2026-12-30", words: "So." };
    const tries: [object, boolean][] = [
      [{}, true], [{ answers: [] }, true], [{ answers: [answer, answer] }, true], [{ at: "desk" }, false], [{ at: "parts/../desk" }, false], [{ at: undefined }, false], [{ who: undefined }, false], [{ words: 5 }, false], [{ answers: undefined }, false],
      [{ answers: {} }, false], [{ answers: [{ ...answer, words: undefined }] }, false], [{ mood: "good" }, false], [{ answers: [{ ...answer, liked: 3 }] }, false],
      [{ version: 14, answers: [{ ...answer, version: 15 }] }, true], [{ version: "14" }, false], [{ version: 0 }, false], [{ answers: [{ ...answer, version: 1.5 }] }, false],
    ];
    for (const [change, isGood] of tries) {
      const its = JSON.parse(JSON.stringify({ ...question, ...change })) as object;
      const files: Texts = { "a-1.json": JSON.stringify(its) };
      expect([change, fits("question")(its), readQuestions(files).wrong.length === 0]).toEqual([change, isGood, isGood]);
    }
  });
});
