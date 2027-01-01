// How one thing changes another, in words: for whoever doesn't see the picture, and for everybody who wants to be sure what a sign means.

import { ended } from "./facts.ts";
import { type Arrow, partNamed, type SystemMap } from "./map.ts";

/** What stands beside the line. */
export const SIGNS = { plus: "+", minus: "−" } as const;

/** A sentence for its sign, and one for its delay. Nothing, when it has neither. */
export function influenceOf(map: SystemMap, { from, to, sign, delay }: Arrow): string[] {
  const title = (name: string) => `"${partNamed(map, name)?.title ?? name}"`;
  return [
    ...(sign ? [`${sign === "plus" ? "Plus" : "Minus"}: when ${from.map(title).join(" or ")} goes up or down, ${title(to)} goes the ${sign === "plus" ? "same" : "other"} way.`] : []),
    ...(delay ? [delay === "yes" ? "It takes time until it shows." : `It takes time: ${ended(delay)}`] : []),
  ];
}

/** What somebody has to know to read all of this. A map without any of it doesn't speak of it. */
export const howToReadIt = ({ arrows, groups }: SystemMap): string[] => [
  ...(arrows.some((a) => a.sign)
    ? ["A plus or a minus at an arrow says how one thing changes another, as long as everything else stays as it is. Plus: when the one goes up or down, the other goes the same way. Minus: it goes the other way. It doesn't say whether that is good."]
    : []),
  ...(arrows.some((a) => a.delay) ? ["Two short strokes across an arrow say that it takes time until it shows."] : []),
  ...(groups.length ? ["A group is a name for boxes that belong together in some way. It says nothing about who is responsible for whom."] : []),
];
