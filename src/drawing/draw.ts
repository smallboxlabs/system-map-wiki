// Where everything stands in the picture of one level. It gets names and words, and doesn't know what they mean.

import { arrange, type At } from "./arrange.ts";
import { BESIDE, type Box, EMPTY, type Holds, IN_THE_FRAME, inIt, sized } from "./boxes.ts";
import { column } from "./column.ts";
import { FAR, type Junction, meet, type Meeting, SQUARE } from "./junctions.ts";
import { cheapest, type End, lay } from "./lines.ts";
import { onTheFrame, whatIsWrong, type Wrong } from "./look-again.ts";
import { areTooNear, makeHigher, manyBetween, roomFor } from "./many.ts";
import { along, around, hit, holding, type Line, long, type Rect, rectOf, type Spot, through } from "./shapes.ts";
import { FINE, roomOf, signsOn, spotsOn } from "./signs.ts";
import { MARK, stepsAt, stepsOn } from "./steps.ts";
import { broken, type Look, LOOKS, widest, type Words } from "./words.ts";

/** What is to be drawn. A place is the upper left corner of a box, in steps of ten pixels. Null, when nobody has placed it. */
export type Picture = {
  frame: { id: string; title: string };
  /** "holds" are the names of what stands in a box, when there is something. */
  boxes: { id: string; title: string; duty: string; note: string; holds: string[]; inside: boolean; at: At | null }[];
  /**
   * An arrow goes from boxes to a box. Both can be the frame too. "nth" is its place in the story that the first page tells, when it has one. "sign" stands beside its line, and when it is late, two
   * strokes go across it.
   */
  arrows: { id: string; from: string[]; to: string; title: string; note: string; nth: number | null; sign: string; isLate: boolean }[];
  /** The words at the door of a box that holds something, and what stands behind their number when there isn't room for all of their names. */
  says: { door: string; parts: string };
  /** Is it for a window as narrow as a phone's? */
  narrow?: boolean;
  /** Do arrows meet that arrive at the same side of a box? In a narrow window they never do. */
  junctions?: boolean;
  /** Does a box have the names of everything that it holds, in as many rows as they need? Otherwise it says how many there are, when they have no room in one. */
  names?: boolean;
};

/** Every box and every arrow has a place where a mark can stand, and places for the numbers of a story's steps. So nothing moves when there are some. */
export type Drawn = {
  width: number;
  height: number;
  frame: Rect & { id: string; title: Words; mark: Spot };
  boxes: (Rect & { id: string; inside: boolean; title: Words; duty: Words | null; holds: Holds | null; note: Words | null; mark: Spot; steps: Spot[] })[];
  /** A line that is open ends at a junction, and has no head. There are as many signs as lines, or none, and two strokes for each line, or none. */
  arrows: { id: string; lines: (Line & { isOpen?: true })[]; title: Words; note: Words | null; mark: Spot; steps: Spot[]; signs: Spot[]; strokes: Line[] }[];
  /** Where arrows meet, and the line that goes on from there to their box. */
  junctions: Junction[];
};

const STEP = 10;
const BESIDE_ANOTHER = 45;
const MARGIN = 30;
const ARROW_NOTE = [34, 26, 20]; // letters in a line, the first one that fits

export function draw(given: Picture): Drawn {
  const picture = inOrder(given);
  return (given.narrow && column(picture)) || spread(picture);
}

/** For a wide window and for a phone. When a phone has no room for it, both are the same one, and it is drawn once. */
export function drawBoth(given: Picture): { wide: Drawn; narrow: Drawn } {
  const picture = inOrder(given);
  const wide = drawn(picture, bestPlaces(picture));
  return { wide, narrow: column(picture) ?? wide };
}

const UNDER = { look: "say", widest: 760, apart: 6, foot: 20 } as const;
/** Sentences that go along under a picture, and how high it is with them. They are as wide as it, but no wider than somebody reads well. */
export function withSentences({ width, height, frame, boxes }: Pick<Drawn, "width" | "height" | "frame" | "boxes">, says: readonly string[]): { height: number; under: Words[] } {
  const { size, line } = LOOKS[UNDER.look];
  const x = Math.min(frame.x, ...boxes.map((box) => box.x));
  const under: Words[] = [];
  let top = height;
  for (const one of says) {
    const lines = broken(one, UNDER.look, { letters: Infinity, width: Math.min(width - 2 * x, UNDER.widest), lines: Infinity });
    under.push({ x, y: top + size, look: UNDER.look, lines });
    top += lines.length * line + UNDER.apart;
  }
  return { height: says.length ? top + UNDER.foot : height, under };
}

/** So the same map always gives the same picture. */
function inOrder(given: Picture): Picture {
  const byName = <T extends { id: string }>(all: readonly T[]) => [...all].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const told = <T extends { nth: number | null }>(all: readonly T[]) => [...all].sort((a, b) => (a.nth ?? Infinity) - (b.nth ?? Infinity) || 0);
  return { ...given, boxes: byName(given.boxes), arrows: told(byName(given.arrows)) };
}

function spread(picture: Picture): Drawn {
  const places = bestPlaces(picture);
  const alone = drawn(picture, places);
  return picture.junctions ? together(picture, places, alone) : alone;
}

/** Where the boxes stand is the same whether arrows meet or not, and with all names they only move on from there. So nobody has to look for them again. */
function bestPlaces({ names: _, ...picture }: Picture): ReadonlyMap<string, At> {
  const ways = arrange(picture);
  return ways.length === 1 ? ways[0]! : cheapest(ways.map((places) => ({ places, its: drawn(picture, places) })), ({ its }) => wrong(its).length).places;
}

const wrong = (its: Drawn): Wrong[] => [...onTheFrame(its).map((says) => ({ says, about: [] })), ...whatIsWrong(its)];

const MOST = 80; // boxes, or lines. In a larger picture nobody finds their way, and it would take too long

/**
 * With arrows that meet. It is drawn in a few ways, until nothing stands on anything that doesn't do so without them either. When no way is as good, an arrow stays alone for everything that is wrong,
 * and each time at least twice as many as before. So it is soon done. When none of them meet, and in a very large picture, it is the same one as without.
 */
function together(picture: Picture, places: ReadonlyMap<string, At>, alone: Drawn): Drawn {
  if (Math.max(picture.boxes.length, picture.arrows.flatMap((a) => a.from).length) > MOST) return alone;
  const before = wrong(alone).length;
  const without = new Set<string>();
  for (let many = 1; many <= MOST; many *= 2) {
    const ways: { its: Drawn; what: Wrong[] }[] = [];
    for (const fars of FAR) {
      const its = drawn(picture, places, { fars, without });
      if (!its.junctions.length) continue;
      const what = wrong(its);
      if (what.length <= before) return its;
      ways.push({ its, what });
    }
    if (!ways.length) break;
    const { its, what } = cheapest(ways, (way) => way.what.length);
    for (const name of inTheWay(its.junctions, what, many)) without.add(name);
  }
  return alone;
}

/** For everything that is wrong one of those that meet, always the one that has most to do with what is left. At least so many, when there are as many. */
function inTheWay(junctions: readonly Junction[], what: readonly Wrong[], many: number): string[] {
  const all = junctions.flatMap(({ id, arrows }) => arrows.map((arrow) => ({ arrow, name: `${id} ${arrow}` })));
  const out: string[] = [];
  let left = [...what];
  while (all.length) {
    const count = (arrow: string) => left.filter(({ about }) => about.includes(arrow)).length;
    const next = all.reduce((best, one) => (count(one.arrow) > count(best.arrow) ? one : best));
    if (!count(next.arrow) && out.length >= many) break;
    out.push(next.name);
    all.splice(all.indexOf(next), 1);
    left = left.filter(({ about }) => !about.includes(next.arrow));
  }
  return out;
}

/** With "meeting" arrows meet. */
function drawn(picture: Picture, places: ReadonlyMap<string, At>, meeting?: Meeting): Drawn {
  let { boxes, frame } = standing(picture, places);
  let { arrows, lines, junctions, steps, signs, words } = arrowsAndWords(picture, boxes, frame, meeting);
  // words that belong inside get room there, and then everything is looked at once more
  for (let round = 0; round < 2 && widen(frame, boxes, arrows, words); round++) ({ arrows, lines, junctions, steps, signs, words } = arrowsAndWords(picture, boxes, frame, meeting));

  const all = holding([...boxes, frame, ...[...lines.values()].flat().map(rectOf), ...words.taken]);
  const [right, down] = [MARGIN - Math.floor(all.x), MARGIN - Math.floor(all.y)];
  const move = <T extends Spot | Rect | Words>(t: T): T => (Array.isArray(t) ? [t[0] + right, t[1] + down] : { ...t, x: t.x + right, y: t.y + down }) as T;
  const moved = (w: Words | null | undefined) => (w ? move(w) : null);
  const moveLine = ({ from, to }: Line): Line => ({ from: move(from), to: move(to) });
  return {
    width: Math.ceil(all.x + all.w) + right + MARGIN,
    height: Math.ceil(all.y + all.h) + down + MARGIN,
    frame: { ...move(rect(frame)), id: frame.id, title: move(frame.title), mark: move(frame.mark) },
    boxes: boxes.map((b) => ({ ...move(rect(b)), id: b.id, inside: b.inside, ...inIt({ ...b, ...move(rect(b)) }), note: moved(words.boxNotes.get(b.id)), mark: move([b.x + b.w, b.y] as Spot), steps: stepsAt(b).map(move) })),
    arrows: arrows.flatMap(({ id }) => {
      const its = lines.get(id)!;
      if (!its.length) return [];
      const { signs: spots, strokes } = signs.get(id)!;
      return [{
        id, lines: its.map((line) => ({ ...moveLine(line), ...(line.isOpen && { isOpen: line.isOpen }) })), title: move(words.titles.get(id)!), note: moved(words.notes.get(id)), mark: move(words.marks.get(id)!),
        steps: steps.get(id)!.map(move), signs: spots.map(move), strokes: strokes.map(moveLine),
      }];
    }),
    junctions: junctions.map((j) => ({ ...j, at: move(j.at), line: moveLine(j.line) })),
  };
}

function arrowsAndWords(picture: Picture, boxes: Box[], frame: Frame, meeting?: Meeting) {
  const ends = new Map<string, End & { inside?: boolean }>([...boxes, frame].map((e) => [e.id, e]));
  const arrows = picture.arrows.flatMap((a) => {
    const to = ends.get(a.to);
    const from = a.from.flatMap((id) => (id !== a.to ? (ends.get(id) ?? []) : []));
    return to && from.length ? [{ ...a, from, to, inside: [...from, to].every((e) => e === frame || e.inside === true), room: roomFor(a) }] : [];
  });
  const wires = lay(arrows, boxes, [frame.name]);
  const junctions = meeting ? meet(wires, boxes, [frame.name], meeting) : [];
  const lines = new Map(arrows.map(({ id }) => [id, wires.filter((w) => w.arrow === id).map(({ line, isOpen }): Line & { isOpen?: true } => (isOpen ? { ...line, isOpen } : line))]));
  const steps = new Map([...lines].flatMap(([id, [first]]) => (first ? [[id, stepsOn(first, [...boxes, frame])] as const] : [])));
  const more = { lines: junctions.map((j) => j.line), taken: junctions.map((j) => around(j.at, SQUARE)) };
  const signs = signsOn(arrows, lines, { boxes, frame, steps, more });
  return { arrows, lines, junctions, steps, signs, words: placeWords({ boxes: picture.boxes, arrows }, boxes, frame, lines, steps, { lines: more.lines, taken: [...more.taken, ...roomOf(signs.values())] }) };
}

/** Makes the frame larger when words that belong inside don't fit into it, but never onto a box outside. Says whether it did. */
function widen(frame: Frame, boxes: readonly Box[], arrows: { id: string; inside: boolean }[], words: ReturnType<typeof placeWords>): boolean {
  const own = [...arrows, ...boxes].filter((a) => a.inside).flatMap(({ id }) => words.areas.get(id) ?? []);
  if (!own.length) return false;
  const need = holding(own.map((r) => ({ x: r.x - BESIDE, y: r.y - BESIDE, w: r.w + 2 * BESIDE, h: r.h + 2 * BESIDE })));
  let larger = false;
  for (const wanted of [{ ...rect(frame), w: Math.max(frame.w, need.x + need.w - frame.x) }, { ...rect(frame), h: Math.max(frame.h, need.y + need.h - frame.y) }, { ...rect(frame), x: Math.min(frame.x, need.x), w: frame.x + frame.w - Math.min(frame.x, need.x) }]) {
    if ((wanted.w === frame.w && wanted.h === frame.h) || boxes.some((b) => !b.inside && hit(wanted, b, 20))) continue;
    larger = true;
    Object.assign(frame, { x: wanted.x, w: Math.max(frame.w, wanted.w), h: Math.max(frame.h, wanted.h) });
  }
  return larger;
}

const rect = ({ x, y, w, h }: Rect): Rect => ({ x, y, w, h });

/* ---------- boxes ---------- */

/** Every box at its place, and beside another one that stands there already. Two with many arrows between them are higher, where there is room for that. */
function standing(picture: Picture, places: ReadonlyMap<string, At>): { boxes: Box[]; frame: Frame } {
  const boxes: Box[] = [];
  for (const b of picture.boxes) {
    const box = { ...sized(b, { says: picture.says }), ...cornerOf(places.get(b.id)!) };
    for (let other; (other = boxes.find((o) => hit(o, box))); ) box.x = other.x + other.w + BESIDE_ANOTHER;
    boxes.push(box);
  }
  const empty = boxes.some((b) => b.inside) ? null : { ...cornerOf(places.get(picture.frame.id) ?? [0, 0]), ...EMPTY };
  if (picture.names) {
    const larger = picture.boxes.map((b) => sized(b, picture));
    makeRoom([...boxes, ...(empty ? [empty] : [])], [...larger, ...(empty ? [empty] : [])]);
    for (const [i, { rows, isOpened }] of larger.entries()) Object.assign(boxes[i]!, { rows, isOpened });
  }
  const around = (high: number) => frameAround(boxes, picture.frame, empty, high);
  let frame = around(0);
  for (const { ends, high } of manyBetween(picture.arrows)) {
    const [a, b] = ends.map((id) => (id === frame.id ? frame : boxes.find((o) => o.id === id)));
    if (!a || !b) continue;
    const before = [a.h, b.h] as const;
    makeHigher(a, b, high);
    const next = around(frame.h);
    if (areTooNear([a, b].filter((its) => its !== frame), boxes) || boxes.some((o) => !o.inside && hit(o, next, 20))) [a.h, b.h] = before;
    else frame = next;
  }
  return { boxes, frame };
}

const cornerOf = ([x, y]: At) => ({ x: x * STEP, y: y * STEP });

/**
 * Some of them get as large as this. What begins behind the end of one moves on by as much as that one grows, and by as much as it moves itself. So how far something moves depends only on where it
 * began, and the further it stood, the further it moves: two that were beside each other still are, with at least as much between them, and what began on one line still does.
 */
function makeRoom(all: Rect[], sizes: readonly { w: number; h: number }[]): void {
  for (const [at, long] of [["x", "w"], ["y", "h"]] as const) {
    const were = all.map((its, i) => ({ i, from: its[at], to: its[at] + its[long], grows: sizes[i]![long] - its[long], moves: 0 })).sort((a, b) => a.from - b.from);
    for (const one of were) one.moves = Math.max(0, ...were.filter(({ to }) => to <= one.from).map(({ grows, moves }) => grows + moves)); // all of these began before it, so they are done
    for (const { i, moves } of were) Object.assign(all[i]!, { [at]: all[i]![at] + moves, [long]: sizes[i]![long] });
  }
}

type Frame = End & { title: Words; name: Rect; mark: Spot };

/** The frame holds every box that is inside, and is at least as high as its own arrows need. Its name stands in its upper left corner, with room for a mark behind it. "empty" is where it stands by itself, when nothing stands in it. */
function frameAround(boxes: readonly Box[], { id, title }: Picture["frame"], empty: Rect | null, high: number): Frame {
  const all = empty ? { x: empty.x + IN_THE_FRAME.side, y: empty.y + IN_THE_FRAME.top, w: empty.w - 2 * IN_THE_FRAME.side, h: empty.h - IN_THE_FRAME.top - IN_THE_FRAME.side } : holding(boxes.filter((b) => b.inside));
  const w = all.w + 2 * IN_THE_FRAME.side;
  const lines = broken(title.toUpperCase(), "name", { letters: Infinity, width: w - 80, lines: 3 });
  const top = IN_THE_FRAME.top + (lines.length > 2 ? LOOKS.name.line : 0); // there is room for two lines over the boxes, and the third one needs more
  const f = { x: all.x - IN_THE_FRAME.side, y: all.y - top, w, h: Math.max(high, all.h + top + IN_THE_FRAME.side) };
  const words: Words = { x: f.x + 18, y: f.y + 28, look: "name", lines };
  const width = widest(lines, "name");
  return { ...f, id, title: words, name: { x: words.x, y: f.y + 14, w: width + 2 * MARK + 12, h: 20 + Math.max(0, lines.length - 1) * LOOKS.name.line }, mark: [words.x + width + MARK + 8, words.y - 5] };
}

/* ---------- words beside the arrows and the boxes ---------- */

/** Words, broken into lines, and the room they take. */
type Text = { look: Look; lines: string[]; w: number; h: number };
type Placed = { text: Text; area: Rect };

const at = (text: Text, x: number, y: number): Placed => ({ text, area: { x, y, w: text.w, h: text.h } });
const wordsOf = ({ text, area }: Placed): Words => ({ x: area.x, y: area.y + LOOKS[text.look].size * 0.8, look: text.look, lines: text.lines });

/** The same words in fewer long lines, and in more short ones. */
function breaks(words: string, look: Look, letters: number[]): Text[] {
  const { size, line } = LOOKS[look];
  const all = letters.map((n) => broken(words, look, { letters: n, width: 300, lines: 6 }));
  return all
    .filter((l, i) => l.length && all.findIndex((o) => o.length === l.length) === i)
    .map((lines) => ({ look, lines, w: Math.ceil(widest(lines, look)), h: Math.ceil((lines.length - 1) * line + size * 1.05) }));
}

type Titled = { id: string; title: string; note: string; inside: boolean };
type Signed = Titled & { sign: string; isLate: boolean };

/** "more" are lines that belong to no arrow alone, and what stands on or beside a line already. */
function placeWords(picture: { boxes: readonly Titled[]; arrows: readonly Signed[] }, boxes: readonly Box[], frame: Frame, lines: ReadonlyMap<string, Line[]>, steps: ReadonlyMap<string, Spot[]>, more: { lines: readonly Line[]; taken: readonly Rect[] }) {
  const [titles, notes, boxNotes, marks] = [new Map<string, Placed>(), new Map<string, Placed>(), new Map<string, Placed>(), new Map<string, Spot>()];
  const corners: Spot[] = [[frame.x, frame.y], [frame.x + frame.w, frame.y], [frame.x + frame.w, frame.y + frame.h], [frame.x, frame.y + frame.h]];
  const edges = corners.map((from, i): Line => ({ from, to: corners[(i + 1) % 4]! }));
  const everyLine = [...[...lines].flatMap(([id, its]) => its.map((line) => ({ id, line }))), ...more.lines.map((line) => ({ id: "", line }))];
  const boxMarks = boxes.map((b) => around([b.x + b.w, b.y], MARK));
  const numbers = [...steps.values(), ...boxes.map(stepsAt)].map(([first]) => first!);
  const firstSteps = numbers.map((first) => around(first, MARK));

  /** What it costs when words stand here. */
  const cost = (area: Rect, own: string, isInside: boolean, me: Placed | undefined, least: number, sum: number): number => {
    if (sum >= least) return sum;
    for (const b of boxes) if (hit(area, b, 6)) sum += 1000;
    if (sum >= least) return sum;
    for (const mark of boxMarks) if (hit(area, mark, 3)) sum += 1000;
    for (const step of firstSteps) if (hit(area, step, 3)) sum += 600;
    for (const o of more.taken) if (hit(area, o, 3)) sum += 600;
    if (hit(area, frame.name, 8)) sum += 1000;
    if (sum >= least) return sum;
    for (const o of [...titles.values(), ...notes.values(), ...boxNotes.values()]) if (o !== me && hit(area, o.area, 8)) sum += 1000;
    if (sum >= least) return sum;
    for (const { id, line } of everyLine) if (through(line, area, id === own ? BESIDE / 2 : 10)) sum += 600;
    if (sum >= least) return sum;
    for (const [id, spot] of marks) if (id !== own && hit(area, around(spot, MARK), 4)) sum += 600;
    for (const edge of edges) if (through(edge, area, 6)) sum += isInside ? 10 : 300; // the frame can still make room for what is inside
    return sum;
  };
  const best = (all: Place[], own: string, isInside: boolean, me?: Placed) => cheapest(all, ({ here, extra }, least) => cost(here.area, own, isInside, me, least, extra)).here;
  const beside = (id: string, texts: Text[], under = 0) =>
    texts.flatMap((text, i) => (lines.get(id) ?? []).flatMap((line, start) => placesBeside(line, text, under).map(({ here, extra }) => ({ here, extra: extra + i * 4 + start * 3 })))).sort((a, b) => a.extra - b.extra); // the good places first, so the others are hardly looked at

  const roomFor = (note: string) => breaks(note, "note", ARROW_NOTE).slice(0, 1).reduce((_, text) => text.h + 9, 0);
  const places = new Map(picture.arrows.map((a) => [a.id, beside(a.id, breaks(a.title, "say", [30, 22, 16, 12]), roomFor(a.note))]));
  const placeMark = (a: Signed, taken: readonly Rect[]) => {
    const its = lines.get(a.id);
    if (!its?.length) return;
    const others = { lines: everyLine.filter((l) => l.id !== a.id).map((l) => l.line), marks: [...marks].filter(([id]) => id !== a.id).map(([, spot]) => spot), taken };
    const spots = its.flatMap((line) => spotsOn(line, a.sign || a.isLate ? FINE : 6));
    const title = titles.get(a.id)?.area;
    marks.set(a.id, markOn(spots, title ? [title.x + title.w / 2, title.y + title.h / 2] : along(its[0]!, 0.5), boxes, steps.get(a.id)!, others));
  };
  const placeTitle = (a: Signed) => {
    if (places.get(a.id)!.length) titles.set(a.id, best(places.get(a.id)!, a.id, a.inside, titles.get(a.id)));
    placeMark(a, more.taken);
  };
  for (let round = 0; round < 2; round++) picture.arrows.forEach(placeTitle);
  for (const b of picture.boxes) {
    const box = boxes.find((x) => x.id === b.id)!;
    const places = breaks(b.note, "note", [34, 24, 16]).flatMap((text, i) => {
      const [below, right] = [box.y + box.h + 9, box.x + box.w + 12];
      const spots = [[box.x + BESIDE, below, 0], [box.x + box.w - BESIDE - text.w, below, 1], [right, box.y + BESIDE + 4, 4], [box.x - 12 - text.w, box.y + BESIDE + 4, 5], [box.x + BESIDE, box.y - 9 - text.h, 6]] as const;
      return spots.map(([x, y, extra]) => ({ here: at(text, x, y), extra: extra + i * 2 }));
    }).map((p) => (boxes.some((o) => o !== box && hit(p.here.area, o, 24)) ? { ...p, extra: p.extra + 8 } : p)); // near to another box it could be taken for a note of that one
    if (places.length) boxNotes.set(b.id, best(places, "", b.inside));
  }
  // a box has few places for its note, and an arrow has many for its title: where one stands on the other, the title goes
  const isUnderANote = ({ id }: Titled) => [...boxNotes.values()].some(({ area }) => titles.has(id) && hit(area, titles.get(id)!.area));
  picture.arrows.filter(isUnderANote).forEach(placeTitle);
  for (const a of picture.arrows) {
    // under its title, and near to it
    const title = titles.get(a.id)?.area;
    const from = title ? ({ here: { area }, extra }: Place) => extra + (area.y < title.y ? 6 : 0) + (Math.abs(area.x - title.x) + Math.abs(area.y - title.y - title.h)) / 10 : ({ extra }: Place) => extra;
    const texts = breaks(a.note, "note", ARROW_NOTE);
    const besideIt = [...beside(a.id, texts), ...(title ? texts.flatMap((text, i) => placesUnder(title, text, i * 4)) : [])].map((p) => ({ ...p, extra: from(p) })).sort((p, q) => p.extra - q.extra);
    if (besideIt.length) notes.set(a.id, best(besideIt, a.id, a.inside));
  }
  // and when a mark stands on words by now, or on a number, it goes somewhere else on its line
  const everything = [...more.taken, ...[titles, notes, boxNotes].flatMap((all) => [...all.values()].map(({ area }) => area))];
  const isOnSomething = (mark: Spot) => everything.some((area) => hit(area, around(mark, MARK))) || numbers.some((number) => long({ from: number, to: mark }) < 2 * MARK);
  for (const a of picture.arrows) if (marks.has(a.id) && isOnSomething(marks.get(a.id)!)) placeMark(a, [...everything, ...firstSteps]);

  const only = (all: Map<string, Placed>) => new Map([...all].map(([id, p]) => [id, wordsOf(p)]));
  const none: Words = { x: frame.x, y: frame.y, look: "say", lines: [] };
  return {
    titles: new Map([...[...lines.keys()].map((id) => [id, none] as const), ...only(titles)]), notes: only(notes), boxNotes: only(boxNotes), marks,
    areas: new Map([...picture.arrows, ...picture.boxes].map(({ id }) => [id, [titles, notes, boxNotes].flatMap((all) => all.get(id)?.area ?? [])])),
    taken: [...[titles, notes, boxNotes].flatMap((all) => [...all.values()].map((p) => p.area)), ...[...marks.values(), ...[...steps.values()].flat(), ...boxes.map((b): Spot => [b.x + b.w, b.y])].map((m) => around(m, MARK)), ...more.taken],
  };
}

/** A place where words can stand, and what makes it worse than another one, before anything is in the way. */
type Place = { here: Placed; extra: number };

/** Right under other words, and right above them when nothing else is left: from their left edge, in their middle, and up to their right edge. */
const placesUnder = (words: Rect, text: Text, extra: number): Place[] =>
  [0, 0.5, 1].flatMap((part) => {
    const x = Math.round(words.x + (words.w - text.w) * part);
    return [{ here: at(text, x, words.y + words.h + 9), extra }, { here: at(text, x, words.y - 9 - text.h), extra: extra + 20 }];
  });

/** Both sides of a line, all along it. In the middle is best, and to the right or above rather than to the left or below. Above it there is room for what stands under these words. */
function placesBeside(line: Line, text: Text, under: number): Place[] {
  const { w, h } = text;
  const [dx, dy] = [Math.abs(line.to[0] - line.from[0]), Math.abs(line.to[1] - line.from[1])];
  const steep = dy >= dx;
  const away = BESIDE + (steep ? (h / 2) * (dx / (dy || 1)) : (w / 2) * (dy / dx)); // further, when it is slanted
  const count = Math.min(40, Math.max(2, Math.round(long(line) / 8)));
  const out: Place[] = [];
  for (let i = 1; i < count; i++) {
    const [x, y] = along(line, i / count);
    const extra = Math.abs(i / count - 0.5) * 30 + (!steep && dx < w ? 20 : 0);
    const spots: [number, number, number][] = steep ? [[x + away, y - h / 2, 0], [x - away - w, y - h / 2, 2]] : [[x - w / 2, y - away - under - h, 0], [x - w / 2, y + away, 2]];
    for (const [left, top, more] of spots) out.push({ here: at(text, Math.round(left), Math.round(top)), extra: extra + more });
  }
  return out;
}

/** On the line, as near to its words as it can be, and behind the first number. */
function markOn(spots: readonly Spot[], middle: Spot, boxes: readonly Box[], [first, second]: readonly Spot[], others: { lines: readonly Line[]; marks: readonly Spot[]; taken: readonly Rect[] }): Spot {
  const [cx, cy] = middle;
  return cheapest(spots, (spot, least) => {
    const area = around(spot, MARK);
    let sum = Math.abs(spot[0] - cx) + Math.abs(spot[1] - cy);
    if (sum >= least) return sum;
    for (const b of boxes) if (hit(area, b, 4)) sum += 1000;
    if (sum >= least) return sum;
    for (const o of others.lines) if (through(o, area, 2)) sum += 300;
    if (sum >= least) return sum;
    for (const o of others.marks) if (hit(area, around(o, MARK), 1)) sum += 600;
    for (const o of others.taken) if (hit(area, o, 1)) sum += 600;
    if (first && hit(area, around(first, MARK), 1)) sum += 900;
    if (second && hit(area, around(second, MARK), 1)) sum += 40; // hardly any arrow has two steps
    return sum;
  }).map((n) => Math.round(n * 10) / 10) as Spot;
}
