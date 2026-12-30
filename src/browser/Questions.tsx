// All questions, one line for each, the oldest first.

import { inShort, pageAt, type Question } from "../core/index.ts";
import { hrefOf } from "./address.ts";
import { Mark } from "./Asked.tsx";
import { some, useHere } from "./here.ts";
import { IS_TO_TRY } from "./server.ts";
import { TheTeams } from "./TheTeams.tsx";

export function Questions() {
  const { map, questions, shared, sent, question: open, isNew } = useHere();
  /** What a visitor has written in the example online is gone when they load it again, and then its own address would lead nowhere. Its place is always there. */
  const wayTo = (q: Question) => hrefOf(IS_TO_TRY && isNew(q) ? `/${q.at}` : `/questions/${q.id}`);
  const isLost = (at: string) => pageAt(map, at) === undefined;
  const groups = [
    { heading: "Nobody has answered yet", of: questions.filter((q) => !isLost(q.at) && !q.answers.length) },
    { heading: "Somebody has answered", of: questions.filter((q) => !isLost(q.at) && q.answers.length) },
    { heading: "Their place isn't on the map any more", of: questions.filter((q) => isLost(q.at)) },
  ];
  return (
    <nav className="list" aria-label="All questions">
      <h2>{questions.length ? "Questions" : "Nobody has asked anything yet"}</h2>
      {!questions.length && !sent && <p>Click something on the map. At the foot of its page you can ask.</p>}
      {!shared && map.wiki && <p>Here stands only what was asked on this computer. What your team asks stands in <TheTeams at="questions" />.</p>}
      {groups.map(
        ({ heading, of }, i) =>
          of.length > 0 && (
            <section key={heading}>
              <h3>{heading}</h3>
              {i === 1 && !sent && (
                <p className="quiet">
                  These are deleted when the map has the answer. For that, a developer types <code>/update-map</code> in the map's project, and says yes to what{" "}
                  {map.keptBy} would change. Where nobody has decided, the question stays.
                </p>
              )}
              <ul className="all">
                {of.map((q) => (
                  <li key={q.id}>
                    <Mark q={q} />
                    <a href={wayTo(q)} aria-current={q.id === open ? "page" : undefined}>
                      {inShort(q.words)}
                    </a>
                    <span className="says">
                      {q.answers.length > 0 && ` ${some(q.answers.length, "answer")},`} at {pageAt(map, q.at)?.title ?? q.at}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </nav>
  );
}
