// The same as in the picture, and everything that it doesn't show, as a list.

import { type AnyPage, around, ended, opensAt, type Part, partNamed, partsIn, questionsAt } from "../core/index.ts";
import { hrefOf } from "./address.ts";
import { some, titleOf, useHere } from "./here.ts";

export function List() {
  const { map } = useHere();
  const outermost = map.parts.filter((p) => !partNamed(map, p.inside));
  const ours = around(map, opensAt(map) ?? "").at(-1); // it comes first
  const said = new Set<Part>();
  /** The parts as they stand in each other. One that somebody has put inside itself is there too. */
  const tree = (parts: Part[]) => {
    const fresh = [...new Set(parts)].filter((p) => !said.has(p));
    fresh.forEach((p) => said.add(p));
    return (
      fresh.length > 0 && (
        <ul>
          {fresh.map((p) => (
            <li key={p.page}>
              <Entry page={p} says={p.itsMap ? `${ended(p.responsibleFor)} It has a map of its own.` : p.responsibleFor} />
              {tree(partsIn(map, p.name))}
            </li>
          ))}
        </ul>
      )
    );
  };
  return (
    <nav className="list" aria-label="The map as a list">
      <h2>Everything on this map</h2>
      <div className="columns">
        <section>
          <h3>Parts, and what each one is responsible for</h3>
          {tree(ours ? [ours, ...outermost] : outermost)}
          {tree(map.parts)}
        </section>
        <section>
          {map.arrows.length > 0 && (
            <>
              <h3>Arrows, and what they connect</h3>
              <ul>
                {map.arrows.map((a) => (
                  <li key={a.page}>
                    <Entry page={a} says={`${a.from.map((f) => titleOf(map, f)).join(", ")} → ${titleOf(map, a.to)}`} />
                  </li>
                ))}
              </ul>
            </>
          )}
          {map.events.length > 0 && (
            <>
              <h3>What happens when</h3>
              <ul>
                {map.events.map((e) => (
                  <li key={e.page}>
                    <Entry page={e} says="" />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </nav>
  );
}

function Entry({ page, says }: { page: AnyPage; says: string }) {
  const { questions: all, open, isNew } = useHere();
  const questions = questionsAt(all, [page.page]);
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
      {says && <span className="says"> {says}</span>}
    </>
  );
}
