// An example comes with a few questions, so there is something to answer. They are files like all others.

import { describe, expect, test } from "vitest";
import { answer, ask, fileOf, opensAt, pageAt, partsIn, read, readQuestions, textOf } from "../src/core/index.ts";
import { askedIn, textsOf } from "./maps.ts";

// It is what the instructions ask for. The page where a map opens says it in its own words.
test.each([".", "examples/room-booking", "examples/old-and-new"])("in %s every box that somebody can look into says first what its picture is for [system-map: parts/instructions]", (project) => {
  const { map } = read(textsOf(project));
  const opened = map.parts.filter((p) => partsIn(map, p.name).length && p.name !== opensAt(map));
  expect(opened.length).toBeGreaterThan(0);
  for (const { name } of opened) expect([name, /^# .*\n\nIts picture (explains|shows) /m.test(textsOf(project)[`parts/${name}.md`]!)]).toEqual([name, true]);
});

describe.each(["examples/room-booking", "examples/old-and-new", "examples/newspaper"])("%s", (example) => {
  const asked = askedIn(example);
  const { map, wrong, look } = read(textsOf(example));
  const { questions, wrong: unread } = readQuestions(asked);

  test("has nothing wrong and nothing worth a look", () => {
    expect([wrong, look, unread]).toEqual([[], [], []]);
  });
  test("says on its first page that it is one, because its name stands only in the browser's tab", () => {
    expect(textsOf(example)[`parts/${opensAt(map)}.md`]).toMatch(/\bexample\b/);
  });
  test("has questions, and one that nobody has answered or one that waits for the map", () => {
    expect(questions.length).toBeGreaterThan(0);
    for (const q of questions) expect([q.id, pageAt(map, q.at)?.page]).toEqual([q.id, q.at]);
  });
  test("has them as the wiki would have written them", () => {
    for (const { id, at, who, day, words, answers } of questions) {
      const moment = id.slice(-8);
      const again = answers.reduce((q, said) => ("cannot" in q ? q : answer(q, said)), ask(map, {}, { at, who, day, words, moment }));
      expect(again).toEqual({ id, at, who, day, words, answers });
      expect(new Date(parseInt(moment, 36)).toISOString()).toContain(day);
      if (!("cannot" in again)) expect(textOf(again)).toBe(asked[fileOf(again)]);
    }
  });
});
