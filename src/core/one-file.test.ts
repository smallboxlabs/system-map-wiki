import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { askedIn, newspaper, oldAndNew, ownMap, roomBooking, tiny, withWindowsLineEnds } from "../../tests/maps.ts";
import { filledIn, fromOneFile, inOneFile, nameOfOneFile, read, readQuestions, type Texts } from "./index.ts";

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

  describe("what an AI has written nearly right is read all the same, when it can mean only one thing", () => {
    const asked = askedIn("examples/room-booking");
    const its = file(roomBooking, asked);
    const whole = { day: DAY, map: ended(roomBooking), questions: asked };

    test("the questions stand in a folder inside the map's", () => {
      const inside = its.replaceAll(" .system-map-wiki/", " system-map/.system-map-wiki/");
      expect(inside).toContain("===== system-map/.system-map-wiki/");
      expect(fromOneFile(inside)).toEqual(whole);
    });

    test("the map's folder has another name, or none", () => {
      for (const folder of ["our-rooms/", "maps/our rooms/", ""]) {
        expect([folder, fromOneFile(its.replaceAll(" system-map/", ` ${folder}`))]).toEqual([folder, whole]);
        expect([folder, fromOneFile(its.replaceAll(" system-map/", ` ${folder}`).replaceAll(" .system-map-wiki/", ` ${folder}.system-map-wiki/`))]).toEqual([folder, whole]);
      }
      for (const folder of ["../", "our/../rooms/", "C:\\", "/etc/"]) expect([folder, fromOneFile(its.replaceAll(" system-map/", ` ${folder}`))]).toEqual([folder, { cannot: expect.stringContaining("isn't a map in one file") }]);
    });

    test("nothing says how its files begin", () => {
      expect(fromOneFile(its.replace("files begin with: =====\n", ""))).toEqual(whole);
    });

    test("its first lines are missing, and it begins with the file that every map has", () => {
      const all = file({ "map.json": roomBooking["map.json"]!, ...roomBooking }, asked);
      const bare = all.slice(all.indexOf("===== system-map/map.json"));
      for (const text of [bare, bare.replaceAll("\n", "\r\n"), `\uFEFF${bare}`, bare.replace(/^={5}(?= )/gm, "======"), bare.replaceAll(" system-map/", " our-rooms/"), bare.replaceAll(" system-map/", " ")]) expect(fromOneFile(text.replaceAll("\r\n", "\n"))).toEqual({ ...whole, day: "" });
      const inABlock = `Here it is.\n\n\`\`\`text\n${bare.replace(/===== end\n$/, "")}\`\`\`\nShall I go on?\n`;
      expect(fromOneFile(inABlock)).toEqual({ ...whole, day: "", cutIn: expect.stringContaining(".system-map-wiki/") });
      expect(fromOneFile(`===== system-map/parts/porter.md\n# The porter\n${bare}`)).toEqual({ ...whole, day: "", map: { ...whole.map, "parts/porter.md": "# The porter\n" } }); // nothing in front of it gets lost
      for (const other of [all.slice(all.indexOf("===== system-map/arrows/")), `Look at map.json.\n${bare.replace("===== system-map/map.json", "= map.json")}`]) expect(fromOneFile(other)).toEqual({ cannot: expect.stringContaining("isn't a map in one file") });
    });

    test("there is an empty file in it that no map has. One in which something stands is still said", () => {
      const with_ = (name: string, text = "") => fromOneFile(its.replace("===== end", `===== ${name}\n${text}===== end`));
      for (const name of ["system-map/words.md.end", "system-map/arrows/can-they-have-this-room.md.note"]) {
        expect([name, with_(name), with_(name, "\n")]).toEqual([name, whole, whole]);
        expect(with_(name, "Here it ends.\n")).toEqual({ ...whole, map: { ...whole.map, [name.slice("system-map/".length)]: "Here it ends.\n" } });
      }
      expect(with_("system-map/parts/cleaner.md")).toEqual({ ...whole, map: { ...whole.map, "parts/cleaner.md": "" } }); // a page that says nothing is a mistake, and its box is there
    });

    test("the words of a fact lack their quotes", () => {
      const page = (facts: string, end = "\n") => ["---", facts, "---", "# The desk", "", "A note: it stands \"here\".", ""].join("\n").replaceAll("\n", end);
      const [bare, quoted] = ['inside: system\nresponsible for: the keys: nobody has said whose\nnote: "ready" can be wrong', 'inside: system\nresponsible for: "the keys: nobody has said whose"\nnote: "\\"ready\\" can be wrong"'];
      const comes = (text: string) => (fromOneFile(file({ ...tiny, "parts/desk.md": text })) as { map: Texts }).map["parts/desk.md"];
      for (const end of ["\n", "\r\n"]) expect(comes(page(bare, end))).toBe(page(quoted, end));
      expect(read({ ...tiny, "parts/desk.md": comes(page(bare))! }).map.parts.find((p) => p.name === "desk")).toMatchObject({ responsibleFor: "the keys: nobody has said whose", note: '"ready" can be wrong' });
      for (const same of [page(quoted), page("inside: system\ninside: system\nresponsible for: a: b"), page("no fact at all\n: x"), "# No facts\n", "---\nresponsible for: a: b\n"]) expect(comes(same)).toBe(same); // what it can't mend stays as it is, and is said
    });
  });

  test("a question lacks its empty list of answers, or the folder of the page that it is about", () => {
    const [said, moment] = [{ at: "parts/desk", who: "An AI", day: DAY, words: "Who pays?" }, { answers: [] }];
    const asked = { "a-1.json": said, "b-2.json": { ...said, at: "desk", ...moment }, "c-3.json": { ...said, at: "system-map/parts/desk.md", ...moment }, "d-4.json": { ...said, at: "nowhere", ...moment }, "e-5.json": { ...said, answers: "none" }, "f-6.json": { ...said, at: 7 } };
    const its = filledIn(fromOneFile(file(tiny, Object.fromEntries(Object.entries(asked).map(([name, q]) => [name, JSON.stringify(q)])))) as Parameters<typeof filledIn>[0], DAY);
    const { questions, wrong } = readQuestions(its.questions);
    expect(questions.map((q) => [q.id, q.at, q.answers])).toEqual([["a-1", "parts/desk", []], ["b-2", "parts/desk", []], ["c-3", "parts/desk", []]]);
    expect(wrong.map((w) => w.file)).toEqual(["d-4.json", "e-5.json", "f-6.json"]); // these could mean anything, so they are said
  });

  test("whoever doesn't know which day it is leaves it out. Then a question is of the day in front, and without that one all of it is of today", () => {
    const said = (day: object, answers: object[] = []) => `${JSON.stringify({ at: "parts/desk", who: "An AI", ...day, words: "Who pays?", answers })}\n`;
    const asked = { "a-1.json": said({}), "b-2.json": said({ day: "2026-12-24" }, [{ who: "Anna", day: "2026-12-25", words: "We do." }]), "c-3.json": said({ day: "today" }, [{ who: "Ben", words: "I do." }]), "d-4.json": "no question\n", "e-5.json": "[1]\n" };
    const dated = (text: string) => {
      const its = fromOneFile(text);
      if ("cannot" in its) throw new Error(its.cannot);
      return filledIn(its, "2027-01-02");
    };
    const daysIn = (questions: Texts) => readQuestions(questions).questions.map((q) => [q.id, q.day, ...q.answers.map((a) => a.day)]);

    const its = dated(file(tiny, asked));
    expect([its.day, its.map, daysIn(its.questions)]).toEqual([DAY, ended(tiny), [["b-2", "2026-12-24", "2026-12-25"], ["a-1", DAY], ["c-3", DAY, DAY]]]);
    for (const same of ["b-2.json", "d-4.json", "e-5.json"] as const) expect(its.questions[same]).toBe(asked[same]); // word by word, as it was written
    const without = dated(file(tiny, asked).replace(`day: ${DAY}\n`, ""));
    expect([without.day, daysIn(without.questions)]).toEqual(["2027-01-02", [["b-2", "2026-12-24", "2026-12-25"], ["a-1", "2027-01-02"], ["c-3", "2027-01-02", "2027-01-02"]]]);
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
