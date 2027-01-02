// What is different on the map for whoever sits here, since they were here last. This browser remembers that, and nobody else hears of it.

import { useEffect, useMemo, useRef, useState } from "react";
import { type AnyPage, asItIs, type AsItWas, dayInWords, type Differences, differentSince, type New, newOn, type Question, type SystemMap, withThisAsItIs } from "../core/index.ts";
import { whenSomebodyMoves } from "./in-sight.ts";
import { keepLast, type Last, lastHere } from "./remembered.ts";
import { today } from "./today.ts";

export type Since = {
  /** When nothing was different to them last: "since 28 December 2026". */
  day: string;
  /** What they haven't opened yet. What the words of the map mean, and what is gone, they only read, so that stays in here until they come the next time. */
  left: Differences;
  /** Is anything on the map different since then, also when they have opened it by now? */
  isAny: boolean;
  /** What is new on a page since this visit began. It stays new until the next one, so somebody can look twice. */
  on: (page: AnyPage) => New | null;
  /** The questions as they were then. */
  asked: Last["asked"];
  /** They don't want to open each of them. */
  onSeenAll: () => void;
};

/** Many have the wiki open for days. Whoever comes back to it after that time is here anew. */
const AWAY = 60 * 60_000;
/** The list on the first page, when it isn't folded. */
export const LISTED = ".different[open]";

const NOTHING: Differences = { pages: [], words: [], gone: 0 };
const isNothing = ({ pages, words, gone }: Differences) => !pages.length && !words.length && !gone;
const AS_IT_WAS: New = { its: new Set(), lost: 0 };

/** "where" is the place under which this browser remembers the map. Null: it doesn't. "page" is the one that somebody has in front of them, when there is one. */
export function useSince(map: SystemMap, questions: readonly Question[], where: string | null, page: AnyPage | undefined): Since {
  const asked = useMemo<Last["asked"]>(() => Object.fromEntries(questions.map((q) => [q.id, q.answers.length])), [questions]);
  const [first] = useState<Last>(() => ({ day: today(), was: asItIs(map), asked })); // whoever is here for the first time hasn't missed anything
  const kept = () => (where === null ? null : lastHere(where));
  const [began, setBegan] = useState(() => kept() ?? first); // how it was to them when this visit began
  const [last, setLast] = useState(began); // and how they have seen it by now

  const differs = (was: AsItWas) => (where === null ? NOTHING : differentSince(map, was));
  const left = useMemo(() => differs(last.was), [map, last, where]);
  const then = useMemo(() => differs(began.was), [map, began, where]);
  const knows = useMemo(() => JSON.stringify(last.asked) === JSON.stringify(asked), [last, asked]); // all questions that stand there

  /** What stands in front of them now they have seen. */
  const sees = () => {
    const isOpen = page !== undefined && left.pages.some((its) => its.page === page);
    const isListed = (left.words.length > 0 || left.gone > 0) && document.querySelector(LISTED) !== null;
    if (where === null || (last !== first && knows && !isOpen && !isListed)) return;
    const its = kept() ?? last; // in another window they can have seen more
    let was = its.was;
    if (page) was = withThisAsItIs(was, map, page);
    if (isListed) was = withThisAsItIs(was, map);
    const now = { day: isNothing(differentSince(map, was)) ? today() : its.day, was, asked };
    keepLast(where, now);
    setLast(now);
  };
  const moved = useRef(Date.now());
  const opened = useRef(page?.page);
  useEffect(() => {
    if (opened.current !== page?.page) sees(); // they have gone there themselves
    opened.current = page?.page;
    return whenSomebodyMoves(() => {
      const wasAway = Date.now() - moved.current > AWAY;
      moved.current = Date.now();
      if (wasAway) setBegan(kept() ?? last);
      sees();
    });
  });

  return useMemo(
    () => ({
      day: began.day === today() ? "since earlier today" : `since ${dayInWords(began.day)}`,
      left: { ...then, pages: left.pages },
      isAny: !isNothing(then),
      on: (its) => (where === null ? AS_IT_WAS : newOn(its, began.was)),
      asked: began.asked,
      onSeenAll: () => {
        const now = { day: today(), was: asItIs(map), asked };
        if (where !== null) keepLast(where, now);
        setLast(now);
        setBegan({ ...now, asked: began.asked }); // a question is still new to them
      },
    }),
    [map, asked, where, began, left, then],
  );
}
