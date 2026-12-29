// Where the numbers of a story's steps can stand, on an arrow and on a box. So nothing moves when there are some.

import { along, type Line, long, type Rect, type Spot } from "./shapes.ts";

/** Half as wide as a mark, or the number of a step. */
export const MARK = 11;
/** From the box to the middle of a step's number, from one to the next, and from a box's corner. */
export const NUMBER = { first: 17, apart: 24, corner: 14 };

/** On an arrow's line, where it begins: whoever begins there takes the step. Free of the question mark at the corner of its box. As many as there is room for, and always one. */
export function stepsOn(line: Line, ends: readonly Rect[]): Spot[] {
  const [{ from, to }, whole] = [line, long(line)];
  const isUpright = ends.some((b) => from[0] >= b.x && from[0] <= b.x + b.w && (from[1] === b.y || from[1] === b.y + b.h));
  const steep = whole && Math.abs(isUpright ? to[1] - from[1] : to[0] - from[0]) / whole; // a slanted line needs more way until it is free of its box
  const most = whole - 2 * MARK;
  const isOnAMark = (far: number) => ends.some((b) => long({ from: along(line, far / whole), to: [b.x + b.w, b.y] }) < 2 * MARK + 1);
  let first = NUMBER.first / Math.max(steep, 0.35);
  for (let far = first; far <= most; far++) if (!isOnAMark(far)) { first = far; break; }
  const far = [0, 1, 2, 3].map((i) => first + i * NUMBER.apart).filter((f) => f <= most);
  return (far.length ? far : [whole / 2]).map((f) => along(line, whole && f / whole).map((n) => Math.round(n * 10) / 10) as Spot);
}

/** On a box's upper edge, from its left corner. */
export const stepsAt = ({ x, y, w }: Rect): Spot[] => Array.from({ length: Math.floor((w - 2 * MARK) / NUMBER.apart) - 1 }, (_, i) => [x + NUMBER.corner + i * NUMBER.apart, y]);
