// What nobody can read well on the pictures of a map. Whoever has placed the boxes in a file hasn't seen them.

import { level, pictureOf, type Remark, type SystemMap } from "../core/index.ts";
import { draw, onTheFrame, wrongIn } from "../drawing/index.ts";

/** As somebody sees them on a wide screen. On a phone nobody has placed anything. */
export function onThePictures(map: SystemMap, places = ""): Remark[] {
  const lineOf = (name: string) => places.slice(0, Math.max(0, places.indexOf(`"${name}"`))).split("\n").length;
  const drawn = map.parts.filter(({ name }) => name === map.opens || map.parts.some((p) => p.inside === name));
  return drawn.flatMap(({ name, title, overview }) => {
    const picture = draw(pictureOf(map, level(map, name)));
    const wrong = [...(overview ? [] : onTheFrame(picture)), ...wrongIn(picture)]; // an overview has no frame
    return wrong.map((its) => ({ file: "places.json", line: lineOf(name), says: `On the picture of "${title}", ${its}. Move a box a little, or take fewer words.` }));
  });
}
