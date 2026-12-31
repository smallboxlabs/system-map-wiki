// What stands on this page now, wherever it came from. In a map that somebody has sent to try, what people ask and answer is added only here: nobody
// else sees it, and it is gone when they load the page again.

import { useState } from "react";
import { answer, ask, fileOf, type Question } from "../core/index.ts";
import type { Everything, Now, Sent, Ways } from "./server.ts";

export function useThisPage() {
  const [now, setNow] = useState<Now>({ all: null, trouble: "" });
  const [its] = useState(() => {
    let newest: Everything | null = null; // whoever has just saved something asks for it before the page is drawn again
    const tell = (news: Partial<Now>) => {
      newest = news.all ?? newest;
      setNow((old) => ({ ...old, ...news }));
    };
    return { tell, newest: () => newest, ways: onlyHere(() => newest!, (questions) => tell({ all: { ...newest!, questions } })) };
  });
  return { now, ...its };
}

/** The day it is for whoever sits here, as it stands in the file of a question: "2026-12-29". */
export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

function onlyHere(now: () => Everything, become: (questions: Question[]) => void): Ways {
  const put = (made: Question | { cannot: string }, how: (questions: Question[], made: Question) => Question[]): Sent => {
    if ("cannot" in made) return made;
    become(how(now().questions, made));
    return { question: made };
  };
  return {
    ask: async ({ at, who = "", words }) => {
      const { map, questions } = now();
      const there = Object.fromEntries(questions.map((q) => [fileOf(q), ""]));
      return put(ask(map, there, { at, who, words, day: today(), moment: Date.now().toString(36) }), (all, made) => [...all, made]);
    },
    answer: async (id, { who = "", words }) => {
      const asked = now().questions.find((q) => q.id === id);
      if (!asked) return { cannot: "This question isn't there any more." };
      return put(answer(asked, { who, words, day: today() }), (all, made) => all.map((q) => (q.id === id ? made : q)));
    },
    remove: async (question) => put(question, (all) => all.filter((q) => q.id !== question.id)),
  };
}
