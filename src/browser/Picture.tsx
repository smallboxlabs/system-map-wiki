// The picture of one level. Where everything stands is drawing's answer, and here it is only shown.

import { type CSSProperties, Fragment, useMemo } from "react";
import { type Arrow, ended, type Level, numbersIn, opensAt, pageAt, partNamed, partsIn, pictureOf, type Question, questionsAt, stepsIn } from "../core/index.ts";
import { areaOf, draw, type Holds, LOOKS, type Words } from "../drawing/index.ts";
import { some, titleOf, useHere, useLinks } from "./here.ts";
import { insideOf } from "./where.ts";
import { usePhone } from "./window.ts";

type Spot = [number, number];
const HEAD = { long: 9, half: 4.8 };
const BESIDE = 6;

export function Picture({ level }: { level: Level }) {
  const { map, questions, open, lit, paper, drawings } = useHere();
  const leadsTo = useLinks();
  const narrow = usePhone() && !paper;
  const drawn = useMemo(() => drawings?.get(level.part)?.[narrow ? "narrow" : "wide"] ?? draw({ ...pictureOf(map, level), narrow }), [map, level, narrow, drawings]);
  const { frame } = drawn;
  const atFrame = questionsAt(questions, [`parts/${frame.id}`]);
  // the page that is open tells a story: its steps have their numbers here too
  const told = open ? pageAt(map, open) : partNamed(map, opensAt(map));
  const numbers = useMemo(() => numbersIn(level, stepsIn(told?.before ?? [])), [level, told]);
  const numbersAt = (page: string) => numbers.get(page) ?? [];
  const litAt = (page: string) => (lit.includes(page) ? " lit" : "");
  /** A link is named with the words that are seen, so somebody can say them, and with what only the picture shows. */
  const link = (page: string, seen: string[], shown: string, asked: Question[]) => ({
    href: leadsTo(page),
    "aria-label": [...seen, shown, numbersAt(page).map((n) => `step ${n}`).join(", "), asked.length ? some(asked.length, "question") : ""].filter(Boolean).map(ended).join(" "),
    "aria-current": page === open ? ("page" as const) : undefined,
  });

  return (
    <svg viewBox={`0 0 ${drawn.width} ${drawn.height}`} style={{ "--w": drawn.width, "--h": drawn.height } as CSSProperties} role="group" aria-label={`${titleOf(map, frame.id)} as a picture. ${paper ? "Its words stand under it." : 'The same stands under "List".'}`}>
      {!partNamed(map, frame.id)?.overview && <rect className="frame" x={frame.x} y={frame.y} width={frame.w} height={frame.h} rx={11} />}
      <a {...link(`parts/${frame.id}`, [titleOf(map, frame.id)], "", atFrame)} className="title">
        <rect className="hit" x={frame.title.x - 8} y={frame.title.y - 20} width={frame.mark[0] - frame.title.x + 24} height={30 + Math.max(0, frame.title.lines.length - 1) * LOOKS.name.line} rx={6} />
        <Text of={frame.title} />
        <Mark at={frame.mark} of={atFrame} />
      </a>

      {drawn.arrows.map(({ id, lines, title, note, mark }) => {
        const arrow = pageAt(map, id) as Arrow;
        const asked = questionsAt(questions, [id]);
        return (
          <a key={id} {...link(id, [arrow.title, arrow.note], `From ${arrow.from.map((f) => titleOf(map, f)).join(" and ")} to ${titleOf(map, arrow.to)}`, asked)} className={(arrow.aside ? "arrow aside" : "arrow") + litAt(id)}>
            {lines.map(({ from, to }, i) => (
              <g key={i}>
                <path className="hit" d={`M${from}L${to}`} />
                <path className="wire" d={`M${from}L${shortOf(from, to)}`} />
                <path className="head" d={headAt(from, to)} />
              </g>
            ))}
            <Around words={title} />
            <Around words={note} />
            <Text of={title} />
            <Text of={note} />
            <Mark at={mark} of={asked} />
          </a>
        );
      })}

      {drawn.boxes.map((box) => {
        const part = partNamed(map, box.id)!;
        const asked = questionsAt(questions, level.boxes.find((b) => b.part === box.id)!.pages); // a closed box has the mark for everything in it
        return (
          <g key={box.id}>
            <a {...link(`parts/${box.id}`, [part.title, part.responsibleFor, part.note], "", asked)} className={(box.inside ? "box" : "box outside") + litAt(`parts/${box.id}`)}>
              <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={8} />
              <Text of={box.title} />
              <Text of={box.duty} />
              <Text of={box.note} />
              <Mark at={box.mark} of={asked} />
            </a>
            {box.holds && <Door of={box.holds} to={box.id} />}
          </g>
        );
      })}

      {/* on top of everything. A click on a number is a click on what lies under it */}
      <g className="numbers" aria-hidden>
        {drawn.arrows.map(({ id, steps }) => numbersAt(id).map((n, i) => steps[i] && <Number key={n} at={steps[i]} n={n} />))}
        {drawn.boxes.map(({ id, steps }) => numbersAt(`parts/${id}`).map((n, i) => steps[i] && <Number key={n} at={steps[i]} n={n} />))}
      </g>
    </svg>
  );
}

/**
 * The foot of a box that has parts inside it: the way in, and their names, each with a way to that part. Without room for the names it says how many there are.
 * When somebody else keeps a map of what is in it, the page of that box has the way in.
 */
function Door({ of: { x, y, w, h, boxes, names, door }, to }: { of: Holds; to: string }) {
  const { map, paper } = useHere();
  const leadsTo = useLinks();
  const parts = partsIn(map, to);
  const hasNames = names.length === parts.length;
  const inside = parts.length ? insideOf(map, to) : undefined;
  const from = hasNames ? Math.max(...boxes.map((b) => b.x + b.w)) + 2 : x + 1; // a click on a name is never one on the door
  const small = boxes.map((b, i) => (
    <Fragment key={i}>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={4} />
      <Text of={names[i]!} />
    </Fragment>
  ));
  return (
    <>
      <a className="door" href={leadsTo(`parts/${to}`, inside)} aria-label={`${titleOf(map, to)}, ${door.lines}: ${names.map((n) => n.lines).join(", ")}`}>
        <rect className="hit" x={from} y={y} width={x + w - 1 - from} height={h - 1} rx={7} />
        {(!paper || paper.get(`parts/${to}`) === to) && <Text of={door} />}
        {!hasNames && <g className="small">{small}</g>}
      </a>
      {hasNames &&
        parts.map((part, i) => (
          <a key={part.name} className="small" href={leadsTo(part.page)} aria-label={`${part.title}, inside ${titleOf(map, to)}`}>
            {small[i]}
          </a>
        ))}
    </>
  );
}

/** A finger isn't as exact as a mouse. So the words of an arrow can be clicked between two lines too, and a little beside them. */
function Around({ words }: { words: Words | null }) {
  if (!words) return null;
  const { x, y, w, h } = areaOf(words);
  return <rect className="hit" x={x - BESIDE} y={y - BESIDE} width={w + 2 * BESIDE} height={h + 2 * BESIDE} rx={5} />;
}

function Text({ of }: { of: Words | null }) {
  if (!of) return null;
  const { size, line, apart } = LOOKS[of.look];
  return (
    <text className={of.look} fontSize={size} letterSpacing={apart || undefined}>
      {of.lines.map((words, i) => (
        <tspan key={i} x={of.x} y={of.y + i * line}>
          {words}{" "}
        </tspan>
      ))}
    </text>
  );
}

/** Somebody has asked something here. It is filled when that, or an answer, has come since this page was opened. */
function Mark({ at: [x, y], of }: { at: Spot; of: Question[] }) {
  const { isNew } = useHere();
  if (!of.length) return null;
  const isFilled = of.some(isNew);
  return (
    <g className={isFilled ? "mark new" : "mark"} aria-hidden>
      <title>{some(of.length, "question")}</title>
      <circle cx={x} cy={y} r={isFilled ? 12 : 10} />
      <text x={x} y={y + 4.5} fontSize={isFilled ? 14 : 12.5}>
        ?
      </text>
    </g>
  );
}

/** The number of a step. */
function Number({ at: [x, y], n }: { at: Spot; n: number }) {
  return (
    <g className="step">
      <circle cx={x} cy={y} r={10.5} />
      <text x={x} y={y + 4.4} fontSize={12.5}>
        {n}
      </text>
    </g>
  );
}

const along = (from: readonly number[], to: readonly number[], back: number, aside = 0): Spot => {
  const [dx, dy] = [to[0]! - from[0]!, to[1]! - from[1]!];
  const long = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / long, dy / long];
  return [to[0]! - ux * back - uy * aside, to[1]! - uy * back + ux * aside];
};
const shortOf = (from: readonly number[], to: readonly number[]) => along(from, to, HEAD.long - 1);
const headAt = (from: readonly number[], to: readonly number[]) => `M${to}L${along(from, to, HEAD.long, HEAD.half)}L${along(from, to, HEAD.long, -HEAD.half)}Z`;
