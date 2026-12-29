import { describe, expect, test } from "vitest";
import { and, askedIn, but, newspaper, oldAndNew, ownMap, roomBooking, tiny, webShop } from "../../tests/maps.ts";
import { sentence } from "./facts.ts";
import { inOneRow, level, type Pictures, picturesFrom, wayTo } from "./level.ts";
import { pageAt, type Texts } from "./map.ts";
import { paperOf } from "./paper.ts";
import { type Question, readQuestions } from "./questions.ts";
import { read } from "./read.ts";
import { dutyOf } from "./telling.ts";

const onPaper = (texts: Texts, pictures: string[], questions: Question[] = []) => paperOf(read(texts).map, questions, pictures);
const asked = (at: string, words = "And at night?", answers: string[] = [], id = "x-mxmzv340"): Question => ({ id, at, who: "Nora", day: "2026-12-03", words, answers: answers.map((a) => ({ who: "Ben", day: "2026-12-03", words: a })) });
const EVERYTHING = ["systems", "old-system", "old-program", "new-system", "pipeline", "check", "subsystem-2"];
const without = (...some: string[]) => EVERYTHING.filter((p) => !some.includes(p));

test("it is called like the innermost part that holds all of its pictures", () => {
  expect(onPaper(oldAndNew, EVERYTHING).title).toBe("Systems");
  expect(onPaper(oldAndNew, without("systems", "old-system", "old-program")).title).toBe("New system");
  expect(onPaper(oldAndNew, without("systems")).title).toBe("Systems"); // two systems, and that is where both are
  expect(onPaper(oldAndNew, ["pipeline", "subsystem-2"]).title).toBe("New system");
  expect(onPaper(oldAndNew, ["check"]).title).toBe("Check");
});

test("it says what is in it, and what stands around that, and nothing about the rest", () => {
  const names = ({ part, further }: Pictures): unknown[] => [part.name, ...(further.length ? [further.map(names)] : [])];
  expect(names(onPaper(oldAndNew, EVERYTHING).tree)).toEqual(["systems", [["old-system", [["old-program"]]], ["new-system", [["pipeline", [["check"]]], ["subsystem-2"]]]]]);
  expect(names(onPaper(oldAndNew, ["check"]).tree)).toEqual(["systems", [["new-system", [["pipeline", [["check"]]]]]]]);
});

test("it knows how many pictures the whole map has, wherever it begins", () => {
  expect(onPaper(oldAndNew, ["check"]).of).toBe(7);
  expect(onPaper(tiny, ["system"]).of).toBe(1);
});

describe("on which picture something is said in full", () => {
  test("a box where it stands, and one with a picture of its own there, when that is in it", () => {
    const all = onPaper(oldAndNew, EVERYTHING).where;
    expect(all.get("parts/storage")).toBe("new-system");
    expect(all.get("parts/pipeline")).toBe("pipeline");
    expect(onPaper(oldAndNew, without("pipeline")).where.get("parts/pipeline")).toBe("new-system");
    expect(onPaper(oldAndNew, ["pipeline"]).where.has("parts/storage")).toBe(false); // there it only stands around
    // what stands around the outermost picture stands in no other one
    expect(onPaper(newspaper, ["system"]).where.get("parts/readers")).toBe("system");
  });

  test("an arrow on the first one that shows it", () => {
    expect(onPaper(oldAndNew, EVERYTHING).where.get("arrows/get-this-ready")).toBe("new-system");
    expect(onPaper(oldAndNew, without("new-system")).where.get("arrows/get-this-ready")).toBe("pipeline");
    expect(onPaper(oldAndNew, ["check"]).where.get("arrows/get-this-ready")).toBe("check");
    expect(onPaper(oldAndNew, ["old-system"]).where.has("arrows/get-this-ready")).toBe(false);
  });

  test("a story on the one that it opens beside, and otherwise on the first one that it leads through", () => {
    const texts = but(oldAndNew, "events/the-pipeline-stands-still.md", "inside: new-system", "inside: pipeline");
    expect(onPaper(texts, EVERYTHING).where.get("events/the-pipeline-stands-still")).toBe("pipeline");
    expect(onPaper(texts, without("pipeline")).where.get("events/the-pipeline-stands-still")).toBe("new-system");
    expect(onPaper(texts, ["old-system"]).where.has("events/the-pipeline-stands-still")).toBe(false);
  });

  test("a question where its place is, and when that is in a box whose picture is left out, at that box", () => {
    const night = asked("parts/set-aside");
    const says = (pictures: string[]) => {
      const { sheets, where } = onPaper(oldAndNew, pictures, [night]);
      return sheets.filter((s) => s.part.name === where.get(night.id)).map((s) => [s.part.name, s.asked[0]!.said[0]!.by]);
    };
    expect(says(EVERYTHING)).toEqual([["pipeline", 'At the box "Set aside":']]);
    expect(says(["new-system", "subsystem-2"])).toEqual([["new-system", 'At the box "Set aside", inside Pipeline:']]);
    expect(says(["old-system"])).toEqual([]);
  });
});

test("what people have said stays what they typed, and nobody's name stands beside it [system-map: parts/browser]", () => {
  const said = (question: Question) => onPaper(tiny, ["system"], [question]).sheets[0]!.asked.map((a) => a.said);
  expect(said(asked("parts/desk", "Why?\n\n# System", ["One.", "Two."]))).toEqual([[{ by: 'At the box "Desk":', words: "Why?\n\n# System" }, { by: "Somebody has answered:", words: "One." }, { by: "And then:", words: "Two." }]]);
  expect(said(asked("parts/desk"))[0]!.at(-1)).toEqual({ by: "Nobody has answered yet.", words: "" });
});

test("a part that has forgotten to say what it is responsible for leaves nothing odd behind", () => {
  const { sheets } = onPaper(but(tiny, "parts/desk.md", "responsible for: yes or no\n", ""), ["system"]);
  expect(sentence(dutyOf(sheets[0]!.boxes.find((p) => p.name === "desk")!))).toBe("");
});

test("it says how to read it, to somebody who has never seen the wiki", () => {
  const how = onPaper(tiny, ["system"]).howToRead.join("\n");
  for (const words of ["An arrow begins at whoever asks", "is a promise", "It can't say whether the code does it", "Nothing of it is decided", '"click" is for whoever has it open', "stands only in the wiki"]) expect(how).toContain(words);
});

test("it says what the words mean that stand in it, and no others", () => {
  expect(onPaper(oldAndNew, ["pipeline"]).words.map((w) => w.word)).toEqual(["request", "result"]);
  expect(onPaper(and(tiny, "words.md", "# Words\n\n- **room**: where people meet.\n- **cellar**: nobody goes there.\n"), ["system"]).words).toEqual([{ word: "room", means: "where people meet." }]);
});

describe.each([["the wiki's own map", ownMap, "."], ["the newspaper", newspaper, "examples/newspaper"], ["the room booking", roomBooking, "examples/room-booking"], ["the old system and the new one", oldAndNew, "examples/old-and-new"], ["the web shop", webShop, ""]] as const)("%s", (_, texts, project) => {
  const { map } = read(texts);
  const questions = project.startsWith("examples/") ? readQuestions(askedIn(project)).questions : [];
  const all = inOneRow(picturesFrom(map, wayTo(map, map.opens)[0]!.name)).map((p) => p.name);

  test("everything that its pictures show is said once in full, on one of them that shows it [system-map: arrows/what-does-this-map-mean]", () => {
    const choices = [all, ...all.map((p) => [p]), ...all.map((p) => all.filter((x) => x !== p))].filter((c) => c.length);
    for (const pictures of choices) {
      const { sheets, where } = paperOf(map, questions, pictures);
      expect(sheets.map((s) => s.part.name)).toEqual(pictures);
      const shown = (name: string) => {
        const { boxes, arrows } = level(map, name);
        const outermost = wayTo(map, name).length === 1;
        return { whole: [`parts/${name}`, ...boxes.filter((b) => b.inside || outermost).map((b) => `parts/${b.part}`), ...arrows.map((a) => a.arrow)], under: boxes.flatMap((b) => b.pages) };
      };
      const wanted = new Set(pictures.flatMap((p) => shown(p).whole));
      expect([pictures, [...wanted].filter((page) => !where.has(page))]).toEqual([pictures, []]);
      for (const [page, on] of where) {
        expect(pictures).toContain(on);
        const its = sheets.find((s) => s.part.name === on)!;
        const says = page.includes("/") ? [its.part, ...its.boxes, ...its.aroundIt, ...its.arrows.map((a) => a.arrow), ...its.stories].map((p) => p.page) : its.asked.map((a) => a.question.id);
        expect([on, says.filter((p) => p === page)]).toEqual([on, [page]]);
      }
      const marked = questions.filter((q) => pageAt(map, q.at) && pictures.some((p) => [...shown(p).whole, ...shown(p).under].includes(q.at)));
      expect([pictures, marked.filter((q) => !where.has(q.id))]).toEqual([pictures, []]);
    }
  });
});
