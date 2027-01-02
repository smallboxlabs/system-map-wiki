// Small pictures for the tests of the drawing, and ones that nobody would think of.

import * as fc from "fast-check";
import type { Picture } from "../src/drawing/index.ts";

export const SAYS = { door: "look inside", parts: "parts" };
export const box = (id: string, at: [number, number] | null, more: Partial<Picture["boxes"][number]> = {}) => ({ id, title: id, duty: "making articles", note: "", inside: true, at, holds: [], ...more });
export const arrow = (id: string, from: string | string[], to: string, title = "What is new?", note = "", nth: number | null = null, more: Partial<Picture["arrows"][number]> = {}) =>
  ({ id, from: [from].flat(), to, title, note, nth, sign: "", isLate: false, ...more });
export const picture = (boxes: Picture["boxes"], arrows: Picture["arrows"] = []): Picture => ({ frame: { id: "system", title: "Our system" }, boxes, arrows, says: SAYS });

const words = fc.oneof(fc.string({ unit: "grapheme", maxLength: 60 }), fc.constantFrom("", "making articles", "one map that people and Claude both read, so that both sides of an arrow mean the same", "W".repeat(90), "Can they have this room?"));
const place = fc.option(fc.tuple(fc.integer({ min: -30, max: 120 }), fc.integer({ min: -30, max: 120 })), { nil: null });
const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];

/** Whatever somebody puts on a map, and with all names in the boxes or without. */
export const pictures = fc.record({
  names: fc.boolean(),
  frame: fc.record({ id: fc.constant("system"), title: words }),
  boxes: fc.integer({ min: 0, max: ids.length }).chain((n) => fc.tuple(...ids.slice(0, n).map((id) => fc.record({ id: fc.constant(id), title: words, duty: words, note: words, inside: fc.boolean(), at: place, holds: fc.array(words, { maxLength: 9 }) })))),
  arrows: fc.array(fc.record({ from: fc.uniqueArray(fc.constantFrom("system", ...ids), { minLength: 1, maxLength: 3 }), to: fc.constantFrom("system", ...ids), title: words, note: words, nth: fc.option(fc.nat(5), { nil: null }), sign: fc.constantFrom("", "+", "−"), isLate: fc.boolean() }), { maxLength: 10 }),
}).map((p): Picture => ({ ...p, says: SAYS, arrows: p.arrows.map((a, i) => ({ ...a, id: `arrow-${i}` })) }));

const TITLES = ["The shop", "A customer", "The calendar", "The reminder system", "Bank"];
const DUTIES = ["keeping the list", "what people see, and what they can press", "deciding whether it can be lent", "the order, and sending the parcel", "money"];
const ASKS = ["Can they have it?", "Please deliver this parcel", "Here is the money", "Who comes tomorrow?", "Takes the appointment out", "Is it still free?", "Writes the bill at the end of the month", "Done", "Asks what it costs", "Brings it back"];
const NOTES = ["", "", "", "once a day", "by phone or text", "nobody has decided this"];

/** The same picture, on which one thing changes another: most arrows have a sign, and every third one is late. */
export const withSigns = (p: Picture): Picture => ({ ...p, arrows: p.arrows.map((a, i) => ({ ...a, sign: ["+", "−", "+", "", "−"][i % 5]!, isLate: i % 3 === 1 })) });

/**
 * From four to ten boxes, some of them outside, and arrows between them as they come in real maps. Or only three to five of them, and then there are often many arrows between the same two: one asks,
 * hands over and gives back. Now and then nothing stands in the frame there. Or as "many" as somebody says, and then hardly any stands outside. The same number always gives the same picture.
 */
export function madeUp(number: number, { isSmall = false, many = 0 } = {}): Picture {
  let now = number * 7919 + 13;
  const some = (n: number) => (now = (now * 48_271) % 2_147_483_647) % n;
  const one = (of: readonly string[]) => of[some(of.length)]!;

  const ids = Array.from({ length: many || (isSmall ? 3 + some(3) : 4 + some(7)) }, (_, i) => `b${i}`);
  const isEmpty = isSmall && some(3) === 0;
  const boxes = ids.map((id, i) => ({ id, title: one(TITLES), duty: one(DUTIES), note: one(NOTES), holds: [], inside: some(many || (i ? 4 : 2)) > 0 && !isEmpty, at: null }));
  const arrows: Picture["arrows"] = [];
  const add = (from: string, to: string, isTold = true) => {
    if (from !== to && (isSmall || !arrows.some((a) => a.from[0] === from && a.to === to))) arrows.push({ id: `a${arrows.length}`, from: [from], to, title: one(ASKS), note: one(NOTES), nth: isTold ? arrows.length : null, sign: "", isLate: false });
  };
  ids.slice(1).forEach((id, i) => (some(3) ? add(ids[some(i + 1)]!, id) : add(id, ids[some(i + 1)]!))); // so each box has to do with another one
  for (let more = some(ids.length); more > 0; more--) add(one(ids), one(ids), some(2) === 0);
  if (isSmall) for (const back of [false, true, false].slice(some(2))) add(back ? ids[1]! : ids[0]!, back ? ids[0]! : ids[1]!);
  if (isEmpty) add(ids[0]!, "frame");
  return { ...picture(boxes, arrows), frame: { id: "frame", title: "A made-up system" } };
}
