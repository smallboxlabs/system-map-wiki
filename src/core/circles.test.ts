// The app finds by itself where arrows with a sign lead back to where they began.

import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { but, canteen, newspaper } from "../../tests/maps.ts";
import { type Circle, circleIn, circlesOf, circlesSaid, circleThrough, level, read, type SystemMap, type Texts, wayRound, whatItDoes } from "./index.ts";

/** A small map: "price - demand" is an arrow with a minus, and "price, wages + cost" one that comes from two. "a in b" puts a box into another one. */
function mapOf(...says: string[]): SystemMap {
  const texts: Texts = { "map.json": `{ "format": 2, "name": "x", "opens": "", "responsible": "x", "keptBy": "Claude" }` };
  const inside = new Map(says.flatMap((one) => (one.includes(" in ") ? [one.split(" in ") as [string, string]] : [])));
  const named = new Set(says.flatMap((one) => one.split(/ in | [-+] |, /)));
  for (const name of named) texts[`parts/${name}.md`] = `---\n${inside.has(name) ? `inside: ${inside.get(name)}\n` : ""}what it is: how much\n---\n# ${name}\n`;
  for (const one of says) {
    const [, from, sign, to] = /^(.+) ([-+]) (.+)$/.exec(one) ?? [];
    if (from) texts[`arrows/${from.replaceAll(", ", "-and-")}-to-${to}.md`] = `---\nfrom: [${from}]\nto: ${to}\nsign: ${sign === "+" ? "plus" : "minus"}\n---\n# changes\n\nWhy.\n`;
  }
  const { map, wrong } = read(texts);
  expect(wrong.filter((w) => w.file !== "map.json")).toEqual([]);
  return map;
}
const found = (map: SystemMap) => circlesOf(map).map((c) => `${c.grows ? "+" : "-"} ${wayRound(map, c)}`);

describe("circles [system-map: arrows/what-does-this-map-mean]", () => {
  test("arrows that lead back to where they began, the short ones first", () => {
    expect(found(read(canteen).map)).toEqual(["- Pace → Tiredness → Pace", "- Guests → Queue → Waiting → Guests"]);
    expect(found(mapOf("a + b", "b + c"))).toEqual([]);
  });

  test("with no minus on the way, or with an even number of them, it goes on and on. With an odd number it holds itself back", () => {
    expect(found(mapOf("a + b", "b + a"))).toEqual(["+ a → b → a"]);
    expect(found(mapOf("a - b", "b + a"))).toEqual(["- a → b → a"]);
    expect(found(mapOf("a - b", "b - a"))).toEqual(["+ a → b → a"]);
    expect(found(mapOf("a - b", "b - c", "c - a"))).toEqual(["- a → b → c → a"]);
    const does = (...says: string[]) => whatItDoes(circlesOf(mapOf(...says))[0]!);
    expect([does("a + b", "b + a"), does("a - b", "b + a")]).toEqual(["Reinforcing: more leads to even more, and less to even less.", "Balancing: more leads to less in the end, so it holds itself back."]);
  });

  test("several of them in lines. What their last words mean is said before that, and each of it once", () => {
    const map = mapOf("a + b", "b + a", "b - c", "c + b", "c + a");
    expect(circlesSaid(map, circlesOf(map))).toEqual({
      means: ["Reinforcing: more leads to even more, and less to even less.", "Balancing: more leads to less in the end, so it holds itself back."],
      each: ["a → b → a (reinforcing)", "b → c → b (balancing)", "c → a → b → c (balancing)"],
    });
    expect(circlesSaid(map, [])).toEqual({ means: [], each: [] });
  });

  test("an arrow without a sign says nothing of a change, so it is on none", () => {
    expect(circlesOf(read(newspaper).map)).toEqual([]);
    expect(found(read(but(canteen, "arrows/keep-people-away.md", "sign: minus\n", "")).map)).toEqual(["- Pace → Tiredness → Pace"]);
  });

  test("for each arrow on one it has the shortest way round, and every circle once. Each begins with an arrow of its own, so no two begin alike", () => {
    const two = mapOf("a + b", "b + a", "b + c", "c + a");
    expect(found(two)).toEqual(["+ a → b → a", "+ b → c → a → b"]);
    expect(circlesOf(two).map(({ through }) => through)).toEqual([["a-to-b", "b-to-a"], ["b-to-c", "c-to-a"]]);
    expect(wayRound(two, circleThrough(circlesOf(two), "a-to-b")!)).toBe("a → b → a");
    expect(wayRound(two, circleThrough(circlesOf(two), "c-to-a")!)).toBe("b → c → a → b");
    expect([circleThrough(circlesOf(mapOf("a + b")), "a-to-b"), circleThrough(circlesOf(two), "nobody-has-drawn-it")]).toEqual([null, null]);
  });

  test("an arrow that comes from several boxes is on one for each of them, and the shortest counts", () => {
    expect(found(mapOf("a, b + c", "c + a", "c + d", "d - b"))).toEqual(["+ a → c → a", "- c → d → b → c"]);
    const through = (arrow: string, ...says: string[]) => wayRound(mapOf(...says), circleThrough(circlesOf(mapOf(...says)), arrow)!);
    expect(through("b-and-a-to-c", "b, a + c", "c + a", "c + d", "d - b")).toBe("a → c → a"); // also when the longer way is the one of the box that stands first there
    expect(through("x-and-a-to-c", "x, a + c", "c + a")).toBe("a → c → a"); // or when that box is on none
  });

  test("an arrow from outside to a box that holds others changes each of them, and one that goes out of it comes from each", () => {
    expect(found(mapOf("one in all", "two in all", "x + all", "one + x"))).toEqual(["+ one (in all) → x → one (in all)"]);
    expect(found(mapOf("one in all", "two in all", "all - x", "x + two"))).toEqual(["- two (in all) → x → two (in all)"]);
    expect(found(mapOf("one in all", "two in all", "x + one", "two + x"))).toEqual([]); // from one of them to another one nobody has drawn anything
  });

  test("what happens between a box and something in it is no way to the others there", () => {
    expect(found(mapOf("rent in costs", "wages in costs", "wages + costs", "rent + wages"))).toEqual([]);
    expect(found(mapOf("wages in costs", "wages + costs"))).toEqual([]);
    expect(found(mapOf("wages in costs", "costs - wages"))).toEqual([]);
    expect(found(mapOf("wages in costs", "wages + costs", "costs - wages"))).toEqual(["- costs → wages → costs"]); // but when both are drawn, it is one
  });
});

describe("where a circle is seen in a picture", () => {
  const at = (map: SystemMap, part: string, nth = 0) => {
    const its = circleIn(level(map, part), circlesOf(map)[nth]!);
    return its && [...its].sort();
  };

  test("at its arrows, and at the boxes between which they go", () => {
    const { map } = read(canteen);
    expect(at(map, "canteen", 1)).toEqual(["arrows/fill-the-line", "arrows/keep-people-away", "arrows/make-everybody-wait", "parts/guests", "parts/queue", "parts/waiting"]);
    expect(at(map, "kitchen", 1)).toBe(null); // the guests stand around it, but none of these arrows does
  });

  test("where it goes through something in a closed box, that box stands for it", () => {
    const map = mapOf("all in top", "x in top", "one in all", "two in all", "x + one", "one + two", "two - x");
    expect(found(map)).toEqual(["- one → two → x → one"]);
    expect(at(map, "top")).toEqual(["arrows/two-to-x", "arrows/x-to-one", "parts/all", "parts/x"]);
    expect(at(map, "all")).toEqual(["arrows/one-to-two", "arrows/two-to-x", "arrows/x-to-one", "parts/one", "parts/two", "parts/x"]);
  });

  test("of an arrow that comes from several boxes, only the one that is on it", () => {
    expect(at(mapOf("a in top", "b in top", "c in top", "a, b + c", "c + a"), "top")).toEqual(["arrows/a-and-b-to-c", "arrows/c-to-a", "parts/a", "parts/c"]);
  });
});

describe("whatever somebody draws [system-map: arrows/what-does-this-map-mean]", () => {
  const NAMES = ["a", "b", "c", "d", "e", "f"];
  const drawn = fc.record({
    inside: fc.array(fc.nat(6), { minLength: 6, maxLength: 6 }), // each box stands in an earlier one, or in none
    arrows: fc.uniqueArray(fc.tuple(fc.nat(5), fc.nat(5), fc.boolean()).filter(([x, y]) => x !== y), { maxLength: 9, selector: ([x, y]) => `${x} ${y}` }),
  });

  test("it finds the same as somebody who tries every way", async () => {
    await fc.assert(
      fc.property(drawn, ({ inside, arrows }) => {
        const says = [...NAMES.map((n) => `${n} + z`), ...inside.flatMap((at, i) => (at < i ? [`${NAMES[i]} in ${NAMES[at]}`] : [])), ...arrows.map(([x, y, isPlus]) => `${NAMES[x]} ${isPlus ? "+" : "-"} ${NAMES[y]}`)];
        const map = mapOf(...says);
        const holds = (outer: string, inner: string): boolean => {
          const at = map.parts.find((p) => p.name === inner)!.inside;
          return at !== null && (at === outer || holds(outer, at));
        };
        const all = map.arrows.map((a) => ({ name: a.name, from: a.from[0]!, to: a.to, isMinus: a.sign === "minus" }));
        type One = (typeof all)[number];
        const leadsOn = (one: One, next: One) =>
          one.to === next.from || (holds(one.to, next.from) && !holds(one.to, one.from)) || (holds(next.from, one.to) && !holds(next.from, next.to));
        const ways: One[][] = [];
        const go = (way: One[]) => {
          for (const next of all) {
            if (!leadsOn(way.at(-1)!, next)) continue;
            if (next === way[0]) way.length > 1 && ways.push(way);
            else if (!way.includes(next)) go([...way, next]);
          }
        };
        all.forEach((one) => go([one]));

        const circles = circlesOf(map);
        const names = ({ legs }: Circle) => legs.map(({ arrow }) => arrow.name);
        for (const one of all) {
          const through = ways.filter((way) => way[0] === one).map((way) => way.length);
          const its = circles.filter((c) => names(c).includes(one.name));
          expect([one.name, its.length > 0]).toEqual([one.name, through.length > 0]);
          if (through.length) expect(Math.min(...its.map((c) => c.legs.length))).toBe(Math.min(...through));
          const shortest = circleThrough(circles, one.name);
          expect(shortest?.legs.length).toBe(through.length ? Math.min(...through) : undefined);
          if (shortest) expect(names(shortest)).toContain(one.name);
        }
        expect(new Set(circles.map((c) => names(c).sort().join())).size).toBe(circles.length);
        expect(new Set(circles.map((c) => names(c)[0])).size).toBe(circles.length);
        for (const c of circles) {
          const way = names(c).map((name) => all.find((one) => one.name === name)!);
          expect(way.every((one, i) => leadsOn(one, way[(i + 1) % way.length]!))).toBe(true);
          expect(new Set(way).size).toBe(way.length);
          expect(c.grows).toBe(way.filter((one) => one.isMinus).length % 2 === 0);
        }
        expect(circles.map((c) => c.legs.length)).toEqual(circles.map((c) => c.legs.length).sort((x, y) => x - y));
      }),
      { numRuns: 300 },
    );
  });
});
