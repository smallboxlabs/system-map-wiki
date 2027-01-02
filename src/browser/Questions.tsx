// All questions, one line for each, the oldest first.

import type { ReactNode } from "react";
import { inShort, pageAt, type Question } from "../core/index.ts";
import { hrefOf } from "./address.ts";
import { Mark } from "./Asked.tsx";
import { canAsk, some, useHere } from "./here.ts";
import { TheTeams } from "./TheTeams.tsx";

/** One question. Its whole line leads there. */
export function OneLine({ q, children }: { q: Question; children?: ReactNode }) {
  const { map, toTry, question: open, isNew } = useHere();
  const wayTo = toTry && isNew(q) ? `/${q.at}` : `/questions/${q.id}`; // what somebody writes in a map to try is gone when they load it again, and then its own address would lead nowhere. Its place is always there
  return (
    <li>
      <Mark q={q} />
      <a href={hrefOf(wayTo)} aria-current={q.id === open ? "page" : undefined}>
        {inShort(q.words)}
      </a>
      <span className="says">
        {children || `${q.answers.length ? ` ${some(q.answers.length, "answer")},` : ""} at ${pageAt(map, q.at)?.title ?? q.at}`}
      </span>
    </li>
  );
}

export function Questions() {
  const here = useHere();
  const { map, questions, shared, sent, link } = here;
  const isLost = (at: string) => pageAt(map, at) === undefined;
  const groups = [
    { heading: "Nobody has answered yet", of: questions.filter((q) => !isLost(q.at) && !q.answers.length) },
    { heading: "Somebody has answered", of: questions.filter((q) => !isLost(q.at) && q.answers.length) },
    { heading: "Their place isn't on the map any more", of: questions.filter((q) => isLost(q.at)) },
  ];
  return (
    <nav className="list" aria-label="All questions">
      <h2>{questions.length ? "Questions" : "Nobody has asked anything yet"}</h2>
      {!questions.length && canAsk(here) && <p>Click something on the map. At the foot of its page you can ask.</p>}
      {!shared && map.wiki && <p>Here stands only what was asked on this computer. What your team asks stands in <TheTeams at="questions" />.</p>}
      {groups.map(
        ({ heading, of }, i) =>
          of.length > 0 && (
            <section key={heading}>
              <h3>{heading}</h3>
              {i === 1 && !sent && (
                <p className="quiet">
                  These are deleted when the map has the answer. For that, a developer asks {map.keptBy} to bring the map up to date, such as with <code>/update-map</code>, and says yes to
                  what would change. Where nobody has decided, the question stays.
                </p>
              )}
              {i === 1 && link?.canDelete && link.is === "open" && <p className="quiet">When the map has the answer, send the new version. Then delete the question.</p>}
              <ul className="all">
                {of.map((q) => (
                  <OneLine key={q.id} q={q} />
                ))}
              </ul>
            </section>
          ),
      )}
      {link && link.unread > 0 && (
        <p className="quiet unread">
          {some(link.unread, "thing")} that somebody has put here can't be read: this page doesn't know how {link.unread === 1 ? "it is" : "they are"} written.
          {link.isTheirs && " When somebody fills this place with nonsense, end the link that they have. What was asked with it can go at the same time."}
        </p>
      )}
    </nav>
  );
}
