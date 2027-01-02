// From the map to what a drawing has to know: names, words and places, and nothing of what they mean.

import { SIGNS } from "./influence.ts";
import { type Level, level, opensAt } from "./level.ts";
import { type Arrow, pageAt, partNamed, partsIn, placeOf, type SystemMap, underItsName } from "./map.ts";
import { stepsIn } from "./read.ts";

/** What stands in a box in the place of its parts, when somebody else keeps a map of them. */
const ITS_OWN_MAP = "a map of its own";

/** Is there any picture of this map in which arrows can meet? Two have to arrive at the same box there. What goes from the open part to its own inside, or from there to it, stays alone. */
export const canMeet = (map: SystemMap): boolean =>
  map.parts.some(({ name }) => {
    const { boxes, arrows } = level(map, name);
    const inside = new Set(boxes.filter((b) => b.inside).map((b) => b.part));
    const ends = arrows.flatMap(({ from, to }) => from.filter((start) => !(start === name && inside.has(to)) && !(to === name && inside.has(start))).map(() => to));
    return new Set(ends).size < ends.length;
  });

export function pictureOf(map: SystemMap, seen: Level) {
  const told = stepsIn(partNamed(map, opensAt(map))?.before ?? []).flatMap((s) => s.at); // the arrows, as the first page tells of them
  return {
    frame: { id: seen.part, title: partNamed(map, seen.part)?.title ?? seen.part },
    boxes: seen.boxes.map(({ part, inside }) => {
      const its = partNamed(map, part)!;
      const { title, note, itsMap } = its;
      const holds = partsIn(map, part).map((p) => p.title);
      return { id: part, title, duty: underItsName(its), note, holds: itsMap && !holds.length ? [ITS_OWN_MAP] : holds, inside, at: placeOf(map, seen.part, part) };
    }),
    arrows: seen.arrows.map(({ arrow, from, to }) => {
      const { title, note, sign, delay } = pageAt(map, arrow) as Arrow;
      return { id: arrow, from, to, title, note, nth: told.includes(arrow) ? told.indexOf(arrow) : null, sign: sign ? SIGNS[sign] : "", isLate: delay !== "" };
    }),
    says: { door: "look inside", parts: "parts" },
  };
}
