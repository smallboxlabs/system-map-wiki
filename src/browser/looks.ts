// How somebody wants to see the picture. It is only theirs: the map stays the same, and nobody else hears of it.

import { type Arrow, inARow, named, type Part, type SystemMap } from "../core/index.ts";

/** So pale that every word on them can be read. What they are stands in style.css. */
export const COLOURS = ["green", "pink", "blue", "yellow", "violet"] as const;
export type Colour = (typeof COLOURS)[number];
/** A plus and a minus are seen as signs, or only as lines, of which a minus is dotted, or as both. */
export const SEEN_AS = ["signs", "lines", "both"] as const;
export type Looks = { junctions: boolean; signs: (typeof SEEN_AS)[number]; /** By the name of a group. */ colours: Readonly<Record<string, Colour>> };

/** How every map looks until somebody chooses something else. */
export const PLAIN: Looks = { junctions: false, signs: "signs", colours: {} };

/** What this browser has kept. Anything can stand there, also from a newer version of this page, and what isn't known looks plain. */
export function looksFrom(kept: unknown): Looks {
  const its = (typeof kept === "object" && kept !== null ? kept : {}) as Partial<Record<keyof Looks, unknown>>;
  const colours = typeof its.colours === "object" && its.colours !== null ? Object.entries(its.colours) : [];
  return {
    junctions: its.junctions === true,
    signs: SEEN_AS.find((s) => s === its.signs) ?? PLAIN.signs,
    colours: Object.fromEntries(colours.filter((one): one is [string, Colour] => COLOURS.includes(one[1]))),
  };
}

/** A colour for every group, in their order. Only on a map with very many groups one comes twice. */
export const aColourForEach = ({ groups }: SystemMap): Looks["colours"] => Object.fromEntries(groups.map(({ name }, i) => [name, COLOURS[i % COLOURS.length]!]));

/** The colours of a box: those of its groups, in the order of the map, and each of them once. */
export const coloursOf = ({ groups }: SystemMap, { colours }: Looks, part: Part): Colour[] =>
  [...new Set(groups.filter((g) => part.groups.includes(g.name)).flatMap((g) => named(colours, g.name) ?? []))];

export const showsSigns = ({ signs }: Looks): boolean => signs !== "lines";
export const isDotted = ({ signs }: Looks, { sign }: Pick<Arrow, "sign">): boolean => signs !== "signs" && sign === "minus";

/** Something that looks different, in a sentence, and what shows it in the picture. */
export type Different = { shownBy: "a dotted line" | "a square" | "several colours" | Colour; says: string };

/** Everything that looks different from how the map looks at first: for whoever reads how to read it, for an AI, and on paper. */
export function whatIsDifferent(map: SystemMap, looks: Looks, { meet = true } = {}): Different[] {
  const signed = map.arrows.filter((a) => a.sign);
  const isEvery = signed.length === map.arrows.length;
  const asLines = `A dotted line is a minus. Every other line is a plus${isEvery ? "" : ", or its page says nothing of a plus or a minus"}.${looks.junctions && meet ? " Behind a square, a line without dots can stand for both." : ""}`;
  const coloured = COLOURS.flatMap((colour) => {
    const its = map.groups.filter((g) => named(looks.colours, g.name) === colour).map((g) => `"${g.title}"`);
    const says = `${colour[0]!.toUpperCase()}${colour.slice(1)} boxes belong to ${its.length > 1 ? "the groups" : "the group"} ${inARow(its)}${its.length > 1 ? ", to one of them or to several" : ""}.`;
    return its.length ? [{ shownBy: colour, says }] : [];
  });
  return [
    ...(signed.length && looks.signs !== "signs" ? [{ shownBy: "a dotted line", says: looks.signs === "lines" ? asLines : "The line of a minus is dotted, too." } as const] : []),
    ...coloured,
    ...(map.parts.some((p) => coloursOf(map, looks, p).length > 1) ? [{ shownBy: "several colours", says: "A box with several colours belongs to several groups." } as const] : []),
    ...(looks.junctions && meet ? [{ shownBy: "a square", says: "Where arrows meet at a small black square, they go on to the same box as one." } as const] : []),
  ];
}

export const looksInWords = (...its: Parameters<typeof whatIsDifferent>): string[] => whatIsDifferent(...its).map(({ says }) => says);
