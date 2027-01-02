// Rectangles and straight lines.

export type Rect = { x: number; y: number; w: number; h: number };
export type Spot = [number, number];
export type Line = { from: Spot; to: Spot };

/** So far from the corner of a box a straight line begins. So two arrows find room side by side, also at the lowest box. */
export const FROM_A_CORNER = 20;

/** Do two rectangles touch, or come nearer than this? */
export const hit = (a: Rect, b: Rect, near = 0): boolean => a.x < b.x + b.w + near && b.x < a.x + a.w + near && a.y < b.y + b.h + near && b.y < a.y + a.h + near;

export const around = ([x, y]: Spot, by: number): Rect => ({ x: x - by, y: y - by, w: 2 * by, h: 2 * by });

/** The rectangle that holds all of these. */
export function holding(all: readonly Rect[]): Rect {
  let [x, y, right, low] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of all) [x, y, right, low] = [Math.min(x, r.x), Math.min(y, r.y), Math.max(right, r.x + r.w), Math.max(low, r.y + r.h)];
  return { x, y, w: right - x, h: low - y };
}

/** Does a line go through a rectangle, or come nearer than this? */
export function through({ from, to }: Line, r: Rect, near = 0): boolean {
  let [start, end] = [0, 1]; // the piece of the line that can still be in it
  for (const i of [0, 1] as const) {
    const low = (i ? r.y : r.x) - near;
    const high = low + (i ? r.h : r.w) + 2 * near;
    if ((from[i] <= low && to[i] <= low) || (from[i] >= high && to[i] >= high)) return false; // most lines are nowhere near
    const way = to[i] - from[i];
    if (way === 0) continue;
    const [a, b] = [(low - from[i]) / way, (high - from[i]) / way];
    start = Math.max(start, Math.min(a, b));
    end = Math.min(end, Math.max(a, b));
  }
  return start < end;
}

export const long = ({ from, to }: Line): number => Math.sqrt((to[0] - from[0]) ** 2 + (to[1] - from[1]) ** 2);
export const along = ({ from, to }: Line, part: number): Spot => [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];

/** Is one of them rather beside the other than above or below it? An arrow leaves from the side then, or it would run along the edge. */
export function isFlat(a: Rect, b: Rect): boolean {
  const between = (low: number, long: number, other: number, longOther: number) => Math.max(other - low - long, low - other - longOther);
  const [sideways, upright] = [between(a.x, a.w, b.x, b.w), between(a.y, a.h, b.y, b.h)];
  return sideways > 0 && upright < sideways * 0.35;
}

/** The rectangle around a line. */
export const rectOf = ({ from, to }: Line): Rect => ({ x: Math.min(from[0], to[0]), y: Math.min(from[1], to[1]), w: Math.abs(from[0] - to[0]), h: Math.abs(from[1] - to[1]) });

/** Can two lines come nearer than this to each other? In a large picture most of them can't, and that is quickly said. */
export const areNear = (a: Line, b: Line, near: number): boolean =>
  Math.min(a.from[0], a.to[0]) <= Math.max(b.from[0], b.to[0]) + near && Math.min(b.from[0], b.to[0]) <= Math.max(a.from[0], a.to[0]) + near
  && Math.min(a.from[1], a.to[1]) <= Math.max(b.from[1], b.to[1]) + near && Math.min(b.from[1], b.to[1]) <= Math.max(a.from[1], a.to[1]) + near;

/** Do two lines cross? */
export function cross(a: Line, b: Line): boolean {
  if (!areNear(a, b, 0)) return false;
  const side = (l: Line, [x, y]: Spot) => Math.sign((l.to[0] - l.from[0]) * (y - l.from[1]) - (l.to[1] - l.from[1]) * (x - l.from[0]));
  return side(a, b.from) !== side(a, b.to) && side(b, a.from) !== side(b, a.to);
}
