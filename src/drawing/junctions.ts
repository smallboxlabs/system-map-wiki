// Where arrows meet that arrive at the same side of the same box, when somebody wants that: at a small square in front of it. From there they go on as one.

import { cheapest, cost, type End, type Wire } from "./lines.ts";
import { along, around, FROM_A_CORNER, hit, isFlat, type Line, long, type Rect, type Spot, through } from "./shapes.ts";
import { MARK } from "./steps.ts";

/** Half as wide as the square. */
export const SQUARE = 4.5;
/** "line" goes on from the square to the box. */
export type Junction = { at: Spot; line: Line; arrows: string[] };

/** From the box to the square, in a few ways to draw the whole picture. In each of them the first one is the best. */
export const FAR = [[38, 32, 45, 53, 27], [27, 32, 38], [56, 64, 48, 38]] as const;
const [SHORT, SHORTEST] = [78, 54]; // what is left of an arrow has to have room for a number and a mark, and better for its sign too
const FLAT = 0.4; // and it doesn't leave its box along the edge
const NEXT = 2 * MARK + 2; // from where it begins to the end of another line at the same box. Both can have a number there
const WORSE = 700; // so much more it may cost than when every arrow stays on its own

/** Puts the squares where there is room for them, and changes the lines that end there. Where there is none, the lines stay as they are. */
export function meet(wires: Wire[], boxes: readonly End[], taken: readonly Rect[], fars: readonly number[]): Junction[] {
  const sides = new Map<string, { its: Wire[]; side: Side }>();
  for (const w of wires) {
    const side = w.isSet || hit(w.a, w.b) ? null : sideOf(w); // what begins at the frame around it, or ends there, stays on its own
    if (!side) continue;
    const name = [w.b.id, side.i, side.at, w.meets].join(" ");
    const all = sides.get(name) ?? { its: [], side };
    all.its.push(w);
    sides.set(name, all);
  }
  const out: Junction[] = [];
  const further: Wire[] = []; // from a square to its box
  for (const { its, side } of sides.values()) {
    const together = its.filter((w) => its.every((o) => o === w || o.a.id !== w.a.id)); // two from the same box would be one line
    if (together.length < 2) continue;
    const others = [...wires.filter((w) => !together.includes(w)), ...further];
    const before = together.reduce((sum, w) => sum + cost(w.line, w, [...others, ...together.filter((o) => o !== w)], boxes, taken, Infinity), 0);
    const best = bestOf(together, side, others, boxes, taken, fars, before + WORSE);
    if (!best) continue;
    together.forEach((w, i) => Object.assign(w, { line: best.lines[i]!, isOpen: true }));
    further.push(best.further);
    out.push({ at: best.at, line: best.further.line, arrows: [...new Set(together.map((w) => w.arrow))] });
  }
  return out;
}

/** A side of a box: "i" is 0 for the left and the right one, and "out" says in which direction it looks. */
type Side = { i: 0 | 1; at: number; out: number };

function sideOf({ b, line: { from, to } }: Wire): Side | null {
  for (const i of [0, 1] as const) for (const at of i ? [b.y, b.y + b.h] : [b.x, b.x + b.w]) if (to[i] === at && from[i] !== at) return { i, at, out: Math.sign(from[i] - at) };
  return null;
}

type Met = { at: Spot; lines: Line[]; further: Wire };

function bestOf(together: readonly Wire[], { i, at, out }: Side, others: readonly Wire[], boxes: readonly End[], taken: readonly Rect[], fars: readonly number[], most: number): Met | null {
  const { b } = together[0]!;
  const j = i ? 0 : 1;
  const [low, high] = [(j ? b.y : b.x) + FROM_A_CORNER, (j ? b.y + b.h : b.x + b.w) - FROM_A_CORNER];
  const inBetween = (n: number) => Math.round(Math.min(high, Math.max(low, n)));
  const wanted = inBetween(together.reduce((sum, w) => sum + w.line.to[j], 0) / together.length);
  const step = Math.max(6, Math.ceil((high - low) / 30)); // the side of a frame can be long
  const places = new Set([wanted, ...together.map(({ a }) => inBetween(j ? a.y + a.h / 2 : a.x + a.w / 2))]); // right in front of one of them its line is straight
  for (let n = low; n <= high; n += step) places.add(n);

  let [best, least]: [Met | null, number] = [null, most];
  for (const place of places)
    for (const [nth, far] of fars.entries()) {
      const spot: Spot = i ? [place, at + out * far] : [at + out * far, place];
      if ([...boxes, ...taken].some((o) => hit(around(spot, 10), o))) continue;
      const here: End = { id: "", x: spot[0], y: spot[1], w: 0, h: 0 };
      const further: Wire = { arrow: "", a: here, b, line: { from: spot, to: i ? [place, at] : [at, place] }, room: 0, meets: "" };
      let sum = nth * 4 + Math.abs(place - wanted) * 0.2 + cost(further.line, further, others, boxes, taken, least);
      const met: Wire[] = [];
      for (const w of together) {
        if (sum >= least) break;
        const wire = { ...w, b: here };
        const starts = others.flatMap((o) => (o.a.id === w.a.id ? [o.line.from] : o.b.id === w.a.id ? [o.line.to] : []));
        const costs = (line: Line, most: number) =>
          cost(line, wire, [...others, ...met], boxes, taken, most) + Math.max(0, SHORT - long(line)) * 4 + Math.max(0, SHORTEST - long(line)) * 40 + Math.max(0, FLAT - steepness(line, w.a)) * 600
          + starts.reduce((sum, to) => sum + Math.max(0, NEXT - long({ from: line.from, to })) * 15, 0);
        wire.line = cheapest(waysTo(w.a, spot), costs);
        sum += costs(wire.line, Infinity);
        met.push(wire);
      }
      if (sum >= least || met.some(({ line, a }) => boxes.some((o) => o.id !== a.id && through(line, o, 4)))) continue;
      [best, least] = [{ at: spot, lines: met.map((w) => w.line), further }, sum];
    }
  return best;
}

/** How much a line goes away from the edge at which it begins: 1, when it goes straight away from it. */
function steepness(line: Line, a: Rect): number {
  const isUpright = line.from[1] === a.y || line.from[1] === a.y + a.h;
  return Math.abs(isUpright ? line.to[1] - line.from[1] : line.to[0] - line.from[0]) / (long(line) || 1);
}

/** Every straight way from a box to a place: down, up, to the side, and slanted. */
function waysTo(a: Rect, spot: Spot): Line[] {
  const [x, y] = spot;
  const is = (n: number, from: number, size: number) => n >= from + FROM_A_CORNER && n <= from + size - FROM_A_CORNER;
  const [right, below] = [x > a.x + a.w / 2, y > a.y + a.h / 2];
  const [across, down]: [number, number] = [right ? a.x + a.w : a.x, below ? a.y + a.h : a.y];
  const [isBeside, isUnder] = [x < a.x || x > a.x + a.w, y < a.y || y > a.y + a.h];
  if (isUnder && is(x, a.x, a.w)) return [{ from: [x, down], to: spot }];
  if (isBeside && is(y, a.y, a.h)) return [{ from: [across, y], to: spot }];
  const edge = (isUpright: boolean): Line => (isUpright ? { from: [a.x, down], to: [a.x + a.w, down] } : { from: [across, a.y], to: [across, a.y + a.h] });
  const slanted = (isUpright: boolean) => [0.5, 0.35, 0.65, 0.2, 0.8].map((part): Line => ({ from: along(edge(isUpright), part), to: spot }));
  return isUnder ? (isFlat(a, { x, y, w: 0, h: 0 }) ? [...slanted(false), ...slanted(true)] : slanted(true)) : slanted(false);
}
