// One field to ask, at the place where somebody stumbled.

import { type AnyPage, type Question, questionsAt } from "../core/index.ts";
import { Field, type Typed } from "./Fields.tsx";
import { useHere } from "./here.ts";
import type { Ways } from "./server.ts";
import { usePhone } from "./window.ts";

const WHAT = { parts: "this part", arrows: "this arrow", events: "this event" };

export function Ask({ page, ways, typed, onAsked }: { page: AnyPage; ways: Ways; typed: Typed; onAsked: (question: Question) => Promise<void> }) {
  const { questions } = useHere();
  const what = WHAT[page.kind];
  const hasSome = questionsAt(questions, [page.page]).length > 0; // then this field is easily taken for the one to answer in
  return (
    <Field
      className="ask"
      field={page.page}
      label={`What ${hasSome ? "else " : ""}is not clear about ${what}?`}
      placeholder={`I don't understand ${what}.`}
      isShort={usePhone()}
      by="Asked by"
      does="Ask"
      typed={typed}
      send={(said) => ways.ask({ at: page.page, ...said })}
      onSaved={onAsked}
    />
  );
}
