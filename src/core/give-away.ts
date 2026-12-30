// A map that goes out of the house, and one that comes in. Before it goes, somebody should know who is named in it, and what leads into their own
// network. This finds what has a place of its own on a map. What the words themselves give away, only a person can tell.

import type { SystemMap, Texts } from "./map.ts";
import { nameIn, type Question, readQuestions } from "./questions.ts";
import { inJson, read } from "./read.ts";

export type Names = {
  /** In the order in which they come, each once. */
  people: string[];
  /** Web addresses, the ones to write a mail to, and those that are only numbers. */
  addresses: string[];
  /** Folders and files of the project. */
  code: string[];
};

const ADDRESS = /https?:\/\/[^\s<>()[\]"'`]+|[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+|(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?!\d|\.\d)(?::\d+)?/giu;

/** The files of a map for somebody who isn't in the team. Where the team opens its wiki is nobody else's business, and they couldn't open it anyway. */
export function forOthers(texts: Texts): Texts {
  const { wiki, ...others } = inJson(texts["map.json"] ?? "{}");
  return wiki === undefined ? texts : { ...texts, "map.json": `${JSON.stringify(others, null, 2)}\n` };
}

/** What somebody sees who has got a map. What is wrong with it isn't theirs to mend, and nothing in it leads to a wiki of whoever sent it. */
export const readSent = ({ map, questions }: { map: Texts; questions: Texts }): { map: SystemMap; questions: Question[] } => ({ map: { ...read(map).map, wiki: "" }, questions: readQuestions(questions).questions });

/** "texts" is everything that goes, as it stands in the files. */
export function whatItNames(map: SystemMap, questions: readonly Question[], texts: readonly Texts[]): Names {
  const each = (all: readonly string[]) => [...new Set(all.map(nameIn).filter(Boolean))];
  const said = questions.flatMap((q) => [q.who, ...q.answers.map((a) => a.who)]);
  return {
    people: each([map.responsible, map.keptBy, ...map.parts.map((p) => p.talkTo), ...said]).filter((name) => !/^nobody\b/i.test(name)),
    addresses: each(texts.flatMap((of) => Object.values(of)).flatMap((text) => text.match(ADDRESS) ?? []).map((a) => a.replace(/[.,;:!?*_~]+$/, ""))),
    code: each(map.parts.flatMap((p) => p.code)),
  };
}
