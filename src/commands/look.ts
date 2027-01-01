// What nobody can read well on the pictures of a map. Whoever has placed the boxes in a file hasn't seen them.

import { level, onThePictures, pictureOf, type Remark, type SystemMap } from "../core/index.ts";
import { draw, onTheFrame, wrongIn } from "../drawing/index.ts";

export const lookAtThePictures = (map: SystemMap, places?: string): Remark[] =>
  onThePictures(map, places, ({ name, overview }) => {
    const picture = draw(pictureOf(map, level(map, name)));
    return [...(overview ? [] : onTheFrame(picture)), ...wrongIn(picture)]; // an overview has no frame
  });
