// From the map to what a drawing has to know: names, words and places, and nothing of what they mean.

import { SIGNS } from "./influence.ts";
import { type Level, opensAt } from "./level.ts";
import { type Arrow, pageAt, partNamed, partsIn, placeOf, type SystemMap, underItsName } from "./map.ts";
import { stepsIn } from "./read.ts";

/** What stands in a box in the place of its parts, when somebody else keeps a map of them. */
const ITS_OWN_MAP = "a map of its own";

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
      const { to: end, title, note, sign, delay, aside } = pageAt(map, arrow) as Arrow;
      // those that say the same kind of thing about the same box may meet on their way to it. Behind a closed box there can be two
      return { id: arrow, from, to, title, note, nth: told.includes(arrow) ? told.indexOf(arrow) : null, sign: sign ? SIGNS[sign] : "", isLate: delay !== "", meets: [end, sign ? "changes it" : "asks it", aside].join(" ") };
    }),
    says: { door: "look inside", parts: "parts" },
  };
}
