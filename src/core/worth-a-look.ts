// What is no mistake on a map, and still worth a look. Whoever has written the map in a chat hears of it here: nobody can run "check" for them there, and they have
// never seen the picture.

import type { Part, Remark, SystemMap } from "./map.ts";
import { HOW_TO_MAKE_ONE, OPENS_AT } from "./one-file.ts";
import type { Question } from "./questions.ts";
import { NO_REASON, NOTHING_TO_COUNT_ON } from "./read.ts";

/** An arrow that nobody can count on for anything, or where nobody says why, wants a question there. When it has one, that is all it can have for now. */
export const notYetAsked = (look: readonly Remark[], questions: readonly Question[]): Remark[] => look.filter(({ file, says }) => ![NOTHING_TO_COUNT_ON, NO_REASON].includes(says) || !questions.some((q) => `${q.at}.md` === file));

/** The parts that somebody can open: the one that is open at first, and every one that holds others. */
export const withAPicture = (map: SystemMap): Part[] => map.parts.filter(({ name }) => name === map.opens || map.parts.some((p) => p.inside === name));

/**
 * What nobody can read well on the pictures of a map, as somebody sees them on a wide screen. On a phone nobody has placed anything. "places" is the text of places.json. "wrongOn"
 * looks at the picture of one part: drawing can do that, and core can't.
 */
export function onThePictures(map: SystemMap, places: string | undefined, wrongOn: (part: Part) => readonly string[]): Remark[] {
  const lineOf = (name: string) => (places ?? "").slice(0, Math.max(0, (places ?? "").indexOf(`"${name}"`))).split("\n").length;
  return withAPicture(map).flatMap((part) => wrongOn(part).map((its) => ({ file: "places.json", line: lineOf(part.name), says: `On the picture of "${part.title}", ${its}. Move a box a little, or take fewer words.` })));
}

const MOST = 30;
const inAList = (all: readonly Remark[]) => [...all.slice(0, MOST).map(({ file, line, says }) => `- ${file}, line ${line}: ${says}`), ...(all.length > MOST ? [`- And ${all.length - MOST} more.`] : [])].join("\n");

/** What somebody pastes into the chat in which an AI has written the map, or into another one. "file" is the whole map in one file, and "waiting" says how many questions on it have no answer. */
export function givenBack({ file, wrong, look, waiting }: { file: string; wrong: readonly Remark[]; look: readonly Remark[]; waiting: number }): string {
  const says = [
    `This is the whole map as it stands at ${OPENS_AT} now, in one file. How such a file is written: ${HOW_TO_MAKE_ONE}`,
    wrong.length && `Something in it can't be read there. Please mend that:\n${inAList(wrong)}`,
    look.length && `This is no mistake, but people stumble over it. You haven't seen the picture, so this says what is on it:\n${inAList(look)}`,
    waiting && `${waiting} question${waiting === 1 ? " on it has" : "s on it have"} no answer yet. They stand in .system-map-wiki. When I have told you the answer already, let the map say it, and take the question out. Ask me about the others.`,
    "When you change something, give me the whole file again, in one block, and say in a sentence what is different now.",
  ];
  return `${says.filter(Boolean).join("\n\n")}\n\n${file}`;
}
