// One field to ask, at the place where somebody stumbled. When nobody can ask here, it says why, and what helps.

import { type AnyPage, type Question, questionsAt } from "../core/index.ts";
import { MOST_QUESTIONS } from "../links/index.ts";
import { whyShut } from "./at-this-link.ts";
import { Field, type Typed } from "./Fields.tsx";
import { type Here, useHere } from "./here.ts";
import { IS_SENT } from "./sent.ts";
import { usePhone } from "./window.ts";

const WHAT = { parts: "this part", arrows: "this arrow", events: "this event" };

const FULL =
  "A hundred questions are open here, and there is no room for more. This is a place to ask something and settle it, and no list that only grows. As soon as one is resolved, it goes, and there is room for the next. Until then you can answer the ones that are there.";

function whyNot({ ways, link }: Here): string {
  if (!ways) return IS_SENT ? "This link is only to read. To ask here, you need a link to ask from whoever has sent it." : ""; // whoever has opened it on their own computer has no link in front of them
  if (link?.is === "shut") return whyShut(link);
  return link && link.open >= MOST_QUESTIONS ? FULL : "";
}

export function Ask({ page, typed, onAsked }: { page: AnyPage; typed: Typed; onAsked: (question: Question) => Promise<void> }) {
  const [here, isPhone] = [useHere(), usePhone()];
  const { questions, ways } = here;
  const why = whyNot(here);
  if (why && !typed.words(page.page)) return <p className="ask quiet">{why}</p>; // what somebody has typed never goes by itself
  if (!ways) return null;
  const what = WHAT[page.kind];
  const hasSome = questionsAt(questions, [page.page]).length > 0; // then this field is easily taken for the one to answer in
  return (
    <Field
      className="ask"
      field={page.page}
      label={`What ${hasSome ? "else " : ""}is not clear about ${what}?`}
      placeholder={`I don't understand ${what}.`}
      isShort={isPhone}
      by="Asked by"
      does="Ask"
      typed={typed}
      send={(said) => ways.ask({ at: page.page, ...said })}
      onSaved={onAsked}
    />
  );
}
