// What nobody can read well on the pictures of a map. Whoever has placed the boxes in a file hasn't seen them.

import { level, pictureOf, type Remark, type SystemMap } from "../core/index.ts";
import { draw, wrongIn } from "../drawing/index.ts";

/** As somebody sees them on a wide screen. On a phone nobody has placed anything. */
export function onThePictures(map: SystemMap, places = ""): Remark[] {
  const lineOf = (name: string) => places.slice(0, Math.max(0, places.indexOf(`"${name}"`))).split("\n").length;
  const drawn = map.parts.filter(({ name }) => name === map.opens || map.parts.some((p) => p.inside === name));
  return drawn.flatMap(({ name, title }) =>
    wrongIn(draw(pictureOf(map, level(map, name)))).map((wrong) => ({ file: "places.json", line: lineOf(name), says: `On the picture of "${title}", ${wrong}. Move a box a little, or take fewer words.` })));
}
