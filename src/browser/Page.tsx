// The page of what was clicked: what it says, and everything that belongs to it.

import { Fragment, type ReactNode, useMemo } from "react";
import { type AnyPage, around, type Arrow, ended, factAs, influenceOf, inShort, type Known, level, opensAt, type Part, partNamed, partsIn, type Section, seenIn, sentence, whatItGets, wordsOnPage } from "../core/index.ts";
import { hrefOf } from "./address.ts";
import { titleOf, useHere } from "./here.ts";
import { Inside } from "./Inside.tsx";
import { NewHere, NONE, Said, Words } from "./Said.tsx";
import { insideOf } from "./where.ts";

/** Its own words come first, then what people ask about it, and at the end the ways to everything around it. */
export function Page({ page, children }: { page: AnyPage; children: ReactNode }) {
  const { map, since } = useHere();
  const events = map.events.filter((e) => e.steps.some((s) => s.at.includes(page.page)));
  const its = since.on(page);
  return (
    <NewHere value={its?.its ?? NONE}>
      {page.kind === "arrows" ? <ArrowTop arrow={page} /> : page.kind === "parts" ? <PartTop part={page} /> : <Top above="what happens when" title={page.title}><WhatIsNew on={page} /></Top>}
      <div className={page.kind === "events" ? "steps" : undefined}>
        {page.kind !== "arrows" && <Said of={page.before} />}
        <Sections of={page.sections} />
      </div>
      <WordsHere on={page} />
      <HowWeKnow of={page.knownFrom} />
      {children}
      {page.kind === "parts" && <WhatBelongsToIt part={page} />}
      <Links heading="What happens here" to={events} />
    </NewHere>
  );
}

/** What the lines beside some words mean, and what no line can say: that all of it is new, or that something is gone. */
function WhatIsNew({ on: page }: { on: AnyPage }) {
  const { since } = useHere();
  const its = since.on(page);
  const says = !its
    ? `This page is new ${since.day}.`
    : [its.its.size > 0 && `A line marks what is new ${since.day}.`, its.lost > its.its.size && (its.its.size ? "Something has also been taken out." : `Something has been taken out here ${since.day}.`)].filter(Boolean).join(" ");
  return says && <p className="quiet what-is-new">{says}</p>;
}

/** What stands above the words of every page. The keyboard comes here when a page opens. "of" are the facts that stand above its title. */
export function Top({ above, title, of = [], children }: { above: ReactNode; title: string; of?: readonly string[]; children?: ReactNode }) {
  return (
    <>
      <Words className="above" of={of}>
        {above}
      </Words>
      <Words as="h2" id="title" tabIndex={-1} of={[factAs("title", title)]}>
        {title}
      </Words>
      {children}
    </>
  );
}

const Under = ({ heading, of = [], children }: { heading: string; of?: readonly string[]; children: ReactNode }) => (
  <section>
    <Words as="h3" of={of}>
      {heading}
    </Words>
    {children}
  </section>
);

export const Sections = ({ of }: { of: readonly Section[] }) =>
  of.map((s) => (
    <Under key={s.line} heading={s.name} of={[factAs("heading", s.name)]}>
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

const Fact = ({ heading, fact, says }: { heading: string; fact: string; says: string }) =>
  says && (
    <Under heading={heading}>
      <Words of={[factAs(fact, says)]}>{sentence(says)}</Words>
    </Under>
  );

function Links({ heading, of = [], to, children }: { heading: string; of?: readonly string[]; to: { page: string; title: string }[]; children?: ReactNode }) {
  if (!to.length) return null;
  return (
    <Under heading={heading} of={of}>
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
      <Top above={<FromTo arrow={arrow} />} title={arrow.title} of={[...arrow.from.map((name) => factAs("from", name)), factAs("to", arrow.to)]}>
        <WhatIsNew on={arrow} />
      </Top>
      {influenceOf(map, arrow).map((says) => (
        <Words key={says} of={[factAs("sign", arrow.sign ?? ""), factAs("delay", arrow.delay)]}>
          {says}
        </Words>
      ))}
      {arrow.note && <Words of={[factAs("note", arrow.note)]}>{sentence(arrow.note)}</Words>}
      <Said of={arrow.before} />
      <Fact heading="When" fact="when" says={arrow.when} />
      <Fact heading={whatItGets(arrow)} fact="gets" says={arrow.gets} />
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
    <Top above={<WhereItStands part={part} />} title={part.title} of={[factAs("inside", part.inside ?? "")]}>
      <WhatIsNew on={part} />
    </Top>
    {part.responsibleFor && <Words className="duty" of={[factAs("responsible for", part.responsibleFor)]}>Responsible for {ended(part.responsibleFor)}</Words>}
    {part.whatItIs && <Words className="duty" of={[factAs("what it is", part.whatItIs)]}>{sentence(part.whatItIs)}</Words>}
    {part.note && <Words of={[factAs("note", part.note)]}>{sentence(part.note)}</Words>}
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
        const [heading, of] = [`In the group "${g.title}"`, [factAs("group", g.name)]];
        return others.length ? (
          <Links key={g.name} heading={heading} of={of} to={others} />
        ) : (
          <Under key={g.name} heading={heading} of={of}>
            <p>Nothing else belongs to it.</p>
          </Under>
        );
      })}
      <Fact heading="Who knows it" fact="talk to" says={part.talkTo} />
      {part.code.length > 0 && (
        <Under heading="In the code">
          <ul>
            {part.code.map((place) => (
              <li key={place}>
                <Words as="span" of={[factAs("code", place)]}>
                  <code>{place}</code>
                </Words>
              </li>
            ))}
          </ul>
        </Under>
      )}
    </>
  );
}
