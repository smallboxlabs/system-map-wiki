// This runs beside the page, for a map that somebody has sent. A stranger can make one with which reading it, or drawing one of its pictures, never ends.
// Here that holds up nobody, and the page stops it after a while. What comes back was drawn once, every part of it, so the page can draw it too.

import { level, pictureOf, readSent } from "../core/index.ts";
import { draw } from "../drawing/index.ts";
import type { Sent } from "../links/index.ts";

addEventListener("message", ({ data }: MessageEvent<Sent>) => {
  const its = readSent(data);
  for (const { name } of its.map.parts) for (const narrow of [false, true]) draw({ ...pictureOf(its.map, level(its.map, name)), narrow });
  postMessage(its);
});
