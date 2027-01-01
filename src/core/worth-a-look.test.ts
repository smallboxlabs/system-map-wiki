import { describe, expect, test } from "vitest";
import { and, tiny } from "../../tests/maps.ts";
import { givenBack, notYetAsked, onThePictures, type Question, read, type Remark } from "./index.ts";

const asked = (at: string): Question => ({ id: "why-1", at, who: "Anna", day: "2026-12-30", words: "Why?", answers: [] });

describe("what is worth a look on a map [system-map: arrows/what-does-this-map-mean]", () => {
  test("an arrow that nobody can count on for anything, as long as nobody has asked there", () => {
    const map = { ...tiny, "arrows/a-room.md": tiny["arrows/a-room.md"]!.replace("## What the page can count on", "## By the way") };
    const { look } = read(map);
    expect(look.map((r) => r.file)).toEqual(["arrows/a-room.md"]);
    expect(notYetAsked(look, [])).toEqual(look);
    expect(notYetAsked(look, [asked("parts/desk")])).toEqual(look);
    expect(notYetAsked(look, [asked("arrows/a-room")])).toEqual([]);
    const other: Remark = { file: "arrows/a-room.md", line: 3, says: "Something else." };
    expect(notYetAsked([...look, other], [asked("arrows/a-room")])).toEqual([other]); // a question answers nothing else
  });

  test("what stands on something else in a picture, with the line on which its boxes are placed. Only the parts that open have one", () => {
    const places = `{\n  "other": {},\n  "system": { "desk": [4, 4] }\n}\n`;
    const { map } = read({ ...and(tiny, "parts/page.md", ""), "places.json": places });
    const seen: string[] = [];
    const wrongOn = ({ name }: { name: string }) => (seen.push(name), ["desk stands on page", `"yes" stands on the line of arrows/a-room`]);
    expect(onThePictures(map, places, wrongOn)).toEqual([
      { file: "places.json", line: 3, says: 'On the picture of "System", desk stands on page. Move a box a little, or take fewer words.' },
      { file: "places.json", line: 3, says: 'On the picture of "System", "yes" stands on the line of arrows/a-room. Move a box a little, or take fewer words.' },
    ]);
    expect(seen).toEqual(["system"]);
    const within = read(and(tiny, "parts/field.md", "---\ninside: page\nresponsible for: one date\n---\n# The field\n")).map;
    expect(onThePictures(within, undefined, ({ name }) => [name]).map(({ says }) => /, (\w+)\. Move/.exec(says)![1]).sort()).toEqual(["page", "system"]); // one can look inside the page now
    expect(onThePictures(map, undefined, () => ["x"])).toMatchObject([{ line: 1 }]); // nobody has placed anything
  });
});

describe("a map that somebody gives back to the AI that has written it", () => {
  const file = "---\nsystem map in one file: 1\n---\nall of it\n===== end\n";
  const wrong: Remark[] = [{ file: "system-map/arrows/x.md", line: 3, says: '"gets:" is missing.' }];
  const look: Remark[] = [{ file: "system-map/places.json", line: 2, says: "desk stands on page." }];

  test("says what doesn't fit, what nobody can read well, and how many questions wait, and all of the map stands behind it", () => {
    const text = givenBack({ file, wrong, look, waiting: 2 });
    for (const says of ["https://systemmapwiki.me/open", "https://systemmapwiki.me/make", '- system-map/arrows/x.md, line 3: "gets:" is missing.', "- system-map/places.json, line 2: desk stands on page.", "2 questions", "the whole file again"]) expect(text).toContain(says);
    expect(text.indexOf("arrows/x.md")).toBeLessThan(text.indexOf("places.json"));
    expect(text.endsWith(`\n\n${file}`)).toBe(true);
  });

  test("and nothing of that when there is nothing to say about it", () => {
    const text = givenBack({ file, wrong: [], look: [], waiting: 0 });
    expect(text).not.toMatch(/line \d|question|mend|picture/i);
    expect(text).toContain("the whole file again");
    expect(givenBack({ file, wrong: [], look: [], waiting: 1 })).toContain("1 question ");
  });

  test("a map with very many mistakes doesn't fill the chat with them", () => {
    const many = Array.from({ length: 300 }, (_, i): Remark => ({ file: "system-map/map.json", line: i + 1, says: "No." }));
    const text = givenBack({ file, wrong: many, look: many, waiting: 0 });
    expect(text.match(/, line \d+: No\./g)!.length).toBe(60);
    expect(text.match(/And 270 more\./g)!.length).toBe(2);
  });
});
