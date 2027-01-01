// Which format the files of a map need at least. docs/format.md says what is new in which one.

import type { SystemMap } from "./map.ts";

/** What a map can have in format 2, as somebody would say it. An app that knows only format 1 takes it for a mistake, or leaves it out. */
const NEW_IN_2: readonly (readonly [says: string, has: (map: SystemMap) => boolean])[] = [
  ["a box with a map of its own", ({ parts }) => parts.some((p) => p.itsMap)],
  ["a group", ({ parts }) => parts.some((p) => p.groups.length)],
  ["a box that says what it is", ({ parts }) => parts.some((p) => p.whatItIs)],
  ["an arrow with a sign", ({ arrows }) => arrows.some((a) => a.sign)],
  ["an arrow with a delay", ({ arrows }) => arrows.some((a) => a.delay)],
];

/** What of it stands on the pages of this map. */
export const newOn = (map: SystemMap): string[] => NEW_IN_2.filter(([, has]) => has(map)).map(([says]) => says);

export const formatFor = (map: SystemMap): number => (newOn(map).length || map.groups.length ? 2 : 1);
