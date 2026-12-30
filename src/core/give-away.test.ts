import { describe, expect, test } from "vitest";
import { and, askedIn, newspaper, ownMap, tiny } from "../../tests/maps.ts";
import { read, readQuestions, type Texts, whatItNames } from "./index.ts";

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
