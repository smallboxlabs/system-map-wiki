// This runs beside the page, for a map that somebody has sent. A stranger can make one with which reading it, or drawing one of its pictures, never ends.
// Here that holds up nobody, and the page stops it after a while. The page gets the map with all of its pictures drawn, so it never has to do that itself. Only where arrows meet, or boxes have all of their names, it does: that comes
// when somebody wants to see it, and it has an end, because in a very large picture no arrows meet.

import { fileOf, forOthers, level, onThePictures, type Part, pictureOf, placeOf, readSent, type Remark, type SystemMap, type Texts, withAPicture } from "../core/index.ts";
import { type Drawn, drawBoth, onTheFrame, placesIn, wrongIn } from "../drawing/index.ts";
import type { Sent } from "../links/index.ts";

/** Every picture by the part that is open in it: for a wide window, and for one as narrow as a phone's. */
export type Drawings = ReadonlyMap<string, { wide: Drawn; narrow: Drawn }>;
/** What goes back to whoever has written a file: everything that is wrong in it or worth a look, and the questions that couldn't be read. "isCut": its end is missing. */
export type ItsFile = { wrong: Remark[]; look: Remark[]; unread: Texts; isCut: boolean };
/** "texts" are the files of the map, without anything that no page shows. */
export type Beside = Omit<ReturnType<typeof readSent>, "look"> & { drawings: Drawings; texts: Texts; file: ItsFile | null };
/** It came with a link, or in a file. Then "cutIn" is the last thing in that one, when its end is missing. */
export type Opens = Sent & { isFile?: true; cutIn?: string };

/** places.json with the boxes that nobody had placed. An AI writes the next version of this map, and then everything stands where people have seen it before. */
function whereTheyStand(map: SystemMap, text: string | undefined, drawings: Drawings): Texts {
  const pictures = withAPicture(map).map(({ name }) => ({ name, its: drawings.get(name)!.wide, placed: (box: string) => placeOf(map, name, box) }));
  if (pictures.every(({ its, placed }) => its.boxes.every(({ id }) => placed(id)))) return {};
  const all = { ...(JSON.parse(text ?? "{}") as object), ...Object.fromEntries(pictures.map(({ name, its, placed }) => [name, placesIn(its, placed)])) };
  return { "places.json": `${JSON.stringify(all, null, 2).replace(/\[\s+(-?\d+),\s+(-?\d+)\s+\]/g, "[$1, $2]")}\n` };
}

addEventListener("message", ({ data }: MessageEvent<Opens>) => {
  const { look, ...its } = readSent(data);
  const drawings = new Map(its.map.parts.map(({ name }) => [name, drawBoth(pictureOf(its.map, level(its.map, name)))]));
  const texts = forOthers({ map: data.map, questions: {} }, { withAnswers: false, withInstructions: true }).map;
  if (!data.isFile) return postMessage({ ...its, texts, drawings, file: null } satisfies Beside);

  const wrong = [...(data.cutIn ? [{ file: data.cutIn, line: 1, says: "The end of the map is missing. This is the last file that came, and perhaps not all of it." }] : []), ...its.wrong];
  const wrongOn = ({ name, overview }: Part) => [...(overview ? [] : onTheFrame(drawings.get(name)!.wide)), ...wrongIn(drawings.get(name)!.wide)]; // an overview has no frame
  const stumbles = its.wrong.length ? [] : onThePictures(its.map, data.map["places.json"], wrongOn).map((r) => ({ ...r, file: `system-map/${r.file}` }));
  const asked = its.questions.map(fileOf);
  const unread = Object.fromEntries(Object.entries(data.questions).filter(([file]) => !asked.includes(file)));
  const places = its.wrong.length ? {} : whereTheyStand(its.map, data.map["places.json"], drawings);
  // a page that can't be read stays in it as it is, so whoever has written it can mend it
  postMessage({ ...its, wrong, texts: { ...data.map, ...texts, ...places }, drawings, file: { wrong, look: [...look, ...stumbles], unread, isCut: data.cutIn !== undefined } } satisfies Beside);
});
