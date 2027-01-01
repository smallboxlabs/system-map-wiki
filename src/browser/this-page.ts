// What stands on this page now, wherever it came from. In a map that somebody has sent to try, or that came in a file, what people ask and answer is added only
// here, and nobody else sees it.

import { useState } from "react";
import { answer, ask, fileOf, type Question } from "../core/index.ts";
import type { Everything, Now, Sent, Ways } from "./server.ts";
import { today } from "./today.ts";

/** "changed" hears of it when somebody has asked, answered or deleted something that is only here. */
export function useThisPage(changed?: (questions: Question[], all: Everything) => void) {
  const [now, setNow] = useState<Now>({ all: null, trouble: "" });
  const [its] = useState(() => {
    let newest: Everything | null = null; // whoever has just saved something asks for it before the page is drawn again
    const tell = (news: Partial<Now>) => {
      newest = news.all ?? newest;
      setNow((old) => ({ ...old, ...news }));
    };
    const become = (questions: Question[]) => (changed?.(questions, newest!), tell({ all: { ...newest!, questions } }));
    return { tell, newest: () => newest, ways: onlyHere(() => newest!, become) };
  });
  return { now, ...its };
}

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
