// This runs beside the page, for a map that somebody has sent. A stranger can make one with which reading it, or drawing one of its pictures, never ends.
// Here that holds up nobody, and the page stops it after a while. The page gets the map with all of its pictures drawn, so it never has to do that itself.

import { level, pictureOf, readSent } from "../core/index.ts";
import { draw, type Drawn } from "../drawing/index.ts";
import type { Sent } from "../links/index.ts";

/** Every picture by the part that is open in it: for a wide window, and for one as narrow as a phone's. */
export type Drawings = ReadonlyMap<string, { wide: Drawn; narrow: Drawn }>;
export type Beside = ReturnType<typeof readSent> & { drawings: Drawings };

addEventListener("message", ({ data }: MessageEvent<Sent>) => {
  const its = readSent(data);
  const both = (name: string) => {
    const picture = pictureOf(its.map, level(its.map, name));
    return { wide: draw(picture), narrow: draw({ ...picture, narrow: true }) };
  };
  postMessage({ ...its, drawings: new Map(its.map.parts.map(({ name }) => [name, both(name)])) } satisfies Beside);
});
