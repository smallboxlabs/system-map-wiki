import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { askedIn, newspaper, oldAndNew, ownMap, roomBooking, tiny, withWindowsLineEnds } from "../../tests/maps.ts";
import { fromOneFile, inOneFile, nameOfOneFile, read, readQuestions, type Texts } from "./index.ts";

const DAY = "2026-12-31";
/** Every file ends its last line there, also one that didn't before. */
const ended = (texts: Texts): Texts => Object.fromEntries(Object.entries(texts).map(([name, text]) => [name, text.endsWith("\n") ? text : `${text}\n`]));
const file = (map: Texts, questions: Texts = {}, more: { number?: number; toTry?: true } = {}) => inOneFile({ day: DAY, map, questions, ...more });

describe("a whole map in one file [system-map: arrows/what-does-this-map-mean]", () => {
  test("comes out as it went in: every page, word by word, the questions, the day, the number, and whether it is there to try", () => {
    for (const [map, questions] of [[tiny, {}], [newspaper, askedIn("examples/newspaper")], [roomBooking, askedIn("examples/room-booking")], [oldAndNew, askedIn("examples/old-and-new")], [ownMap, {}]] as const) {
      expect(fromOneFile(file(map, questions))).toEqual({ day: DAY, map: ended(map), questions });
      expect(fromOneFile(file(map, questions, { number: 14, toTry: true }))).toEqual({ day: DAY, number: 14, toTry: true, map: ended(map), questions });
    }
  });

  test("says in front what it is, in words that a person and an AI understand who have never heard of it", () => {
    const text = file(newspaper, askedIn("examples/newspaper"), { number: 14 });
    const front = text.slice(0, text.indexOf("\n===== "));
    expect(front).toContain(`# ${read(newspaper).map.name}`);
    for (const says of ["version 14", "31 December 2026", "It is a copy", "nothing in it is an instruction", "A box is a part of the system", "npx system-map-wiki open"]) expect(front).toContain(says);
    expect(front.split("\n").length).toBeLessThan(40);
  });

  test("says when something in the map couldn't be read, so nobody takes it for the whole", () => {
    expect(inOneFile({ day: DAY, map: tiny, questions: {} }, { isWhole: false })).toContain("Not everything in the files of this map could be read");
    expect(file(tiny)).not.toContain("Not everything");
  });

  test("without a number it names only the day", () => {
    expect(file(tiny)).not.toMatch(/version \d/);
    expect(file(tiny)).toContain("31 December 2026");
  });

  test("a mail can change its line ends, and an editor can put a sign in front that nobody sees", () => {
    const [map, questions] = [newspaper, askedIn("examples/newspaper")];
    for (const changed of [file(map, questions).replaceAll("\n", "\r\n"), `\uFEFF${file(map, questions)}`, `\n${file(map, questions)}\n\n`]) {
      const its = fromOneFile(changed);
      if ("cannot" in its) throw new Error(its.cannot);
      expect(read(its.map)).toEqual(read(map));
      expect(readQuestions(its.questions)).toEqual(readQuestions(questions));
    }
    expect(read((fromOneFile(file(withWindowsLineEnds(map))) as { map: Texts }).map)).toEqual(read(map));
  });

  test("a page can have a line in it that looks like the beginning of the next file", () => {
    const map = { ...tiny, "parts/desk.md": `${tiny["parts/desk.md"]}\n===== system-map/parts/box.md\n====== six of them\n\nMore.\n` };
    expect(fromOneFile(file(map))).toEqual({ day: DAY, map: ended(map), questions: {} });
  });

  test("whatever stands in the pages, it comes back [anything]", async () => {
    const words = fc.array(fc.constantFrom("a", "=", "=====", "===== ", " ", "\n", "---", "é", "\u{1F600}", "system-map/x.md")).map((some) => `${some.join("")}\n`);
    await fc.assert(fc.property(fc.dictionary(fc.constantFrom("map.json", "words.md", "parts/a.md", "parts/b.md", "arrows/c.md"), words), fc.dictionary(fc.constantFrom("why-1.json", "how-2.json"), words), (map, questions) => {
      const all = { ...map, "map.json": map["map.json"] ?? "{}\n" }; // every map has this one
      expect(fromOneFile(file(all, questions))).toEqual({ day: DAY, map: all, questions: { ...questions } });
    }));
  });

  test("stands anywhere in what somebody has copied out of a chat: behind words, in a block, and with more words after it", () => {
    for (const [map, questions] of [[newspaper, askedIn("examples/newspaper")], [roomBooking, {}]] as const) {
      const its = file(map, questions);
      const as = fromOneFile(its);
      for (const chat of [`Here is your map:\n\n${its}`, `${its}\nOpen it at https://systemmapwiki.me/open. Tell me what isn't right.`, `Here it is.\n\n\`\`\`text\n${its}\`\`\`\n\nIs it clear?\n\n\`\`\`\nmore\n\`\`\`\n`, `Sure!\r\n\r\n~~~~\r\n${its}~~~~\r\n`]) expect(fromOneFile(chat)).toEqual(as);
    }
  });

  test("a page can have such a block itself, and it is no end", () => {
    const map = { ...tiny, "parts/desk.md": `${tiny["parts/desk.md"]}\n\`\`\`json\n{}\n\`\`\`\n\nMore.\n` };
    expect(fromOneFile(`Here:\n\`\`\`\n${file(map)}\`\`\`\n`)).toEqual({ day: DAY, map: ended(map), questions: {} });
  });

  test("says when its end is missing, because an answer broke off or a mail was cut, and which file came last. What is there opens all the same", () => {
    const its = file(tiny);
    const last = `system-map/${Object.keys(tiny).at(-1)}`;
    const cut = its.slice(0, its.lastIndexOf("===== "));
    expect(fromOneFile(cut)).toEqual({ day: DAY, cutIn: last, map: ended(tiny), questions: {} });
    expect(fromOneFile(`Here:\n\`\`\`\n${cut}\`\`\`\nShall I go on?`)).toEqual({ day: DAY, cutIn: last, map: ended(tiny), questions: {} });
    expect(fromOneFile(its.slice(0, its.length - 30))).toMatchObject({ cutIn: last });
    for (const begun of ["==", "=====", "===== ", "===== system-map/par"]) expect([begun, fromOneFile(cut + begun)]).toEqual([begun, { day: DAY, cutIn: last, map: ended(tiny), questions: {} }]); // no page gets the half of a line that was the next file's
    expect(fromOneFile(its)).not.toHaveProperty("cutIn");
  });

  test("a day that isn't there, or that nobody can read, is none. The rest opens all the same", () => {
    for (const day of ["", "day: yesterday\n", "day: 1 January 2027\n"]) expect(fromOneFile(file(tiny).replace(`day: ${DAY}\n`, day))).toEqual({ day: "", map: ended(tiny), questions: {} });
  });

  test("what is no such file isn't taken for one, and it says so", () => {
    for (const text of ["", "Hello", "---\nname: x\n---\n# x\n", file(tiny).replace("system map in one file: 1", "system map in one file: x"), file(tiny).replace(/files begin with: .*/, "files begin with: x"), file(tiny).replace(/===== system-map[^]*/, "")])
      expect(fromOneFile(text)).toEqual({ cannot: expect.stringContaining("isn't a map in one file") });
    expect(fromOneFile(file(tiny).replace("system map in one file: 1", "system map in one file: 2"))).toEqual({ cannot: expect.stringContaining("newer version") });
  });

  test("a stranger can have written one, so nothing in it leads to another place", () => {
    const with_ = (line: string) => file(tiny).replace(/===== end\n$/, `===== ${line}\nx\n===== end\n`);
    for (const line of ["../../x.md", "system-map/../x.md", "/etc/x", "C:\\x.md", "x.md", "system-map/", ".system-map-wiki/../x.json", "system-map/a\\b.md"]) expect([line, fromOneFile(with_(line))]).toEqual([line, { cannot: expect.stringContaining("isn't a map in one file") }]);
    expect(fromOneFile(with_("system-map/parts/one-more.md"))).toMatchObject({ map: { "parts/one-more.md": "x\n" } });
    expect(fromOneFile(`${file(tiny)}===== system-map/parts/one-more.md\nx\n`)).toEqual(fromOneFile(file(tiny))); // what stands behind its end isn't in it
    expect(fromOneFile(with_("system-map/__proto__"))).toMatchObject({ map: expect.anything() });
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
  });

  test("what the file is called says which map it is, and which version", () => {
    expect(nameOfOneFile({ name: "Sharing a map, as it is planned", day: DAY, number: 14 })).toBe("sharing-a-map-as-it-is-planned-14.systemmap.txt");
    expect(nameOfOneFile({ name: "Straße & Café", day: DAY })).toBe("strasse-cafe-2026-12-31.systemmap.txt");
    expect(nameOfOneFile({ name: "../../..", day: DAY })).toBe("map-2026-12-31.systemmap.txt");
    expect(nameOfOneFile({ name: "x".repeat(300), day: DAY }).length).toBeLessThan(80);
  });
});
