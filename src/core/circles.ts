// Where a change comes back to where it began. Only an arrow with a sign says how one thing changes another, so only these make a circle.

import { type Level, seenIn } from "./level.ts";
import { around, type Arrow, partNamed, type SystemMap } from "./map.ts";

/** One arrow on the way round, and the box from which it goes there, because an arrow can have several. */
type Leg = { arrow: Arrow; from: string };

export type Circle = {
  /** The arrows through which it is the shortest way round, by their names. Each of them says which circle is meant. */
  through: string[];
  legs: Leg[];
  /** Does more lead to even more in the end? Otherwise it holds itself back. */
  grows: boolean;
};

/**
 * For every arrow that is on a circle the shortest way round through it, and each circle once. The short ones come first.
 * A large map can have thousands of them, and nobody would read those.
 */
export function circlesOf(map: SystemMap): Circle[] {
  const circles = new Map<string, Circle>();
  const shortest = shortestWays(map);
  for (const { name, sign } of map.arrows) {
    const legs = sign ? shortest(name) : null;
    if (!legs) continue;
    const its = JSON.stringify(legs.map(({ arrow, from }) => [arrow.name, from]).sort());
    circles.set(its, circle(map, [...(circles.get(its)?.through ?? []), name], legs));
  }
  return [...circles.values()].sort((a, b) => a.legs.length - b.legs.length);
}

/** The shortest one through an arrow. Null, when it is on none. */
export const circleThrough = (circles: readonly Circle[], arrow: string): Circle | null => circles.find(({ through }) => through.includes(arrow)) ?? null;

/** It begins with an arrow that says which circle is meant, so no two begin alike. Of several it is the one whose box comes first on the map. */
function circle(map: SystemMap, through: string[], legs: Leg[]): Circle {
  const nth = ({ from }: Leg) => map.parts.findIndex((p) => p.name === from);
  const first = legs.indexOf(legs.filter(({ arrow }) => through.includes(arrow.name)).reduce((a, b) => (nth(b) < nth(a) ? b : a)));
  return { through, legs: [...legs.slice(first), ...legs.slice(0, first)], grows: legs.filter(({ arrow }) => arrow.sign === "minus").length % 2 === 0 };
}

/** For the name of an arrow the shortest way that leads back to it. */
function shortestWays(map: SystemMap): (name: string) => Leg[] | null {
  const from = new Map<string, Leg[]>();
  for (const arrow of map.arrows) if (arrow.sign) for (const part of arrow.from) from.set(part, [...(from.get(part) ?? []), { arrow, from: part }]);
  const outer = new Map(map.parts.map(({ name }) => [name, around(map, name).slice(1).map((p) => p.name)]));
  const isIn = (inner: string, name: string) => outer.get(inner)?.includes(name) ?? false;

  /** An arrow from outside to a box that holds others changes each of them, and one that goes out of such a box comes from each of them. */
  const leadsOnTo = ({ arrow: { to }, from: begins }: Leg): Leg[] => [
    ...(from.get(to) ?? []),
    ...(isIn(begins, to) ? [] : [...from].flatMap(([part, legs]) => (isIn(part, to) ? legs : []))),
    ...(outer.get(to) ?? []).flatMap((name) => (from.get(name) ?? []).filter(({ arrow }) => !isIn(arrow.to, name))),
  ];
  const all = [...from.values()].flat();
  const further = new Map(all.map((leg) => [leg, leadsOnTo(leg)]));

  const roundFrom = (start: Leg): Leg[] | null => {
    const cameFrom = new Map<Leg, Leg | null>([[start, null]]);
    for (const leg of cameFrom.keys())
      for (const next of further.get(leg)!) {
        if (next === start && leg !== start) {
          const legs: Leg[] = [];
          for (let l: Leg | null = leg; l; l = cameFrom.get(l)!) legs.unshift(l);
          return legs;
        }
        if (!cameFrom.has(next)) cameFrom.set(next, leg);
      }
    return null;
  };

  return (name) => all.filter(({ arrow }) => arrow.name === name).map(roundFrom).reduce((a, b) => (!a || (b && b.length < a.length) ? b : a), null);
}

/** Where it is seen in this picture. Null, when none of its arrows stands there. */
export function circleIn(level: Level, { legs }: Circle): ReadonlySet<string> | null {
  const seen = seenIn(level);
  const its = legs.flatMap(({ arrow, from }) => [arrow.page, `parts/${from}`, `parts/${arrow.to}`]).flatMap((page) => seen.get(page) ?? []);
  return its.some((place) => place.startsWith("arrows/")) ? new Set(its) : null;
}

/** "Guests → Queue → Waiting → Guests". Where it goes on from something that stands in a box, both are said. */
export function wayRound(map: SystemMap, { legs }: Circle): string {
  const title = (name: string) => partNamed(map, name)?.title ?? name;
  const stops = legs.map(({ from }, i) => {
    const { to } = legs.at(i - 1)!.arrow;
    if (to === from) return title(from);
    return around(map, from).some((p) => p.name === to) ? `${title(from)} (in ${title(to)})` : `${title(to)} (in ${title(from)})`;
  });
  return [...stops, stops[0]].join(" → ");
}

/** What becomes of it when nobody does anything. The words in front are the ones of people who think in systems. */
const DOES = { reinforcing: "Reinforcing: more leads to even more, and less to even less.", balancing: "Balancing: more leads to less in the end, so it holds itself back." };
const kindOf = ({ grows }: Circle) => (grows ? "reinforcing" : "balancing");
export const whatItDoes = (its: Circle): string => DOES[kindOf(its)];

/** Several of them: each in a line, and what the last word of a line means, once. */
export const circlesSaid = (map: SystemMap, circles: readonly Circle[]): { means: string[]; each: string[] } => ({
  means: [...new Set(circles.map(whatItDoes))].sort().reverse(),
  each: circles.map((its) => `${wayRound(map, its)} (${kindOf(its)})`),
});
