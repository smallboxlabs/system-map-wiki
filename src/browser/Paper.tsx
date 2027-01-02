// Several pictures of the map on paper, each with its words. The browser prints this into a PDF. On the screen nobody sees it, and it stands beside
// everything else on the page, so that nothing else is printed.

import { Fragment, type ReactNode, useLayoutEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { circlesSaid, dutyOf, ended, groupsOf, inARow, inOneRow, LEADS_BACK, level, NOT_WHOLE, overTheArrows, type Page, paperOf, type Part, partsIn, type Pictures, type Section, sentence, type Telling, underItsName } from "../core/index.ts";
import { HereContext, titleOf, useHere, useLinks } from "./here.ts";
import { looksInWords, notOpen } from "./looks.ts";
import { Picture } from "./Picture.tsx";
import { Said } from "./Said.tsx";

export function Paper({ pictures, day }: { pictures: readonly string[]; day: string }) {
  const here = useHere();
  const { map, questions, number, isWhole, looks } = here;
  const { title, tree, sheets, where, howToRead, words, of } = useMemo(() => paperOf(map, questions, pictures), [map, questions, pictures]);

  // the browser calls the file like the page, and the foot of every sheet says where it is from. The page can have got another name since the last time
  useLayoutEffect(() => {
    const before = document.title;
    document.title = `${title}, ${day}`;
    document.documentElement.style.setProperty("--foot", JSON.stringify([map.name, number !== null && `version ${number}`, day].filter(Boolean).join(", ")));
    return () => void (document.title = before);
  });

  return createPortal(
    <div className="paper">
      <article className="first">
        <p className="above">{map.name}</p>
        <h1>{title}</h1>
        <p>
          This is {number !== null && `version ${number}, `}how the map stood on {day}. It goes on changing, and what holds now stands in the wiki.
          {sheets.length < of && ` Here ${sheets.length === 1 ? "is" : "are"} ${sheets.length} of its ${of} pictures.`}
        </p>
        {!isWhole && <p>{NOT_WHOLE}</p>}
        <h2>What is in here</h2>
        <Contents of={[tree]} among={inOneRow(tree)} where={where} />
        <h2>How to read it</h2>
        <ul>
          {[...howToRead, ...looksInWords(map, notOpen(looks))].map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {words.length > 0 && (
          <>
            <h2>What some words mean here</h2>
            <ul>
              {words.map(({ word, means }) => (
                <li key={word}>
                  <strong>{word}</strong>: {means}
                </li>
              ))}
            </ul>
          </>
        )}
      </article>
      {sheets.map((its) => {
        const name = its.part.name;
        const saidHere = questions.filter((q) => where.get(q.id) === name); // a mark stands only in the picture that has its words
        return (
          <HereContext key={name} value={{ ...here, questions: saidHere, open: its.part.page, question: "", part: name, isNew: () => false, lit: [], paper: where }}>
            <Sheet of={its} />
          </HereContext>
        );
      })}
    </div>,
    document.body,
  );
}

/** What tells a part from the others in a list: what it is responsible for, and where two of them are responsible for the same, its note. */
export const whatItIs = (part: Part, among: readonly Part[]): string => (among.some((p) => p !== part && underItsName(p) === underItsName(part)) && part.note) || underItsName(part);

/** The pictures in it. One that only stands around them has no link, because it isn't in here. */
const Contents = ({ of, among, where }: { of: readonly Pictures[]; among: readonly Part[]; where: ReadonlyMap<string, string> }) => (
  <ul className="contents">
    {of.map(({ part, further }) => (
      <li key={part.name}>
        {where.get(part.page) === part.name ? <a href={`#${part.page}`}>{part.title}</a> : part.title} <span className="says">{whatItIs(part, among)}</span>
        {further.length > 0 && <Contents of={further} among={among} where={where} />}
      </li>
    ))}
  </ul>
);

/** One picture and its words. What another picture says in full is only named. */
function Sheet({ of: { part, way, boxes, aroundIt, arrows, circles, stories, asked } }: { of: Telling }) {
  const { map, paper } = useHere();
  const { means, each } = circlesSaid(map, circles);
  const seen = useMemo(() => level(map, part.name), [map, part]);
  const isHere = (page: string) => paper!.get(page) === part.name;
  return (
    <article id={part.page}>
      {way.length > 1 && <p className="way">{way.map((p) => p.title).join(" › ")}</p>}
      <h2>{part.title}</h2>
      <p className="duty">{sentence(dutyOf(part))}</p>
      <Groups of={part} />
      <div className="picture">
        <Picture level={seen} />
      </div>
      <div className="steps">
        <Said of={part.before} />
      </div>
      <Sections of={part.sections} as="h3" />
      <Under
        of={[
          { heading: "The boxes in it", full: boxes.map((p) => <Box key={p.name} of={p} hasItsOwn={!isHere(p.page)} />) },
          {
            heading: "What stands around it",
            full: [
              ...aroundIt.filter((p) => isHere(p.page)).map((p) => <Box key={p.name} of={p} />),
              ...aroundIt.filter((p) => !paper!.has(p.page)).map((p) => (
                <p key={p.name}>
                  <b>{p.title}</b> <span className="says">{underItsName(p)}</span>
                </p>
              )),
            ],
          },
          {
            heading: overTheArrows(map),
            full: arrows.filter(({ arrow }) => isHere(arrow.page)).map(({ arrow, ends, facts }) => (
              <section key={arrow.name} id={arrow.page}>
                <h4>{arrow.title}</h4>
                <p className="ends">{ends}</p>
                {facts.map((fact) => (
                  <p key={fact}>{fact}</p>
                ))}
                <Words of={arrow} />
              </section>
            )),
            elsewhere: arrows.filter(({ arrow }) => !isHere(arrow.page)).map(({ arrow: { title, page } }) => ({ on: paper!.get(page)!, title, to: page })),
          },
          {
            heading: LEADS_BACK,
            full: each.length
              ? [
                  <Fragment key="means">
                    {means.map((its) => (
                      <p key={its}>{its}</p>
                    ))}
                  </Fragment>,
                  ...each.map((its) => <p key={its}>{its}</p>),
                ]
              : [],
          },
          {
            heading: "What happens when",
            full: stories.filter((e) => isHere(e.page)).map((e) => (
              <section key={e.name} id={e.page}>
                <h4>{e.title}</h4>
                <Words of={e} />
              </section>
            )),
            elsewhere: stories.filter((e) => !isHere(e.page)).map(({ title, page }) => ({ on: paper!.get(page)!, title, to: page })),
          },
          {
            heading: "What people ask here, and the map doesn't say yet",
            full: asked.filter(({ question }) => isHere(question.id)).map(({ question, said }) => (
              <section key={question.id}>
                {said.map(({ by, words }, i) => (
                  <Fragment key={i}>
                    <p className="by">{by}</p>
                    {words && <blockquote className="words">{words}</blockquote>}
                  </Fragment>
                ))}
              </section>
            )),
          },
        ]}
      />
    </article>
  );
}

type Name = { on: string; title: string; to: string };
type Heading = { heading: string; full: ReactNode[]; elsewhere?: Name[] };

/**
 * Headings, and what stands under each: first everything that is said here in full, and then the names of what another picture in here says.
 * A page never ends between things that make no sense alone: a heading goes with what follows it, and names go with what was said before them.
 */
function Under({ of }: { of: Heading[] }) {
  const { map } = useHere();
  const leadsTo = useLinks();
  const together: ReactNode[][] = [];
  for (const { heading, full: [first, ...others], elsewhere = [] } of of) {
    const title = <h3 className="group">{heading}</h3>;
    if (first) together.push([title, first], ...others.map((its) => [its]));
    else if (elsewhere.length) together.at(-1)!.push(title); // there are always boxes, and they come first
    for (const on of new Set(elsewhere.map((its) => its.on)))
      together.at(-1)!.push(
        <p className="elsewhere">
          See {titleOf(map, on)} for:{" "}
          {elsewhere.filter((its) => its.on === on).map(({ title, to }, i) => (
            <Fragment key={to}>
              {i > 0 && " · "}
              <a href={leadsTo(to)}>{title}</a>
            </Fragment>
          ))}
        </p>,
      );
  }
  return together.map((its, i) => (
    <div key={i} className="together">
      {its.map((one, k) => (
        <Fragment key={k}>{one}</Fragment>
      ))}
    </div>
  ));
}

/** To which groups of boxes it belongs, when it belongs to any. */
function Groups({ of }: { of: Part }) {
  const says = groupsOf(useHere().map, of);
  return says && <p>{says}</p>;
}

/** One that has its own picture in here says everything there. */
function Box({ of, hasItsOwn = false }: { of: Part; hasItsOwn?: boolean }) {
  const { map } = useHere();
  const holds = partsIn(map, of.name).map((p) => p.title);
  const duty = sentence(dutyOf(of));
  if (hasItsOwn)
    return (
      <section>
        <h4>{of.title}</h4>
        <p>
          {duty} <a href={`#${of.page}`}>See its own picture.</a>
        </p>
      </section>
    );
  return (
    <section id={of.page}>
      <h4>{of.title}</h4>
      <p>{duty}</p>
      {holds.length > 0 && <p>{`Inside it, in a picture that isn't in here: ${ended(inARow(holds))}`}</p>}
      {of.itsMap && <p>Inside it there is a map of its own, which somebody else keeps. It isn't in here.</p>}
      <Groups of={of} />
      <Words of={of} />
    </section>
  );
}

const Words = ({ of }: { of: Page }) => (
  <>
    <Said of={of.before} />
    <Sections of={of.sections} as="h5" />
  </>
);

const Sections = ({ of, as: Heading }: { of: readonly Section[]; as: "h3" | "h5" }) =>
  of.map((s) => (
    <Fragment key={s.line}>
      <Heading>{s.name}</Heading>
      <Said of={s.of} />
    </Fragment>
  ));
