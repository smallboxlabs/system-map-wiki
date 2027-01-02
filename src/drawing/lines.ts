// Straight lines, side by side when there are two between the same boxes. They don't bend around a box that stands in between.

import { oneUnderTheOther } from "./many.ts";
import { areNear, cross, FROM_A_CORNER, hit, isFlat, type Line, long, type Rect, type Spot, through } from "./shapes.ts";

export const SIDE_BY_SIDE = 30;
const NEAR_A_CORNER = 10; // so near to one a line can begin, when two of them only have room side by side like that

export type End = Rect & { id: string };
export type Wire = {
  arrow: string;
  a: End;
  b: End;
  line: Line;
  room: number;
  /** It is one of many between the same two, and has its place already. */
  isSet?: true;
  /** It ends where it meets others, and has no head there. */
  isOpen?: true;
};

/** A line for every start of every arrow. Each looks for the cheapest one, and does it again when the others are known. "room" is what the words of an arrow need above its line, when there are many between the same two. */
export function lay(arrows: readonly { id: string; from: readonly End[]; to: End; room: number }[], boxes: readonly End[], taken: readonly Rect[]): Wire[] {
  const wires: Wire[] = [];
  for (const { id, from, to, room } of arrows)
    for (const start of from) {
      const [first] = ways(start, to);
      if (first) wires.push({ arrow: id, a: start, b: to, line: first, room });
    }
  const pairOf = (w: Wire) => [w.a.id, w.b.id].sort().join(" ");
  const pairs = new Map<string, Wire[]>();
  for (const w of wires) pairs.set(pairOf(w), [...(pairs.get(pairOf(w)) ?? []), w]);
  for (const its of pairs.values()) for (const [i, line] of oneUnderTheOther(its.map(({ a, b, room }) => ({ from: a, to: b, room }))).entries()) Object.assign(its[i]!, { line, isSet: true });
  for (let round = 0; round < 3; round++)
    for (const [i, w] of wires.entries()) {
      if (w.isSet) continue;
      const others = wires.filter((_, j) => j !== i && (round > 0 || j < i));
      w.line = cheapest(ways(w.a, w.b, pairs.get(pairOf(w))!.length > 1), (line, least) => cost(line, w, others, boxes, taken, least));
    }
  return wires;
}

/** "costs" is told what the best one so far costs, so it can stop as soon as it is over that. */
export function cheapest<T extends object>(all: readonly T[], costs: (one: T, least: number) => number): T {
  let best = all[0]!;
  let least = Infinity;
  for (const one of all) {
    const c = costs(one, least);
    if (c < least) {
      best = one;
      least = c;
    }
  }
  return best;
}

/** What it costs when a line goes here: through something, near to another one, or slanted. */
export function cost(line: Line, { a, b, arrow }: Wire, others: readonly Wire[], boxes: readonly End[], taken: readonly Rect[], least: number): number {
  let sum = 80 + long(line) * 0.2; // slanted
  for (const i of [0, 1] as const) {
    if (line.from[i] !== line.to[i]) continue;
    // straight, and in the middle of what the two ends share
    const [low, high] = i ? [Math.max(a.y, b.y), Math.min(a.y + a.h, b.y + b.h)] : [Math.max(a.x, b.x), Math.min(a.x + a.w, b.x + b.w)];
    sum = Math.abs(line.from[i] - (low + high) / 2) * 0.3;
  }
  if (sum >= least) return sum;
  for (const box of boxes) if (box.id !== a.id && box.id !== b.id && through(line, box, 10)) sum += 1000;
  for (const words of taken) if (through(line, words, 10)) sum += 500;
  if (sum >= least) return sum;
  for (const o of others) {
    if (o.arrow === arrow || !areNear(line, o.line, SIDE_BY_SIDE)) continue;
    const near = apart(line, o.line);
    if (near < SIDE_BY_SIDE) sum += 300 + (SIDE_BY_SIDE - near) * 5;
    else if (cross(line, o.line)) sum += 60;
  }
  return sum;
}

/** How far two lines in the same direction are from each other, where they run beside each other. */
function apart(a: Line, b: Line): number {
  for (const i of [0, 1] as const) {
    if (a.from[i] !== a.to[i] || b.from[i] !== b.to[i]) continue;
    const other = i ? 0 : 1;
    const beside = Math.max(Math.min(a.from[other], a.to[other]), Math.min(b.from[other], b.to[other])) < Math.min(Math.max(a.from[other], a.to[other]), Math.max(b.from[other], b.to[other]));
    return beside ? Math.abs(a.from[i] - b.from[i]) : Infinity;
  }
  // slanted ones: from end to end, whichever way they go
  const far = (p: Spot, q: Spot) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
  return Math.min(far(a.from, b.from) + far(a.to, b.to), far(a.from, b.to) + far(a.to, b.from)) / 2;
}

/** Every straight way from one box to the other: down, up, to the side, and slanted. */
function ways(a: Rect, b: Rect, areMany = false): Line[] {
  const upright = shared(a.x, a.w, b.x, b.w, areMany);
  const level = shared(a.y, a.h, b.y, b.h, areMany);
  if (hit(a, b)) return [...fromTheFrame(a, b, upright, level), ...fromTheFrame(b, a, upright, level).map(({ from, to }) => ({ from: to, to: from }))];
  const [below, right] = [a.y + a.h <= b.y, a.x + a.w <= b.x];
  const apartUpright = below || b.y + b.h <= a.y;
  const straight = apartUpright
    ? upright.map((x): Line => (below ? { from: [x, a.y + a.h], to: [x, b.y] } : { from: [x, a.y], to: [x, b.y + b.h] }))
    : level.map((y): Line => (right ? { from: [a.x + a.w, y], to: [b.x, y] } : { from: [a.x, y], to: [b.x + b.w, y] }));
  if (straight.length) return straight;
  const parts = [0.5, 0.35, 0.65, 0.2, 0.8];
  const slanted = (isUpright: boolean) => parts.flatMap((s) => parts.map((t): Line =>
    isUpright
      ? { from: [a.x + a.w * s, below ? a.y + a.h : a.y], to: [b.x + b.w * t, below ? b.y : b.y + b.h] }
      : { from: [right ? a.x + a.w : a.x, a.y + a.h * s], to: [right ? b.x : b.x + b.w, b.y + b.h * t] },
  ));
  if (!isFlat(a, b)) return slanted(apartUpright);
  const between = below ? b.y - a.y - a.h : a.y - b.y - b.h; // where there is hardly anything between the lower edge of one and the upper edge of the other, a line from there to there runs along both
  return between < SIDE_BY_SIDE ? slanted(false) : [...slanted(false), ...slanted(true)];
}

/** From the edge of the frame to a box that stands in it. */
function fromTheFrame(frame: Rect, box: Rect, upright: number[], level: number[]): Line[] {
  if (box.x < frame.x || box.y < frame.y || box.x + box.w > frame.x + frame.w || box.y + box.h > frame.y + frame.h) return [];
  return [
    ...level.flatMap((y): Line[] => [{ from: [frame.x, y], to: [box.x, y] }, { from: [frame.x + frame.w, y], to: [box.x + box.w, y] }]),
    ...upright.flatMap((x): Line[] => [{ from: [x, frame.y], to: [x, box.y] }, { from: [x, frame.y + frame.h], to: [x, box.y + box.h] }]),
  ];
}

/** Where a straight line can meet both of them, the middle first. When there are many between the two, nowhere, unless two of them have room side by side. */
function shared(a: number, along: number, b: number, alongB: number, areMany: boolean): number[] {
  const [from, to] = [Math.max(a, b), Math.min(a + along, b + alongB)];
  const corner = areMany ? Math.max(NEAR_A_CORNER, Math.min(FROM_A_CORNER, (to - from - SIDE_BY_SIDE) / 2)) : FROM_A_CORNER;
  const [low, high] = [from + corner, to - corner];
  if (high - low < (areMany ? SIDE_BY_SIDE : 0)) return [];
  const middle = Math.round((low + high) / 2);
  const out = [middle];
  const step = Math.max(5, Math.ceil((high - low) / 40)); // forty places are enough to choose from, also along a long frame
  for (let d = step; middle - d >= low || middle + d <= high; d += step) out.push(...[middle + d, middle - d].filter((n) => n >= low && n <= high));
  return out;
}
