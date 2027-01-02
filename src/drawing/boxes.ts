// A box, and everything that stands in it.

import type { Picture } from "./draw.ts";
import type { End } from "./lines.ts";
import type { Rect } from "./shapes.ts";
import { broken, type Look, LOOKS, widest, widthOf, type Words } from "./words.ts";

/** The foot of a box that holds others, where somebody goes in: their names in small boxes, or how many there are, and the door's words in the last row. */
export type Holds = Rect & {
  boxes: Rect[];
  names: Words[];
  door: Words;
  /** Where the last row begins. The door is there. */
  lastRow: number;
  /** Does it say more than it would by itself, because somebody wants to see all names? */
  isOpened: boolean;
};

export const BESIDE = 16; // from the edge of a box to its words, and from a line to the words beside it
/** From the line of the frame to the boxes in it. */
export const IN_THE_FRAME = { side: 46, top: 66 };
/** How large the frame is when nothing stands in it. Then it has a place like a box. */
export const EMPTY = { w: 302, h: 162 };
const MOST = 270; // no box is wider, but in a narrow window
const FOOT = 40; // so much higher is a box that holds others
const SMALL = { high: 24, side: 7, apart: 5 };
const NEXT_ROW = SMALL.high + SMALL.apart;

export type Box = End & { inside: boolean; title: string[]; duty: string[]; rows: Row[]; isOpened: boolean; door: string };

/**
 * A box is as big as its words: 170 to 270 wide, and 70 to 110 high. One that holds others is a little higher, and with all of their names as high as their rows need. In a narrow window it is told how
 * wide it is, and is as high as it has to be.
 */
export function sized(b: Picture["boxes"][number], { says, names = false }: Pick<Picture, "says" | "names">, told?: number): Box {
  const width = (told ?? MOST) - 2 * BESIDE;
  const title = broken(b.title.toUpperCase(), "name", { letters: Infinity, width, lines: 2 });
  const duty = broken(b.duty, "duty", told ? { letters: Infinity, width, lines: 5 } : { letters: 26, width, lines: title.length > 1 ? 2 : 3 });
  const door = widthOf(says.door, "note") + 2 * SMALL.side;
  const few = b.holds.length ? [inARow(b.holds, width - door, says.parts)] : [];
  const rows = few.length && names ? inRows(b.holds, width, door) : few;
  const isOpened = String(namesIn(rows)) !== String(namesIn(few));
  const up = (n: number, least: number, most: number) => Math.min(most, Math.max(least, Math.ceil(n / 10) * 10));
  const w = told ?? up(Math.max(widest(title, "name"), widest(duty, "duty"), ...rows.map(({ long }, i) => long + (i === rows.length - 1 ? door : 0))) + 2 * BESIDE, 170, MOST);
  const h = up(46 + title.length * LOOKS.name.line + (duty.length - 1) * LOOKS.duty.line, 70, told ? Infinity : 110) + (rows.length ? footOf(rows) : 0);
  return { id: b.id, inside: b.inside, title, duty, rows, isOpened, door: says.door, x: 0, y: 0, w, h };
}
const namesIn = (rows: readonly Row[]) => rows.flatMap((row) => row.names);
const footOf = (rows: readonly Row[]): number => FOOT + (rows.length - 1) * NEXT_ROW;

/** Does a box say only how many it holds in a wide window, or cut a name, where it could say all of them in several rows? */
export const hidesNames = ({ boxes, says }: Picture): boolean => boxes.some((b) => sized(b, { says, names: true }).isOpened);

/** Everything that stands in a box, from the top down. */
export function inIt({ title, duty, rows, isOpened, door, ...box }: Box): { title: Words; duty: Words | null; holds: Holds | null } {
  const text = (look: Look, lines: string[], down: number): Words => ({ x: box.x + BESIDE, y: box.y + down, look, lines });
  return { title: text("name", title, 26), duty: duty.length ? text("duty", duty, 32 + title.length * LOOKS.name.line) : null, holds: rows.length ? { ...itsFoot(box, rows, door), isOpened } : null };
}

/** Names in small boxes. */
type Row = { names: string[]; wide: number[]; long: number };

/** When there isn't room for all of them in one row, a single one says how many there are. */
function inARow(all: readonly string[], room: number, parts: string): Row {
  const names = all.map((name) => broken(name, "note", { letters: Infinity, width: room - 2 * SMALL.side, lines: 1 })[0] ?? "");
  const wide = names.map((name) => Math.ceil(widthOf(name, "note")) + 2 * SMALL.side);
  const long = wide.reduce((sum, w) => sum + w + SMALL.apart, -SMALL.apart);
  return long <= room || all.length === 1 ? { names, wide, long } : inARow([`${all.length} ${parts}`], room, parts);
}

/** All of them, in as many rows as they need. Only one that is longer than a row is cut. Where the last row is full, the door has one of its own. */
function inRows(all: readonly string[], room: number, door: number): Row[] {
  const rows: Row[] = [];
  for (const one of all) {
    const name = broken(one, "note", { letters: Infinity, width: room - 2 * SMALL.side, lines: 1 })[0] ?? "";
    const wide = Math.ceil(widthOf(name, "note")) + 2 * SMALL.side;
    const last = rows.at(-1);
    if (last && last.long + SMALL.apart + wide <= room) Object.assign(last, { names: [...last.names, name], wide: [...last.wide, wide], long: last.long + SMALL.apart + wide });
    else rows.push({ names: [name], wide: [wide], long: wide });
  }
  return rows.at(-1)!.long + door > room ? [...rows, { names: [], wide: [], long: 0 }] : rows;
}

function itsFoot({ x, y, w, h }: Rect, rows: readonly Row[], door: string): Omit<Holds, "isOpened"> {
  const top = y + h - footOf(rows);
  const last = top + (rows.length - 1) * NEXT_ROW;
  const text = (left: number, top: number, words: string): Words => ({ x: left, y: top + 16.5, look: "note", lines: [words] });
  const boxes = rows.flatMap(({ wide }, row) => wide.map((w, i): Rect => ({ x: x + BESIDE + wide.slice(0, i).reduce((sum, before) => sum + before + SMALL.apart, 0), y: top + row * NEXT_ROW, w, h: SMALL.high })));
  const names = namesIn(rows).map((name, i) => text(boxes[i]!.x + SMALL.side, boxes[i]!.y, name));
  return { x, y: top - 6, w, h: footOf(rows) + 6, boxes, names, door: text(x + w - BESIDE - Math.ceil(widthOf(door, "note")), last, door), lastRow: rows.length > 1 ? last - SMALL.apart : top - 6 };
}
