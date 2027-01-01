// The picture for a window as narrow as a phone's. The boxes stand under each other, as wide as they can be. Every arrow goes straight up or
// down, past the boxes on its way, and has its words on its right. So each row can say how much room it needs, and nothing stands on anything.

import { BESIDE, inIt, sized } from "./boxes.ts";
import type { Drawn, Picture } from "./draw.ts";
import { orders } from "./order.ts";
import type { Line, Rect, Spot } from "./shapes.ts";
import { SIGN, STROKES, strokesAt } from "./signs.ts";
import { MARK, NUMBER, stepsAt, stepsOn } from "./steps.ts";
import { broken, type Look, LOOKS, widest, type Words } from "./words.ts";

const WIDTHS = [384, 432, 448, 480, 540] as const; // of what stands in the frame. The first one that has room for everything
const MOST = { boxes: 14, wires: 30, orders: 10, sides: 16, tries: 4 }; // with more than that it is no picture for a phone, and what is looked at to find one
const FRAME = { side: 22, margin: 12, foot: 24 };
const LEAST = 200; // so wide is a box that an arrow goes past
const CORNER = { left: 36, right: 28 }; // from a box's corners to an arrow: the number of a step and a mark stand there
const NEXT = 28; // from one arrow to the next one
const PAST = { left: 16, right: 26 }; // from an arrow to the box that it goes past. On its right there can be two marks
const OVER = 8; // so far words can stand out to the right of the boxes
const AIR = { above: 10, below: 15 }; // around the words: on the upper edge of the next box there can be marks
/** The sign of an arrow stands on the left of its line: how far from it, and from the box where it ends. */
const SIGNED = { aside: 4 + SIGN, back: 12 + SIGN };
const FREE = SIGNED.back + SIGN + 2; // from that box until nothing of the sign is in the way any more

type Arrow = Picture["arrows"][number];
/** From the box where an arrow ends to the middle of its strokes, and until there is room for its mark. */
const strokesBack = ({ sign }: Arrow) => (sign ? FREE + STROKES : 20);
const markBack = (a: Arrow) => MARK + (a.isLate ? strokesBack(a) + STROKES + 1 : a.sign ? FREE : 13);
/** The words of an arrow with its note under them. */
type Block = { title: string[]; note: string[]; w: number; h: number };
type Blocks = ReadonlyMap<Arrow, Block>;

/** A line from one row to another. The rows have even numbers, and the odd ones are the gaps between them. */
type Wire = { arrow: Arrow; from: number; to: number; top: number; bottom: number };
const crosses = (w: Wire, at: number) => w.top < at && at < w.bottom;

/** One way in which everything can stand. */
type Plan = {
  /** The boxes from the top down. The upper and the lower edge of the frame are rows too, because an arrow can end there. */
  rows: readonly (string | null)[];
  upper: number;
  lower: number;
  wires: readonly Wire[];
  /** On which side each wire goes past the boxes on its way: -1 is the left one. */
  side: readonly number[];
  /** The wires in every row and gap, from left to right. */
  inRow: readonly (readonly number[])[];
  /** Beside which wire the words of an arrow stand, and in which row or gap. */
  words: Map<Arrow, { wire: number; at: number }>;
  /** What comes in from above begins behind the name of the frame. */
  past: number;
};

/** Null when a phone has no room for it. */
export function column(given: Picture): Drawn | null {
  const here = new Set([given.frame.id, ...given.boxes.map((b) => b.id)]);
  const arrows = given.arrows.map((a) => ({ ...a, from: a.from.filter((f) => f !== a.to && here.has(f)) })).filter((a) => a.from.length && here.has(a.to));
  const picture = { ...given, arrows };
  const pairs = arrows.flatMap((a) => a.from.map((from) => ({ from, to: a.to, nth: a.nth })));
  if (picture.boxes.length > MOST.boxes || pairs.length > MOST.wires) return null;
  const blocks = new Map(picture.arrows.map((a) => [a, blocksOf(a)]));
  const smallest: Blocks = new Map([...blocks].map(([a, all]) => [a, all.at(-1)!]));
  const wider: { plan: Plan; need: number }[] = [];
  for (const order of orders(picture.boxes, pairs).slice(0, MOST.orders)) {
    const plans = plansFor(picture, order, smallest);
    const fit = plans.filter((p) => p.need <= WIDTHS[0]).map(({ plan }) => drawnAs(picture, plan, blocks, WIDTHS[0]));
    if (fit.length) return fit.reduce((a, b) => (b.height < a.height ? b : a));
    wider.push(...plans);
  }
  for (const wide of WIDTHS) {
    const fits = wider.find((p) => p.need <= wide);
    if (fits) return drawnAs(picture, fits.plan, blocks, wide);
  }
  return null;
}

/* ---------- words ---------- */

/** The same words in few long lines, and in more and more short ones. None of them is cut for that. */
function blocksOf({ title, note }: Arrow): Block[] {
  const longest = Math.max(widest(title.split(/\s+/), "say"), widest(note.split(/\s+/), "note"), 60);
  const inLines = (width: number, lines: number): Block => {
    const [t, n] = [broken(title, "say", { letters: Infinity, width, lines }), broken(note, "note", { letters: Infinity, width, lines })];
    return { title: t, note: n, w: Math.ceil(Math.max(widest(t, "say"), widest(n, "note"))), h: high(t, "say") + (n.length ? 7 + high(n, "note") : 0) };
  };
  const all = [inLines(230, 6)];
  for (let width = 220; width >= longest; width -= 10) {
    const next = inLines(width, Infinity);
    if (next.title.length > 6 || next.note.length > 6) break;
    if (next.w < all.at(-1)!.w) all.push(next);
  }
  return all;
}
const high = (lines: readonly string[], look: Look) => (lines.length ? Math.ceil((lines.length - 1) * LOOKS[look].line + LOOKS[look].size * 1.05) : 0);

/** The name of the frame. It is short when arrows come in beside it. */
function nameOf(title: string, width: number): { lines: string[]; w: number } {
  const lines = broken(title.toUpperCase(), "name", { letters: Infinity, width, lines: 3 });
  return { lines, w: Math.ceil(widest(lines, "name")) };
}
const SHORT = 150;

/* ---------- what stands where, from left to right ---------- */

/** The ways in which the arrows can go past the boxes in this order, and how wide each of them has to be. */
function plansFor(picture: Picture, order: readonly string[], smallest: Blocks): { plan: Plan; need: number }[] {
  const inside = order.filter((id) => picture.boxes.find((b) => b.id === id)!.inside);
  const above = inside.length ? order.indexOf(inside[0]!) : order.length;
  const rows = [...order.slice(0, above), null, ...inside, null, ...order.slice(above + inside.length)];
  const [upper, lower] = [2 * above, 2 * (above + inside.length + 1)];
  const rowOf = (id: string, other: string): number => {
    const [row, o] = [2 * rows.indexOf(id), 2 * rows.indexOf(other)];
    return row >= 0 ? row : o - upper <= lower - o ? upper : lower; // the open part itself: the nearer edge of its frame
  };
  const wires = picture.arrows.flatMap((arrow) => arrow.from.map((f): Wire => {
    const [from, to] = [rowOf(f, arrow.to), rowOf(arrow.to, f)];
    return { arrow, from, to, top: Math.min(from, to), bottom: Math.max(from, to) };
  }));
  const endsThere = (w: Wire) => (w.to === upper && w.from > upper) || (w.to === upper + 2 && w.from <= upper); // at the frame from inside, or at the first box in it from above
  const isSignedThere = wires.some((w) => w.arrow.sign && endsThere(w)); // the sign stands between the line and the mark of the name
  const past = wires.some((w) => crosses(w, upper + 1)) ? nameOf(picture.frame.title, SHORT).w + 2 * MARK + BESIDE + (isSignedThere ? SIGN : 0) : 0;
  const plans = sidesOf(rows, wires).map((side) => {
    const plan: Plan = { rows, upper, lower, wires, side, inRow: rows.flatMap((_, row) => [2 * row, 2 * row + 1].map((at) => fromTheLeft(wires, side, at))), words: new Map(), past };
    return { plan, need: placeWords(plan, smallest) };
  });
  if (plans.some((p) => p.need <= WIDTHS[0])) return plans;
  // none of them fits at once: in the best ones the words look for better places
  const best = plans.filter((p) => p.need < Infinity).sort((a, b) => a.need - b.need).slice(0, MOST.tries);
  return best.map(({ plan }) => ({ plan, need: moveWords(plan, smallest) }));
}

const isPast = (rows: Plan["rows"], w: Wire, at: number) => at % 2 === 0 && rows[at / 2] !== null && crosses(w, at);

/** Two arrows can't go past each other's ends on the same side, unless one of them begins and ends within the other. Those between the same two boxes stay together. */
function sidesOf(rows: Plan["rows"], wires: readonly Wire[]): number[][] {
  const ways: [number, number][] = [];
  for (const w of wires) if (rows.some((_, row) => isPast(rows, w, 2 * row)) && !ways.some(([a, b]) => a === w.top && b === w.bottom)) ways.push([w.top, w.bottom]);
  const areAgainst = ([a, b]: [number, number], [c, d]: [number, number]) => (a < c && c < b && b < d) || (c < a && a < d && d < b);
  let all: number[][] = [[]];
  for (const [i, way] of ways.entries()) all = all.flatMap((side) => [-1, 1].filter((s) => ways.slice(0, i).every((o, j) => side[j] !== s || !areAgainst(way, o))).map((s) => [...side, s])).slice(0, MOST.sides);
  return all.map((side) => wires.map((w) => side[ways.findIndex(([a, b]) => a === w.top && b === w.bottom)] ?? 0));
}

/** First what goes past on the left, the longest one outermost. Then what ends at the next box, as the story tells it. And then what goes past on the right. */
function fromTheLeft(wires: readonly Wire[], side: readonly number[], at: number): number[] {
  const out = (i: number) => side[i]! * (wires[i]!.bottom - wires[i]!.top);
  const nth = (i: number) => wires[i]!.arrow.nth ?? Infinity;
  return wires.flatMap((w, i) => (crosses(w, at) ? [i] : [])).sort((a, b) => out(a) - out(b) || (nth(a) === nth(b) ? 0 : nth(a) - nth(b)) || a - b);
}

/** Where the words of every arrow can stand: beside each of its wires, in a gap, or beside a box that it goes past. */
const placesFor = ({ rows, wires }: Plan, arrow: Arrow) =>
  wires.flatMap((w, wire) => (w.arrow === arrow ? rows.flatMap((_, row) => [2 * row, 2 * row + 1].filter((at) => crosses(w, at) && (at % 2 || rows[row] !== null)).map((at) => ({ wire, at }))) : []));

/** Puts the words where there is most room. Says how wide it has to be then. */
function placeWords(plan: Plan, smallest: Blocks): number {
  const { wires, words, upper, past, inRow } = plan;
  const taken = inRow.map((here, at) => here.length * NEXT + (at % 2 ? 0 : LEAST + PAST.left) + (at === upper + 1 ? past : 0));
  const all = [...new Set(wires.map((w) => w.arrow))].map((arrow) => ({ arrow, places: placesFor(plan, arrow) })).sort((a, b) => a.places.length - b.places.length);
  for (const { arrow, places } of all) {
    const best = places.reduce((a, b) => (taken[b.at]! < taken[a.at]! ? b : a));
    words.set(arrow, best);
    taken[best.at]! += smallest.get(arrow)!.w + 2 * BESIDE - NEXT;
  }
  return measured(plan, smallest)?.need ?? Infinity;
}

/** Moves the words of one arrow after the other to where the whole needs the least room, until it fits. */
function moveWords(plan: Plan, smallest: Blocks): number {
  const { words } = plan;
  const costs = () => {
    const m = measured(plan, smallest);
    return m ? { need: m.need, all: m.low.reduce((sum, n) => sum + n, 0) } : { need: Infinity, all: 0 };
  };
  let least = costs();
  for (let round = 0; round < 2; round++)
    for (const arrow of [...words.keys()])
      for (const place of placesFor(plan, arrow)) {
        if (least.need <= WIDTHS[0]) return least.need;
        const was = words.get(arrow)!;
        words.set(arrow, place);
        const now = costs();
        if (now.need < least.need || (now.need === least.need && now.all < least.all)) least = now;
        else words.set(arrow, was);
      }
  return least.need;
}

/** One stands at least so far to the right of the other. When that is because of words, it says whose. */
type Rule = readonly [left: number, right: number, by: number, words?: Arrow];

/** Every wire, and the left and the right edge of every box: how far from the left it can begin, how much room it needs on its right, and what stands before it. */
function rulesOf({ rows, upper, wires, side, words, past, inRow }: Plan, blocks: Blocks): { low: number[]; after: number[]; rules: Rule[] } {
  const [left, right] = [(at: number) => wires.length + at, (at: number) => wires.length + at + 1];
  const wordsAt = (i: number, at: number) => {
    const { arrow } = wires[i]!;
    const place = words.get(arrow);
    return place?.wire === i && place.at === at ? blocks.get(arrow)!.w : 0;
  };
  const low = [...wires.map((w) => (crosses(w, upper + 1) ? Math.max(past, CORNER.left) : CORNER.left)), ...rows.flatMap(() => [0, 0])];
  const after = [...wires.map((w, i) => (words.get(w.arrow)?.wire === i ? Math.max(CORNER.right, BESIDE + blocks.get(w.arrow)!.w - OVER) : CORNER.right)), ...rows.flatMap(() => [0, 0])];
  const rules: Rule[] = [];
  /** What stands behind a wire is behind its words, too. */
  const behind = (i: number, next: number, at: number, by: number) => {
    const w = wordsAt(i, at);
    rules.push(w ? [i, next, 2 * BESIDE + w, wires[i]!.arrow] : [i, next, by]);
  };
  for (const [i, w] of wires.entries()) for (const end of [w.top, w.bottom]) if (rows[end / 2] !== null) rules.push([left(end), i, CORNER.left], [i, right(end), CORNER.right]);
  for (const [at, here] of inRow.entries()) {
    const isBox = at % 2 === 0 && rows[at / 2] !== null;
    if (isBox) rules.push([left(at), right(at), LEAST]);
    for (const [n, i] of here.entries()) {
      const [before, next] = [here[n - 1], here[n + 1]];
      if (isBox && side[i]! < 0 && (next === undefined || side[next]! > 0)) behind(i, left(at), at, PAST.left);
      else if (next !== undefined) behind(i, next, at, NEXT);
      if (isBox && side[i]! > 0 && (before === undefined || side[before]! < 0)) rules.push([right(at), i, PAST.right]);
    }
  }
  return { low, after, rules };
}

/** The least numbers that keep all of these distances, and which rule each of them comes from. Null when that goes round in a circle. */
function least(start: readonly number[], rules: readonly Rule[]): { at: number[]; from: (Rule | undefined)[] } | null {
  const at = [...start];
  const from: (Rule | undefined)[] = [];
  for (let round = 0; round <= at.length; round++) {
    let isDone = true;
    for (const rule of rules) {
      const far = at[rule[0]]! + rule[2];
      if (far <= at[rule[1]]!) continue;
      at[rule[1]] = far;
      from[rule[1]] = rule;
      isDone = false;
    }
    if (isDone) return { at, from };
  }
  return null;
}

/** How wide it has to be, and whose words make it so wide. */
function measured(plan: Plan, blocks: Blocks): { need: number; low: number[]; whose: Arrow[] } | null {
  const { low, after, rules } = rulesOf(plan, blocks);
  const found = least(low, rules);
  if (!found) return null;
  let last = 0;
  for (const i of found.at.keys()) if (found.at[i]! + after[i]! > found.at[last]! + after[last]!) last = i;
  const whose = last < plan.wires.length ? [plan.wires[last]!.arrow] : [];
  for (let rule = found.from[last]; rule; rule = found.from[rule[0]]) if (rule[3]) whose.push(rule[3]);
  return { need: found.at.length ? found.at[last]! + after[last]! : 0, low: found.at, whose };
}

/* ---------- from the top down ---------- */

function drawnAs(picture: Picture, plan: Plan, blocks: ReadonlyMap<Arrow, Block[]>, wide: number): Drawn {
  const { rows, upper, lower, wires, side, words, past, inRow } = plan;
  // the words in as few lines as there is room for
  const lines = new Map([...blocks.keys()].map((a) => [a, 0]));
  const block = new Map([...blocks].map(([a, all]) => [a, all[0]!]));
  for (let m = measured(plan, block); m && m.need > wide; m = measured(plan, block)) {
    const [a] = m.whose.filter((x) => lines.get(x)! < blocks.get(x)!.length - 1).sort((x, y) => block.get(y)!.w - block.get(x)!.w);
    if (!a) break;
    lines.set(a, lines.get(a)! + 1);
    block.set(a, blocks.get(a)![lines.get(a)!]!);
  }
  // every wire in the middle between as far to the left as it can be, and as far to the right
  const { low, after, rules } = rulesOf(plan, block);
  const [fromLeft, fromRight] = [least(low, rules)!.at, least(after, rules.map(([a, b, by]): Rule => [b, a, by]))!.at];
  const across = wires.map((_, i) => Math.floor((fromLeft[i]! + wide - fromRight[i]!) / 2));

  const name = nameOf(picture.frame.title, past ? SHORT : wide - 60);
  const wordsAt = (i: number, at: number) => (words.get(wires[i]!.arrow)?.wire === i && words.get(wires[i]!.arrow)!.at === at ? block.get(wires[i]!.arrow)! : null);
  const gap = (at: number): number => {
    const own = at === upper + 1 ? 26 + name.lines.length * LOOKS.name.line : at === lower - 1 ? FRAME.foot : 26;
    const each = inRow[at]!.map((i) => {
      const [{ from, to }, its] = [wires[i]!, wordsAt(i, at)];
      const [begins, ends] = [Math.abs(from - at) === 1, Math.abs(to - at) === 1];
      const atItsEnd = markBack(wires[i]!.arrow) - MARK + 5;
      return Math.max((begins ? NUMBER.first + MARK + 5 : 6) + (its ? 2 * MARK : 0) + (ends ? atItsEnd : 6), its ? its.h + air(at).above + air(at).below : 0);
    });
    return Math.max(own, ...each);
  };
  /** Around the words in a gap. They stand beside the sign of the next arrow, where that one ends there. */
  const air = (at: number): typeof AIR => {
    const hasSign = (row: number) => inRow[at]!.some((i) => wires[i]!.to === row && wires[i]!.arrow.sign);
    return { above: hasSign(at - 1) ? FREE : AIR.above, below: hasSign(at + 1) ? FREE : AIR.below };
  };

  const [top, bottom]: [number[], number[]] = [[], []];
  const boxes = new Map<string, Drawn["boxes"][number]>();
  const left = FRAME.margin + FRAME.side;
  let y = FRAME.margin;
  for (const [row, id] of rows.entries()) {
    const at = 2 * row;
    if (row) y += gap(at - 1);
    top[at] = y;
    if (id !== null) {
      const here = inRow[at]!;
      const beside = Math.max(0, ...here.map((i) => (wordsAt(i, at) ? wordsAt(i, at)!.h + AIR.above + AIR.below : 0)));
      const from = Math.max(0, ...here.filter((i) => side[i]! < 0).map((i) => across[i]! + (wordsAt(i, at) ? 2 * BESIDE + wordsAt(i, at)!.w : PAST.left)));
      const to = Math.min(wide, ...here.filter((i) => side[i]! > 0).map((i) => across[i]! - PAST.right));
      const box = boxAt(picture, id, { x: left + from, y, w: to - from, h: beside });
      boxes.set(id, box);
      y += Math.max(box.h, beside);
    }
    bottom[at] = y;
  }

  const frame = { x: FRAME.margin, y: top[upper]!, w: wide + 2 * FRAME.side, h: top[lower]! - top[upper]! };
  const title: Words = { x: frame.x + 18, y: frame.y + 28, look: "name", lines: name.lines };
  const lineOf = (i: number): Line => {
    const w = wires[i]!;
    const edge = (at: number, isLower: boolean) => {
      const box = boxes.get(rows[at / 2] ?? "");
      return box ? box.y + (isLower ? box.h : 0) : top[at]!;
    };
    const [a, b]: [Spot, Spot] = [[left + across[i]!, edge(w.top, true)], [left + across[i]!, edge(w.bottom, false)]];
    return w.from < w.to ? { from: a, to: b } : { from: b, to: a };
  };
  return {
    width: frame.w + 2 * FRAME.margin,
    height: Math.ceil(y + FRAME.margin),
    frame: { ...frame, id: picture.frame.id, title, mark: [title.x + name.w + MARK + 8, title.y - 5] },
    boxes: picture.boxes.map((b) => boxes.get(b.id)!),
    arrows: picture.arrows.flatMap((arrow) => {
      const place = words.get(arrow);
      if (!place) return [];
      const line = lineOf(place.wire);
      const { h, ...text } = block.get(arrow)!;
      const [x, down] = [line.from[0], Math.sign(line.to[1] - line.from[1])];
      // the mark stands in the middle of the row, but behind the first number and before the head of the arrow. And the words stand beside it
      const [begin, end] = place.at % 2 ? [bottom[place.at - 1]!, top[place.at + 1]!] : [top[place.at]!, bottom[place.at]!];
      const free = [line.from[1] + down * (NUMBER.first + 2 * MARK + 4), line.to[1] - down * markBack(arrow)].sort((a, b) => a - b) as [number, number];
      const mark = Math.min(Math.max((begin + end) / 2, free[0]), free[1]);
      const { above, below } = place.at % 2 ? air(place.at) : AIR;
      const upTo = Math.min(Math.max(mark - h / 2, begin + above), end - below - h);
      const say = (look: Look, lines: string[], under: number): Words => ({ x: x + BESIDE, y: upTo + under + LOOKS[look].size * 0.8, look, lines });
      const lines = wires.flatMap((w, i) => (w.arrow === arrow ? [lineOf(i)] : []));
      const before = ({ from, to }: Line, by: number): number => to[1] - Math.sign(to[1] - from[1]) * by;
      return [{
        id: arrow.id,
        lines,
        signs: arrow.sign ? lines.map((its): Spot => [its.to[0] - SIGNED.aside, before(its, SIGNED.back)]) : [],
        strokes: arrow.isLate ? lines.flatMap((its) => strokesAt(its, [its.to[0], before(its, strokesBack(arrow))])) : [],
        title: say("say", text.title, 0),
        note: text.note.length ? say("note", text.note, high(text.title, "say") + 7) : null,
        mark: [x, mark],
        steps: stepsOn(line, [...boxes.values(), frame]),
      }];
    }),
    junctions: [],
  };
}

/** A box in a row that is at least as high as this, with its note in it. */
function boxAt(picture: Picture, id: string, { x, y, w, h: row }: Rect): Drawn["boxes"][number] {
  const given = picture.boxes.find((b) => b.id === id)!;
  const box = sized(given, picture.says, w);
  const note = broken(given.note, "note", { letters: Infinity, width: w - 2 * BESIDE, lines: 3 });
  const h = box.h + (note.length ? note.length * LOOKS.note.line + 3 : 0);
  const at: Rect = { x, y: y + Math.max(0, Math.floor((row - h) / 2)), w, h };
  const under = 53 + box.title.length * LOOKS.name.line + (box.duty.length - 1) * LOOKS.duty.line;
  return { ...at, id, inside: given.inside, ...inIt({ ...box, ...at }), note: note.length ? { x: x + BESIDE, y: at.y + under, look: "note", lines: note } : null, mark: [x + w, at.y], steps: stepsAt(at) };
}
