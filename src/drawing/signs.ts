// What an arrow can have besides its words: a sign beside its line, near the head, and two short strokes across the line. Drawing doesn't know what they say.

import { cheapest } from "./lines.ts";
import { along, around, hit, holding, type Line, long, type Rect, type Spot, through } from "./shapes.ts";
import { MARK } from "./steps.ts";

/** Half as wide as the room that a sign has, and from the line to that room: near to it, and beside a mark that stands on it. */
export const SIGN = 6;
const BESIDE_THE_LINE = [4, MARK + 2];
/** Half as long as a stroke, and from one to the other. */
const STROKE = { half: 7, apart: 5 };
/** So much of a line the two strokes take, on both sides of their middle. */
export const STROKES = STROKE.apart / 2 + 1;
/** From the head of an arrow to the middle of its sign. The first one is the best, and the others are for when something is in the way. */
const BACK = [18, 23, 29, 36, 44, 53, 63, 75, 90];
const LEAST_BACK = { alone: 18, behindASign: 30 }; // from the head to the middle of the strokes
const SHORT = 130; // on a line that is shorter than this, it isn't sure that there is room for a mark besides all the rest

/** From one place for a mark to the next, where a sign or strokes stand on the same line. */
export const FINE = 2;

/** One sign and two strokes for every line of an arrow, or none of them. */
export type Signs = { signs: Spot[]; strokes: Line[] };

/** The two strokes across a line, when their middle is here. */
export function strokesAt(line: Line, [x, y]: Spot): Line[] {
  const [ux, uy] = way(line);
  return [-1, 1].map((i) => {
    const [cx, cy] = [x + (i * ux * STROKE.apart) / 2, y + (i * uy * STROKE.apart) / 2];
    return { from: inTenths([cx - uy * STROKE.half, cy + ux * STROKE.half]), to: inTenths([cx + uy * STROKE.half, cy - ux * STROKE.half]) };
  });
}

type Around = { boxes: readonly Rect[]; frame: Rect & { name: Rect }; steps: ReadonlyMap<string, readonly Spot[]>; /** Other lines than those of arrows, and places that are taken. */ more: { lines: readonly Line[]; taken: readonly Rect[] } };

/** Places on a line, so far from one to the next. */
export function spotsOn(line: Line, apart: number): Spot[] {
  const count = Math.max(2, Math.round(long(line) / apart));
  return Array.from({ length: count - 1 }, (_, i) => along(line, (i + 1) / count));
}

/**
 * The strokes come first, because they can only stand on the line. Then each sign finds room beside them, on the side where the words hardly ever stand: on the left, or below. Both leave room on the
 * line for a mark.
 */
export function signsOn(arrows: readonly { id: string; sign: string; isLate: boolean }[], lines: ReadonlyMap<string, readonly Line[]>, { boxes, frame, steps, more }: Around): Map<string, Signs> {
  const out = new Map(arrows.map(({ id }): [string, Signs] => [id, { signs: [], strokes: [] }]));
  const marks = boxes.map((b) => around([b.x + b.w, b.y], MARK));
  const all = [...[...lines.values()].flat(), ...more.lines];
  const first = [...steps.values()].flatMap((its) => its.slice(0, 1).map((spot) => around(spot, MARK)));
  const corners: Spot[] = [[frame.x, frame.y], [frame.x + frame.w, frame.y], [frame.x + frame.w, frame.y + frame.h], [frame.x, frame.y + frame.h]];
  const edges = corners.map((from, i): Line => ({ from, to: corners[(i + 1) % 4]! }));
  const taken: Rect[] = [...more.taken];

  /** What it costs when something of this size stands here. */
  const cost = (area: Rect, own: Line, least: number, sum: number): number => {
    for (const b of boxes) if (hit(area, b, 2)) sum += 1000;
    for (const mark of marks) if (hit(area, mark, 1)) sum += 1000;
    if (sum >= least) return sum;
    for (const step of first) if (hit(area, step, 1)) sum += 900;
    for (const o of taken) if (hit(area, o, 3)) sum += 600;
    if (sum >= least) return sum;
    for (const line of all) if (line !== own && through(line, area, 2)) sum += 600;
    if (hit(area, frame.name, 3)) sum += 1000;
    for (const edge of edges) if (through(edge, area, 2)) sum += 300;
    return sum;
  };

  /** What it costs when a mark has no room on this line any more. */
  const costOfTheMark = (line: Line, its: readonly Rect[]): number => {
    if (long(line) > SHORT) return 0;
    const inTheWay = [...first, ...its];
    const isFree = (area: Rect) => !inTheWay.some((o) => hit(area, o, 1)) && !boxes.some((b) => hit(area, b, 4));
    return spotsOn(line, FINE).some((spot) => isFree(around(spot, MARK))) ? 0 : 500;
  };

  const strokesOf = new Map<Line, Rect>();
  for (const { id, sign } of arrows.filter((a) => a.isLate))
    for (const line of lines.get(id) ?? []) {
      const whole = long(line);
      const least = sign ? LEAST_BACK.behindASign : LEAST_BACK.alone;
      const { its } = cheapest(spotsOn(line, 3).map((spot) => ({ its: strokesAt(line, spot), back: long({ from: spot, to: line.to }) })), ({ its, back }, most) => {
        const sum = Math.abs(1 - back / (whole || 1) - 0.64) * 60 + Math.max(0, least - back) * 25 + Math.max(0, LEAST_BACK.alone - back) * 60;
        return sum >= most ? sum : cost(areaOf(its), line, most, sum + costOfTheMark(line, [areaOf(its)]));
      });
      out.get(id)!.strokes.push(...its);
      strokesOf.set(line, areaOf(its));
      taken.push(areaOf(its));
    }
  for (const { id } of arrows.filter((a) => a.sign))
    for (const line of lines.get(id) ?? []) {
      const [ux, uy] = way(line);
      const isSteep = Math.abs(uy) >= Math.abs(ux);
      const spots = BESIDE_THE_LINE.flatMap((beside, isFurther) => BACK.flatMap((back) => [-1, 1].map((side) => {
        const [nx, ny] = [-uy * side, ux * side];
        const away = beside + SIGN * (Math.abs(ux) + Math.abs(uy)); // further, when it is slanted
        const isBest = isSteep ? nx < 0 : ny > 0;
        return { spot: inTenths([line.to[0] - ux * back + nx * away, line.to[1] - uy * back + ny * away]), extra: back + (isBest ? 0 : 3) + isFurther * 40 + Math.max(0, back - long(line) + SIGN) * 30 };
      })));
      const own = strokesOf.get(line);
      const { spot } = cheapest(spots, ({ spot, extra }, least) => (extra >= least ? extra : cost(around(spot, SIGN), line, least, extra + costOfTheMark(line, [around(spot, SIGN), ...(own ? [own] : [])]))));
      out.get(id)!.signs.push(spot);
      taken.push(around(spot, SIGN));
    }
  return out;
}

/** The room that all of them take. The two strokes of a line stand side by side. */
export const roomOf = (all: Iterable<Signs>): Rect[] => [...all].flatMap(({ signs, strokes }) => [...signs.map((spot) => around(spot, SIGN)), ...strokes.flatMap((_, i) => (i % 2 ? [areaOf(strokes.slice(i - 1, i + 1))] : []))]);

const areaOf = (strokes: readonly Line[]): Rect => holding(strokes.map(({ from, to }) => ({ x: Math.min(from[0], to[0]) - 1, y: Math.min(from[1], to[1]) - 1, w: Math.abs(from[0] - to[0]) + 2, h: Math.abs(from[1] - to[1]) + 2 })));

/** One step along a line. */
function way(line: Line): Spot {
  const whole = long(line) || 1;
  return [(line.to[0] - line.from[0]) / whole, (line.to[1] - line.from[1]) / whole];
}
const inTenths = ([x, y]: Spot): Spot => [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
