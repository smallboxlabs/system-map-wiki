import { describe, expect, test } from "vitest";
import { and, askedIn, newspaper, oldAndNew, ownMap, roomBooking, tiny, withWindowsLineEnds } from "../../tests/maps.ts";
import { forOthers, read, readQuestions, readSent, type Texts, whatItNames, whatStays } from "./index.ts";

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
  const goes = (map: Texts, asked: Texts = {}) => forOthers({ map, questions: asked });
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
  test("is nothing that nobody would see: remarks among the facts, and what this app doesn't read", () => {
    const asked = { "why-1.json": JSON.stringify({ at: "parts/note", secret: "SECRET", who: "Carla", day: "2026-12-30", words: "Why?", answers: [{ who: "Anna", day: "2026-12-30", words: "So.", secret: "SECRET" }] }) };
    for (const map of [
      page("# SECRET\nresponsible for: x"), page("responsible for: x\n  # SECRET"), page("responsible for: x\ncode: [a, b] # SECRET"), page("responsible for: x\ncode:\n  - a\n  # SECRET\n  - b"), withWindowsLineEnds(page("# SECRET\nresponsible for: x")),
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
  test("what stands there as words stays, also when it looks like a remark", () => {
    for (const map of [page(`responsible for: "the board # 7"`), page("responsible for: |\n  # 7 is ours\n  and more"), page("responsible for: board#7"), and(tiny, "parts/desk.md", "\n# 7\n\n<!-- everybody sees this -->\n")])
      expect(goes(map).map).toMatchObject(Object.fromEntries(Object.entries(map).filter(([file]) => file.endsWith(".md"))));
  });
});

describe("what comes from somebody else", () => {
  test("has nothing in it that nobody can see, and turns no words round", () => {
    const map = and(tiny, "parts/desk.md", "\nThis is \u202Etxet\u202C, and \u2067more\u2069.\n");
    const { map: its, questions } = readSent({ map, questions: { "why-1.json": JSON.stringify({ at: "parts/desk", who: "An\u202Ena\n", day: "2026-12-30", words: "\u202Eyes\u0007", answers: [{ who: "Ben\u202E", day: "2026-12-30", words: "no\u2066" }] }) } });
    expect(JSON.stringify(its)).toContain("This is txet, and more.");
    expect(questions).toEqual([{ id: "why-1", at: "parts/desk", who: "Anna", day: "2026-12-30", words: "yes", answers: [{ who: "Ben", day: "2026-12-30", words: "no" }] }]);
  });
});
