import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { arrow, box, picture, pictures } from "../../tests/a-picture.ts";
import { wrongIn } from "./look-again.ts";
import { draw, type Picture } from "./index.ts";

const onAPhone = (p: Picture) => draw({ ...p, narrow: true });
const fromTheTop = (p: Picture) => [...onAPhone(p).boxes].sort((a, b) => a.y - b.y).map((b) => b.id);
const boxOf = (p: Picture, id: string) => onAPhone(p).boxes.find((b) => b.id === id)!;
const lineOf = (p: Picture, id: string) => onAPhone(p).arrows.find((a) => a.id === id)!.lines[0]!;

describe("in a window as narrow as a phone's [system-map: arrows/where-does-it-all-stand]", () => {
  const inARow = [box("a", [0, 0]), box("b", [45, 0]), box("c", [90, 0])];
  const oneByOne = [arrow("x", "a", "b"), arrow("y", "b", "c", "Can they have this room?", "what was free a moment ago")];

  test("the boxes stand under each other, and all of them are as wide as the picture", () => {
    const p = picture(inARow, oneByOne);
    const { width, boxes: [a, b, c] } = onAPhone(p);
    expect(width).toBe(452);
    expect([a!.w, b!.w, c!.w, b!.x, c!.x]).toEqual([384, 384, 384, a!.x, a!.x]);
    expect([a!.y + a!.h < b!.y, b!.y + b!.h < c!.y]).toEqual([true, true]);
    expect(wrongIn(onAPhone(p))).toEqual([]);
  });

  test("an arrow goes straight up or down, and has its words on its right", () => {
    const p = picture(inARow, [...oneByOne, arrow("z", "c", "b", "Something is missing")]);
    const [a, b, c] = ["a", "b", "c"].map((id) => boxOf(p, id));
    expect([lineOf(p, "x").from[1], lineOf(p, "x").to[1]]).toEqual([a!.y + a!.h, b!.y]);
    expect([lineOf(p, "z").from[1], lineOf(p, "z").to[1]]).toEqual([c!.y, b!.y + b!.h]); // up
    for (const { lines, title, note, mark } of onAPhone(p).arrows) {
      expect(lines[0]!.from[0]).toBe(lines[0]!.to[0]);
      expect(title.x).toBe(lines[0]!.from[0] + 16);
      if (note) expect([note.x, note.y > title.y]).toEqual([title.x, true]);
      expect(mark[0]).toBe(lines[0]!.from[0]);
    }
    expect(wrongIn(onAPhone(p))).toEqual([]);
  });

  test("a sign stands on the left of its line, near the head, and strokes stand behind it. There is room for both, also beside the words of another arrow", () => {
    const [plus, late] = [{ sign: "+" }, { sign: "−", isLate: true }];
    const p = picture(inARow, [arrow("x", "a", "b", "More", "", 0, plus), arrow("y", "b", "a", "Less", "only on weekdays, and never in the evening", 1, late), arrow("z", "b", "c", "Now", "", 2, { isLate: true }), arrow("past", "c", "a", "Once more", "", 3, late)]);
    const d = onAPhone(p);
    for (const { id, lines: [line], signs, strokes } of d.arrows) {
      const down = Math.sign(line!.to[1] - line!.from[1]);
      expect([id, signs]).toEqual([id, id === "z" ? [] : [[line!.to[0] - 10, line!.to[1] - down * 18]]]);
      expect([id, strokes.length, strokes.every(({ from, to }) => from[1] === to[1] && Math.abs(from[0] - to[0]) === 14)]).toEqual([id, id === "x" ? 0 : 2, true]);
    }
    expect(wrongIn(d)).toEqual([]);
    expect(d.width).toBe(onAPhone({ ...p, arrows: p.arrows.map((a) => ({ ...a, sign: "", isLate: false })) }).width);
  });

  test("a sign keeps off the name of the open part and its mark, whether its arrow comes in from outside, begins at the frame, or ends there", () => {
    for (const [from, to] of [["customer", "a"], ["system", "a"], ["a", "system"]] as const)
      for (let long = 1; long < 24; long++) {
        const p = picture([box("a", null), box("customer", null, { inside: false })], [arrow("x", from, to, "One more, and this one has very many words beside its line", "", null, { sign: "+" })]);
        expect([from, to, long, wrongIn(onAPhone({ ...p, frame: { id: "system", title: "n".repeat(long) } }))]).toEqual([from, to, long, []]);
      }
  });

  test("a box that an arrow goes past makes room for it", () => {
    const p = picture(inARow, [...oneByOne, arrow("past", "a", "c", "The parcel is on its way")]);
    const [b, x] = [boxOf(p, "b"), lineOf(p, "past").from[0]];
    expect(b.w).toBeLessThan(384);
    expect(x < b.x || x > b.x + b.w).toBe(true);
    expect([boxOf(p, "a").w, boxOf(p, "c").w]).toEqual([384, 384]);
    expect(wrongIn(onAPhone(p))).toEqual([]);
  });

  test("what stands outside is above or below everything that is inside, and an arrow to the open part itself ends at its frame", () => {
    const p = picture([...inARow, box("customer", null, { inside: false }), box("courier", null, { inside: false })], [...oneByOne, arrow("in", "customer", "a"), arrow("out", "c", "courier"), arrow("frame", "customer", "system", "How many are left?")]);
    expect(fromTheTop(p)).toEqual(["customer", "a", "b", "c", "courier"]);
    const { frame, boxes } = onAPhone(p);
    for (const b of boxes) expect([b.id, b.y > frame.y && b.y + b.h < frame.y + frame.h]).toEqual([b.id, b.inside]);
    expect(lineOf(p, "frame").to[1]).toBe(frame.y);
    expect(wrongIn(onAPhone(p))).toEqual([]);
  });

  test("the arrows are short, and otherwise the boxes stand as somebody has placed them: from the top down, and from left to right", () => {
    expect(fromTheTop(picture([box("a", [90, 0]), box("b", [0, 0]), box("c", [0, 40]), box("d", [45, 0])]))).toEqual(["b", "d", "a", "c"]);
    expect(fromTheTop(picture([box("a", [90, 0]), box("b", [0, 0]), box("c", [0, 40]), box("d", [45, 0])], [arrow("x", "b", "a"), arrow("y", "a", "c"), arrow("z", "c", "d")]))).toEqual(["b", "a", "c", "d"]);
  });

  test("a box has its note in it, above what it holds", () => {
    const p = picture([box("a", [0, 0], { note: "has the last word", holds: ["Desk", "Calendar"] }), box("b", [45, 0], { note: "one at a time", duty: "" })], [arrow("x", "a", "b")]);
    const [a, b] = [boxOf(p, "a"), boxOf(p, "b")];
    expect([a.note!.y > a.duty!.y, a.note!.y < a.holds!.y, a.holds!.y + a.holds!.h <= a.y + a.h]).toEqual([true, true, true]);
    expect([b.note!.y > b.title.y, b.note!.y < b.y + b.h]).toEqual([true, true]);
    expect(wrongIn(onAPhone(p))).toEqual([]);
  });

  test("with all names a box gets as high as they need, and the ones under it stand further down", () => {
    const holds = ["Resource management", "Automation & mechanization", "Composability", "Preservation", "Durability"];
    const [few, all] = [false, true].map((names) => draw({ ...picture([box("a", null, { holds, note: "nobody has decided this" }), box("b", null)], [arrow("x", "a", "b")]), narrow: true, names }));
    const [a, b] = all!.boxes;
    expect([few!.boxes[0]!.holds!.names, a!.holds!.names].map((names) => names.map((n) => n.lines.join()))).toEqual([["5 parts"], holds]);
    const higher = a!.h - few!.boxes[0]!.h;
    expect([higher > 40, b!.y - few!.boxes[1]!.y]).toEqual([true, higher]);
    expect(wrongIn(all!)).toEqual([]);
  });

  test("with many arrows it gets a little wider, and with too many it is the picture of a wide window", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    /** From every box to the next two, and so many arrows more that are longer. */
    const map = (longer: number) => {
      const pairs = [1, 2].flatMap((far) => ids.slice(far).map((to, i) => [ids[i]!, to])).concat([["a", "d"], ["b", "e"], ["c", "f"]].slice(0, longer));
      return picture(ids.map((id, i) => box(id, [(i % 3) * 45, Math.floor(i / 3) * 30])), pairs.map(([from, to]) => arrow(`${from}-${to}`, from!, to!, "Can they have this room?")));
    };
    expect([0, 2].map((longer) => onAPhone(map(longer)).width)).toEqual([452, 500]);
    expect(wrongIn(onAPhone(map(2)))).toEqual([]);
    expect(onAPhone(map(3))).toEqual(draw(map(3)));
  });

  test("whatever somebody puts on a map, nothing stands on anything, and the picture is the same twice", async () => {
    let onOne = 0;
    await fc.assert(
      fc.property(pictures, (p) => {
        const d = onAPhone(p);
        expect(onAPhone({ ...p, boxes: [...p.boxes].reverse(), arrows: [...p.arrows].reverse() })).toEqual(d);
        if (JSON.stringify(d) === JSON.stringify(draw(p))) return;
        onOne++;
        expect(wrongIn(d)).toEqual([]);
        expect(d.width).toBeLessThanOrEqual(608);
        const here = [p.frame.id, ...p.boxes.map((b) => b.id)];
        expect(d.boxes.map((b) => b.id).sort()).toEqual(p.boxes.map((b) => b.id));
        expect(d.arrows.map((a) => a.id).sort()).toEqual(p.arrows.filter((a) => here.includes(a.to) && a.from.some((f) => f !== a.to && here.includes(f))).map((a) => a.id));
        for (const a of d.arrows) expect(a.steps.length).toBeGreaterThan(0);
      }),
      { numRuns: Number(process.env.RUNS ?? 200) },
    );
    expect(onOne).toBeGreaterThan(20); // most of them have room there
  });
});
