// What people ask and answer. It is text, it stays what they typed, and it never touches the map.

import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { but, ownMap, roomBooking, tiny } from "../../tests/maps.ts";
import type { Texts } from "./map.ts";
import { answer, ask, clean, fileOf, inShort, nameIn, newsSince, type Question, questionsAt, readQuestions, textOf, whoKnows, whoWrites } from "./questions.ts";
import { read } from "./read.ts";

const RUNS = Number(process.env.RUNS ?? 150);
const { map } = read(tiny);
const { map: rooms } = read(roomBooking);
const said = { at: "arrows/a-room", who: "customer care", day: "2026-12-27", words: "Nobody comes at ten. Is the room still theirs?", moment: "7f3a" };

/** It has worked, or the test ends here. */
function made(q: Question | { cannot: string }): Question {
  if ("cannot" in q) throw new Error(q.cannot);
  return q;
}
const cannot = (q: Question | { cannot: string }) => ("cannot" in q ? q.cannot : "");
const asked = (more: Partial<Question> = {}): Question => ({ ...made(ask(map, {}, said)), ...more });
const files = (...questions: Question[]): Texts => Object.fromEntries(questions.map((q) => [fileOf(q), textOf(q)]));

/** Text that people type, and text that tries to be something else. */
const typed = fc.array(
  fc.oneof(
    { weight: 3, arbitrary: fc.string({ unit: "grapheme", maxLength: 20 }) },
    { weight: 1, arbitrary: fc.string({ unit: "binary", maxLength: 12 }) },
    { weight: 4, arbitrary: fc.constantFrom(
      "\n", "\n\n", "\r\n", " ", "    ", "\t", "# Heading", "## Rules", "---", "- one", "[a](javascript:alert(1))", "<script>alert(1)</script>", `{ "id": "x" }`, `"`, "\\", "../../x", "con", "nul", "?", "What now?",
      "\u202E", "\u0000", "\u001b[2J", "\uFFFD", "\uD800", "\u2028", "\uFEFF", "\u00A0", "记事", "Größe", "🙂", "e.g. this", "...", "__proto__", "constructor"),
    },
  ),
  { maxLength: 8 },
).map((parts) => parts.join(""));

describe("the team's login says who has come in [system-map: parts/server, arrows/what-has-been-asked]", () => {
  const kept = { ...map, keptBy: "Claude" };

  test("that is the name that stands there, whatever somebody has typed", () => {
    for (const typed of ["", "Ben", "anna", "the architect", "Ben, for Anna", "for Claude", "Claudette", "Claude2"]) expect([typed, whoWrites(kept, "Anna", typed)]).toEqual([typed, "Anna"]);
  });

  test("whoever keeps the map never looks as if somebody else had written it, and it says for whom", () => {
    for (const typed of ["Claude", " claude ", "Claude Code", "Claude, for Anna", "Claude, for Ben", "Claude (for Ben)"]) expect([typed, whoWrites(kept, "Anna", typed)]).toEqual([typed, "Claude, for Anna"]);
    expect(whoWrites({ ...map, keptBy: "the office (maps)" }, "Anna", "The Office (maps)")).toBe("the office (maps), for Anna");
    expect(whoWrites({ ...map, keptBy: "the office (maps)" }, "Anna", "Claude")).toBe("Anna");
  });

  test("several can keep it, and each of them writes under its own name", () => {
    const names = { "Claude and Codex": ["Claude", "codex", "Codex (for Ben)", "Claude and Codex"], "Claude, Codex, the office": ["Claude", "Codex, for Ben", "The office"] };
    const stands = (keptBy: string) => names[keptBy as keyof typeof names].map((typed) => whoWrites({ ...map, keptBy }, "Anna", typed));
    expect(stands("Claude and Codex")).toEqual(["Claude, for Anna", "Codex, for Anna", "Codex, for Anna", "Claude and Codex, for Anna"]);
    expect(stands("Claude, Codex, the office")).toEqual(["Claude, for Anna", "Codex, for Anna", "the office, for Anna"]);
    expect(whoWrites({ ...map, keptBy: "Claude,, @office" }, "Anna", "@office")).toBe("@office, for Anna"); // and nothing between two commas is nobody
    for (const keptBy of ["Claude and Codex", "Claude, Codex,", "Claude,, and ", "Sand and Land"]) for (const typed of ["", "and", ",", "Ben", "Ben, for Claude", "Codexa", "Cl", "S", "L"]) expect([keptBy, typed, whoWrites({ ...map, keptBy }, "Anna", typed)]).toEqual([keptBy, typed, "Anna"]);
  });

  test("a name is one line, without anything that nobody can see", () => {
    expect(nameIn("  Anna \u202E of\n the\tdesk\u0000 ")).toBe("Anna of the desk");
    for (const nothing of ["", "  ", "\n", "\u202E\u0007"]) expect(nameIn(nothing)).toBe("");
  });
});

describe("somebody asks [system-map: arrows/here-is-my-question, arrows/what-does-this-map-mean]", () => {
  test("it stands at that page, with the name, the day and the words, and nobody has answered yet", () => {
    expect(ask(map, {}, said)).toEqual({ id: "nobody-comes-at-ten-7f3a", at: "arrows/a-room", who: "customer care", day: "2026-12-27", words: "Nobody comes at ten. Is the room still theirs?", answers: [] });
  });

  test("I don't understand this is enough", () => {
    expect(ask(map, {}, { ...said, words: "I don't understand this" })).toMatchObject({ id: "i-dont-understand-this-7f3a", words: "I don't understand this" });
  });

  test("at a part, an arrow or an event, however somebody names it", () => {
    for (const at of ["parts/desk", "desk", "parts/desk.md", "system-map/parts/desk.md", "system-map\\parts\\desk.md", "/parts/desk"]) expect(ask(map, {}, { ...said, at })).toMatchObject({ at: "parts/desk" });
    expect(ask(map, {}, { ...said, at: "events/two-ask" })).toMatchObject({ at: "events/two-ask" });
    expect(cannot(ask(map, {}, { ...said, at: "parts/dask" }))).toBe("There is no parts/dask on this map. Did you mean parts/desk?");
    for (const at of ["", "questions/x", "instructions", "words"]) expect(cannot(ask(map, {}, { ...said, at }))).toMatch(/^There is no /);
  });

  test("its name is made of the first sentence and the moment, and is short", () => {
    const name = (words: string) => made(ask(map, {}, { ...said, words })).id;
    expect(name("Größe 3?")).toBe("grosse-3-7f3a");
    expect(name("Why?\nBecause.")).toBe("why-7f3a");
    expect(name("记事")).toBe("question-7f3a");
    expect(name("Con")).toBe("con-7f3a");
    expect(name("Two colleagues press Book for the same room in the same moment and one of them has guests")).toBe("two-colleagues-press-book-for-the-same-7f3a");
    expect(name("x".repeat(500))).toBe(`${"x".repeat(40)}-7f3a`);
  });

  test("and is never one that is there already", () => {
    const first = asked();
    const second = made(ask(map, files(first), said));
    expect(second.id).toBe("nobody-comes-at-ten-7f3a2");
    expect(made(ask(map, { ...files(first), "nobody-comes-at-ten-7f3a2.json": "can't be read" }, said)).id).toBe("nobody-comes-at-ten-7f3a3");
  });

  test("without words or without a name nothing is kept, and it says why", () => {
    expect(cannot(ask(map, {}, { ...said, words: " \n\u200B".slice(0, 2) }))).toBe("There is nothing to save yet. One sentence is enough.");
    expect(cannot(ask(map, {}, { ...said, who: " " }))).toBe("Say who you are. Without a name nothing is saved.");
    expect(cannot(ask(map, {}, { ...said, who: "x".repeat(101) }))).toBe("A name has 100 letters at most.");
    expect(cannot(ask(map, {}, { ...said, words: "x".repeat(20_001) }))).toMatch(/more than 20,000 letters/);
    expect(ask(map, {}, { ...said, words: "x".repeat(20_000), who: "x".repeat(100) })).toHaveProperty("id");
  });
});

describe("somebody answers [system-map: arrows/here-is-my-question]", () => {
  test("an answer is added, and nothing that stands there is different", () => {
    const first = asked();
    const before = structuredClone(first);
    const second = made(answer(first, { who: "Ben", day: "2026-12-28", words: " For fifteen minutes. " }));
    const third = made(answer(second, { who: "Anna", day: "2026-12-28", words: "And then?" }));
    expect(third).toEqual({ ...before, answers: [{ who: "Ben", day: "2026-12-28", words: "For fifteen minutes." }, { who: "Anna", day: "2026-12-28", words: "And then?" }] });
    expect(first).toEqual(before);
  });

  test("without words or a name it isn't one", () => {
    expect(cannot(answer(asked(), { who: "Ben", day: "2026-12-28", words: "" }))).toMatch(/nothing to save/);
    expect(cannot(answer(asked(), { who: "", day: "2026-12-28", words: "Yes." }))).toMatch(/Say who you are/);
  });
});

describe("whatever somebody types [system-map: arrows/what-does-this-map-mean, parts/system]", () => {
  test("is kept word for word, also in a file and back, and stands nowhere else", async () => {
    await fc.assert(
      fc.property(typed, typed, typed, (words, who, more) => {
        const q = ask(map, {}, { ...said, words, who: [...who].slice(0, 90).join("") });
        if ("cannot" in q) return void expect([clean(words), clean(who).trim()]).toContain("");
        expect(q.words).toBe(clean(words));
        expect(q.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*-7f3a$/);
        const a = answer(q, { who: "Ben", day: "2026-12-28", words: more });
        const last = "cannot" in a ? q : a;
        expect(last.answers).toEqual(clean(more) ? [{ who: "Ben", day: "2026-12-28", words: clean(more) }] : []);
        expect(readQuestions(files(last))).toEqual({ questions: [last], wrong: [] });
      }),
      { numRuns: RUNS },
    );
  });

  test("also when it is a long empty place: nobody waits for it", () => {
    const began = performance.now();
    const its = ask(read(tiny).map, {}, { at: "parts/desk", who: `Anna${" ".repeat(400_000)}.`, words: `Why?${" ".repeat(400_000)}`, day: "2026-12-30", moment: "x" });
    expect(its).toMatchObject({ who: "Anna .", words: "Why?" });
    expect(performance.now() - began).toBeLessThan(1000);
  });
  test("but for what nobody can see", () => {
    expect(clean("  a\r\nb \t c\u0000\u001b[2J \n\n\n\n d\u202E ")).toBe("a\nb \t c[2J\n\n d");
    expect(clean("\uD83D half of a sign")).toBe("half of a sign"); // some programs stop at such a half
    expect(made(ask(map, {}, { ...said, who: " customer\n care " })).who).toBe("customer care");
  });
});

describe("the files in which they stand [system-map: arrows/what-stands-there-now]", () => {
  test("are one for each question, its name is the question's own, and people can read it", () => {
    expect(files(made(answer(asked(), { who: "Ben", day: "2026-12-28", words: "No." })))).toEqual({
      "nobody-comes-at-ten-7f3a.json": `{
  "at": "arrows/a-room",
  "who": "customer care",
  "day": "2026-12-27",
  "words": "Nobody comes at ten. Is the room still theirs?",
  "answers": [
    {
      "who": "Ben",
      "day": "2026-12-28",
      "words": "No."
    }
  ]
}
`,
    });
  });

  test("come back the oldest first, whatever order they stand in", () => {
    const [b, a, c] = [asked({ id: "b-1", day: "2026-12-02" }), asked({ id: "a-1", day: "2026-12-03" }), asked({ id: "c-1", day: "2026-12-02" })];
    for (const all of [[a, b, c], [c, b, a]]) expect(readQuestions(files(...all)).questions.map((q) => q.id)).toEqual(["b-1", "c-1", "a-1"]);
    const oneDay = ["zoo-m1", "again-m2", "again-m22", "at-last-m3"].map((id) => asked({ id })); // and those of one day as they came, whatever they say
    expect(readQuestions(files(...oneDay.toReversed())).questions).toEqual(oneDay);
  });

  test("one that can't be read is named, and hides no other", () => {
    const good = asked();
    const { id: _, answers, ...bare } = good;
    const broken = ["", "{", "[]", "null", "5", JSON.stringify(bare), JSON.stringify({ ...bare, answers: {} }), JSON.stringify({ ...bare, answers, words: 5 }), JSON.stringify({ ...bare, answers: [{ who: "Ben", words: "No." }] }), JSON.stringify({ ...bare, answers: [null] }), ...["", "desk", "/parts/desk", "//elsewhere.example", "parts/../desk", "javascript:alert(1)"].map((at) => JSON.stringify({ ...bare, answers, at }))];
    for (const text of broken) {
      const { questions, wrong } = readQuestions({ ...files(good), "broken-1.json": text });
      expect([text, questions, wrong]).toEqual([text, [good], [{ file: "broken-1.json", line: 1, says: expect.stringMatching(/can't be read/) }]]);
    }
    expect(readQuestions({ ...files(good), "Broken One.json": textOf(good) }).wrong).toHaveLength(1);
  });
  test("one that says something that this app doesn't know stands there, and what nobody can see of it is named [system-map: arrows/what-does-this-map-mean]", () => {
    const its = { at: "parts/desk", who: "Anna", day: "2026-12-27", words: "Why?" };
    const { questions, wrong } = readQuestions({ "a-1.json": JSON.stringify({ ...its, answers: [{ who: "Ben", day: "2026-12-27", words: "So.", liked: 3 }, { who: "Ben", day: "2026-12-27", words: "Or so.", liked: 1 }], mood: "good" }) });
    expect(questions).toHaveLength(1);
    expect(wrong).toEqual([
      { file: "a-1.json", line: 1, says: `"mood" is nothing that a question can say, so nobody sees it. There are at, who, day, words, version and answers.` },
      { file: "a-1.json", line: 1, says: `"liked" is nothing that an answer can say, so nobody sees it. There are who, day, words and version.` },
    ]);
  });

  test("what a newer version has written into one isn't lost when somebody answers", () => {
    const [newer] = readQuestions({ "a-1.json": JSON.stringify({ at: "parts/desk", who: "Anna", day: "2026-12-27", words: "Why?", answers: [{ who: "Ben", day: "2026-12-27", words: "So.", liked: 3 }], mood: "good" }) }).questions;
    expect(JSON.parse(textOf(made(answer(newer!, { who: "Ben", day: "2026-12-28", words: "No." }))))).toMatchObject({ mood: "good", answers: [{ liked: 3 }, {}] });
  });
});

describe("the map and the questions never touch each other [system-map: parts/wiki, events/a-box-is-taken-off-the-map]", () => {
  test("a question finds its place by the name of the file, and stays when that is gone", () => {
    const here = asked();
    expect(questionsAt([here, asked({ id: "x", at: "parts/desk" })], ["arrows/a-room"])).toEqual([here]);
    expect(questionsAt([here], ["parts/desk", "arrows/another"])).toEqual([]);
    const { "arrows/a-room.md": _, ...without } = tiny;
    expect(read(without).map.arrows).toEqual([]);
    expect(readQuestions(files(here)).questions).toEqual([here]);
  });
});

describe("what is new since somebody last looked [system-map: arrows/here-is-my-question]", () => {
  const [q, other] = [asked(), asked({ id: "other-1", who: "Anna" })];
  const answered = made(answer(q, { who: "Ben", day: "2026-12-28", words: "No." }));

  test("a question, an answer with whoever gave it, and a question that is gone", () => {
    expect(newsSince([], [q])).toEqual([{ is: "question", who: "customer care", question: q }]);
    expect(newsSince([q], [answered, other])).toEqual([{ is: "answer", who: "Ben", question: answered }, { is: "question", who: "Anna", question: other }]);
    expect(newsSince([q, other], [other])).toEqual([{ is: "gone", who: "customer care", question: q }]);
    expect(newsSince([q, answered, other], [other, q, answered])).toEqual([]); // an answer that was there before is no news
  });

  test("two answers at once are told by the last one, and one that came with its answer is new", () => {
    const twice = made(answer(answered, { who: "Anna", day: "2026-12-28", words: "Yes!" }));
    expect(newsSince([q], [twice])).toEqual([{ is: "answer", who: "Anna", question: twice }]);
    expect(newsSince([], [answered])).toEqual([{ is: "question", who: "customer care", question: answered }]);
  });
});

describe("who would know it", () => {
  test("whoever is named at the parts it is about, and without a name the person responsible for the whole", () => {
    expect(whoKnows(rooms, "arrows/i-need-a-room-at-ten")).toEqual(["the office manager", "the page's developer"]);
    expect(whoKnows(rooms, "parts/desk")).toEqual(["the bookings developer"]); // the part around it names somebody
    expect(whoKnows(rooms, "events/two-colleagues-want-room-4")).toEqual(["the page's developer", "the bookings developer", "the office manager"]);
    expect(whoKnows(rooms, "parts/system")).toEqual(["the lead developer"]);
    expect(whoKnows(rooms, "arrows/nowhere")).toEqual(["the lead developer"]);
    expect(whoKnows(read(ownMap).map, "parts/server")).toEqual(["Jack at Smallbox Labs"]);
    expect(whoKnows(read(but(roomBooking, "parts/bookings.md", "talk to: the bookings developer\n", "")).map, "parts/desk")).toEqual(["the lead developer"]);
  });
});

describe("a question in one line", () => {
  test("is its first line, and not longer than fits", () => {
    expect(inShort("Nobody comes at ten. Is it theirs?\n\nRoom 4 was empty.")).toBe("Nobody comes at ten. Is it theirs?");
    expect(inShort("Why?")).toBe("Why?");
    const long = inShort(`${"many words ".repeat(30)}end`);
    expect(long).toMatch(/^many words .* …$/);
    expect(long.length).toBeLessThanOrEqual(142);
    expect(inShort("x".repeat(300))).toBe(`${"x".repeat(140)} …`);
    // people tell what happened, and ask at the end: then it is the first sentence that asks, and not the beginning of the story
    const story = "Yesterday room 4 was booked from ten to eleven, and nobody came. At a quarter past ten three colleagues stood outside and needed a room.";
    expect(inShort(`${story} May they go in? I would say yes. But what is the rule?`)).toBe("May they go in?");
    expect(inShort(`${story} May they go in, or is the room still theirs?!`)).toMatch(/ …$/); // no sentence that ends with a question mark
    expect(inShort(`${story} ${"And then ".repeat(20)}what?`)).toMatch(/^Yesterday .* …$/); // the one that asks is too long itself
    expect(inShort("Room 4 was empty yesterday. May others go in?")).toBe("Room 4 was empty yesterday. May others go in?"); // all of it fits
    expect([...inShort("🙂".repeat(300))].every((l) => ["🙂", " ", "…"].includes(l))).toBe(true); // no letter is cut in half
  });
});
