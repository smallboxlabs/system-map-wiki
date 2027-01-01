// Several pictures of the map one after the other, each with its words, for a PDF that somebody takes along. Everything is said once in full, on a
// picture that shows it, and further on it is only named. It is for people who can't open the wiki, so it says how to read it.

import { HOW_TO_READ, NEVER_IN_IT, textOf, wordsIn } from "./explanation.ts";
import { howToReadIt } from "./influence.ts";
import { inOneRow, openFor, type Pictures, picturesFrom } from "./level.ts";
import type { Part, SystemMap } from "./map.ts";
import type { Question } from "./questions.ts";
import { type Telling, tellingOf } from "./telling.ts";

export type Paper = {
  /** The innermost part that holds all of its pictures. */
  title: string;
  /** Its pictures, and those that stand around them on the map. */
  tree: Pictures;
  /** Its pictures, one after the other, each with everything that there is to say about it. */
  sheets: Telling[];
  /** On whose picture a page of the map, or a question, is said in full. */
  where: ReadonlyMap<string, string>;
  howToRead: string[];
  words: SystemMap["words"];
  /** How many pictures the whole map has. */
  of: number;
};

const ON_PAPER = [
  "In a picture, a number is a step of the story under it. An arrow that begins at several boxes has its words only once.",
  "A question mark says that somebody has asked something there. What it was stands after the words of that picture, with a line beside it. Nothing of it is decided until the map says it, too.",
  'Everything is said once, and other pictures only name it. The words come from the wiki\'s pages, so "click" is for whoever has it open.',
  NEVER_IN_IT,
];

/** "pictures" are the parts that stand open in them, in the order in which they come. There has to be one. */
export function paperOf(map: SystemMap, questions: readonly Question[], pictures: readonly string[]): Paper {
  const sheets = pictures.map((name) => tellingOf(map, questions, name));
  const where = new Map(sheets.map(({ part }) => [part.page, part.name])); // a picture says all about the part whose inside it shows
  for (const { part, way, boxes, aroundIt, arrows, stories } of sheets)
    for (const its of [...boxes, ...(way.length > 1 ? [] : aroundIt), ...arrows.map((a) => a.arrow), ...stories]) {
      const home = openFor(map, its)!; // the picture beside which it opens in the wiki
      if (!where.has(its.page)) where.set(its.page, pictures.includes(home) ? home : part.name);
    }
  for (const { part, asked } of sheets) for (const { question } of asked) if (!where.has(question.id)) where.set(question.id, where.get(question.at) ?? part.name);

  const ways = sheets.map((s) => s.way);
  return {
    title: ways[0]!.findLast((p) => ways.every((way) => way.includes(p)))!.title,
    tree: treeOf(ways)[0]!,
    sheets,
    where,
    howToRead: [...HOW_TO_READ, ...howToReadIt(map).map(({ what, says }) => `${what} ${says}`), ...ON_PAPER],
    words: wordsIn(map, sheets.map((s) => textOf(map, s)).join("\n")),
    of: inOneRow(picturesFrom(map, ways[0]![0]!.name)).length,
  };
}

/** Ways that begin at the same picture have it in common. */
const treeOf = (ways: Part[][]): Pictures[] =>
  [...new Set(ways.flatMap((way) => way.slice(0, 1)))].map((part) => ({ part, further: treeOf(ways.filter((way) => way[0] === part).map((way) => way.slice(1))) }));
