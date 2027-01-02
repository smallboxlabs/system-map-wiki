// The same as in the picture, and everything that it doesn't show, as a list.

import { around, opensAt, type Part, partNamed, partsIn } from "../core/index.ts";
import { Fragment } from "react";
import { hrefOf } from "./address.ts";
import { Entry, sayOf } from "./Entry.tsx";
import { Field, isLarge, type Sought, WhatWasFound } from "./Find.tsx";
import { useHere } from "./here.ts";

export function List({ sought, onSought }: Sought) {
  const { map } = useHere();
  return (
    <nav className="list" aria-label="The map as a list">
      <h2>Everything on this map</h2>
      {isLarge(map) && <Field sought={sought} onSought={onSought} />}
      {isLarge(map) && sought.trim() ? <WhatWasFound sought={sought} /> : <AllOfIt />}
    </nav>
  );
}

function AllOfIt() {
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
              <Entry page={p} says={sayOf(map, p)} />
              {tree(partsIn(map, p.name))}
            </li>
          ))}
        </ul>
      )
    );
  };
  return (
    <div className="columns">
      <section>
        <h3>{map.parts.some((p) => p.whatItIs) ? "Parts, and a few words about each one" : "Parts, and what each one is responsible for"}</h3>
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
                  <Entry page={a} says={sayOf(map, a)} />
                </li>
              ))}
            </ul>
          </>
        )}
        {map.groups.length > 0 && (
          <>
            <h3>Groups, and what belongs to them</h3>
            <ul>
              {map.groups.map(({ name, title }) => {
                const its = map.parts.filter((p) => p.groups.includes(name));
                return (
                  <li key={name}>
                    {title}
                    <span className="says">
                      {" "}
                      {its.length ? its.map((p, i) => <Fragment key={p.name}>{i > 0 && ", "}<a href={hrefOf(`/${p.page}`)}>{p.title}</a></Fragment>) : "nothing yet"}
                    </span>
                  </li>
                );
              })}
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
  );
}
