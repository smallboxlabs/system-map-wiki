import { describe, expect, test } from "vitest";
import { arrow, box, madeUp, picture, withSigns } from "../../tests/a-picture.ts";
import { draw, type Drawn, onTheFrame, type Picture, wrongIn } from "./index.ts";

const wrong = (p: Picture) => [...onTheFrame(draw(p)), ...wrongIn(draw(p))];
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

  test("they hardly ever stand on something, whatever asks whom", () => {
    const some = Array.from({ length: 60 }, (_, i) => withSigns(madeUp(i)));
    const small = Array.from({ length: 60 }, (_, i) => withSigns(madeUp(i, { isSmall: true })));
    expect(some.flatMap((p) => draw(p).arrows.flatMap((x) => x.signs)).length).toBeGreaterThan(200);
    expect(some.flatMap(wrong).length).toBeLessThan(4);
    expect(small.flatMap(wrong).length).toBeLessThan(10);
  });
});
