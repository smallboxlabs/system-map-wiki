// From the map to what a drawing has to know: names, words and places, and nothing of what they mean.

import { type Level, opensAt } from "./level.ts";
import { type Arrow, pageAt, partNamed, partsIn, placeOf, type SystemMap } from "./map.ts";
import { stepsIn } from "./read.ts";

/** What stands in a box in the place of its parts, when somebody else keeps a map of them. */
const ITS_OWN_MAP = "a map of its own";

export function pictureOf(map: SystemMap, seen: Level) {
  const told = stepsIn(partNamed(map, opensAt(map))?.before ?? []).flatMap((s) => s.at); // the arrows, as the first page tells of them
  return {
    frame: { id: seen.part, title: partNamed(map, seen.part)?.title ?? seen.part },
    boxes: seen.boxes.map(({ part, inside }) => {
      const { title, responsibleFor, note, itsMap } = partNamed(map, part)!;
      const holds = partsIn(map, part).map((p) => p.title);
      return { id: part, title, duty: responsibleFor, note, holds: itsMap && !holds.length ? [ITS_OWN_MAP] : holds, inside, at: placeOf(map, seen.part, part) };
    }),
    arrows: seen.arrows.map(({ arrow, from, to }) => {
      const { title, note } = pageAt(map, arrow) as Arrow;
      return { id: arrow, from, to, title, note, nth: told.includes(arrow) ? told.indexOf(arrow) : null };
    }),
    says: { door: "look inside", parts: "parts" },
  };
}
