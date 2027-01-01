// A box, and everything that stands in it.

import type { Picture } from "./draw.ts";
import type { End } from "./lines.ts";
import type { Rect } from "./shapes.ts";
import { broken, type Look, LOOKS, widest, widthOf, type Words } from "./words.ts";

/** The foot of a box that holds others, where somebody goes in: their names in small boxes, or how many there are, and the door's words. */
export type Holds = Rect & { boxes: Rect[]; names: Words[]; door: Words };

export const BESIDE = 16; // from the edge of a box to its words, and from a line to the words beside it
/** From the line of the frame to the boxes in it. */
export const IN_THE_FRAME = { side: 46, top: 66 };
/** How large the frame is when nothing stands in it. Then it has a place like a box. */
export const EMPTY = { w: 302, h: 162 };
const MOST = 270; // no box is wider, but in a narrow window
const FOOT = 40; // so much higher is a box that holds others
const SMALL = { high: 24, side: 7, apart: 5 };

export type Box = End & { inside: boolean; title: string[]; duty: string[]; row: Row | null; door: string };

/** A box is as big as its words: 170 to 270 wide, and 70 to 110 high. One that holds others is a little higher. In a narrow window it is told how wide it is, and is as high as it has to be. */
export function sized(b: Picture["boxes"][number], says: Picture["says"], told?: number): Box {
  const width = (told ?? MOST) - 2 * BESIDE;
  const title = broken(b.title.toUpperCase(), "name", { letters: Infinity, width, lines: 2 });
  const duty = broken(b.duty, "duty", told ? { letters: Infinity, width, lines: 5 } : { letters: 26, width, lines: title.length > 1 ? 2 : 3 });
  const door = widthOf(says.door, "note") + 2 * SMALL.side;
  const row = b.holds.length ? inARow(b.holds, width - door, says.parts) : null;
  const up = (n: number, least: number, most: number) => Math.min(most, Math.max(least, Math.ceil(n / 10) * 10));
  const w = told ?? up(Math.max(widest(title, "name"), widest(duty, "duty"), row ? row.long + door : 0) + 2 * BESIDE, 170, MOST);
  const h = up(46 + title.length * LOOKS.name.line + (duty.length - 1) * LOOKS.duty.line, 70, told ? Infinity : 110) + (row ? FOOT : 0);
  return { id: b.id, inside: b.inside, title, duty, row, door: says.door, x: 0, y: 0, w, h };
}

/** Everything that stands in a box, from the top down. */
export function inIt({ title, duty, row, door, ...box }: Box): { title: Words; duty: Words | null; holds: Holds | null } {
  const text = (look: Look, lines: string[], down: number): Words => ({ x: box.x + BESIDE, y: box.y + down, look, lines });
  return { title: text("name", title, 26), duty: duty.length ? text("duty", duty, 32 + title.length * LOOKS.name.line) : null, holds: row && footOf(box, row, door) };
}

/** Names in small boxes. When there isn't room for all of them, a single one says how many there are. */
type Row = { names: string[]; wide: number[]; long: number };

function inARow(all: readonly string[], room: number, parts: string): Row {
  const names = all.map((name) => broken(name, "note", { letters: Infinity, width: room - 2 * SMALL.side, lines: 1 })[0] ?? "");
  const wide = names.map((name) => Math.ceil(widthOf(name, "note")) + 2 * SMALL.side);
  const long = wide.reduce((sum, w) => sum + w + SMALL.apart, -SMALL.apart);
  return long <= room || all.length === 1 ? { names, wide, long } : inARow([`${all.length} ${parts}`], room, parts);
}

function footOf({ x, y, w, h }: Rect, { names, wide }: Row, door: string): Holds {
  const top = y + h - FOOT;
  const text = (left: number, words: string): Words => ({ x: left, y: top + 16.5, look: "note", lines: [words] });
  const boxes = wide.map((w, i): Rect => ({ x: x + BESIDE + wide.slice(0, i).reduce((sum, before) => sum + before + SMALL.apart, 0), y: top, w, h: SMALL.high }));
  return { x, y: top - 6, w, h: FOOT + 6, boxes, names: names.map((name, i) => text(boxes[i]!.x + SMALL.side, name)), door: text(x + w - BESIDE - Math.ceil(widthOf(door, "note")), door) };
}
