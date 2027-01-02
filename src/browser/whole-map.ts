// The whole map in one file of plain text, for whoever wants to keep how it is now, or give all of it to an AI. It names nobody who has asked or answered, unless the map has come in such
// a file: then it goes back as it came, with everything that was added here.

import { forOthers, givenBack, inOneFile, nameOfOneFile } from "../core/index.ts";
import { saveWords } from "./clipboard.ts";
import { inFiles } from "./from-a-file.ts";
import type { Here } from "./here.ts";
import { fileFromTheServer } from "./server.ts";

function asOneFile({ map, questions, sent, number, toTry, texts, isWhole, file }: Here): string {
  const asked = inFiles(questions);
  const its = { day: sent, ...(number && { number }), ...(toTry && { toTry }), map: texts! };
  if (file) return inOneFile({ ...its, questions: { ...file.unread, ...asked } }, { isWhole: !file.isCut, meaning: map });
  return inOneFile({ ...its, questions: forOthers({ map: {}, questions: asked }, { withAnswers: true, withNames: false }).questions }, { isWhole, meaning: map });
}

/** What stands in the file, and what it is called. Or why there is none. */
export async function wholeMap(here: Here): Promise<{ name: string; text: string } | { cannot: string }> {
  const { map, sent, number, texts } = here;
  return texts ? { name: nameOfOneFile({ name: map.name, day: sent, ...(number && { number }) }), text: asOneFile(here) } : fileFromTheServer();
}

/** Saves it where this browser saves everything, or says why there is nothing to save. */
export async function saveWholeMap(here: Here): Promise<{ cannot: string } | null> {
  const its = await wholeMap(here);
  if ("cannot" in its) return its;
  saveWords(its.text, its.name);
  return null;
}

/** The same for the chat in which an AI has written the map: in front stands what is wrong, what people stumble over, and that somebody has asked something. */
export const forItsWriter = (here: Here): string => givenBack({ file: asOneFile(here), wrong: here.file?.wrong ?? [], look: here.file?.look ?? [], waiting: here.questions.filter((q) => !q.answers.length).length });
