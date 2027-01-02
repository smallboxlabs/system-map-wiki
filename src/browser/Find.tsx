// On top of the list of a large map: a field for a word, and every place that says it. What somebody types there goes nowhere.

import { type KeyboardEvent, type ReactNode, useMemo } from "react";
import { type Found, findIn, placesToFind, questionsToFind, type SystemMap } from "../core/index.ts";
import { some, useHere } from "./here.ts";
import { Entry, sayOf } from "./Entry.tsx";
import { OneLine } from "./Questions.tsx";

const LARGE = 15; // on a smaller map the whole list is in sight
const MOST = 50; // nobody reads more of them
const FIND = "Find a word on this map";

export const isLarge = ({ parts, arrows, events }: SystemMap) => parts.length + arrows.length + events.length >= LARGE;

export type Sought = { sought: string; onSought: (now: string) => void };

export function Field({ sought, onSought }: Sought) {
  const does = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    const first = ["Enter", "ArrowDown"].includes(e.key) && document.querySelector<HTMLElement>(".found a");
    if (!first && (e.key !== "Escape" || !sought)) return; // in an empty field Escape leads back to the map, as everywhere
    e.preventDefault();
    if (first) first.focus();
    else onSought("");
  };
  return (
    <search>
      <input type="search" aria-label={FIND} placeholder={FIND} autoComplete="off" value={sought} onChange={(e) => onSought(e.target.value)} onKeyDown={does} />
    </search>
  );
}

/** Each of them leads to its place, and the list stays as it is meanwhile. */
export function WhatWasFound({ sought }: Pick<Sought, "sought">) {
  const { map, questions } = useHere();
  const [all, asked] = [useMemo(() => placesToFind(map), [map]), useMemo(() => questionsToFind(questions), [questions])];
  const [places, inQuestions] = [findIn(all, sought), findIn(asked, sought)];
  return (
    <div className="found">
      <p role="status" className="quiet">
        {!places.length && !inQuestions.length ? "Nothing on this map says that" : [places.length > 0 && some(places.length, "place"), inQuestions.length > 0 && some(inQuestions.length, "question")].filter(Boolean).join(" and ")}
      </p>
      <ul>
        {places.slice(0, MOST).map(({ its, says }) =>
          "word" in its ? (
            <li key={`the word ${its.word}`}>
              <strong>{its.word}</strong> <span className="says">{says.length ? <Around says={says} /> : its.means}</span>
            </li>
          ) : (
            <li key={its.page}>
              <Entry page={its} says={its.kind === "arrows" ? <>{sayOf(map, its)}{says.length > 0 && <>: <Around says={says} /></>}</> : says.length ? <Around says={says} /> : sayOf(map, its)} />
            </li>
          ),
        )}
      </ul>
      {places.length > MOST && <AndMore n={places.length - MOST} />}
      {inQuestions.length > 0 && (
        <>
          <h3>Questions</h3>
          <ul className="all">
            {inQuestions.slice(0, MOST).map(({ its, says }) => (
              <OneLine key={its.id} q={its}>
                {says.length > 0 && <> <Around says={says} /></>}
              </OneLine>
            ))}
          </ul>
          {inQuestions.length > MOST && <AndMore n={inQuestions.length - MOST} />}
        </>
      )}
    </div>
  );
}

const AndMore = ({ n }: { n: number }): ReactNode => <p className="quiet">And {n} more. With one more word there are fewer.</p>;
const Around = ({ says }: Pick<Found<unknown>, "says">) => says.map(({ words, isIt }, i) => <span key={i}>{i > 0 && " "}{isIt ? <mark>{words}</mark> : words}</span>);
