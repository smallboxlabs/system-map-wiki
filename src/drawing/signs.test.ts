import { describe, expect, test } from "vitest";
import { arrow, box, madeUp, picture, withSigns } from "../../tests/a-picture.ts";
import { draw, type Drawn, onTheFrame, type Picture, wrongIn } from "./index.ts";

const wrongAt = (d: Drawn) => [...onTheFrame(d), ...wrongIn(d)];
const wrong = (p: Picture) => wrongAt(draw(p));
const its = (d: Drawn, id: string) => d.arrows.find((a) => a.id === id)!;
const [PLUS, MINUS, LATE] = [{ sign: "+" }, { sign: "−" }, { isLate: true }];
const [a, b, c] = [box("a", [0, 0]), box("b", [48, 0]), box("c", [0, 28])];

describe("what an arrow can have besides its words [system-map: arrows/where-does-it-all-stand]", () => {
  test("a sign stands beside its line and near the head: below a line to the side, and on the left of one that goes up or down", () => {
    const d = draw(picture([a, b, c], [arrow("side", "a", "b", "More", "", null, PLUS), arrow("up", "c", "a", "Less", "", null, MINUS), arrow("none", "b", "c")]));
    const ends = (id: string) => its(d, id).lines[0]!.to;
    expect(its(d, "side").signs).toEqual([[ends("side")[0] - 18, ends("side")[1] + 10]]);
    expect(its(d, "up").signs).toEqual([[ends("up")[0] - 10, ends("up")[1] + 18]]);
    expect([its(d, "none").signs, its(d, "none").strokes]).toEqual([[], []]);
    expect(wrongIn(d)).toEqual([]);
  });

  test("two strokes go across the line of one that is late, between its middle and its head, and behind its sign", () => {
    for (const more of [LATE, { ...LATE, ...PLUS }]) {
      const d = draw(picture([a, b], [arrow("x", "a", "b", "More", "", null, more)]));
      const { lines: [line], strokes, signs } = its(d, "x");
      const middle = (line!.from[0] + line!.to[0]) / 2;
      expect(strokes).toHaveLength(2);
      for (const { from, to } of strokes) expect([from[0], from[1] - line!.from[1], to[1] - line!.to[1]]).toEqual([to[0], 7, -7]);
      expect(strokes[1]!.from[0] - strokes[0]!.from[0]).toBe(5);
      expect([strokes[0]!.from[0] > middle, strokes[1]!.from[0] < (signs[0]?.[0] ?? line!.to[0]) - 6]).toEqual([true, true]);
      expect(wrongIn(d)).toEqual([]);
    }
  });

  test("an arrow that begins at two boxes has both on each of its lines", () => {
    const { lines, signs, strokes } = its(draw(picture([a, b, box("d", [24, 28])], [arrow("x", ["a", "b"], "d", "More", "", null, { ...PLUS, ...LATE })])), "x");
    expect([lines.length, signs.length, strokes.length]).toEqual([2, 2, 4]);
  });

  test("on a short line there is room for all of it: a number, a mark, strokes and a sign", () => {
    for (const more of [PLUS, LATE, { ...PLUS, ...LATE }])
      for (const row of [15, 16, 17, 18, 20]) { // from 80 to 130 pixels between the two boxes
        const p = picture([a, box("b", [0, row])], [arrow("down", "a", "b", "More", "", 0, more), arrow("up", "b", "a", "Less", "", 1, more)]);
        expect([row, more, wrong(p)]).toEqual([row, more, []]);
      }
  });

  test("the words and the mark keep off them", () => {
    const p = picture([a, b, box("d", [48, 28])], [arrow("x", "a", "b", "How many of them are there?", "only on weekdays", 0, { ...MINUS, ...LATE }), arrow("y", "b", "d", "Here they are", "by phone", 1, { ...PLUS, ...LATE })]);
    expect(wrong(p)).toEqual([]);
  });

  test("a sign keeps off the name of the open part, when its arrow comes in from above", () => {
    const p = picture([a, box("d", [0, -30], { inside: false })], [arrow("x", "d", "a", "More", "", null, PLUS)]);
    expect(wrong({ ...p, frame: { id: "system", title: "All that we do here" } }).filter((w) => w.startsWith("the sign"))).toEqual([]);
  });

  test("where it is tight, they find room too: beside the mark of a box, and between two boxes with many arrows", () => {
    for (const [n, isSmall] of [[182, false], [112, true], [152, true], [202, true]] as const) expect([n, wrong(withSigns(madeUp(n, { isSmall })))]).toEqual([n, []]);
  });

  test("whoever looks again at a picture notices a sign, a stroke or a square that stands on something", () => {
    const d = draw(picture([a, b], [arrow("x", "a", "b", "More", "", null, { ...PLUS, ...LATE })]));
    const { x, y } = d.boxes.find((o) => o.id === "b")!;
    const on: [number, number] = [x + 30, y + 20];
    const withIts = (more: Partial<Drawn["arrows"][number]>) => wrongIn({ ...d, arrows: d.arrows.map((o) => ({ ...o, ...more })) });
    expect(withIts({ signs: [on] })).toContain("the sign of x stands on b");
    expect(withIts({ strokes: [{ from: on, to: [on[0], on[1] + 14] }] })).toContain("a stroke of x stands on b");
    expect(wrongIn({ ...d, junctions: [{ id: "b", at: on, line: { from: on, to: [x, y + 20] }, arrows: ["x", "y"] }] })).toContain("the square of x and y stands on b");
  });

  test("they hardly ever stand on something, whatever asks whom", () => {
    const [some, small] = [false, true].map((isSmall) => Array.from({ length: 40 }, (_, i) => draw(withSigns(madeUp(i, { isSmall }))))) as [Drawn[], Drawn[]];
    expect(some.flatMap((d) => d.arrows.flatMap((x) => x.signs)).length).toBeGreaterThan(150);
    expect(some.flatMap(wrongAt).length).toBeLessThan(2);
    expect(small.flatMap(wrongAt).length).toBeLessThan(6); // there many arrows go between the same two
  });
});
