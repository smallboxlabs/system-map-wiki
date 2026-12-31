// The questions on this computer, for an AI or another program: it reads them, asks, answers and deletes, and no wiki has to be open for it.
// What is to be done stands in a file, because quotes and some letters don't survive a command line, and because one rule can allow such a command.

import path from "node:path";
import { type Deed, type Question, read, readQuestions, whatComesOf } from "../core/index.ts";
import { type Files, handedOver } from "../files/index.ts";
import { moments } from "../server/index.ts";
import type { Around } from "./around.ts";

export const WHAT_A_FILE_SAYS = `  [
    { "at": "arrows/save-this", "who": "...", "words": "..." },          asks at this place on the map
    { "to": "<name of a question>", "who": "...", "words": "..." },      answers it
    { "delete": "<name of a question>", "answers": 2 }                   deletes it, when it has the two answers that you have read
  ]`;

/** At a link it can also say which version of the map somebody has read before they asked or answered. */
export type ToDo = Deed & { version?: number };

/** What a file says that is to be done, and what still stands in it afterwards. Null, when it says nothing like that, and then they have read why. */
export async function whatToDo({ folder, complain }: Around, its: string, { isAtALink = false } = {}): Promise<{ deeds: ToDo[]; leave: (left: readonly ToDo[]) => Promise<void> } | null> {
  const file = await handedOver(path.resolve(folder, its));
  if (!file) {
    complain(`There is no file ${its} here.`);
    return null;
  }
  const deeds = deedsIn(file.text, isAtALink);
  if (!deeds) {
    complain(`Nothing is done, because ${its} isn't a list of what to do. In JSON it looks like this, with as many as you like:\n\n${WHAT_A_FILE_SAYS}${isAtALink ? `\n\n${THE_VERSION}` : ""}`);
    return null;
  }
  return { deeds, leave: (left) => file.leave(left.length ? `${JSON.stringify(left, null, 2)}\n` : null) }; // what is done goes, or whoever hands it over again would ask it twice
}

export const THE_VERSION = `At a link, whoever asks or answers can also say which version of the map they have read: "version": 14`;

/** One line for what was done. */
export const wasDone = (deed: Deed, question: Pick<Question, "id" | "at">) => ("at" in deed ? `Asked at ${question.at}: ${question.id}` : `${"to" in deed ? "Answered" : "Deleted"}: ${question.id}`);

/** Whether all of it was done. "its" is the file with what to do. Without one, it gives all the questions. */
export async function questions(files: Files, around: Around, its?: string): Promise<boolean> {
  const { today, say, complain } = around;
  const there = await files.read();
  const { map } = read(there.map);
  if (map.wiki) {
    complain(`This team's questions stand in its own wiki, and not on this computer: ${map.wiki}/api/questions\nHow a program asks and answers there: https://github.com/smallboxlabs/system-map-wiki/blob/main/docs/format.md#questions`);
    return false;
  }
  if (its === undefined) {
    say(JSON.stringify({ map: map.name, questions: readQuestions(there.questions).questions }, null, 2));
    return true;
  }

  const file = await whatToDo(around, its);
  if (!file) return false;
  const { deeds } = file;
  const moment = moments();
  const when = () => ({ day: today(), moment: moment() });
  const [then, no] = [{ ...there.questions }, [] as string[]]; // first only in mind, so that all of it is done, or nothing
  for (const [i, deed] of deeds.entries()) {
    const made = whatComesOf(map, then, deed, when());
    if ("cannot" in made) no.push(`${i + 1}. ${made.cannot}`);
    else if (made.change.becomes === null) delete then[made.change.file];
    else then[made.change.file] = made.change.becomes;
  }
  if (no.length) {
    complain(`Nothing is done, because of this in ${its}:\n\n${no.join("\n")}`);
    return false;
  }

  const left: Deed[] = [];
  for (const [i, deed] of deeds.entries()) {
    const made = await files.keep((now) => whatComesOf(read(now.map).map, now.questions, deed, when()));
    if ("cannot" in made) {
      no.push(`${i + 1}. ${made.cannot}`);
      left.push(deed);
    } else say(wasDone(deed, made.question));
  }
  await file.leave(left);
  if (left.length) complain(`This wasn't done, because somebody has changed something in this moment. It still stands in ${its}, and nothing else does:\n\n${no.join("\n")}`);
  else say(`\n${its} has done its work, and is gone.`);
  return !left.length;
}

const KINDS: Record<string, "string" | "number">[] = [{ at: "string", who: "string", words: "string" }, { to: "string", who: "string", words: "string" }, { delete: "string", answers: "number" }];

/** What stands in the file, when it is a list of such things and of nothing else. Otherwise it may be any other file, and stays as it is. */
function deedsIn(text: string, isAtALink: boolean): ToDo[] | null {
  let all: unknown;
  try {
    all = JSON.parse(text.replace(/^\uFEFF/, "")); // some programs on Windows begin a file with this mark
  } catch {
    return null;
  }
  const isDeed = (x: unknown) => {
    const { version, ...its } = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
    if (version !== undefined && !(isAtALink && "words" in its && Number.isSafeInteger(version) && (version as number) > 0)) return false;
    return KINDS.some((kind) => Object.keys(its).length === Object.keys(kind).length && Object.entries(kind).every(([name, is]) => typeof its[name] === is));
  };
  return Array.isArray(all) && all.length > 0 && all.every(isDeed) ? (all as ToDo[]) : null;
}
