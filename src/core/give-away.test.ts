import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { and, askedIn, newspaper, oldAndNew, ownMap, roomBooking, tiny, withWindowsLineEnds } from "../../tests/maps.ts";
import { forOthers, read, readQuestions, readSent, talkAt, type Texts, whatItNames, whatStays } from "./index.ts";

const names = (map: Texts, asked: Texts = {}) => whatItNames(read(map).map, readQuestions(asked).questions, [map, asked]);

describe("what a map gives away [system-map: arrows/what-does-this-map-mean]", () => {
  test("everybody who is named in it, each once: whoever knows something, whoever is responsible, and whoever has asked or answered", () => {
    const asked = { "why-1.json": JSON.stringify({ at: "parts/desk", who: "Carla", day: "2026-12-30", words: "Why?", answers: [{ who: "Anna", day: "2026-12-30", words: "So." }, { who: "Claude, for Dan", day: "2026-12-30", words: "And so." }] }) };
    expect(names(tiny, asked).people).toEqual(["the architect", "Claude", "Ben", "Anna", "Carla", "Claude, for Dan"]);
    expect(names(tiny).people).toEqual(["the architect", "Claude", "Ben", "Anna"]);
  });
  test("nobody is no name: that is what stands there when nobody has said who it is", () => {
    const map = { ...tiny, "map.json": tiny["map.json"]!.replace("the architect", "nobody has said who") };
    expect(names(map).people).toEqual(["Claude", "Ben", "Anna"]);
  });
  test("every address, wherever it stands: on the web, for a mail, or in numbers", () => {
    const map = and(and(tiny, "parts/desk.md", "\nSee [the board](https://board.our-team.example/x?y=1), <http://10.0.0.7:8080>, or write to anna@our-team.example.\n"), "words.md", "- **db**: it is 192.168.1.20.\n");
    const asked = { "why-1.json": JSON.stringify({ at: "parts/desk", who: "Carla", day: "2026-12-30", words: "Is it https://board.our-team.example/x?y=1?", answers: [] }) };
    expect(names(map, asked).addresses).toEqual(["https://board.our-team.example/x?y=1", "http://10.0.0.7:8080", "anna@our-team.example", "192.168.1.20"]);
  });
  test("a version, a day and a time aren't taken for an address", () => {
    expect(names(and(tiny, "parts/desk.md", "\nVersion 1.2.3, or 1.2.3.4.5, on 30.12.2026 at 12:30, with @team and a@b.\n")).addresses).toEqual([]);
  });
  test("where the code is", () => {
    expect(names(and(tiny, "parts/code.md", "---\ninside: system\nresponsible for: x\ncode: [src/a, ./src/b/, src/a]\n---\n# Code\n")).code).toEqual(["src/a", "src/b"]);
  });
  test("our own maps", () => {
    expect(names(ownMap).addresses).toContain("https://systemmapwiki.me");
    expect(names(newspaper, askedIn("examples/newspaper")).people.length).toBeGreaterThan(3);
  });
});

describe("what goes out of the house [system-map: arrows/what-does-this-map-mean]", () => {
  const goes = (map: Texts, asked: Texts = {}) => forOthers({ map, questions: asked }, { withAnswers: true });
  const page = (facts: string) => ({ ...tiny, "parts/note.md": `---\ninside: system\n${facts}\n---\n# Note\n` });

  test("is everything that the page shows: read again, it is the same map", () => {
    for (const [map, asked] of [[tiny, {}], [newspaper, askedIn("examples/newspaper")], [roomBooking, askedIn("examples/room-booking")], [oldAndNew, askedIn("examples/old-and-new")], [ownMap, {}], [withWindowsLineEnds(newspaper), {}]] as const) {
      const its = goes(map, asked);
      const { "instructions.md": _, ...seen } = map as Texts; // a page can link to them, and then only its words are left
      expect(read(its.map)).toEqual({ ...read(seen), map: { ...read(seen).map, wiki: "" } });
      expect(readQuestions(its.questions)).toEqual(readQuestions(asked));
      for (const [file, text] of Object.entries(its.map)) if (file.includes("/") || file === "words.md") expect([file, text]).toEqual([file, map[file]]); // the pages go word for word
      expect(goes(its.map, its.questions)).toEqual(its); // so whoever brings it back has what they have sent
    }
  });
  test("is nothing of what only the team should have: its instructions, and where its wiki is", () => {
    const map = { ...ownMap, "map.json": ownMap["map.json"]!.replace("{", `{ "wiki": "https://map.our-team.example",`) };
    const its = goes(map).map;
    expect(Object.keys(its)).not.toContain("instructions.md");
    expect(JSON.stringify(its)).not.toContain("our-team");
    expect(whatStays(read(map).map)).toEqual(["the instructions for whoever keeps the map", "the address of your wiki"]);
    expect(whatStays(read(tiny).map)).toEqual([]);
  });
  test("has the instructions when the map is there to try, also without what nobody would see in them [system-map: arrows/what-does-this-map-mean]", () => {
    const withThem = { withAnswers: true, withInstructions: true };
    const its = forOthers({ map: ownMap, questions: {} }, withThem).map;
    expect(its).toEqual({ ...goes(ownMap).map, "instructions.md": ownMap["instructions.md"] });
    expect(forOthers({ map: and(ownMap, "instructions.md", "\n[the list](https://keys.example 'SECRET')\n"), questions: {} }, withThem).map["instructions.md"]).not.toContain("SECRET");
    expect(whatStays(read(ownMap).map, { withInstructions: true })).toEqual([]);
    expect(forOthers({ map: tiny, questions: {} }, withThem)).toEqual(goes(tiny));
  });
  test("says nothing of how somebody knows a sentence, and leaves the rest as it was [system-map: arrows/what-does-this-map-mean]", () => {
    const rules = (one: string, two: string) => ["", "## Rules", "", "- One key for each room.", ...(one ? [one] : []), "  - Why: two get lost.", "- Open until six.", ...(two ? [two] : []), "", "And more.", ""].join("\n");
    const its = and(tiny, "parts/desk.md", rules("  - Known from: Dora, who has [the list](https://keys.example 'SECRET')\n    and `src/keys.ts`", "  - **Known from:** Dora\n\n    On 3 December 2026."));
    for (const map of [its, withWindowsLineEnds(its)]) {
      expect(goes(map).map["parts/desk.md"]!.replaceAll("\r\n", "\n")).toBe(and(tiny, "parts/desk.md", rules("", ""))["parts/desk.md"]);
      expect(whatStays(read(map).map)).toEqual(["how you know some of it"]);
      expect(names(goes(map).map)).toEqual(names(tiny));
    }
    expect(goes(and(tiny, "words.md", "- **key**: opens a room.\n  - Known from: Dora\n")).map["words.md"]).not.toContain("Dora");
  });
  test("is what somebody wants to know, and not who has asked or what people have said to it, unless that is wished [system-map: arrows/what-does-this-map-mean, parts/commands]", () => {
    const one = (who: string, words: string) => ({ who, day: "2026-12-30", words });
    const asked = { "why-1.json": JSON.stringify({ at: "parts/desk", ...one("Carla", "Why?"), answers: [one("Dan", "Because Erik forgot it."), one("Claude, for Dan", "It waits on a branch.")] }), "so-2.json": JSON.stringify({ at: "parts/desk", ...one("Erik", "So?"), answers: [] }) };
    const { map, questions } = forOthers({ map: tiny, questions: asked }, { withAnswers: false });
    const left = one("Somebody", "What this answer says was left out when the map was sent.");
    expect(readQuestions(questions)).toEqual({ wrong: [], questions: [{ id: "why-1", at: "parts/desk", ...one("Somebody", "Why?"), answers: [left, left] }, { id: "so-2", at: "parts/desk", ...one("Somebody", "So?"), answers: [] }] });
    expect(JSON.stringify([map, questions])).not.toMatch(/Carla|Dan|Erik|branch/);
    expect(names(map, questions).people).toEqual(names(tiny).people); // "Somebody" is no name
    const { questions: all } = readQuestions(asked);
    expect([talkAt(all), talkAt(all.slice(1)), talkAt([])]).toEqual([["who has asked", "what people have answered"], ["who has asked"], []]);
  });
  test("can be what people have asked and answered, word for word, and never who it was [system-map: parts/browser]", () => {
    const { map, questions } = forOthers({ map: newspaper, questions: askedIn("examples/newspaper") }, { withAnswers: true, withNames: false });
    const [all, its] = [askedIn("examples/newspaper"), questions].map((of) => readQuestions(of).questions);
    const words = (of: typeof all) => of!.map((q) => [q.id, q.at, q.day, q.words, q.answers.map((a) => [a.day, a.words])]);
    expect(words(its)).toEqual(words(all));
    expect(its!.flatMap((q) => [q.who, ...q.answers.map((a) => a.who)]).filter((who) => who !== "Somebody")).toEqual([]);
    expect(names(map, questions).people).toEqual(names(newspaper).people);
  });
  test("is nothing that nobody would see: remarks among the facts, and what this app doesn't read", () => {
    const asked = { "why-1.json": JSON.stringify({ at: "parts/note", secret: "SECRET", who: "Carla", day: "2026-12-30", words: "Why?", answers: [{ who: "Anna", day: "2026-12-30", words: "So.", secret: "SECRET" }] }) };
    for (const map of [
      page("# SECRET\nresponsible for: x"), page("responsible for: x\n  # SECRET"), page("responsible for: x\ncode: [a, b] # SECRET"), page("responsible for: x\ncode:\n  - a\n  # SECRET\n  - b"), withWindowsLineEnds(page("# SECRET\nresponsible for: x")),
      page("[draft]: SECRET\nresponsible for: x\ncode: [a, b]"), page("? { a: SECRET }\n: SECRET\nresponsible for: 'x: y'"), page("responsible for: &SECRET x\ncode: [&SECRET a, b]\nnote:"), page("responsible for: !SECRET x"),
      { ...tiny, "map.json": tiny["map.json"]!.replace("{", `{ "secret": "SECRET",`) }, { ...tiny, "map.json": tiny["map.json"]!.replace("{", `{ "name": "SECRET",`) }, // JSON takes the last one of two
      { ...tiny, "places.json": `{ "system": { "SECRET": [1, 2] }, "system": { "desk": [3, 4] } }` }, { ...tiny, "parts/.notes.md": "SECRET", "SECRET.txt": "SECRET" },
    ]) {
      expect(JSON.stringify([map, asked])).toContain("SECRET");
      const its = goes(map, asked);
      expect(JSON.stringify(its)).not.toContain("SECRET");
      expect(read(its.map).map).toEqual(read(map).map);
      expect(readQuestions(its.questions).questions).toMatchObject([{ at: "parts/note", who: "Carla", words: "Why?", answers: [{ who: "Anna", words: "So." }] }]);
    }
  });
  const words = (body: string) => ({ ...page("responsible for: x"), "parts/note.md": `---\ninside: system\nresponsible for: x\n---\n# Note\n\n${body}\n` });
  test.each([
    ["the title of a link", 'See [the desk](desk.md "SECRET"), and [the board](https://board.example/x "SECRET").'],
    ["what a link to a page has behind it", "See [the desk](desk.md#SECRET)."],
    ["where a link leads that the wiki doesn't follow", "See [the *notes*](../../notes/SECRET.md), and [write](mailto:SECRET@our-team.example)."],
    ["a link that is written once and used by its name", 'See [the board][SECRET], [SECRET 2][] and [the desk][d].\n\n[SECRET]: https://board.example/x "SECRET"\n[SECRET 2]: desk.md\n[d]: desk.md\n'.replace("[SECRET 2][]", "[it][SECRET 2]")],
    ["one that nobody uses", "Words.\n\n[old]: https://intranet.example/SECRET\n\nMore words."],
    ["a remark that is written as such a link", "- one\n\n[//]: # (SECRET)\n\n- two"],
    ["the address of a picture, and its title", '![A *small* [picture]](https://intranet.example/SECRET.png "SECRET") and [![one](SECRET.png)](desk.md) and ![two][p]\n\n[p]: https://intranet.example/SECRET.png'],
    ["the language of a piece of code", "```js SECRET\nx\n```\n\n- ~~~SECRET\n  y\n  ~~~"],
  ])("and that is also %s", (_, body) => {
    for (const map of [words(body), withWindowsLineEnds(words(body)), words(`> ${body.replaceAll("\n", "\n> ")}`)]) {
      expect(read(map).wrong).toEqual([]);
      expect(JSON.stringify(map)).toContain("SECRET");
      const its = goes(map).map;
      expect(JSON.stringify(its)).not.toContain("SECRET");
      expect(read(its).map).toEqual(read(map).map);
    }
  });
  test("and in words.md it is everything beside its words, and where a link in there leads", () => {
    const shown = "- **Desk**: where [people](SECRET.md) sit.\n  Also at night.\n  - and here\n";
    for (const text of [`# Words\n\nSECRET ends in May.\n\n${shown}`, `${shown}- SECRET wants to leave\n- **Board**: ours\n`, `## SECRET\n\n> SECRET\n\n| SECRET |\n|---|\n| x |\n\n${shown}`, `---\nnote: SECRET\n---\n\n${shown}`, `# SECRET\n\n${shown}`]) {
      const map = { ...tiny, "words.md": text };
      const its = goes(map).map;
      expect(its["words.md"]).not.toContain("SECRET");
      expect(its["words.md"]).toContain("sit.\n  Also at night.\n  - and here");
      expect(read(its).map).toEqual(read(map).map);
    }
  });
  test("a mark that turns words round hides nothing: not in front of the facts, and not in them", () => {
    const text = page("# SECRET\nresponsible for: x")["parts/note.md"]!;
    for (const now of [`\u202A${text}`, text.replace("---", "-\u202A--"), `\uFEFF${text}`]) {
      const map = { ...tiny, "parts/note.md": now };
      expect(read(map).wrong).toEqual([]);
      expect(goes(map).map["parts/note.md"]).toBe("---\ninside: system\nresponsible for: x\n---\n# Note\n".replace("system\n", "system\n\n"));
    }
  });
  test("letters that nobody can see stay here: in the questions, in the names, and in the words", () => {
    const SECRET = [..."SECRET"].map((l) => String.fromCodePoint(0xe0000 + l.codePointAt(0)!)).join("");
    const map = { ...tiny, "map.json": tiny["map.json"]!.replace("Tiny", `Tiny${SECRET}`), "words.md": `- **Desk**: ours${SECRET}\n`, "parts/note.md": `---\ninside: system\nresponsible for: x${SECRET}\n---\n# Note\n\nMore.${SECRET}\n` };
    const asked = { "why-1.json": JSON.stringify({ at: "parts/note", who: `Carla${SECRET}`, day: "2026-12-30", words: `Why?${SECRET}`, answers: [{ who: "Anna", day: "2026-12-30", words: `So.${SECRET}` }] }) };
    const its = JSON.stringify(goes(map, asked));
    expect(its).not.toMatch(/[\u{E0000}-\u{E007F}]|udb40/iu);
    for (const word of ["Tiny", "ours", "More.", "Carla", "Why?", "So."]) expect(its).toContain(word);
  });
  test("whatever somebody writes: it is read the same way afterwards, and what no page shows has gone", async () => {
    const pieces = ["\u{E0053}\u{E0045}", "\u{1F3F4}", "&#xE0053;", "[a", "[a]", "](desk.md", "](../../SECRET.md", "](mailto:SECRET", "](https://a.example/", ' "SECRET"', ")", "[b][c]", "[c]", "\n\n[c]: desk.md\n", "\n\n[c]: ../../SECRET\n", "\n\n[//]: # (SECRET)\n", "![", "!", "*", "_", "`", "```SECRET\n", "\n```\n", "\n", "\n\n", "\n- ", "\n1. ", "\n> ", "    ", "| a | b |\n|---|---|\n", "|", "\\", "&amp;", "<b>", "<https://b.example>", " www.c.example ", "[^d]", "\n\n[^d]: ", "word", " ", "~~", "# ", "\n## "];
    await fc.assert(
      fc.property(fc.array(fc.constantFrom(...pieces), { maxLength: 14 }), (its) => {
        const { "map.json": settings, "parts/system.md": system, "parts/desk.md": desk } = tiny;
        const map = { "map.json": settings!, "parts/system.md": system!, "parts/desk.md": desk!, "parts/note.md": words(its.join(""))["parts/note.md"]! };
        const there = goes(map).map;
        const seen = (texts: Texts) => {
          const { map: of, wrong } = read(texts);
          const asShown = function (this: { is?: string }, name: string, value: unknown) {
            if (name === "line") return 0; // it can stand in another line of the file
            return name === "text" && this.is === "text" ? (value as string).replace(/\s+/g, " ") : value; // a browser shows a line break as a space
          };
          return { of: JSON.stringify(of, asShown), isWrong: wrong.length > 0 };
        };
        const before = seen(map);
        expect(seen(there).of).toBe(before.of);
        expect(there["parts/note.md"]).not.toMatch(/[\u{E0000}-\u{E007F}]/u);
        if (!before.isWrong && !before.of.includes("SECRET")) expect(there["parts/note.md"]).not.toContain("SECRET");
      }),
      { numRuns: Number(process.env.RUNS ?? 400) },
    );
  });
  test("what stands there as words stays, also when it looks like a remark", () => {
    for (const map of [page(`responsible for: "the board # 7"`), page("responsible for: |\n  # 7 is ours\n  and more"), page("responsible for: board#7"), and(tiny, "parts/desk.md", "\n# 7\n\n<!-- everybody sees this -->\n")])
      expect(goes(map).map).toMatchObject(Object.fromEntries(Object.entries(map).filter(([file]) => file.endsWith(".md"))));
  });
});

describe("what comes from somebody else", () => {
  test("is shown as far as it can be read, and what can't be read is named: a newer version can have made it, or another program [system-map: arrows/open-this-link]", () => {
    const newer = { ...and(tiny, "arrows/a-room.md", ""), "map.json": tiny["map.json"]!.replace(`"format": 1`, `"format": 3`), "arrows/hidden\u202E.md": "x", "arrows/a-room.md": tiny["arrows/a-room.md"]!.replace("gets:", "price: 10 a month\ngets:"), "views/at-night.md": "# At night\n" };
    const { map, questions, wrong } = readSent({ map: newer, questions: { "why-1.json": "{}" } });
    expect([map.isNewer, map.arrows.length, questions]).toEqual([true, 1, []]);
    expect(wrong.map((w) => `${w.file}: ${w.says}`)).toEqual([
      expect.stringMatching(/^system-map\/arrows\/a-room\.md: "price:" is no fact of an arrow/), expect.stringMatching(/^system-map\/arrows\/hidden\.md: This is no page of a map/),
      expect.stringMatching(/^system-map\/map\.json: This map is written in format 3/), expect.stringMatching(/^system-map\/views\/at-night\.md: This is no page of a map/), ".system-map-wiki/why-1.json: This question can't be read. Correct the file, or take it away.",
    ]);
    expect(readSent({ map: tiny, questions: {} }).wrong).toEqual([]);
  });
  test("has nothing in it that nobody can see, and turns no words round", () => {
    const map = and(tiny, "parts/desk.md", "\nThis is \u202Etxet\u202C, and \u2067more\u2069.\n");
    const { map: its, questions } = readSent({ map, questions: { "why-1.json": JSON.stringify({ at: "parts/desk", who: "An\u202Ena\n", day: "2026-12-30", words: "\u202Eyes\u0007", answers: [{ who: "Ben\u202E", day: "2026-12-30", words: "no\u2066" }] }) } });
    expect(JSON.stringify(its)).toContain("This is txet, and more.");
    expect(questions).toEqual([{ id: "why-1", at: "parts/desk", who: "Anna", day: "2026-12-30", words: "yes", answers: [{ who: "Ben", day: "2026-12-30", words: "no" }] }]);
  });
});
