// Puts a whole map into one file of plain text: to keep how it stands today, because the hub keeps no older versions, or to give all of it to an AI.

import path from "node:path";
import { forOthers, inOneFile, nameOfOneFile, read } from "../core/index.ts";
import { type Files, oneFile } from "../files/index.ts";
import { type Around, some } from "./around.ts";
import { goAlongIn, nameOf, whatIsIn } from "./links.ts";

/** "as" is what they want to call the file. "talk" says what goes in of what people have asked: only the questions, everything, or nothing. */
export async function save(files: Files, { folder, today, say, complain }: Around, { as, talk }: { as: string | undefined; talk: "questions" | "all" | "none" }): Promise<boolean> {
  const texts = await files.read();
  const { map, wrong, look } = read(texts.map);
  if (wrong.length) {
    complain(`${some(wrong.length, "thing")} on this map ${wrong.length === 1 ? "is" : "are"} wrong, so it isn't saved. What it is: npx system-map-wiki check`);
    return false;
  }
  const withAnswers = talk === "all";
  const its = { day: today(), ...forOthers({ map: texts.map, questions: talk === "none" ? {} : texts.questions }, { withAnswers }) };
  const name = as ?? nameOfOneFile({ name: nameOf(map), day: its.day });
  const place = path.resolve(folder, name);
  if (!oneFile(place).make(inOneFile(its))) {
    complain(`There is a file ${name} here already, and nothing is written over it. Say another name: npx system-map-wiki save <name>`);
    return false;
  }
  say([
    "The whole map stands in one file of plain text now. Whoever gets it can read all of it:",
    "",
    ...whatIsIn(map, its, { withAnswers, goAlong: goAlongIn(look) }),
    "",
    `  ${place}`,
    "",
    "Nothing was sent. An AI can read the file as it is. To look at it as a map again, type this in its folder:",
    `npx system-map-wiki open ${/\s/.test(name) ? `"${name}"` : name}`,
  ].join("\n"));
  return true;
}
