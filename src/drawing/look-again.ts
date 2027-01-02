// What a picture must never do. It gives back a sentence for everything that is wrong with one, and looks at it in another way than the one in which
// it was drawn. So it finds what the drawing has overlooked.

import type { Drawn } from "./draw.ts";
import { LOOKS, widthOf, type Words } from "./words.ts";

type Rect = { x: number; y: number; w: number; h: number };
type Spot = readonly [number, number];
const MARK = 11;
const [SIGN, SQUARE] = [5, 4]; // half as wide as what is seen of them

const areaOf = (t: Words): Rect => ({ x: t.x, y: t.y - LOOKS[t.look].size * 0.8, w: Math.max(...t.lines.map((l) => widthOf(l, t.look))), h: (t.lines.length - 1) * LOOKS[t.look].line + LOOKS[t.look].size * 1.02 });
const around = ([x, y]: Spot, by = MARK): Rect => ({ x: x - by, y: y - by, w: 2 * by, h: 2 * by });
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const touch = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2 * MARK; // two marks, or the numbers of two steps: both are round
const within = (a: Rect, b: Rect) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

/** Does a straight line go through a rectangle? Looked at in steps of a pixel, so that it is another way than the one the drawing takes. */
function through(from: Spot, to: Spot, r: Rect): boolean {
  const steps = Math.ceil(Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])));
  for (let i = 1; i < steps; i++) {
    const [x, y] = [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps];
    if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) return true;
  }
  return false;
}

export function boxesOnEachOther(d: Drawn): string[] {
  return d.boxes.flatMap((a, i) => d.boxes.slice(i + 1).filter((b) => hit(a, b)).map((b) => `${a.id} stands on ${b.id}`));
}

/** What stands outside stands beside the frame. On its line, or in it, it looks as if it belonged there. */
export function onTheFrame(d: Drawn): string[] {
  return d.boxes.filter((b) => !b.inside && hit(b, d.frame)).map((b) => `${b.id} stands ${within(b, d.frame) ? "in the frame" : "on the line of the frame"}, and belongs outside of it`);
}

/** Every box holds its own words, and nothing stands outside of the picture. */
export function wordsOutside(d: Drawn): string[] {
  const all: Rect = { x: 0, y: 0, w: d.width, h: d.height };
  return [
    ...d.boxes.flatMap((b) => [b.title, b.duty].filter((t) => t !== null).filter((t) => !within(areaOf(t), b)).map((t) => `"${t.lines.join(" ")}" is larger than its box ${b.id}`)),
    ...d.boxes.flatMap(wrongInside),
    ...d.boxes.flatMap(onEachOtherIn),
    ...[d.frame, ...d.boxes].filter((b) => !within(b, all)).map((b) => `${b.id} stands outside of the picture`),
    ...d.arrows.flatMap((a) => [a.title, a.note]).filter((t) => t !== null).filter((t) => !within(areaOf(t), all)).map((t) => `"${t.lines.join(" ")}" stands outside of the picture`),
  ];
}

/** In a narrow window a box has its note in it, and then nothing in the box stands on anything else there. */
function onEachOtherIn(b: Drawn["boxes"][number]): string[] {
  const words = [b.title, b.duty, noteIn(b), ...(b.holds ? [...b.holds.names, b.holds.door] : [])].filter((t) => t !== null);
  return words.flatMap((t, i) => words.slice(i + 1).filter((o) => hit(areaOf(t), areaOf(o))).map((o) => `"${t.lines.join(" ")}" stands on "${o.lines.join(" ")}" in ${b.id}`));
}
const noteIn = (b: Drawn["boxes"][number]) => (b.note && within(areaOf(b.note), b) ? b.note : null);

/** What stands in a box: every name in its small box (or how many parts there are), all of it in the part that can be clicked, and nothing on anything else. */
function wrongInside(b: Drawn["boxes"][number]): string[] {
  if (!b.holds) return [];
  const { boxes, names, door } = b.holds;
  const small = [...names, door].map((t) => ({ says: `"${t.lines.join(" ")}"`, area: areaOf(t) }));
  return [
    ...(within(b.holds, b) ? [] : [`what ${b.id} holds is larger than it`]),
    ...[...boxes, ...small.map((w) => w.area)].filter((r) => !within(r, b.holds!)).map(() => `something that ${b.id} holds can't be clicked`),
    ...boxes.flatMap((r, i) => (within(small[i]!.area, r) ? [] : [`${small[i]!.says} is larger than its small box in ${b.id}`])),
    ...boxes.flatMap((r, i) => [...boxes.slice(i + 1), ...small.slice(boxes.length).map((w) => w.area)].filter((o) => hit(r, o)).map(() => `a small box in ${b.id} stands on something`)),
  ];
}

/** No arrow through a box, and no words on anything. */
export const wrongIn = (d: Drawn): string[] => whatIsWrong(d).map(({ says }) => says);

/** Something that is wrong with a picture, in a sentence, and the arrows that it is about. Where some of them meet, it is about all of these. */
export type Wrong = { says: string; about: string[] };

export function whatIsWrong(d: Drawn): Wrong[] {
  const out: Wrong[] = [...boxesOnEachOther(d), ...wordsOutside(d)].map((says) => ({ says, about: [] }));
  const tell = (says: string, ...these: { by: readonly string[] }[]) => out.push({ says, about: these.flatMap(({ by }) => by) });
  const none: string[] = []; // what belongs to no arrow
  const words = [
    { of: d.frame.id, by: none, text: d.frame.title },
    ...d.boxes.flatMap((b) => (b.note ? [{ of: b.id, by: none, text: b.note }] : [])),
    ...d.arrows.flatMap((a) => [a.title, a.note].filter((t) => t !== null).map((text) => ({ of: a.id, by: [a.id], text }))),
  ].map(({ of, by, text }) => ({ of, by, text, says: `"${text.lines.join(" ")}"`, area: areaOf(text) }));
  const lines = [...d.arrows.flatMap((a) => a.lines.map((l) => ({ ...l, of: a.id, by: [a.id] }))), ...d.junctions.map((j) => ({ ...j.line, of: `what meets there: ${j.arrows.join(" and ")}`, by: j.arrows }))];
  const f = d.frame;
  const edges: { of: string; by: string[]; from: Spot; to: Spot }[] = ([[[f.x, f.y], [f.x + f.w, f.y]], [[f.x, f.y + f.h], [f.x + f.w, f.y + f.h]], [[f.x, f.y], [f.x, f.y + f.h]], [[f.x + f.w, f.y], [f.x + f.w, f.y + f.h]]] as const).map(([from, to]) => ({ of: "the frame", by: none, from, to }));
  const marks = [...d.arrows.map((a) => ({ of: a.id, by: [a.id], at: a.mark })), ...d.boxes.map((b) => ({ of: b.id, by: none, at: b.mark })), { of: f.id, by: none, at: f.mark }];

  for (const l of lines) for (const b of d.boxes) if (through(l.from, l.to, b)) tell(`${l.of} goes through ${b.id}`, l);
  for (const [i, w] of words.entries()) {
    for (const b of d.boxes) if (hit(w.area, b) && !(w.text === b.note && noteIn(b))) tell(`${w.says} stands on ${b.id}`, w);
    for (const l of [...lines, ...edges]) if (through(l.from, l.to, w.area)) tell(`${w.says} stands on the line of ${l.of}`, w, l);
    for (const o of words.slice(i + 1)) if (hit(w.area, o.area)) tell(`${w.says} stands on ${o.says}`, w, o);
    for (const m of marks) if (hit(w.area, around(m.at))) tell(`${w.says} stands on the mark of ${m.of}`, w, m);
  }
  for (const a of d.arrows) for (const b of d.boxes) if (hit(around(a.mark), b)) tell(`the mark of ${a.id} stands on ${b.id}`, { by: [a.id] });
  // the number of a step stands where its arrow begins, and there is always room for it
  for (const a of d.arrows) {
    const [number, its] = [a.steps[0]!, { by: [a.id] }];
    for (const b of d.boxes) if (hit(around(number), b)) tell(`the number of ${a.id} stands on ${b.id}`, its);
    for (const w of words) if (hit(around(number), w.area)) tell(`the number of ${a.id} stands on ${w.says}`, its, w);
    for (const m of marks) if (touch(number, m.at)) tell(`the number of ${a.id} stands on the mark of ${m.of}`, its, m);
    for (const o of d.arrows) if (o !== a && touch(number, o.steps[0]!)) tell(`the numbers of ${a.id} and ${o.id} stand on each other`, its, { by: [o.id] });
  }
  for (const [i, m] of marks.entries()) for (const o of marks.slice(i + 1)) if (hit(around(m.at), around(o.at))) tell(`the marks of ${m.of} and ${o.of} stand on each other`, m, o);

  // a sign stands beside its line, and strokes stand on it. A square stands where lines end
  const small = [
    ...d.arrows.flatMap((a) => a.signs.map((at) => ({ says: `the sign of ${a.id}`, by: [a.id], area: around(at, SIGN), on: none }))),
    ...d.arrows.flatMap((a) => a.strokes.map(({ from, to }) => ({ says: `a stroke of ${a.id}`, by: [a.id], area: { x: Math.min(from[0], to[0]), y: Math.min(from[1], to[1]), w: Math.abs(from[0] - to[0]), h: Math.abs(from[1] - to[1]) }, on: [a.id] }))),
    ...d.junctions.map((j) => ({ says: `the square of ${j.arrows.join(" and ")}`, by: j.arrows, area: around(j.at, SQUARE), on: [...j.arrows, `what meets there: ${j.arrows.join(" and ")}`] })),
  ];
  const numbers = d.arrows.map((a) => ({ of: a.id, by: [a.id], area: around(a.steps[0]!) }));
  for (const [i, s] of small.entries()) {
    for (const b of d.boxes) if (hit(s.area, b)) tell(`${s.says} stands on ${b.id}`, s);
    for (const w of words) if (hit(s.area, w.area)) tell(`${s.says} stands on ${w.says}`, s, w);
    for (const l of [...lines, ...edges]) if (!s.on.includes(l.of) && through(l.from, l.to, s.area)) tell(`${s.says} stands on the line of ${l.of}`, s, l);
    for (const m of marks) if (hit(s.area, around(m.at))) tell(`${s.says} stands on the mark of ${m.of}`, s, m);
    for (const n of numbers) if (hit(s.area, n.area)) tell(`${s.says} stands on the number of ${n.of}`, s, n);
    for (const o of small.slice(i + 1)) if (hit(s.area, o.area) && o.says !== s.says) tell(`${s.says} stands on ${o.says}`, s, o);
  }
  return out;
}
