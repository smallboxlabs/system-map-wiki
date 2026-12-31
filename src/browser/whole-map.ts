// The whole map in one file of plain text, for whoever wants to keep how it is now, or give all of it to an AI. It names nobody who has asked or answered.

import { fileOf, forOthers, inOneFile, nameOfOneFile, textOf } from "../core/index.ts";
import { saveWords } from "./clipboard.ts";
import type { Here } from "./here.ts";
import { fileFromTheServer } from "./server.ts";

/** Saves it where this browser saves everything, or says why there is nothing to save. */
export async function saveWholeMap({ map, questions, sent, number, toTry, texts, isWhole }: Here): Promise<{ cannot: string } | null> {
  const file = async () => {
    if (!texts) return fileFromTheServer();
    const asked = Object.fromEntries(questions.map((q) => [fileOf(q), textOf(q)]));
    const its = { day: sent, ...(number && { number }), ...(toTry && { toTry }) };
    const text = inOneFile({ ...its, map: texts, questions: forOthers({ map: {}, questions: asked }, { withAnswers: true, withNames: false }).questions }, { isWhole });
    return { name: nameOfOneFile({ name: map.name, ...its }), text };
  };
  const its = await file();
  if ("cannot" in its) return its;
  saveWords(its.text, its.name);
  return null;
}
