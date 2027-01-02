// How one thing changes another, in words: for whoever doesn't see the picture, and for everybody who wants to be sure what a sign means.

import { ended } from "./facts.ts";
import { type Arrow, partNamed, type SystemMap } from "./map.ts";

/** What the arrows of a map say: who asks whom, or how one thing changes another. A map can have both kinds, and one without any arrow is taken for the first. */
export const kindsOn = ({ arrows }: SystemMap): { asks: boolean; changes: boolean } => ({ asks: !arrows.length || arrows.some((a) => !a.sign), changes: arrows.some((a) => a.sign) });

/** What stands under the names of its boxes, for a sentence about them. */
export const underTheNames = ({ parts }: SystemMap): string =>
  !parts.some((p) => p.whatItIs) ? "what it is responsible for" : parts.some((p) => p.responsibleFor) ? "what it is, or what it is responsible for" : "a few words about it";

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

/** The same in a few words, for a list, and for whoever hears the name of a line: "minus, and it takes time". */
export const influenceInShort = ({ sign, delay }: Arrow): string => [sign, delay && "it takes time"].filter(Boolean).join(", and ");

/** Something that stands in the picture, and what it says. */
export type ToRead = { is: "sign" | "delay" | "group"; what: string; says: string };

/** What somebody has to know to read all of this. A map without any of it doesn't speak of it. */
export const howToReadIt = ({ arrows, groups }: SystemMap): ToRead[] => [
  ...(arrows.some((a) => a.sign)
    ? [{ is: "sign", what: "A plus or a minus", says: "at an arrow says how one thing changes another, as long as everything else stays as it is. Plus: when the one goes up or down, the other goes the same way. Minus: it goes the other way. It doesn't say whether that is good." } as const]
    : []),
  ...(arrows.some((a) => a.delay) ? [{ is: "delay", what: "Two short strokes", says: "across an arrow say that it takes time until it shows." } as const] : []),
  ...(groups.length ? [{ is: "group", what: "A group", says: "is a name for boxes that belong together in some way. It says nothing about who is responsible for whom." } as const] : []),
];
