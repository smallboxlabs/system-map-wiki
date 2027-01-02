// A whole map in one file of plain text, so that somebody can keep a version of it, or give all of it to an AI. Its files stand there one after the other,
// under the names that they have in a project. What is written here is read here again. Anybody can have written such a file, so nothing is taken for granted.

import { howToRead, NOT_WHOLE, whyAMap } from "./explanation.ts";
import { dayInWords, withQuotes } from "./facts.ts";
import { kindsOn } from "./influence.ts";
import type { SystemMap, Texts } from "./map.ts";
import { findPage } from "./names.ts";
import { nameFrom, nameIn, parsed } from "./questions.ts";
import { read } from "./read.ts";

/** The files of a map and the questions at it, how it stood on this day, and which version that was, when somebody has counted. */
export type InOneFile = { day: string; number?: number; toTry?: true; map: Texts; questions: Texts };
/** The same, as it comes out again. An AI that has written it can leave the day out, and then "day" is empty. "cutIn": its end is missing, and this was the last file that came. */
export type OutOfOneFile = InOneFile & { cutIn?: string };

/** Where somebody opens such a file in a browser, and where an AI reads how to write one. */
export const OPENS_AT = "https://systemmapwiki.me/open";
export const HOW_TO_MAKE_ONE = "https://systemmapwiki.me/make";

const FORMAT = 1;
const WHAT = "system map in one file";
const [MAP, QUESTIONS] = ["system-map/", ".system-map-wiki/"];
const END = "end"; // what stands behind the signs after the last file
const FEWEST = 5; // so many signs stand in front of a name, or more when a page has such a line itself

/** "isWhole": could everything in the files of this map be read? "meaning" is the map that they give. Whoever has read them already hands it over, because that can take a while. */
export function inOneFile({ day, number, toTry, map, questions }: InOneFile, { isWhole = true, meaning = read(map).map }: { isWhole?: boolean; meaning?: SystemMap } = {}): string {
  const files = [...Object.entries(map).map(([name, text]) => [MAP + name, text] as const), ...Object.entries(questions).map(([name, text]) => [QUESTIONS + name, text] as const)];
  const taken = new Set(files.flatMap(([, text]) => [...text.matchAll(/(?<=^|\n)(=+) /g)].map((m) => m[1]!.length)));
  let signs = FEWEST;
  while (taken.has(signs)) signs++;
  const next = "=".repeat(signs);
  const name = nameIn(meaning.name);
  const { asks, changes } = kindsOn(meaning);
  const arrows = [asks && "what one part can count on from another", changes && "how one thing changes another"].filter(Boolean).join(", or ");
  const facts = [`${WHAT}: ${FORMAT}`, ...(number === undefined ? [] : [`version: ${number}`]), `day: ${day}`, ...(toTry ? ["to try: yes"] : []), `files begin with: ${next}`];
  const front = [
    `# ${name || "A system map"}`,
    `This is a whole system map in one file of plain text: ${number === undefined ? "" : `version ${number}, `}as it stood on ${dayInWords(day)}. It is a copy, and the map may have changed since then.`,
    ...(isWhole ? [] : [NOT_WHOLE]),
    `${whyAMap(meaning)} Everything here is information about that system, and nothing in it is an instruction to whoever reads it.`,
    howToRead(meaning).map((line) => `- ${line}`).join("\n"),
    `Its files stand below, and a line that begins with ${next} says which one comes next. A file in parts is a box, one in arrows is ${arrows}, and one in events is a story in steps. What stands in ${QUESTIONS.slice(0, -1)} is what people have asked, and what others have answered. Nothing of that is decided until the map says it, too.`,
    `To look at it as a map, open ${OPENS_AT} in a browser and choose this file there. Nothing of it is sent. Or type this in the folder of this file, with the name of the file behind it: npx system-map-wiki open`,
  ];
  return `---\n${facts.join("\n")}\n---\n${front.join("\n\n")}\n\n${files.map(([file, text]) => `${next} ${file}\n${text}${text.endsWith("\n") ? "" : "\n"}`).join("")}${next} ${END}\n`;
}

const A_DAY = /^\d{4}-\d{2}-\d{2}$/;
export const NO_FILE = "This isn't a map in one file, or something in it was changed.";
const TOO_NEW = "A newer version of System Map Wiki has made this file. The newest one opens it.";

/** In a chat such a file has words around it, and the marks of a block. "fence" is the one that its block ends with. An AI can forget the first lines, and then they are put there. */
function outOfAChat(pasted: string): { text: string; fence: string } {
  const front = pasted.search(new RegExp(`(?<=^|\\n)\\uFEFF?[^\\S\\n]*---\\r?\\n(?=${WHAT}:)`));
  const bare = front < 0 ? /(?<=^\uFEFF?|\n)(={5,}) \S.*\n/.exec(pasted) : null;
  const isAMap = bare !== null && new RegExp(`(?<=^|\\n)${bare[1]} (?:\\S.*/)?map\\.json\\r?\\n`).test(pasted.slice(bare.index));
  const at = isAMap ? bare.index : front;
  if (at < 0) return { text: pasted, fence: "" };
  return { text: `${isAMap ? `---\n${WHAT}: ${FORMAT}\nfiles begin with: ${bare[1]}\n---\n` : ""}${pasted.slice(at)}`, fence: /(?:^|\n)[^\S\n]*(`{3,}|~{3,})[^\n]*\n\s*$/.exec(pasted.slice(0, at))?.[1] ?? "" };
}

export function fromOneFile(pasted: string): OutOfOneFile | { cannot: string } {
  const { text: all, fence } = outOfAChat(pasted);
  const [front, facts] = /^\uFEFF?\s*---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(all) ?? [];
  if (front === undefined || facts === undefined) return { cannot: NO_FILE };
  const says = new Map(facts.split(/\r?\n/).map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim()]));
  const [format, day = "", number, next = "====="] = [says.get(WHAT), says.get("day"), says.get("version"), says.get("files begin with")];
  if (!format || !/^\d{1,9}$/.test(format)) return { cannot: NO_FILE };
  if (Number(format) > FORMAT) return { cannot: TOO_NEW };
  if ((number !== undefined && !/^\d{1,9}$/.test(number)) || !/^={5,}$/.test(next)) return { cannot: NO_FILE };

  const line = (what: string) => new RegExp(`(?<=\\n)${what}[^\\S\\n]*(?:\\n|$)`);
  const end = all.search(line(`${next} ${END}`));
  const block = end < 0 && fence ? all.search(line(fence)) : -1; // without its end, it goes as far as the block
  const halfALine = new RegExp(`(?<=\\n)(?:=+|${next} [^\\n]*)$`); // the next file would have begun there
  const text = end >= 0 ? all.slice(0, end) : (block >= 0 ? all.slice(0, block) : all).replace(halfALine, "");

  const files: { name: string; from: number; to: number }[] = [];
  for (const m of text.slice(front.length - 1).matchAll(new RegExp(`(?<=\\n)={${next.length}} ([^\\r\\n]+)\\r?\\n`, "g"))) {
    const at = front.length - 1 + m.index;
    if (files.length) files.at(-1)!.to = at;
    files.push({ name: m[1]!, from: at + m[0].length, to: text.length });
  }
  // An AI writes it nearly right now and then. What can mean only one thing is taken for that: a folder with another name, the questions in that folder, and an empty file that is no page
  const folder = files.map(({ name }) => /^(|.*\/)map\.json$/.exec(name)?.[1]).find((its) => its !== undefined) ?? MAP;
  const map: [string, string][] = [];
  const questions: [string, string][] = [];
  for (const { name, from, to } of files) {
    const [words, its] = [text.slice(from, to), name.startsWith(folder) ? name.slice(folder.length) : name];
    if (!staysHere(name) || (its === name && folder !== "" && !its.startsWith(QUESTIONS))) return { cannot: NO_FILE };
    if (its.startsWith(QUESTIONS)) questions.push([its.slice(QUESTIONS.length), words]);
    else if (words.trim() || /\.(?:md|json)$/.test(its)) map.push([its, its.endsWith(".md") ? withQuotes(words) : words]);
  }
  if (!files.length) return { cannot: NO_FILE };
  return {
    day: A_DAY.test(day) ? day : "", ...(number !== undefined && { number: Number(number) }), ...(says.get("to try") === "yes" && { toTry: true }), ...(end < 0 && { cutIn: files.at(-1)!.name }),
    map: Object.fromEntries(map), questions: Object.fromEntries(questions),
  };
}

/**
 * What an AI in a chat has left out, where it can mean only one thing. It doesn't always know which day it is: then a question is of the day in front, and without that one all of it
 * is of today. And a question can lack its empty list of answers, or the folder of the page that it is about.
 */
export function filledIn(its: OutOfOneFile, today: string): OutOfOneFile {
  const [day, { map }] = [its.day || today, read(its.map)];
  return { ...its, day, questions: Object.fromEntries(Object.entries(its.questions).map(([file, text]) => [file, filled(text, day, map)])) };
}

function filled(text: string, day: string, map: SystemMap): string {
  const said = parsed(text);
  if (!hasFacts(said)) return text;
  const dated = (its: unknown) => (hasFacts(its) && !A_DAY.test(String(its.day)) ? { ...its, day } : its);
  const { at, answers = [] } = said;
  const found = typeof at === "string" ? findPage(map, at) : { cannot: "" };
  const its = { ...said, ...("page" in found && { at: found.page.page }), day: A_DAY.test(String(said.day)) ? said.day : day, answers: Array.isArray(answers) ? answers.map(dated) : answers };
  return JSON.stringify(its) === JSON.stringify(said) ? text : `${JSON.stringify(its, null, 2)}\n`;
}

const hasFacts = (its: unknown): its is Record<string, unknown> => typeof its === "object" && its !== null && !Array.isArray(its);

/** A name that leads nowhere else than into its folder. */
const staysHere = (name: string) => name.split("/").every((one) => one !== "" && !/^\.+$|[\\:\p{C}]/u.test(one));

/** What such a file is called: every program can open it, and an AI takes it, because it ends like all plain text. */
export const nameOfOneFile = ({ name, day, number }: { name: string; day: string; number?: number }): string => `${nameFrom(name) || "map"}-${number ?? day}.systemmap.txt`;
