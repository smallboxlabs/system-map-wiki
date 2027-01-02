// The picture of one level. Where everything stands is drawing's answer, and here it is only shown.

import { type CSSProperties, Fragment, useMemo } from "react";
import { type Arrow, ended, influenceInShort, influenceOf, type Level, numbersIn, opensAt, pageAt, partNamed, partsIn, type Question, questionsAt, SIGNS, stepsIn, underItsName } from "../core/index.ts";
import { areaOf, type Holds, LOOKS, SQUARE, withSentences, type Words } from "../drawing/index.ts";
import { useDrawn } from "./drawn.ts";
import { some, titleOf, useHere, useLinks } from "./here.ts";
import { type Colour, coloursOf, hidesItsWords, isDotted, showsSigns, standsOut } from "./looks.ts";
import { insideOf } from "./where.ts";

type Spot = [number, number];
type Rect = { x: number; y: number; w: number; h: number };
const HEAD = { long: 9, half: 4.8 };
const SIGN = { size: 18, down: 6 }; // from the middle of a plus to the line on which it stands
const BESIDE = 6;
const ROUND = 8; // the corners of a box

const NOTHING: readonly string[] = [];
/** "says" are sentences under it, for whoever takes it along without what stands beside it. */
export function Picture({ level, says = NOTHING }: { level: Level; says?: readonly string[] }) {
  const { map, questions, open, lit, paper, looks } = useHere();
  const leadsTo = useLinks();
  const drawn = useDrawn(level);
  const { frame } = drawn;
  const { height, under } = useMemo(() => withSentences(drawn, says), [drawn, says]);
  const atFrame = questionsAt(questions, [`parts/${frame.id}`]);
  // the page that is open tells a story: its steps have their numbers here too
  const told = open ? pageAt(map, open) : partNamed(map, opensAt(map));
  const numbers = useMemo(() => numbersIn(level, stepsIn(told?.before ?? [])), [level, told]);
  const numbersAt = (page: string) => numbers.get(page) ?? [];
  const litAt = (page: string) => (lit.includes(page) ? " lit" : "");
  const out = useMemo(() => standsOut(map, level, looks, open), [map, level, looks, open]);
  /** What is open never gets pale, and what somebody points at in the words beside it doesn't either. */
  const isPale = (page: string) => out !== null && !out.has(page) && page !== open && !lit.includes(page);
  const arrowAt = (page: string) => pageAt(map, page) as Arrow;
  /** A link is named with the words that are seen, so somebody can say them, and with what only the picture shows. */
  const link = (page: string, seen: string[], shown: string, asked: Question[]) => ({
    href: leadsTo(page),
    "aria-label": [...seen, shown, numbersAt(page).map((n) => `step ${n}`).join(", "), asked.length ? some(asked.length, "question") : ""].filter(Boolean).map(ended).join(" "),
    "aria-current": page === open ? ("page" as const) : undefined,
  });

  return (
    <svg viewBox={`0 0 ${drawn.width} ${height}`} style={{ "--w": drawn.width, "--h": height } as CSSProperties} role="group" aria-label={`${titleOf(map, frame.id)} as a picture. ${paper ? "Its words stand under it." : 'The same stands under "List".'}`}>
      {!partNamed(map, frame.id)?.overview && <rect className="frame" x={frame.x} y={frame.y} width={frame.w} height={frame.h} rx={11} />}
      <a {...link(`parts/${frame.id}`, [titleOf(map, frame.id)], "", atFrame)} className="title">
        <rect className="hit" x={frame.title.x - 8} y={frame.title.y - 20} width={frame.mark[0] - frame.title.x + 24} height={30 + Math.max(0, frame.title.lines.length - 1) * LOOKS.name.line} rx={6} />
        <Text of={frame.title} />
        <Mark at={frame.mark} of={atFrame} />
      </a>

      {drawn.arrows.map(({ id, lines, title, note, mark, signs, strokes }) => {
        const arrow = arrowAt(id);
        const asked = questionsAt(questions, [id]);
        const changes = influenceInShort(arrow);
        return (
          <a key={id} {...link(id, [arrow.title, arrow.note], `From ${arrow.from.map((f) => titleOf(map, f)).join(" and ")} to ${titleOf(map, arrow.to)}${changes && `: ${changes}`}`, asked)} className={`arrow${arrow.aside ? " aside" : ""}${isDotted(looks, arrow) ? " dotted" : ""}${hidesItsWords(looks, arrow) ? " unsaid" : ""}${isPale(id) ? " pale" : ""}${litAt(id)}`}>
            {lines.map(({ from, to, isOpen }, i) => (
              <g key={i}>
                <path className="hit" d={`M${from}L${to}`} />
                <path className="wire" d={`M${from}L${isOpen ? to : shortOf(from, to)}`} />
                {!isOpen && <path className="head" d={headAt(from, to)} />}
              </g>
            ))}
            <Around words={title} />
            <Around words={note} />
            <Text of={title} />
            <Text of={note} />
            {changes && (
              <g className="changes">
                <title>{influenceOf(map, arrow).join(" ")}</title>
                {strokes.map(({ from, to }, i) => (
                  <path key={i} d={`M${from}L${to}`} />
                ))}
                {showsSigns(looks) && signs.map(([x, y], i) => <text key={i} x={x} y={y + SIGN.down} fontSize={SIGN.size}>{SIGNS[arrow.sign!]}</text>)}
              </g>
            )}
            <Mark at={mark} of={asked} />
          </a>
        );
      })}

      {/* where arrows meet, and go on as one. It belongs to all of them, so a click there opens none */}
      {drawn.junctions.map(({ id, at: [x, y], line: { from, to }, arrows }) => {
        const its = arrows.map(arrowAt);
        const isAll = (is: (arrow: Arrow) => boolean) => its.every(is);
        return (
          <g key={id} aria-hidden className={`junction${isAll((a) => a.aside) ? " aside" : ""}${arrows.every(isPale) ? " pale" : ""}${isAll((a) => isDotted(looks, a)) ? " dotted" : ""}${arrows.includes(open) ? " current" : ""}${arrows.some((id) => lit.includes(id)) ? " lit" : ""}`}>
            <path className="wire" d={`M${from}L${shortOf(from, to)}`} />
            <path className="head" d={headAt(from, to)} />
            <rect x={x - SQUARE} y={y - SQUARE} width={2 * SQUARE} height={2 * SQUARE} />
          </g>
        );
      })}

      {drawn.boxes.map((box) => {
        const part = partNamed(map, box.id)!;
        const asked = questionsAt(questions, level.boxes.find((b) => b.part === box.id)!.pages); // a closed box has the mark for everything in it
        const colours = coloursOf(map, looks, part);
        const groups = colours.length ? `In the group ${map.groups.filter((g) => part.groups.includes(g.name)).map((g) => `"${g.title}"`).join(" and ")}` : "";
        return (
          <g key={box.id} className={[colours.length > 0 && "coloured", isPale(`parts/${box.id}`) && "pale"].filter(Boolean).join(" ") || undefined}>
            <a {...link(`parts/${box.id}`, [part.title, underItsName(part), part.note], groups, asked)} className={`box${box.inside ? "" : " outside"}${out?.has(`parts/${box.id}`) ? " out" : ""}${litAt(`parts/${box.id}`)}`}>
              <Outline of={box} round={ROUND} colours={colours} />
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
        {[...drawn.arrows, ...drawn.boxes.map(({ id, steps }) => ({ id: `parts/${id}`, steps }))].map(({ id, steps }) =>
          numbersAt(id).map((n, i) => steps[i] && <Number key={n} at={steps[i]} n={n} isPale={isPale(id)} />),
        )}
      </g>

      {under.length > 0 && (
        <g className="under">
          {under.map((its) => (
            <Text key={its.y} of={its} />
          ))}
        </g>
      )}
    </svg>
  );
}

/** A box in the colour of its group. When it belongs to several, it has all of their colours, side by side. */
function Outline({ of: { x, y, w, h }, round, colours }: { of: Rect; round: number; colours: readonly Colour[] }) {
  const its = { x, y, width: w, height: h, rx: round };
  if (colours.length < 2) return <rect {...its} style={colours[0] && { fill: `var(--${colours[0]})` }} />;
  const wide = w / colours.length;
  return (
    <>
      {colours.map((colour, i) => (
        <path key={colour} className="slice" d={sliceOf({ x: x + i * wide, y, w: wide, h }, i === 0 ? round : 0, i === colours.length - 1 ? round : 0)} style={{ fill: `var(--${colour})` }} />
      ))}
      <rect {...its} style={{ fill: "none" }} />
    </>
  );
}

/** An upright slice of a box. Only the first one and the last one have round corners, on their own side. */
const sliceOf = ({ x, y, w, h }: Rect, left: number, right: number) =>
  `M${x + left} ${y}H${x + w - right}a${right} ${right} 0 0 1 ${right} ${right}V${y + h - right}a${right} ${right} 0 0 1 ${-right} ${right}H${x + left}a${left} ${left} 0 0 1 ${-left} ${-left}V${y + left}a${left} ${left} 0 0 1 ${left} ${-left}Z`;

/**
 * The foot of a box that has parts inside it: the way in, and their names, each with a way to that part. Without room for the names it says how many there are.
 * When somebody else keeps a map of what is in it, the page of that box has the way in.
 */
function Door({ of: { x, y, w, h, boxes, names, door, lastRow }, to }: { of: Holds; to: string }) {
  const { map, paper, looks } = useHere();
  const leadsTo = useLinks();
  const parts = partsIn(map, to);
  const hasNames = names.length === parts.length;
  const inside = parts.length ? insideOf(map, to) : undefined;
  const from = hasNames ? Math.max(x - 1, ...boxes.filter((b) => b.y > lastRow).map((b) => b.x + b.w)) + 2 : x + 1; // a click on a name is never one on the door
  const small = boxes.map((b, i) => (
    <Fragment key={i}>
      <Outline of={b} round={4} colours={hasNames ? coloursOf(map, looks, parts[i]!) : []} />
      <Text of={names[i]!} />
    </Fragment>
  ));
  return (
    <>
      <a className="door" href={leadsTo(`parts/${to}`, inside)} aria-label={`${titleOf(map, to)}, ${door.lines}: ${names.map((n) => n.lines).join(", ")}`}>
        <rect className="hit" x={from} y={lastRow} width={x + w - 1 - from} height={y + h - 1 - lastRow} rx={7} />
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
function Number({ at: [x, y], n, isPale }: { at: Spot; n: number; isPale: boolean }) {
  return (
    <g className={isPale ? "step pale" : "step"}>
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
