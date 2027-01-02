// What is seen when a part is open: the parts inside it, and around them everything it deals with. See "What is seen when a part is open"
// in docs/format.md.

import { type AnyPage, around, type Arrow, type Part, partNamed, partsIn, placeOf, type SystemMap, type Told } from "./map.ts";

export type Level = {
  /** The open part. It is the frame of the picture. */
  part: string;
  /** Every box, and the pages it stands for: its own, and as long as it is closed, those of everything in it. */
  boxes: { part: string; inside: boolean; pages: string[] }[];
  /** An arrow ends at a box, or at the frame when it is about the open part itself. */
  arrows: { arrow: string; from: string[]; to: string }[];
};

/** The part that stands open when the map opens. When the map names none that is there: an outermost one, and rather one with parts inside. */
export function opensAt(map: SystemMap): string | null {
  if (partNamed(map, map.opens)) return map.opens;
  const outermost = map.parts.filter((p) => !partNamed(map, p.inside));
  const holdsSomething = (p: Part) => map.parts.some((x) => x.inside === p.name);
  return (outermost.find(holdsSomething) ?? outermost[0] ?? map.parts[0])?.name ?? null;
}

/** The part that has to be open to see a page: the one that is open now when it is seen there too, and otherwise the outermost one that shows it. */
export function openFor(map: SystemMap, page: AnyPage, now?: string | null): string | null {
  const start = opensAt(map);
  if (start === null) return null;
  if (page.kind === "events") return partNamed(map, page.inside)?.name ?? start;
  if (now && partNamed(map, now) && isSeen(level(map, now), page)) return now;
  const holding = (name: string) => around(map, name).map((p) => p.name);
  const outermost = holding(start).at(-1)!;
  if (page.kind === "parts") return holding(page.name)[1] ?? outermost;
  const [first, ...others] = [...page.from, page.to].map(holding).filter((h) => h.length);
  return first?.find((name) => others.every((h) => h.includes(name))) ?? outermost; // the innermost part that holds both ends
}

const isSeen = ({ part, boxes, arrows }: Level, page: Part | Arrow) => (page.kind === "parts" ? part === page.name || boxes.some((b) => b.part === page.name) : arrows.some((a) => a.arrow === page.page));

/**
 * The pictures one goes through from the outermost one to this one, as the parts that are open in them. A part that stands outside of the system is a
 * box in the outermost picture, so its way goes through there too.
 */
export function wayTo(map: SystemMap, part: string | null): Part[] {
  const way = around(map, part ?? "").reverse();
  const outermost = around(map, opensAt(map) ?? "").at(-1);
  return !outermost || way.includes(outermost) ? way : [outermost, ...way];
}

/** A picture, as the part that is open in it, and the pictures that somebody comes to from there when they look inside a box. */
export type Pictures = { part: Part; further: Pictures[] };

/** Every picture from this one inwards. They come as their boxes stand in the wider picture. */
export function picturesFrom(map: SystemMap, part: string): Pictures {
  const ways = map.parts.filter((p) => partsIn(map, p.name).length).map((p) => wayTo(map, p.name));
  const seen = new Set<Part>(); // two parts that somebody has put into each other would never end
  const from = (its: Part): Pictures => {
    seen.add(its);
    const inIt = ways.filter((way) => way.at(-2) === its).map((way) => way.at(-1)!);
    return { part: its, further: asTheyStand(map, its.name, inIt.filter((p) => !seen.has(p))).map(from) };
  };
  return from(partNamed(map, part)!);
}

const ONE_ROW = 6; // whoever places boxes by hand doesn't hit the same line. Boxes that are nearer to it than this still look like one row

/** Boxes as somebody reads them in a picture: row by row, and each row from the left. One that nobody has placed comes after them. */
export function asTheyStand(map: SystemMap, picture: string, parts: readonly Part[]): Part[] {
  const place = (p: Part) => placeOf(map, picture, p.name) ?? [Infinity, Infinity];
  const rows: Part[][] = [];
  for (const p of parts.toSorted((a, b) => place(a)[1] - place(b)[1] || 0)) {
    const row = rows.at(-1);
    if (row && place(p)[1] - place(row[0]!)[1] < ONE_ROW) row.push(p);
    else rows.push([p]);
  }
  return rows.flatMap((row) => row.sort((a, b) => place(a)[0] - place(b)[0]));
}

/** The same, one after the other. */
export const inOneRow = ({ part, further }: Pictures): Part[] => [part, ...further.flatMap(inOneRow)];

export function level(map: SystemMap, part: string): Level {
  const holding = new Set(around(map, part).map((p) => p.name)); // the open part, and every part around it
  const isOutermost = holding.size === 1;

  /** The box that a part is seen as. A part around the open one can't be seen from in here. */
  const seenAs = (name: string): { box: string; inside: boolean } | null => {
    const chain = around(map, name).map((p) => p.name);
    const at = chain.indexOf(part);
    if (at >= 0) return { box: chain[Math.max(0, at - 1)]!, inside: true };
    const outside = chain.filter((n) => !holding.has(n));
    return outside.length ? { box: outside.at(-1)!, inside: false } : null;
  };
  const seen = new Map(map.parts.map(({ name }) => [name, seenAs(name)])); // each once, however many arrows name it

  const boxes = new Map<string, boolean>(partsIn(map, part).map((p) => [p.name, true]));
  const pages = new Map<string, string[]>(); // what a box stands for
  const standsFor = (box: string, { page }: AnyPage) => pages.set(box, [...(pages.get(box) ?? []), page]);

  for (const p of map.parts) {
    const its = seen.get(p.name);
    if (!its) continue;
    standsFor(its.box, p);
    if (!its.inside && isOutermost) boxes.set(its.box, false);
  }

  const arrows: Level["arrows"] = [];
  for (const arrow of map.arrows) {
    const to = seen.get(arrow.to);
    if (!to) continue;
    const ends = arrow.from.flatMap((name) => seen.get(name) ?? []);
    const from = ends.filter((e) => e.box !== to.box && (e.inside || to.inside || isOutermost));
    if (from.length) {
      for (const e of [...from, to]) if (!e.inside) boxes.set(e.box, false);
      arrows.push({ arrow: arrow.page, from: [...new Set(from.map((e) => e.box))], to: to.box });
    } else if (ends.some((e) => e.box === to.box)) standsFor(to.box, arrow);
  }

  const inOrder = map.parts.filter((p) => boxes.has(p.name)).sort((a, b) => Number(boxes.get(b.name)) - Number(boxes.get(a.name)));
  return { part, boxes: inOrder.map((p) => ({ part: p.name, inside: boxes.get(p.name)!, pages: pages.get(p.name)! })), arrows };
}

/** Where every page is seen in this picture: an arrow that stands here at itself, and everything else at the box that stands for it. */
export const seenIn = ({ boxes, arrows }: Level): ReadonlyMap<string, string> =>
  new Map([...boxes.flatMap(({ part, pages }) => pages.map((page) => [page, `parts/${part}`] as const)), ...arrows.map(({ arrow }) => [arrow, arrow] as const)]);

/**
 * Where everything is seen that these pages deal with. Of a box: itself, and every arrow that begins or ends at it or at something in it. Of an arrow: itself.
 * Of each, and of a story, the steps that it tells. And with every arrow what is at its ends.
 * Null, when none of them is in this picture, or when it is what the whole picture shows.
 */
export function aroundThem(map: SystemMap, level: Level, pages: readonly AnyPage[], steps: readonly Told[] = []): ReadonlySet<string> | null {
  const seen = seenIn(level);
  const here = new Set(pages.filter(({ kind, page }) => kind === "events" || seen.has(page)));
  if (!here.size) return null;
  const arrows = map.arrows.filter(({ from, to }) => [...from, to].some((name) => around(map, name).some((part) => here.has(part))));
  const its = new Set([...[...here, ...arrows].flatMap((a) => seen.get(a.page) ?? []), ...numbersIn(level, steps).keys()]);
  const boxes = new Set(level.boxes.map(({ part }) => part));
  for (const { arrow, from, to } of level.arrows) if (its.has(arrow)) for (const box of [...from, to]) if (boxes.has(box)) its.add(`parts/${box}`);
  return its.size ? its : null;
}

/** Where a step of a story is seen: at the first of its arrows that stands here, and otherwise at the first box. So it has one number. */
export function whereSeen(seen: ReadonlyMap<string, string>, at: readonly string[]): string | null {
  const places = at.flatMap((page) => seen.get(page) ?? []);
  return places.find((place) => place.startsWith("arrows/")) ?? places[0] ?? null;
}

/** The numbers of a story's steps, at the places where this picture shows them. */
export function numbersIn(level: Level, steps: readonly Told[]): ReadonlyMap<string, number[]> {
  const seen = seenIn(level);
  const numbers = new Map<string, number[]>();
  steps.forEach(({ at }, i) => {
    const place = whereSeen(seen, at);
    if (place === null) return;
    const its = numbers.get(place) ?? [];
    its.push(i + 1);
    numbers.set(place, its);
  });
  return numbers;
}
