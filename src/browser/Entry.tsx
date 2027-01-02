// One line of the list: the name of a place, what is new there, and what it is.

import type { ReactNode } from "react";
import { type AnyPage, ended, influenceInShort, questionsAt, type SystemMap, underItsName } from "../core/index.ts";
import { hrefOf } from "./address.ts";
import { some, titleOf, useHere } from "./here.ts";

/** What stands behind a name: what a part is, and what an arrow connects. */
export const sayOf = (map: SystemMap, page: AnyPage): string =>
  page.kind === "parts"
    ? page.itsMap
      ? `${ended(underItsName(page))} It has a map of its own.`
      : underItsName(page)
    : page.kind === "arrows"
      ? [`${page.from.map((f) => titleOf(map, f)).join(", ")} → ${titleOf(map, page.to)}`, influenceInShort(page)].filter(Boolean).join(": ")
      : "";

export function Entry({ page, says }: { page: AnyPage; says: ReactNode }) {
  const { questions: all, open, isNew, since } = useHere();
  const questions = questionsAt(all, [page.page]);
  const different = since.left.pages.find((its) => its.page === page);
  return (
    <>
      <a href={hrefOf(`/${page.page}`)} aria-current={page.page === open ? "page" : undefined}>
        {page.title}
      </a>
      {questions.length > 0 && (
        <span className={questions.some(isNew) ? "mark new" : "mark"} role="img" aria-label={some(questions.length, "question")}>
          ?
        </span>
      )}
      {different && <span className="fresh"> {different.isNew ? "new" : "changed"}</span>}
      {says && <span className="says"> {says}</span>}
    </>
  );
}
