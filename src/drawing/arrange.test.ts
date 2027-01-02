// The search for the places of boxes tries thousands of ways, and looks again only at what has moved.

import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type At, lookAt } from "./arrange.ts";

const BOXES = 6; // and the frame has the number behind the last one
const place = fc.tuple(fc.integer({ min: 0, max: 4 }), fc.integer({ min: 0, max: 4 })).map(([x, y]): At => [x * 24, y * 14]);
const wire = fc.record({ from: fc.nat(BOXES), to: fc.nat(BOXES), nth: fc.option(fc.nat(5), { nil: null }) }).filter(({ from, to }) => from !== to);
const whatIsThere = fc.record({
  inside: fc.array(fc.boolean(), { minLength: BOXES - 1, maxLength: BOXES - 1 }).map((all) => [true, ...all]),
  sizes: fc.array(fc.record({ x: fc.constant(0), y: fc.constant(0), w: fc.integer({ min: 170, max: 270 }), h: fc.integer({ min: 70, max: 190 }) }), { minLength: BOXES, maxLength: BOXES }),
  wires: fc.array(wire, { maxLength: 9 }),
  between: fc.option(fc.uniqueArray(fc.nat(BOXES), { minLength: 2, maxLength: 2 }), { nil: null }), // three arrows between the same two make both of them higher
  title: fc.integer({ min: 0, max: 270 }),
});
const moves = fc.array(fc.record({ box: fc.nat(BOXES - 1), at: place, changesWith: fc.option(fc.nat(BOXES - 1), { nil: null }), isTaken: fc.boolean() }), { minLength: 1, maxLength: 8 });

describe("looking only at what has moved", () => {
  test("comes to the same as looking at everything, whatever moves, and in whatever order", async () => {
    await fc.assert(
      fc.property(whatIsThere, fc.array(place, { minLength: BOXES, maxLength: BOXES }), moves, ({ inside, sizes, wires, between, title }, first, moves) => {
        const [a, b] = between ?? [];
        const three = a === undefined || b === undefined ? [] : [0, 1, 2].map((n) => ({ from: n % 2 ? a : b, to: n % 2 ? b : a, nth: n }));
        const many = three.length ? [{ a: a!, b: b!, high: 220, downs: new Map(three.map((its, n) => [its, 20 + n * 90])) }] : [];
        const known = { inside, sizes, wires: [...wires, ...three], many, title };
        let places: readonly At[] = first;
        let was = lookAt(places, known);
        for (const { box, at, changesWith, isTaken } of moves) {
          const next = places.map((p, i) => (i === box ? at : i === changesWith ? places[box]! : p));
          const [its, all] = [lookAt(next, known, was), lookAt(next, known)];
          expect(its.costs).toBe(all.costs);
          expect(its.work).toBeLessThanOrEqual(all.work);
          expect(lookAt(next, known, was, all.costs).costs).toBeGreaterThanOrEqual(all.costs); // and it never stops too early
          if (isTaken) [places, was] = [next, all];
        }
      }),
      { numRuns: 1000 },
    );
  });
});
