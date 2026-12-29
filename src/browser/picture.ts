// From the map to what the drawing has to know: names, words and places, and nothing of what they mean.

import { type Arrow, type Level, opensAt, pageAt, partNamed, partsIn, stepsIn, type SystemMap } from "../core/index.ts";
import type { Picture } from "../drawing/index.ts";

export function pictureOf(map: SystemMap, seen: Level): Picture {
  const places = map.places[seen.part] ?? {};
  const told = stepsIn(partNamed(map, opensAt(map))?.before ?? []).flatMap((s) => s.at); // the arrows, as the first page tells of them
  return {
    frame: { id: seen.part, title: partNamed(map, seen.part)?.title ?? seen.part },
    boxes: seen.boxes.map(({ part, inside }) => {
      const { title, responsibleFor, note } = partNamed(map, part)!;
      return { id: part, title, duty: responsibleFor, note, holds: partsIn(map, part).map((p) => p.title), inside, at: places[part] ?? null };
    }),
    arrows: seen.arrows.map(({ arrow, from, to }) => {
      const { title, note } = pageAt(map, arrow) as Arrow;
      return { id: arrow, from, to, title, note, nth: told.includes(arrow) ? told.indexOf(arrow) : null };
    }),
    says: { door: "look inside", parts: "parts" },
  };
}
