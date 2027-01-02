// Places for the boxes that nobody has placed: near to those with which they have arrows, and so that no arrow runs through another box. It tries many, and gives back a few good ones.

import { EMPTY, IN_THE_FRAME, sized } from "./boxes.ts";
import type { Drawn, Picture } from "./draw.ts";
import { areBeside, areTooNear, makeHigher, manyBetween, MORE_AIR } from "./many.ts";
import { cross, hit, holding, isFlat, type Line, long, type Rect, through } from "./shapes.ts";
import { widthOf } from "./words.ts";

/** The upper left corner of a box, in steps of ten pixels. */
export type At = readonly [number, number];

const STEP = 10;
const [COLUMN, ROW] = [48, 28]; // from one to the next. Between them is room for the words of an arrow, and for the line of the frame
const [NEAR, UNDER] = [30, 18]; // two boxes that are nearer than this stand on each other, or nearly
const WINDOW = { wide: 1068, high: 650 }; // so much of a picture most people see at once
const MOST_WORK = 3_000_000; // so nobody waits. In a very large picture every box gets a place, and it needn't be the best one
const few = (boxes: number) => (boxes > 24 ? 1 : 4); // each of them is drawn, and a large picture takes a while

/** From the box with this number to that one. The frame has the number behind the last box. */
type Wire = { from: number; to: number; nth: number | null };
/** "many" are two with many arrows between them, how high both are when they stand beside each other, and how far down each of these wires is then. */
type Known = { inside: readonly boolean[]; sizes: readonly Rect[]; wires: readonly Wire[]; many: readonly { a: number; b: number; high: number; downs: ReadonlyMap<Wire, number> }[]; title: number };

/** A place for every box, in a few good ways, the best one first. A box that has a place keeps it. */
export function arrange(picture: Picture): Map<string, At>[] {
  const told = [...new Set(picture.arrows.flatMap((a) => [...a.from, a.to]))]; // in the order of the story, so the first try isn't a bad one
  const nth = (id: string) => (told.includes(id) ? told.indexOf(id) : Infinity);
  const sorted = [...picture.boxes].sort((a, b) => nth(a.id) - nth(b.id) || 0);
  const isEmpty = sorted.length > 0 && !sorted.some((b) => b.inside);
  const boxes = [...sorted, ...(isEmpty ? [{ id: picture.frame.id, inside: false, at: null }] : [])]; // a frame in which nothing stands is one box more
  const asMap = (places: readonly At[]) => new Map(boxes.map((b, i) => [b.id, places[i]!]));
  const free = boxes.flatMap((b, i) => (b.at ? [] : [i]));
  if (!free.length) return [asMap(boxes.map((b) => b.at!))];

  const place = new Map([...new Set([...boxes.map((b) => b.id), picture.frame.id])].map((id, i) => [id, i]));
  const wires = picture.arrows.flatMap((a) => a.from.flatMap((id): Wire[] => (place.has(id) && place.has(a.to) && id !== a.to ? [{ from: place.get(id)!, to: place.get(a.to)!, nth: a.nth }] : [])));
  const many = manyBetween(picture.arrows).flatMap(({ ends, high, downs }) => {
    const [a, b] = ends.map((id) => place.get(id));
    if (a === undefined || b === undefined) return [];
    const its = wires.filter((w) => (w.from === a && w.to === b) || (w.from === b && w.to === a));
    return [{ a, b, high, downs: new Map(its.map((w, i) => [w, downs[i]!])) }];
  });
  const known: Known = { inside: boxes.map((b) => b.inside), sizes: [...sorted.map((b): Rect => sized(b, { says: picture.says })), ...(isEmpty ? [{ x: 0, y: 0, ...EMPTY }] : [])], wires, many, title: Math.min(widthOf(picture.frame.title.toUpperCase(), "name"), 270) };
  const given = boxes.map((b) => b.at);
  const own = given.filter((at, i) => at && boxes[i]!.inside) as At[];
  const placed = own.length ? own : (given.filter((at) => at !== null) as At[]);
  const corner: At = placed.length ? [Math.min(...placed.map(([x]) => x)), Math.min(...placed.map(([, y]) => y))] : [0, 0];
  const reach = (way: 0 | 1, by: number) => Math.max(1, ...placed.map((at) => Math.ceil((at[way] - corner[way]) / by) + 1));
  const count = Math.max(1, known.inside.filter(Boolean).length);

  let work = 0;
  const costOf = (places: readonly At[]) => ((work += (wires.length + 2) * (wires.length + boxes.length)), cost(places, known));
  const tries: { places: At[]; costs: number }[] = [];
  const square = Math.max(3, Math.round(Math.sqrt(count))); // about the shape of a window
  for (const wide of [square, square - 1, square + 1, square - 2].filter((n) => n <= count)) {
    const [columns, rows] = [Math.max(wide, reach(0, COLUMN)), Math.max(Math.ceil(count / wide), reach(1, ROW)) + 1];
    const cells = (from: number, wide: number, high: number) => Array.from({ length: wide * high }, (_, i): At => [corner[0] + (from + (i % wide)) * COLUMN, corner[1] + (from + Math.floor(i / wide)) * ROW]);
    const [within, around] = [cells(0, columns, rows), cells(-1, columns + 2, rows + 2)]; // who stands outside stands around the others
    const cellsOf = (i: number) => (known.inside[i] ? within : around);
    for (const order of [free, [...free].reverse()]) {
      const begin: (At | null)[] = [...given];
      for (const [nth, i] of order.entries()) begin[i] = cellsOf(i).find((at) => !begin.some((p) => p && isNear(p, at))) ?? [corner[0], corner[1] + (rows + 2 + nth) * ROW];
      if (tries.length && work >= MOST_WORK) continue;
      const its = better(begin as At[], free, cellsOf, known.inside, costOf, () => work >= MOST_WORK);
      tries.push(its, ...(placed.length ? [] : turned(its.places).map((places) => ({ places, costs: costOf(places) }))));
    }
  }
  const best = tries.sort((a, b) => a.costs - b.costs).filter(({ places }, i, all) => all.findIndex((t) => String(t.places) === String(places)) === i);
  const ways = best.slice(0, few(boxes.length)).map(({ places }) => asMap(places));
  // Nobody writes down where an empty frame stands. So its place follows from the boxes alone, and it is the same one when they come back with theirs
  return isEmpty && free.length > 1 ? ways.map((places) => arrange({ ...picture, boxes: picture.boxes.map((b) => ({ ...b, at: places.get(b.id)! })) })[0]!) : ways;
}

/** Where the boxes of a drawn picture stand, in the same steps. So whoever writes that down gets the same picture again. "placeOf" says where somebody has placed one, and that stays as it is. */
export function placesIn({ boxes }: Drawn, placeOf: (box: string) => At | null): Record<string, At> {
  const one = boxes.find(({ id }) => placeOf(id));
  const [right, down] = one ? [one.x - placeOf(one.id)![0] * STEP, one.y - placeOf(one.id)![1] * STEP] : [0, 0];
  return Object.fromEntries(boxes.map(({ id, x, y }) => [id, placeOf(id) ?? [Math.round((x - right) / STEP), Math.round((y - down) / STEP)]]));
}

const isNear = (a: At, b: At) => Math.abs(a[0] - b[0]) < NEAR && Math.abs(a[1] - b[1]) < UNDER;

/** The same picture upside down, from right to left, and both. Nothing else is different then, but a story can go the right way. */
function turned(places: readonly At[]): At[][] {
  const most = (way: 0 | 1) => Math.max(...places.map((at) => at[way])) + Math.min(...places.map((at) => at[way]));
  const [x, y] = [most(0), most(1)];
  return [places.map((at): At => [at[0], y - at[1]]), places.map((at): At => [x - at[0], at[1]]), places.map((at): At => [x - at[0], y - at[1]])];
}

/** One box after the other goes where the whole costs less, or two change their places, until nothing gets better any more. */
function better(places: At[], free: readonly number[], cellsOf: (i: number) => readonly At[], inside: readonly boolean[], costOf: (places: readonly At[]) => number, isEnough: () => boolean) {
  let costs = costOf(places);
  for (let goesOn = true; goesOn; ) {
    goesOn = false;
    for (const i of free)
      for (const at of cellsOf(i)) {
        if (isEnough()) return { places, costs };
        const was = places[i]!;
        const other = places.findIndex((p, j) => j !== i && isNear(p, at));
        if (isNear(was, at) || (other >= 0 && (!free.includes(other) || inside[other] !== inside[i]))) continue;
        const next = places.map((p, j) => (j === i ? at : j === other ? was : p));
        const its = costOf(next);
        if (its >= costs - 0.001) continue;
        [places, costs, goesOn] = [next, its, true];
      }
  }
  return { places, costs };
}

/** What makes a picture hard to read. This only guesses it, and the best ones are drawn. */
function cost(places: readonly At[], { inside, sizes, wires, many, title }: Known): number {
  const boxes = places.map(([x, y], i): Rect => ({ x: x * STEP, y: y * STEP, w: sizes[i]!.w, h: sizes[i]!.h }));
  for (const { a, b, high } of many) if (boxes[a] && boxes[b]) makeHigher(boxes[a], boxes[b], high);
  const own = boxes.filter((_, i) => inside[i]);
  const held = own.length ? holding(own) : { x: 0, y: 0, w: 0, h: 0 };
  const frame: Rect = { x: held.x - IN_THE_FRAME.side, y: held.y - IN_THE_FRAME.top, w: held.w + 2 * IN_THE_FRAME.side, h: held.h + IN_THE_FRAME.top + IN_THE_FRAME.side };
  const all = holding(own.length ? [...boxes, frame] : boxes);
  let sum = 90 * (Math.max(1, all.w / WINDOW.wide, all.h / WINDOW.high) - 1) + (all.w * all.h) / 60_000;
  if (own.length) for (const [i, box] of boxes.entries()) if (!inside[i] && hit(box, frame, 30)) sum += 400;
  if (many.length && areTooNear(boxes, boxes, MORE_AIR)) sum += 400;

  const name: Rect = { x: frame.x + 18, y: frame.y + 14, w: title + 30, h: 20 };
  const ends = own.length ? [...boxes, frame] : boxes; // without anything in it, the frame is the last one of them
  const lines = wires.map(({ from, to }) => between(ends[from]!, ends[to]!));
  for (const { a, b, downs } of many) {
    const [one, other] = [ends[a]!, ends[b]!];
    if (!areBeside(one, other)) sum += 250;
    else for (const [i, w] of wires.entries()) if (downs.has(w)) lines[i]!.from[1] = lines[i]!.to[1] = Math.max(one.y, other.y) + downs.get(w)!;
  }
  for (const [i, line] of lines.entries()) {
    const { from, to, nth } = wires[i]!;
    const [a, b] = [ends[from]!, ends[to]!];
    if (hit(a, b)) continue; // from a box to the frame around it
    sum += long(line) / 25;
    for (const [j, box] of boxes.entries()) if (j !== from && j !== to && through(line, box, 14)) sum += 120;
    if (own.length && through(line, name, 4)) sum += 40;
    const weight = 4 + (nth === null ? 0 : 60 / (nth + 1)); // a story goes down, or to the right, and most of all where it begins
    if (b.y + b.h <= a.y) sum += weight;
    else if (a.y + a.h > b.y && b.x < a.x) sum += weight / 2;
    for (const [j, other] of wires.entries()) if (j > i && ![other.from, other.to].some((end) => end === from || end === to) && cross(line, lines[j]!)) sum += 50;
  }
  return sum;
}

/** About where an arrow runs: straight down or to the side when it can, and otherwise from the middle of one edge to the middle of the other. */
function between(a: Rect, b: Rect): Line {
  const below = (a.y + a.h <= b.y || b.y + b.h <= a.y) && !isFlat(a, b);
  const shared = below ? [Math.max(a.x, b.x), Math.min(a.x + a.w, b.x + b.w)] as const : [Math.max(a.y, b.y), Math.min(a.y + a.h, b.y + b.h)] as const;
  const straight = shared[1] - shared[0] > 40 ? (shared[0] + shared[1]) / 2 : null;
  if (below) return { from: [straight ?? a.x + a.w / 2, a.y < b.y ? a.y + a.h : a.y], to: [straight ?? b.x + b.w / 2, a.y < b.y ? b.y : b.y + b.h] };
  return { from: [a.x < b.x ? a.x + a.w : a.x, straight ?? a.y + a.h / 2], to: [a.x < b.x ? b.x : b.x + b.w, straight ?? b.y + b.h / 2] };
}
