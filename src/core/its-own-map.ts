// A box can have a map of its own, which somebody else keeps. Its page says where that one stands, and which version somebody has read to draw the box.

import { inARow } from "./facts.ts";
import { type Part, partsIn, type SystemMap } from "./map.ts";

/** An address in a hub, and nothing that opens it. On one's own computer a hub needs no https. */
const ONE = /^((?:https:\/\/[a-z0-9.-]+(?::\d{1,5})?|http:\/\/(?:127\.0\.0\.1|localhost)(?::\d{1,5})?)\/[0-9A-Za-z]{22})(?:, version ([1-9]\d{0,8}))?$/;

const NO_ADDRESS = `"map:" says where the map of this box stands, such as https://systemmapwiki.me/ and 22 letters. Behind that can stand which version you have read, such as ", version 4".`;
/** It never repeats what stands there. */
const WHOLE_LINK = `"map:" is a whole link, and whoever gets this folder could open that map with it. Write only what stands in front of the #. And let whoever has made that link end it, because git keeps what has stood here once.`;

export function itsMapIn(says: string): Part["itsMap"] | { cannot: string } {
  if (!says) return null;
  if (/#|%23/.test(says)) return { cannot: WHOLE_LINK };
  const [, at, version] = ONE.exec(says) ?? [];
  return at ? { at, version: version ? Number(version) : null } : { cannot: NO_ADDRESS };
}

/** What is wrong with such a box on this map. What is inside it, only the other one says. */
export function whyNoMapOfItsOwn(map: SystemMap, part: Part): string | null {
  const inside = partsIn(map, part.name).map((p) => `"${p.name}"`).sort();
  if (part.overview) return "An overview only shows separate systems beside each other. So it has no map of its own.";
  if (map.opens === part.name) return "This map opens at this box, and a box with a map of its own is closed here.";
  if (inside.length) return `This box has a map of its own, so no part of this one can stand inside it. ${inARow(inside)} ${inside.length > 1 ? "do" : "does"}.`;
  return null;
}

/** Which format a map needs at least. An app that knows only the first one would leave such a box closed, and nobody would know. */
export const formatFor = (map: SystemMap): number => (map.parts.some((p) => p.itsMap) ? 2 : 1);
