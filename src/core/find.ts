// Finding a word on a large map, and in what people have asked about it.

import { allPages, type AnyPage, type SystemMap } from "./map.ts";
import { inShort, type Question } from "./questions.ts";
import { COUNTS_ON } from "./read.ts";
import { type Thing, thingsIn, thingsOn } from "./things.ts";

/** These only name other places of the map, and whoever looks for one of those finds it itself. */
const NAMES_OTHERS = ["inside", "group", "map", "from", "to", "sign"];
const saysIt = ({ fact, words }: Thing) => !NAMES_OTHERS.includes(fact) && !(fact === "heading" && COUNTS_ON.test(words));

/** As somebody types it who doesn't think of capitals, or of the signs on letters: "Café" is found with "cafe". */
const simply = (words: string) => words.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase();

type Words = { words: string; simply: string };
/** "before" and "behind" say where the words stand, and nobody finds them with these. */
const asBoth = (words: string, before = "", behind = ""): Words => ({ words: before + words + behind, simply: simply(words) });
/** What its page shows of a place besides its own words: the groups of a box, and how somebody knows a sentence. */
const besides = (map: SystemMap, page: AnyPage): Words[] => [
  ...(page.kind === "parts" ? map.groups.filter(({ name }) => page.groups.includes(name)).map(({ title }) => asBoth(title, 'In the group "', '"')) : []),
  ...page.knownFrom.flatMap(({ from }) => thingsIn(from).map(({ words }) => asBoth(words, "How we know this: "))),
];

/** What can be found: everything with its name, and what stands there. */
export type ToFind<Its> = readonly { its: Its; name: Words; says: readonly Words[] }[];
/** On a map that is every place of it, and every word that has a meaning of its own there. */
export const placesToFind = (map: SystemMap): ToFind<AnyPage | SystemMap["words"][number]> => [
  ...allPages(map).map((page) => ({
    its: page,
    name: asBoth(page.title),
    says: [...thingsOn(page).filter(saysIt).map(({ words }) => asBoth(words)), ...besides(map, page)],
  })),
  ...map.words.map((its) => ({ its, name: asBoth(its.word), says: [asBoth(its.means)] })),
];
/** A question has its first words for a name, and everybody is in it who has said something about it. */
export const questionsToFind = (questions: readonly Question[]): ToFind<Question> =>
  questions.map((q) => ({ its: q, name: asBoth(inShort(q.words)), says: [q, ...q.answers].flatMap(({ who, words }) => [words, who]).filter(Boolean).map((words) => asBoth(words)) }));

/** What has all of the words that somebody has typed. "says" is where they stand there, when they aren't all in its name: "isIt" are the words themselves. */
export type Found<Its> = { its: Its; name: string; says: { words: string; isIt: boolean }[] };

/** What is called just like that comes first. Then what has the words in its name, and there a word that begins with them comes first. Then what says them in one breath, and then what says them in several places. */
export function findIn<Its>(all: ToFind<Its>, typed: string): Found<Its>[] {
  const sought = simply(typed).split(/\s+/).filter(Boolean);
  if (!sought.length) return [];
  const has = (text: string) => sought.every((word) => text.includes(word));
  const begins = (text: string) => sought.every((word) => text.split(/[^\p{L}\p{N}]+/u).some((its) => its.startsWith(word)));
  const ranks: Found<Its>[][] = [[], [], [], [], []];
  for (const { its: one, name, says } of all) {
    const found = (rank: number, its?: Words) => ranks[rank]!.push({ its: one, name: name.words, says: its ? around(its.words, sought) : [] });
    const together = says.find((its) => has(its.simply));
    if (has(name.simply)) found(name.simply === sought.join(" ") ? 0 : begins(name.simply) ? 1 : 2);
    else if (together) found(3, together);
    else if (has([name, ...says].map((its) => its.simply).join("\n"))) found(4, says.find((its) => sought.some((word) => !name.simply.includes(word) && its.simply.includes(word))));
  }
  return ranks.flat();
}

const [BEFORE_IT, BEHIND_IT] = [7, 15];
/** A few words around what was found, where the most of it stands together. */
function around(words: string, sought: readonly string[]): Found<unknown>["says"] {
  const has = words.split(/\s+/).map((word) => ({ words: word, its: sought.filter((its) => simply(word).includes(its)) }));
  const all = has.map(({ words: word, its }) => ({ words: word, isIt: its.length > 0 }));
  const together = (from: number) => new Set(has.slice(from, from + BEHIND_IT).flatMap(({ its }) => its)).size;
  const first = has.reduce((best, { its }, i) => (its.length > 0 && (!has[best]!.its.length || together(i) > together(best)) ? i : best), 0);
  const [from, until] = [Math.max(0, first - BEFORE_IT), first + BEHIND_IT];
  const cut = [...(from > 0 ? [{ words: "…", isIt: false }] : []), ...all.slice(from, until), ...(until < all.length ? [{ words: "…", isIt: false }] : [])];
  return cut.reduce<Found<unknown>["says"]>((out, next) => {
    const last = out.at(-1);
    if (last?.isIt !== next.isIt) return [...out, { ...next }];
    last.words += ` ${next.words}`;
    return out;
  }, []);
}
