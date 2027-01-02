// Puts a whole map into one file of plain text: to keep how it stands today, because the hub keeps no older versions, or to give all of it to an AI.

import path from "node:path";
import { dayInWords, forOthers, inOneFile, type InOneFile, nameOfOneFile, OPENS_AT, read } from "../core/index.ts";
import { type Files, oneFile } from "../files/index.ts";
import { type Around, some } from "./around.ts";
import { whatIsInside } from "./inside.ts";
import { nameOf, oneThatOpens, withTheTalk } from "./links.ts";
import { goAlongIn, whatIsIn } from "./sending.ts";

/** "as" is what they want to call the file. "talk" says what goes in of what people have asked: only the questions, everything, or nothing. */
export type Wanted = { as: string | undefined; talk: "questions" | "all" | "none" };

export async function save(files: Files, around: Around, wanted: Wanted): Promise<boolean> {
  const { map, questions } = await files.read();
  const { wrong } = read(map);
  if (wrong.length) {
    around.complain(`${some(wrong.length, "thing")} on this map ${wrong.length === 1 ? "is" : "are"} wrong, so it isn't saved. What ${wrong.length === 1 ? "it is" : "they are"}: npx system-map-wiki check`);
    return false;
  }
  return write(around, { day: around.today(), map, questions }, wanted, "npx system-map-wiki save <name>");
}

/** A map as it stands at its links, with the number of that version, and with what people have asked there: one of theirs by its short name, or the one inside a box of this map, by the page of that box. */
export async function saveWhatIsSent(files: Files | null, around: Around, name: string, wanted: Wanted): Promise<boolean> {
  const its = files && name.startsWith("parts/") ? await whatIsInside(files, around, name) : await oneOfTheirs(around, name);
  if (!its) return false;
  return write(around, await withTheTalk(its.sent, wanted.talk === "none" ? null : its.asked), wanted, `npx system-map-wiki save <name> --of ${name}`);
}
async function oneOfTheirs(around: Around, name: string) {
  const its = await oneThatOpens(around, name);
  return its && { sent: await its.me.get(its.one.address), asked: its.canAsk ? await its.me.questionsAt(its.one.address) : null };
}

/** Only what may leave the house goes into the file, because somebody can give it to anybody. "again" is what they type for another name. */
function write({ folder, say, complain }: Around, { map: texts, questions, day, number, toTry }: InOneFile, { as, talk }: Wanted, again: string): boolean {
  const { map, wrong, look } = read(texts);
  const withAnswers = talk === "all";
  const its = { day, ...(number && { number }), ...(toTry && { toTry }), ...forOthers({ map: texts, questions: talk === "none" ? {} : questions }, { withAnswers, withInstructions: toTry ?? false }) };
  const name = as ?? nameOfOneFile({ name: nameOf(map), day, ...(number && { number }) });
  const place = path.resolve(folder, name);
  if (!oneFile(place).make(inOneFile(its, { isWhole: !wrong.length, meaning: map }))) {
    complain(`There is a file ${name} here already, and nothing is written over it. Say another name: ${again}`);
    return false;
  }
  say([
    `${number ? `Version ${number} of this map, as it was sent on ${dayInWords(day)}, stands` : "The whole map stands"} in one file of plain text now. Whoever gets it can read all of it:`,
    "",
    ...whatIsIn(map, its, { withAnswers, goAlong: goAlongIn(look) }),
    "",
    `  ${place}`,
    "",
    `Nothing was sent. An AI can read the file as it is. To look at it as a map again, choose it at ${OPENS_AT}, which sends nothing of it either. Or type this in its folder:`,
    `npx system-map-wiki open ${/\s/.test(name) ? `"${name}"` : name}`,
  ].join("\n"));
  return true;
}
