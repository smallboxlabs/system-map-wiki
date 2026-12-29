// Small pictures for the tests of the drawing, and ones that nobody would think of.

import * as fc from "fast-check";
import type { Picture } from "../src/drawing/index.ts";

export const SAYS = { door: "look inside", parts: "parts" };
export const box = (id: string, at: [number, number] | null, more: Partial<Picture["boxes"][number]> = {}) => ({ id, title: id, duty: "making articles", note: "", inside: true, at, holds: [], ...more });
export const arrow = (id: string, from: string | string[], to: string, title = "What is new?", note = "", nth: number | null = null) => ({ id, from: [from].flat(), to, title, note, nth });
export const picture = (boxes: Picture["boxes"], arrows: Picture["arrows"] = []): Picture => ({ frame: { id: "system", title: "Our system" }, boxes, arrows, says: SAYS });

const words = fc.oneof(fc.string({ unit: "grapheme", maxLength: 60 }), fc.constantFrom("", "making articles", "one map that people and Claude both read, so that both sides of an arrow mean the same", "W".repeat(90), "Can they have this room?"));
const place = fc.option(fc.tuple(fc.integer({ min: -30, max: 120 }), fc.integer({ min: -30, max: 120 })), { nil: null });
const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];

/** Whatever somebody puts on a map. */
export const pictures = fc.record({
  frame: fc.record({ id: fc.constant("system"), title: words }),
  boxes: fc.integer({ min: 0, max: ids.length }).chain((n) => fc.tuple(...ids.slice(0, n).map((id) => fc.record({ id: fc.constant(id), title: words, duty: words, note: words, inside: fc.boolean(), at: place, holds: fc.array(words, { maxLength: 9 }) })))),
  arrows: fc.array(fc.record({ from: fc.uniqueArray(fc.constantFrom("system", ...ids), { minLength: 1, maxLength: 3 }), to: fc.constantFrom("system", ...ids), title: words, note: words, nth: fc.option(fc.nat(5), { nil: null }) }), { maxLength: 10 }),
}).map((p): Picture => ({ ...p, says: SAYS, arrows: p.arrows.map((a, i) => ({ ...a, id: `arrow-${i}` })) }));
