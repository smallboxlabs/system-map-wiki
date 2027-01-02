// The drawing of one level, the way this window and whoever sits here need it.

import { type Level, pictureOf } from "../core/index.ts";
import { draw, type Drawn } from "../drawing/index.ts";
import { useHere } from "./here.ts";
import { usePhone } from "./window.ts";

type Way = "wide" | "met" | "narrow";
/** It takes a moment, and what stands beside the picture asks for the same one. So it stays as long as the level does. */
const done = new WeakMap<Level, Partial<Record<Way, Drawn>>>();

/** On a phone the boxes stand under each other, and no arrows meet. On paper there is always room. The pictures of a map that somebody has sent were drawn beside the page already, but for those where arrows meet: nobody waits for them who doesn't want them. */
export function useDrawn(level: Level): Drawn {
  const { map, paper, drawings, looks } = useHere();
  const way: Way = usePhone() && !paper ? "narrow" : looks.junctions ? "met" : "wide";
  const sent = drawings?.get(level.part);
  if (sent && way !== "met") return sent[way];
  const its = done.get(level) ?? {};
  done.set(level, its);
  return (its[way] ??= draw({ ...pictureOf(map, level), narrow: way === "narrow", junctions: way === "met" }));
}
