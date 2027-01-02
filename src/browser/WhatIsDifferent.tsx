// On the first page: what is different on the map since somebody was here last, and the way to each of it.

import { inARow } from "../core/index.ts";
import { hrefOf } from "./address.ts";
import { some, titleOf, useHere } from "./here.ts";

const MOST = 100; // nobody reads more of them at once
const AT_ONCE = 3; // more than that stand there when somebody clicks

/** What they open goes from here. What the words of the map mean has no page of its own, so that stands right here. */
export function WhatIsDifferent() {
  const { map, since } = useHere();
  const { left: { pages, words, gone }, day, onSeenAll } = since;
  const n = pages.length + words.length + gone;
  if (!n) return null;
  return (
    <details className="different" open={n <= AT_ONCE}>
      <summary>
        {some(n, "thing")} {n === 1 ? "has" : "have"} changed {day}
      </summary>
      <ul>
        {pages.slice(0, MOST).map(({ page, isNew }) => (
          <li key={page.page}>
            <a href={hrefOf(`/${page.page}`)}>{page.title}</a>
            {isNew && " (new)"}
            {page.kind === "arrows" && <span className="says"> {`${inARow(page.from.map((name) => titleOf(map, name)))} → ${titleOf(map, page.to)}`}</span>}
          </li>
        ))}
        {pages.length > MOST && <li>And {pages.length - MOST} more places</li>}
        {words.map(({ word, means }) => (
          <li key={word}>
            <strong>{word}</strong>: {means}
          </li>
        ))}
        {gone > 0 && <li>{gone === 1 ? "A place isn't" : `${gone} places aren't`} on the map any more</li>}
      </ul>
      <button type="button" className="or" onClick={onSeenAll}>
        I have seen them all
      </button>
    </details>
  );
}
