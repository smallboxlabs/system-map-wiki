// The drawing of one level, the way this window and whoever sits here need it.

import { type Level, partsIn, pictureOf } from "../core/index.ts";
import { draw, type Drawn } from "../drawing/index.ts";
import { useHere } from "./here.ts";
import { usePhone } from "./window.ts";

/** It takes a moment, and what stands beside the picture asks for the same one. So it stays as long as the level does. */
const done = new WeakMap<Level, Map<string, Drawn>>();

/** On a phone the boxes stand under each other, and no arrows meet. On paper there is always room. The pictures of a map that somebody has sent were drawn beside the page already, but for those where arrows meet or boxes have all of their names: nobody waits for them who doesn't want them. */
export function useDrawn(level: Level): Drawn {
  const { map, paper, drawings, looks } = useHere();
  const narrow = usePhone() && !paper;
  const [junctions, names] = [looks.junctions && !narrow, looks.names && level.boxes.some(({ part }) => partsIn(map, part).length > 0)];
  const sent = drawings?.get(level.part);
  if (sent && !junctions && !names) return sent[narrow ? "narrow" : "wide"];
  const way = String([narrow, junctions, names]);
  const its = done.get(level) ?? new Map<string, Drawn>();
  done.set(level, its);
  if (!its.has(way)) its.set(way, draw({ ...pictureOf(map, level), narrow, junctions, names }));
  return its.get(way)!;
}
