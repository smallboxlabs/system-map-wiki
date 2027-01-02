// Where arrows meet that arrive at the same side of the same box, when somebody wants that: at a small square in front of it. From there they go on as one.

import { cheapest, cost, type End, SIDE_BY_SIDE, type Wire } from "./lines.ts";
import { along, around, FROM_A_CORNER, hit, holding, isFlat, type Line, long, type Rect, rectOf, type Spot, through } from "./shapes.ts";
import { MARK, stepsOn } from "./steps.ts";

/** Half as wide as the square. */
export const SQUARE = 4.5;
/** "id" is its own name: the box, and the side of it at which they arrive. So it is the same one in every way to draw the picture. "line" goes on from the square to the box. */
export type Junction = { id: string; at: Spot; line: Line; arrows: string[] };

/** From the box to the square, in a few ways to draw the whole picture. In each of them the first one is the best. */
export const FAR = [[38, 32, 45, 53, 27], [27, 32, 38], [56, 64, 48, 38]] as const;
/** How they meet: so far from their box, and not those that stand here, each as the name of its square and its own. */
export type Meeting = { fars: readonly number[]; without: ReadonlySet<string> };
const SHORTEST = 54; // what is left of an arrow has room for its number and its mark
const FLAT = 0.4; // and it doesn't leave its box along the edge
const NEXT = 2 * MARK + 2; // from where it begins to the next line at the same box, whether that one begins or ends there. Both can have a number
const WEDGE = 36; // from where it begins to where another one from the same box to the same square does. They come nearer to each other soon, and both can have a number before that

/** Puts the squares where there is room for them, and changes the lines that end there. Where there is none, the lines stay as they are. */
export function meet(wires: Wire[], boxes: readonly End[], taken: readonly Rect[], { fars, without }: Meeting): Junction[] {
  const sides = new Map<string, { its: Wire[]; side: Side }>();
  for (const w of wires) {
    const side = w.isSet || hit(w.a, w.b) ? null : sideOf(w); // what begins at the frame around it, or ends there, stays on its own
    if (!side) continue;
    const id = [w.b.id, side.i, side.out].join(" ");
    const all = sides.get(id) ?? { its: [], side };
    all.its.push(w);
    sides.set(id, all);
  }
  const out: Junction[] = [];
  const further: Wire[] = []; // from a square to its box
  for (const [id, { its, side }] of sides) {
    const together = its.filter(({ arrow }) => !without.has(`${id} ${arrow}`));
    const others = [...wires.filter((w) => !together.includes(w)), ...further];
    const best = bestOf(together, side, others, boxes, taken, fars);
    if (!best) continue;
    best.its.forEach((w, i) => Object.assign(w, { line: best.lines[i]!, isOpen: true }));
    further.push(best.further);
    out.push({ id, at: best.at, line: best.further.line, arrows: [...new Set(together.filter((w) => w.isOpen).map((w) => w.arrow))] });
  }
  return out;
}

/** A side of a box: "i" is 0 for the left and the right one, and "out" says in which direction it looks. */
type Side = { i: 0 | 1; at: number; out: number };

function sideOf({ b, line: { from, to } }: Wire): Side | null {
  for (const i of [0, 1] as const) for (const at of i ? [b.y, b.y + b.h] : [b.x, b.x + b.w]) if (to[i] === at && from[i] !== at) return { i, at, out: Math.sign(from[i] - at) };
  return null;
}

/** Those that meet, and the new line of each. */
type Met = { at: Spot; its: Wire[]; lines: Line[]; further: Wire };

/** The best place to meet. Whoever can't come to one with the others stays alone. Null, when nobody meets. */
function bestOf(together: readonly Wire[], towards: Side, others: readonly Wire[], boxes: readonly End[], taken: readonly Rect[], fars: readonly number[]): Met | null {
  if (together.length < 2) return null;
  const { i, at, out } = towards;
  const { b } = together[0]!;
  const j = i ? 0 : 1;
  const [low, high] = [(j ? b.y : b.x) + FROM_A_CORNER, (j ? b.y + b.h : b.x + b.w) - FROM_A_CORNER];
  const inBetween = (n: number) => Math.round(Math.min(high, Math.max(low, n)));
  const wanted = inBetween(together.reduce((sum, w) => sum + w.line.to[j], 0) / together.length);
  const step = Math.max(6, Math.ceil((high - low) / 30)); // the side of a frame can be long
  const places = new Set([wanted, ...together.map(({ a }) => inBetween(j ? a.y + a.h / 2 : a.x + a.w / 2))]); // right in front of one of them its line is straight
  for (let n = low; n <= high; n += step) places.add(n);

  // only what stands near to a way can be in its way, and in a large picture that is little of all there is
  const near = (room: Rect) => ({ others: others.filter((o) => hit(rectOf(o.line), room, SIDE_BY_SIDE + 1)), boxes: boxes.filter((o) => hit(o, room, 11)), taken: taken.filter((o) => hit(o, room, 11)) });
  const reach = Math.max(...fars);
  const [side, before]: [Rect, number] = [{ x: Math.min(low, high), y: 0, w: Math.abs(high - low), h: reach }, Math.min(at, at + out * reach)];
  const room: Rect = i ? { ...side, y: before } : { x: before, y: side.x, w: reach, h: side.w };
  const inFront = near(room);
  const ends = others.flatMap((o) => (o.b.id === b.id ? [o.line.to] : o.a.id === b.id ? [o.line.from] : [])); // and where the square's own line ends, no other one does
  const numbers = inFront.others.flatMap((o) => stepsOn(o.line, [o.a, o.b]).slice(0, 1).map((first) => around(first, MARK)));
  const spots = [...places]
    .flatMap((place) => fars.map((far, nth) => ({ place, nth, spot: (i ? [place, at + out * far] : [at + out * far, place]) as Spot })))
    .filter(({ spot }) => ![...inFront.boxes, ...inFront.taken, ...numbers].some((o) => hit(around(spot, 10), o)) && !inFront.others.some((o) => through(o.line, around(spot, 10))));
  const coming = byBox(together).map((its) => {
    const [{ a }] = its;
    const all = near(holding([a, room]));
    const isFree = (line: Line) => long(line) >= SHORTEST && !all.boxes.some((o) => o.id !== a.id && through(line, o, 4));
    return { its, ...all, starts: others.flatMap((o) => (o.a.id === a.id ? [o.line.from] : o.b.id === a.id ? [o.line.to] : [])), ways: spots.map(({ spot }) => waysOf(its, spot).filter((way) => way.every(isFree))) };
  });
  if (!spots.some((_, n) => coming.every(({ ways }) => ways[n]!.length))) {
    const { its: alone } = cheapest(coming, ({ ways }) => ways.filter((some) => some.length).length); // it can come to the fewest of them
    return bestOf(together.filter((w) => !alone.includes(w)), towards, [...others, ...alone], boxes, taken, fars);
  }

  let [best, least]: [Met | null, number] = [null, Infinity];
  for (const [n, { place, nth, spot }] of spots.entries()) {
    if (!coming.every(({ ways }) => ways[n]!.length)) continue;
    const here: End = { id: "", x: spot[0], y: spot[1], w: 0, h: 0 };
    const further: Wire = { arrow: "", a: here, b, line: { from: spot, to: i ? [place, at] : [at, place] }, room: 0 };
    let sum = nth * 4 + Math.abs(place - wanted) * 0.2 + cost(further.line, further, inFront.others, inFront.boxes, inFront.taken, least);
    for (const to of ends) sum += Math.max(0, NEXT - long({ from: further.line.to, to })) * 15;
    const met: Wire[] = [];
    for (const { its, ways, others, boxes, taken, starts } of coming) {
      const all = [...others, ...met];
      let [lines, lowest]: [Line[], number] = [[], Infinity];
      for (const way of ways[n]!) {
        const most = Math.min(lowest, least - sum);
        let costs = 0;
        for (const [k, line] of way.entries()) {
          costs += cost(line, { ...its[k]!, b: here }, all, boxes, taken, most - costs);
          if (costs >= most) break;
          costs += Math.max(0, FLAT - steepness(line, its[k]!.a)) * 600;
          for (const to of starts) costs += Math.max(0, NEXT - long({ from: line.from, to })) * 15;
        }
        if (costs < most) [lines, lowest] = [way, costs];
      }
      sum += lowest;
      if (sum >= least) break;
      met.push(...its.map((w, k) => ({ ...w, b: here, line: lines[k]! })));
    }
    if (sum >= least) continue;
    [best, least] = [{ at: spot, its: coming.flatMap(({ its }) => its), lines: met.map((w) => w.line), further }, sum];
  }
  return best;
}

/** Those that begin at the same box come together, in the order in which they stand beside each other. */
function byBox(together: readonly Wire[]): [Wire, ...Wire[]][] {
  const all = new Map<string, [Wire, ...Wire[]]>();
  for (const w of together) all.set(w.a.id, [...(all.get(w.a.id) ?? []), w] as [Wire, ...Wire[]]);
  return [...all.values()].map((its) => its.sort((v, w) => aside(v, along(v.line, 0.5)) - aside(w, along(w.line, 0.5))));
}

/** How far a place is to the side of the way from the middle of one box to the middle of the other. To the left of it is less than nothing. */
function aside({ a, b }: Wire, [x, y]: Spot): number {
  const [from, to] = [a, b].map((r): Spot => [r.x + r.w / 2, r.y + r.h / 2]) as [Spot, Spot];
  return (to[0] - from[0]) * (y - from[1]) - (to[1] - from[1]) * (x - from[0]);
}

/** Every way in which all lines from one box can go to the same place. They begin side by side there, and stay in their order. */
function waysOf(its: readonly [Wire, ...Wire[]], spot: Spot): Line[][] {
  const [first] = its;
  const { a } = first;
  const ways = waysTo(a, spot);
  if (its.length === 1) return ways.map((line) => [line]);
  const all = ways.flatMap(({ from }): Spot[][] => {
    const isUpright = from[1] === a.y || from[1] === a.y + a.h;
    const [low, size, at] = isUpright ? [a.x, a.w, from[0]] : [a.y, a.h, from[1]];
    const wide = Math.min(WEDGE * (its.length - 1), size - 2 * FROM_A_CORNER);
    if (wide < NEXT * (its.length - 1)) return []; // that side is too short for all of them
    const begins = Math.min(low + size - FROM_A_CORNER - wide, Math.max(low + FROM_A_CORNER, at - wide / 2));
    return [its.map((_, i) => { const n = begins + (wide * i) / (its.length - 1); return isUpright ? [n, from[1]] : [from[0], n]; })];
  });
  return all.map((starts) => (aside(first, starts[0]!) > aside(first, starts.at(-1)!) ? starts.reverse() : starts).map((from) => ({ from, to: spot })));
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
