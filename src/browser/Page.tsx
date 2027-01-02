// The page of what was clicked: what it says, and everything that belongs to it.

import { Fragment, type ReactNode, useMemo } from "react";
import { type AnyPage, around, type Arrow, ended, influenceOf, inShort, type Known, level, opensAt, type Part, partNamed, partsIn, type Section, seenIn, sentence, whatItGets, wordsOnPage } from "../core/index.ts";
import { hrefOf } from "./address.ts";
import { titleOf, useHere } from "./here.ts";
import { Inside } from "./Inside.tsx";
import { Said } from "./Said.tsx";
import { insideOf } from "./where.ts";

/** Its own words come first, then what people ask about it, and at the end the ways to everything around it. */
export function Page({ page, children }: { page: AnyPage; children: ReactNode }) {
  const { map } = useHere();
  const events = map.events.filter((e) => e.steps.some((s) => s.at.includes(page.page)));
  return (
    <>
      {page.kind === "arrows" ? <ArrowTop arrow={page} /> : page.kind === "parts" ? <PartTop part={page} /> : <Top above="what happens when" title={page.title} />}
      <div className={page.kind === "events" ? "steps" : undefined}>
        {page.kind !== "arrows" && <Said of={page.before} />}
        <Sections of={page.sections} />
      </div>
      <WordsHere on={page} />
      <HowWeKnow of={page.knownFrom} />
      {children}
      {page.kind === "parts" && <WhatBelongsToIt part={page} />}
      <Links heading="What happens here" to={events} />
    </>
  );
}

/** What stands above the words of every page. The keyboard comes here when a page opens. */
export function Top({ above, title }: { above: ReactNode; title: string }) {
  return (
    <>
      <p className="above">{above}</p>
      <h2 id="title" tabIndex={-1}>
        {title}
      </h2>
    </>
  );
}

const Under = ({ heading, children }: { heading: string; children: ReactNode }) => (
  <section>
    <h3>{heading}</h3>
    {children}
  </section>
);

export const Sections = ({ of }: { of: readonly Section[] }) =>
  of.map((s) => (
    <Under key={s.line} heading={s.name}>
      <Said of={s.of} />
    </Under>
  ));

/** What some words on a page mean in this system. It is one click away, so it holds up nobody who knows them. */
export function WordsHere({ on }: { on: AnyPage }) {
  const { map } = useHere();
  const words = useMemo(() => wordsOnPage(map, on), [map, on]);
  if (!words.length) return null;
  return (
    <details className="words-here">
      <summary>What some words mean here</summary>
      <ul>
        {words.map(({ word, means }) => (
          <li key={word}>
            <strong>{word}</strong>: {means}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** How somebody knows what this page says. Hardly anybody asks, so it is one click away. */
function HowWeKnow({ of }: { of: readonly Known[] }) {
  if (!of.length) return null;
  return (
    <details className="words-here">
      <summary>How we know this</summary>
      <ul>
        {of.map(({ about, from }, i) => (
          <li key={i}>
            "{inShort(about)}"
            <Said of={from} />
          </li>
        ))}
      </ul>
    </details>
  );
}

const Fact = ({ heading, says }: { heading: string; says: string }) =>
  says && (
    <Under heading={heading}>
      <p>{sentence(says)}</p>
    </Under>
  );

function Links({ heading, to, children }: { heading: string; to: { page: string; title: string }[]; children?: ReactNode }) {
  if (!to.length) return null;
  return (
    <Under heading={heading}>
      <ul>
        {to.map((p) => (
          <li key={p.page}>
            <a href={hrefOf(`/${p.page}`)}>{p.title}</a>
          </li>
        ))}
      </ul>
      {children}
    </Under>
  );
}

/** A part by its name, as a link when it is there. */
function PartLink({ name }: { name: string }) {
  const { map } = useHere();
  return partNamed(map, name) ? <a href={hrefOf(`/parts/${name}`)}>{titleOf(map, name)}</a> : <>{name}</>;
}

/** Who asks, and who is asked. When the picture shows only the box around one of them, the box is named too. */
function FromTo({ arrow }: { arrow: Arrow }) {
  const { map, part } = useHere();
  const seen = useMemo(() => (part === null ? null : seenIn(level(map, part))), [map, part]);
  const end = (name: string) => {
    const box = seen?.get(`parts/${name}`)?.slice("parts/".length) ?? name;
    return (
      <>
        <PartLink name={name} />
        {box !== name && <>, inside {titleOf(map, box)}</>}
      </>
    );
  };
  return (
    <>
      {arrow.from.map((name, i) => (
        <Fragment key={name}>
          {i > 0 && ", "}
          {end(name)}
        </Fragment>
      ))}{" "}
      <span role="img" aria-label="to">
        →
      </span>{" "}
      {end(arrow.to)}
    </>
  );
}

function ArrowTop({ arrow }: { arrow: Arrow }) {
  const { map } = useHere();
  return (
    <>
      <Top above={<FromTo arrow={arrow} />} title={arrow.title} />
      {influenceOf(map, arrow).map((says) => (
        <p key={says}>{says}</p>
      ))}
      {arrow.note && <p>{sentence(arrow.note)}</p>}
      <Said of={arrow.before} />
      <Fact heading="When" says={arrow.when} />
      <Fact heading={whatItGets(arrow)} says={arrow.gets} />
    </>
  );
}

/** The way out of a part. Out of the outermost ones that is the first page. */
const Around = ({ name }: { name: string }) => {
  const { map } = useHere();
  return name === opensAt(map) ? <a href={hrefOf("/")}>{titleOf(map, name)}</a> : <PartLink name={name} />;
};

/** Some parts belong to the system, and some stand outside of it, such as the people who use it. The system itself can be a part of something wider. */
export function WhereItStands({ part }: { part: Part }) {
  const { map } = useHere();
  const whole = opensAt(map);
  if (part.inside) return <>a part of <Around name={part.inside} /></>;
  if (whole === null || part.name === whole) return "the whole system";
  return <>{around(map, whole).includes(part) ? "around" : "outside of"} <Around name={whole} /></>;
}

const PartTop = ({ part }: { part: Part }) => (
  <>
    <Top above={<WhereItStands part={part} />} title={part.title} />
    {part.responsibleFor && <p className="duty">Responsible for {ended(part.responsibleFor)}</p>}
    {part.whatItIs && <p className="duty">{sentence(part.whatItIs)}</p>}
    {part.note && <p>{sentence(part.note)}</p>}
  </>
);

function WhatBelongsToIt({ part }: { part: Part }) {
  const { map, part: shown } = useHere();
  const [changing, asking] = [map.arrows.filter((a) => a.sign), map.arrows.filter((a) => !a.sign)];
  return (
    <>
      <Links heading="Parts inside it" to={partsIn(map, part.name)}>
        {part.name !== shown && (
          <p>
            <a href={hrefOf(insideOf(map, part.name))}>Look inside</a>
          </p>
        )}
      </Links>
      {part.itsMap && <Inside key={part.page} part={part} its={part.itsMap} />}
      <Links heading="What it changes" to={changing.filter((a) => a.from.includes(part.name))} />
      <Links heading="What changes it" to={changing.filter((a) => a.to === part.name)} />
      <Links heading="What it asks or tells" to={asking.filter((a) => a.from.includes(part.name))} />
      <Links heading="What it is asked or told" to={asking.filter((a) => a.to === part.name)} />
      {map.groups.filter((g) => part.groups.includes(g.name)).map((g) => {
        const others = map.parts.filter((p) => p !== part && p.groups.includes(g.name));
        const heading = `In the group "${g.title}"`;
        return others.length ? (
          <Links key={g.name} heading={heading} to={others} />
        ) : (
          <Under key={g.name} heading={heading}>
            <p>Nothing else belongs to it.</p>
          </Under>
        );
      })}
      <Fact heading="Who knows it" says={part.talkTo} />
      {part.code.length > 0 && (
        <Under heading="In the code">
          <ul>
            {part.code.map((place) => (
              <li key={place}>
                <code>{place}</code>
              </li>
            ))}
          </ul>
        </Under>
      )}
    </>
  );
}
