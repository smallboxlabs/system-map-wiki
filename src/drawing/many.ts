// Three arrows and more between the same two. When the two stand beside each other, they get as high as their arrows need, and the lines stand one under the other in the order of the story, each
// with its words above it. One above the other there is no room for the words of the middle one.

import { BESIDE } from "./boxes.ts";
import type { Picture } from "./draw.ts";
import { FROM_A_CORNER, hit, type Line, type Rect } from "./shapes.ts";
import { MARK } from "./steps.ts";
import { broken, LOOKS } from "./words.ts";

const MANY = 3;
const AIR = 30; // between two boxes, one of which has become higher. So much there must be
export const MORE_AIR = 70; // and so much there should be, or an arrow between them has no room for its words

/** From one line to the next: as much as the words need that stand between them, and the mark on the line above. */
export function roomFor({ title, note, sign }: { title: string; note: string; sign: string }): number {
  const high = (words: string, look: "say" | "note", letters: number) => {
    const lines = broken(words, look, { letters, width: 300, lines: 6 }).length;
    return lines && (lines - 1) * LOOKS[look].line + LOOKS[look].size * 1.05;
  };
  return Math.ceil(BESIDE + high(title, "say", 30) + (note ? 9 + high(note, "note", 34) : 0) + MARK + 6) + (sign ? 5 : 0); // it stands under the line
}

/** Two between which there are many arrows, by their names, and how high both have to be for that. One of them can be the frame. "downs" says how far down each line is then, in the order in which the arrows come. */
export type Many = { ends: [string, string]; high: number; downs: number[] };

export function manyBetween(arrows: Picture["arrows"]): Many[] {
  const all = new Map<string, { ends: [string, string]; rooms: number[] }>();
  for (const a of arrows)
    for (const from of a.from.filter((id) => id !== a.to)) {
      const ends = [from, a.to].sort() as [string, string];
      const its = all.get(ends.join(" ")) ?? { ends, rooms: [] };
      all.set(ends.join(" "), { ends, rooms: [...its.rooms, roomFor(a)] });
    }
  return [...all.values()].filter(({ rooms }) => rooms.length >= MANY).map(({ ends, rooms }) => ({
    ends, high: 2 * FROM_A_CORNER + sum(rooms.slice(1)), downs: rooms.map((_, i) => FROM_A_CORNER + sum(rooms.slice(1, i + 1))),
  }));
}

export const areBeside = (a: Rect, b: Rect): boolean => (a.x + a.w <= b.x || b.x + b.w <= a.x) && a.y < b.y + b.h && b.y < a.y + a.h;

/** Makes two as high as that when they stand beside each other. */
export function makeHigher(a: Rect, b: Rect, high: number): void {
  if (!areBeside(a, b)) return;
  const down = Math.max(a.y, b.y) + high;
  for (const its of [a, b]) its.h = Math.max(its.h, down - its.y);
}

/** Does one of these stand on another box now, or so near to it that it looks like that? */
export const areTooNear = (these: readonly Rect[], boxes: readonly Rect[], air = AIR): boolean => these.some((a) => boxes.some((b) => a !== b && hit(a, b, air)));

/** The lines of many arrows, in the order in which the arrows come. None, when the two aren't beside each other, or aren't high enough: somebody has placed another box right under one of them. */
export function oneUnderTheOther(wires: readonly { from: Rect; to: Rect; room: number }[]): Line[] {
  const [first] = wires;
  if (!first || wires.length < MANY || !areBeside(first.from, first.to)) return [];
  const [top, low] = [Math.max(first.from.y, first.to.y) + FROM_A_CORNER, Math.min(first.from.y + first.from.h, first.to.y + first.to.h) - FROM_A_CORNER];
  const rooms = wires.slice(1).map(({ room }) => room);
  if (low - top < sum(rooms)) return [];
  return wires.map(({ from, to }, i) => {
    const [y, isToTheRight] = [top + sum(rooms.slice(0, i)), from.x < to.x];
    return { from: [isToTheRight ? from.x + from.w : from.x, y], to: [isToTheRight ? to.x : to.x + to.w, y] };
  });
}

const sum = (all: readonly number[]): number => all.reduce((a, b) => a + b, 0);
