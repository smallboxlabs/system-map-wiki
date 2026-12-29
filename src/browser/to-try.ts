// The example that everybody can try online. It stands in the place of server.ts there, because there is no server: the map and its questions have come
// with the page. What somebody writes stays on their own page. Nobody else sees it, and it is gone when they load the page again.

import { useSyncExternalStore } from "react";
import { answer, ask, fileOf, type Question } from "../core/index.ts";
import type { Everything, Sent, Words } from "./server.ts";

declare const THE_EXAMPLE: Everything; // vite.to-try.config.ts writes it in here

export const IS_TO_TRY = true;

let all: Everything = THE_EXAMPLE;
const listening = new Set<() => void>();
function listen(tell: () => void) {
  listening.add(tell);
  return () => void listening.delete(tell);
}
export const useWiki = () => ({ all: useSyncExternalStore(listen, () => all), trouble: "", askNow: async () => all });

function become(questions: Question[]) {
  all = { ...all, questions };
  for (const tell of listening) tell();
}

/** The day it is for whoever sits here, as it stands in the file of a question: "2026-12-29". */
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

export async function sendQuestion({ at, who = "", words }: Words & { at: string }): Promise<Sent> {
  const there = Object.fromEntries(all.questions.map((q) => [fileOf(q), ""]));
  const question = ask(all.map, there, { at, who, words, day: today(), moment: Date.now().toString(36) });
  if ("cannot" in question) return question;
  become([...all.questions, question]);
  return { question };
}

export async function sendAnswer(id: string, { who = "", words }: Words): Promise<Sent> {
  const asked = all.questions.find((q) => q.id === id);
  if (!asked) return { cannot: "This question isn't there any more." };
  const question = answer(asked, { who, words, day: today() });
  if ("cannot" in question) return question;
  become(all.questions.map((q) => (q === asked ? question : q)));
  return { question };
}

export async function deleteQuestion(question: Question): Promise<Sent> {
  become(all.questions.filter((q) => q.id !== question.id));
  return { question };
}

({ IS_TO_TRY, useWiki, sendQuestion, sendAnswer, deleteQuestion }) satisfies typeof import("./server.ts"); // whatever the page wants from the one, the other has too
