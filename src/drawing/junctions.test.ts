import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { arrow, box, madeUp, picture, pictures, withSigns } from "../../tests/a-picture.ts";
import { boxesOnEachOther, draw, drawBoth, type Drawn, onTheFrame, type Picture, wrongIn } from "./index.ts";

const met = (p: Picture) => draw({ ...p, junctions: true });
const wrong = (d: Drawn) => [...onTheFrame(d), ...wrongIn(d)];
const its = (d: Drawn, id: string) => d.arrows.find((a) => a.id === id)!;
const boxOf = (d: Drawn, id: string) => d.boxes.find((b) => b.id === id)!;

/** How many heads end at each side of a box, where one or more do. */
function headsAt(d: Drawn): Record<string, number> {
  const all: Record<string, number> = {};
  for (const { to } of [...d.arrows.flatMap((x) => x.lines.filter((l) => !l.isOpen)), ...d.junctions.map((j) => j.line)])
    for (const { id, x, y, w, h } of [...d.boxes, d.frame]) {
      const [isAcross, isDown] = [to[0] >= x && to[0] <= x + w, to[1] >= y && to[1] <= y + h];
      const side = isAcross && to[1] === y ? "top" : isAcross && to[1] === y + h ? "bottom" : isDown && to[0] === x ? "left" : isDown && to[0] === x + w ? "right" : "";
      if (side) all[`${id}, ${side}`] = (all[`${id}, ${side}`] ?? 0) + 1;
    }
  return all;
}
/** How near to each other two lines begin that end at the same square. Nearer than this, they look like one. */
const nearest = (d: Drawn) => Math.min(...d.junctions.flatMap(({ at }) => {
  const starts = d.arrows.flatMap((x) => x.lines.filter((l) => l.isOpen && String(l.to) === String(at)).map((l) => l.from));
  return starts.flatMap((a, i) => starts.slice(i + 1).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])));
}));

/** Two boxes above a third one, and each asks it something. */
const [a, b, c] = [box("a", [0, 0]), box("b", [60, 0]), box("c", [30, 36])];
const two = picture([a, b, c], [arrow("x", "a", "c", "More"), arrow("y", "b", "c", "Less")]);

describe("where arrows meet [system-map: arrows/where-does-it-all-stand]", () => {
  test("those that arrive at the same side of a box end at a small square in front of it, and go on from there as one", () => {
    const d = met(two);
    const { at, line, arrows } = d.junctions[0]!;
    const { x, y, w } = boxOf(d, "c");
    expect([d.junctions.length, arrows]).toEqual([1, ["x", "y"]]);
    expect([at[0] > x + 20 && at[0] < x + w - 20, y - at[1] >= 27 && y - at[1] <= 64]).toEqual([true, true]);
    expect(line).toEqual({ from: at, to: [at[0], y] });
    for (const id of ["x", "y"]) expect(its(d, id).lines).toEqual([{ from: expect.anything(), to: at, isOpen: true }]);
    expect(wrong(d)).toEqual([]);
  });

  test("no box moves for that, and without the wish every arrow goes to its box alone", () => {
    for (const p of [two, madeUp(3), madeUp(44), withSigns(madeUp(56))]) {
      const [alone, together] = [draw(p), met(p)];
      const places = ({ boxes }: Drawn) => boxes.map(({ id, x, y, w, h }) => [id, x - boxes[0]!.x, y - boxes[0]!.y, w, h]);
      expect(together.junctions.length).toBeGreaterThan(0);
      expect(places(together)).toEqual(places(alone));
      expect([alone.junctions, alone.arrows.flatMap((x) => x.lines).some((l) => l.isOpen)]).toEqual([[], false]);
    }
  });

  test("whatever arrives at that side meets there, whatever it says, and also when two come from the same box. What leaves the box doesn't", () => {
    const how = (arrows: Picture["arrows"]) => met(picture([a, b, c], arrows)).junctions.map((j) => j.arrows);
    const [x, y] = [arrow("x", "a", "c"), arrow("y", "b", "c")];
    expect(how([x, y])).toEqual([["x", "y"]]);
    expect(how([x, { ...y, sign: "−", isLate: true }])).toEqual([["x", "y"]]);
    expect(how([x, arrow("z", "a", "c")])).toEqual([["x", "z"]]);
    expect(how([x, y, arrow("z", "a", "c")])).toEqual([["x", "y", "z"]]);
    expect(how([x, arrow("y", "c", "b")])).toEqual([]);
    expect(how([arrow("z", ["a", "b"], "c")])).toEqual([["z"]]); // one arrow that begins at two boxes
  });

  test("a box that everybody asks something has one head at each of its sides, also when one of them asks three things", () => {
    const [shop, bank, office, us, guest] = [box("shop", [0, 0]), box("bank", [45, 0]), box("office", [45, 28]), box("us", [90, 28]), box("guest", [0, 56])];
    const d = met(picture([shop, bank, office, us, guest], [
      arrow("1", ["shop", "guest"], "office", "Keep this", "after a yes"), arrow("2", ["guest", "shop"], "office", "What stands at this address?"), arrow("3", "guest", "office", "The page, please"),
      arrow("4", "bank", "office", "Does it still work?"), arrow("5", "us", "office", "Do this from now on"), arrow("6", "us", "office", "Take this away"),
      arrow("7", "shop", "bank", "This one, please"), arrow("8", "shop", "bank", "And that one"), arrow("9", "us", "bank", "Here is a new one"), arrow("10", "us", "bank", "And what it needs"),
    ]));
    expect(headsAt(d)).toEqual({ "office, top": 1, "office, bottom": 1, "office, right": 1, "bank, left": 1, "bank, bottom": 1 });
    expect(nearest(d)).toBeGreaterThan(23); // none of them lies on another one, and there is room for the number of each
    expect(wrong(d)).toEqual([]);
  });

  test("one whose way goes behind a box stays alone, and the others meet beside it", () => {
    const behind = picture([box("a", [0, 14]), box("b", [60, 14]), box("o", [30, 30]), box("d", [30, 0]), box("c", [30, 54])], [arrow("x", "a", "c", "More"), arrow("z", "d", "c", "Here it is"), arrow("y", "b", "c", "Less")]);
    const d = met(behind);
    expect(d.junctions.map((j) => j.arrows)).toEqual([["x", "y"]]);
    expect(its(d, "z").lines).toEqual(its(draw(behind), "z").lines);
    expect(Math.abs(d.junctions[0]!.line.to[0] - its(d, "z").lines[0]!.to[0])).toBeGreaterThan(23); // two heads beside each other, each with room for a number
  });

  test("two from the same box don't change their places: the one that is on the left without a square is on the left with one", () => {
    const order = (d: Drawn) => {
      const [from, to] = ["a", "c"].map((id) => boxOf(d, id)).map(({ x, y, w, h }) => [x + w / 2, y + h / 2] as const) as [readonly [number, number], readonly [number, number]];
      const aside = (id: string) => its(d, id).lines.map(({ from: [x, y] }) => (to[0] - from[0]) * (y - from[1]) - (to[1] - from[1]) * (x - from[0]))[0]!;
      return ["x", "z"].sort((v, w) => aside(v) - aside(w));
    };
    for (const at of [[0, 30], [30, 30], [40, 0], [30, -30], [0, -30], [-30, -30], [-40, 0], [-30, 30]] as const) {
      const p = picture([a, box("c", [...at])], [arrow("x", "a", "c", "More"), arrow("z", "a", "c", "Less")]);
      expect([at, met(p).junctions.length, order(met(p))]).toEqual([at, 1, order(draw(p))]);
    }
  });

  test("where there is room, they always meet: whoever comes from wherever, with as many arrows as they like, and whatever these say", async () => {
    const title = fc.constantFrom("More", "Is it free?", "Here it is", "Done", "Please bring this");
    const one = fc.record({ title, sign: fc.constantFrom("", "+", "−"), isLate: fc.boolean() });
    const all = fc.record({ side: fc.constantFrom("top", "bottom", "left", "right"), asks: fc.array(fc.array(one, { minLength: 1, maxLength: 2 }), { minLength: 1, maxLength: 3 }), slant: fc.integer({ min: -6, max: 6 }) }).filter(({ asks }) => asks.flat().length > 1);
    await fc.assert(
      fc.property(all, ({ side, asks, slant }) => {
        // they stand in a row, far enough from the box that they ask, and from each other
        const at = (i: number): [number, number] => {
          const along = (i - (asks.length - 1) / 2) * (side === "top" || side === "bottom" ? 34 : 20) + slant;
          return side === "top" ? [along, -34] : side === "bottom" ? [along, 34] : side === "left" ? [-80, along] : [80, along];
        };
        const d = met(picture([box("asked", [0, 0]), ...asks.map((_, i) => box(`b${i}`, at(i)))], asks.flatMap((its, i) => its.map(({ title, ...more }, n) => arrow(`${i} ${n}`, `b${i}`, "asked", title, "", null, more)))));
        expect([Object.entries(headsAt(d)).filter(([, heads]) => heads > 1), nearest(d) > 23]).toEqual([[], true]);
      }),
      { numRuns: Number(process.env.RUNS ?? 150) },
    );
  });

  test("those that end at the frame meet outside of it. One that begins at the frame, or in it, stays alone", () => {
    const [m, n] = [box("m", [0, -40], { inside: false }), box("n", [60, -40], { inside: false })];
    const d = met(picture([a, b, c, m, n], [arrow("x", "m", "system"), arrow("y", "n", "system")]));
    expect(d.junctions.map((j) => [j.arrows, j.line.to[1]])).toEqual([[["x", "y"], d.frame.y]]);
    expect(met(picture([a, b, c], [arrow("x", "system", "c"), arrow("y", "a", "c"), arrow("z", "a", "system"), arrow("w", "b", "system")])).junctions).toEqual([]);
    expect(met(picture([a, b, c], ["a", "b", "c"].map((id) => arrow(`from ${id}`, id, "system")))).junctions).toEqual([]);
    const sideBySide = picture([a, box("b", [70, 70]), box("c", [24, 24]), box("d", [0, 30])], [arrow("x", "system", "c"), arrow("y", "d", "c")]); // both arrive at the left of it
    expect(met(sideBySide)).toEqual(draw(sideBySide));
  });

  test("many arrows between the same two stay one under the other", () => {
    const beside = picture([a, b], ["x", "y", "z"].map((id, i) => arrow(id, i === 1 ? "b" : "a", i === 1 ? "a" : "b")));
    expect(met(beside)).toEqual(draw(beside));
    const one = (many: number) => picture([a, box("b", [80, 0]), box("c", [-20, 20])], [...Array.from({ length: many }, (_, i) => arrow(`x${i}`, i ? "b" : "a", i ? "a" : "b")), arrow("y", "c", "b")]);
    expect([2, 4].map((many) => met(one(many)).junctions.length)).toEqual([1, 0]); // and no other one meets them there
  });

  test("where it is tight, nothing stands on anything: two numbers at the same box, a line along its edge, and what stands beside a square", () => {
    for (const [n, isSmall] of [[34, false], [82, false], [37, true], [106, true]] as const) expect([n, wrong(met(withSigns(madeUp(n, { isSmall }))))]).toEqual([n, []]);
    const [more, less] = [{ sign: "+" }, { sign: "−" }];
    const d = met(picture([box("a", [0, 20]), box("b", [70, 12]), box("c", [30, 40]), box("e", [28, 25])], [arrow("x", "a", "c", "More", "", null, more), arrow("y", "b", "c", "Less", "", null, less), arrow("z", "e", "c", "Here it is", "", null, more)])); // and "e" is so near that it stays alone
    expect([d.junctions.length, wrong(d)]).toEqual([1, []]);
    expect(met(withSigns(madeUp(4059, { isSmall: true }))).junctions).toHaveLength(1); // the words go out of the way of the square
    for (const n of [13, 37, 87, 90]) expect([n, met(madeUp(n, { isSmall: true })).junctions.length]).toEqual([n, 1]); // an arrow keeps off the place where another one ends at its box, so there is room for its number
    expect(met(withSigns(madeUp(32, { isSmall: true }))).junctions).toEqual([]); // one of them would be so short that its number stood on its mark
  });

  test("nobody takes a square for a part of another arrow: it keeps off every line that doesn't end there, and its head off the others", () => {
    const far = ([x, y]: readonly [number, number], { from, to }: { from: readonly [number, number]; to: readonly [number, number] }) => {
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const part = Math.min(1, Math.max(0, ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(x - from[0] - part * dx, y - from[1] - part * dy);
    };
    for (const n of [34, 117, 201, 261, 262, 297]) {
      const d = met(withSigns(madeUp(n)));
      const all = [...d.arrows.flatMap((x) => x.lines), ...d.junctions.map((j) => j.line)];
      expect([n, d.junctions.length > 0, d.junctions.every(({ at }) => all.every((line) => [line.from, line.to].some((end) => String(end) === String(at)) || far(at, line) > 9))]).toEqual([n, true, true]);
    }
    for (const [n, isSmall] of [[103, false], [118, false], [126, true]] as const) {
      const d = met(withSigns(madeUp(n, { isSmall })));
      const ends = d.arrows.flatMap((x) => x.lines.filter((l) => !l.isOpen).flatMap((l) => [l.from, l.to]));
      expect([n, d.junctions.length > 0, d.junctions.every(({ line: { to } }) => ends.every((end) => Math.hypot(end[0] - to[0], end[1] - to[1]) > 23))]).toEqual([n, true, true]);
    }
  });

  test("where there is no room for everything, a square still stands on nothing: not on a mark, and not on the name of the open part", () => {
    for (const n of [375, 451, 484]) expect([n, wrong(met(withSigns(madeUp(n, { isSmall: true })))).filter((w) => w.startsWith("the square"))]).toEqual([n, []]);
    const [m, n] = [box("m", [-20, -30], { inside: false }), box("n", [16, -30], { inside: false })];
    const p = picture([m, n, a, box("b", [40, 0]), box("c", [90, 0]), box("d", [64, 40])], [arrow("x", "m", "a"), arrow("y", "n", "a"), arrow("z", "b", "d"), arrow("w", "c", "d")]);
    expect(met({ ...p, frame: { id: "system", title: "All that we do here" } }).junctions.map((j) => j.arrows)).toEqual([["w", "z"]]);
  });

  test("when a line would go through a box on its way to the square, they stay as they were", () => {
    const inARow = picture([a, box("o", [24, 0]), box("b", [60, 0]), box("c", [0, 14])], [arrow("x", "a", "b"), arrow("y", "c", "b")]);
    expect(met(inARow)).toEqual(draw(inARow));
    expect(met({ ...inARow, boxes: inARow.boxes.filter((o) => o.id !== "o") }).junctions).toHaveLength(1);
  });

  test("when a square has no room, they stay as they were", () => {
    const near = picture([a, box("b", [19, 0]), box("c", [10, 9])], [arrow("x", "a", "c"), arrow("y", "b", "c")]); // twenty pixels between them
    expect(met(near)).toEqual(draw(near));
  });

  test("each of them keeps its words, its mark, its number, its sign and its strokes", () => {
    const more = [{ sign: "+", isLate: true }, { sign: "−" }];
    const d = met({ ...two, arrows: two.arrows.map((x, i) => ({ ...x, ...more[i] })) });
    expect(d.junctions).toHaveLength(1);
    expect(d.arrows.map((x) => [x.title.lines, x.signs.length, x.strokes.length, x.steps.length > 0])).toEqual([[["More"], 1, 2, true], [["Less"], 1, 0, true]]);
    expect(wrong(d)).toEqual([]);
  });

  test("in a window as narrow as a phone's they never meet", () => {
    expect(draw({ ...two, narrow: true, junctions: true })).toEqual(draw({ ...two, narrow: true }));
  });

  test("nothing ever stands on something because of them: then the arrows of that square stay as they are, and the others meet", () => {
    const look = (p: Picture) => {
      const d = met(p);
      return { meet: d.junctions.length, isWorse: wrong(d).length > wrong(draw(p)).length };
    };
    const all = Array.from({ length: 50 }, (_, i) => look(i % 2 ? madeUp(i) : withSigns(madeUp(i))));
    expect(all.reduce((sum, { meet }) => sum + meet, 0)).toBeGreaterThan(20);
    expect(all.flatMap(({ isWorse }, i) => (isWorse ? [i] : []))).toEqual([]);
    const crowded = [98, 118, 143, 538].map((n) => look(madeUp(n))); // in each of these one square stood in the way of some words
    expect(crowded.map(({ isWorse }) => isWorse)).toEqual([false, false, false, false]);
    expect(crowded.map(({ meet }) => meet)).toEqual([3, 3, 2, 1]);
  });

  test("in a very large picture they stay as they are, because nobody finds their way there, and it would take too long", () => {
    const boxes = (many: number) => picture([a, b, c, ...Array.from({ length: many - 3 }, (_, i) => box(`b${i}`, [120 + (i % 10) * 40, Math.floor(i / 10) * 20]))], two.arrows);
    expect([80, 81].map((many) => met(boxes(many)).junctions.length)).toEqual([1, 0]);
    expect(met(boxes(81))).toEqual(draw(boxes(81)));
    const pairs = Array.from({ length: 20 }, (_, i) => ["d", "e"].map((to, j) => box(`${to}${i}`, [120 + j * 40, i * 30]))).flat();
    const lines = (many: number) => picture([a, b, c, ...pairs], [...two.arrows, ...Array.from({ length: many - 2 }, (_, i) => arrow(`z${i}`, `d${i % 20}`, `e${i % 20}`))]);
    expect([80, 81].map((many) => met(lines(many)).junctions.length)).toEqual([1, 0]);
  });

  test("whatever somebody puts on a map, every arrow is there, and ends at its box or at a square", async () => {
    await fc.assert(
      fc.property(pictures, (p) => {
        const [alone, d] = [draw(p), met(p)];
        expect(boxesOnEachOther(d)).toEqual([]);
        expect(wrong(d).length).toBeLessThanOrEqual(wrong(alone).length);
        expect(JSON.stringify(d)).not.toMatch(/null,null|NaN/);
        expect(d.arrows.map((x) => [x.id, x.lines.length, x.signs.length, x.strokes.length])).toEqual(alone.arrows.map((x) => [x.id, x.lines.length, x.signs.length, x.strokes.length]));
        const open = d.arrows.flatMap((x) => x.lines.filter((l) => l.isOpen).map((l) => [x.id, String(l.to)]));
        expect(open.every(([id, to]) => d.junctions.some((j) => String(j.at) === to && j.arrows.includes(id!)))).toBe(true);
        for (const j of d.junctions) {
          const there = open.filter(([, to]) => to === String(j.at)).map(([id]) => id);
          expect([there.length > 1, [...j.arrows].sort()]).toEqual([true, [...new Set(there)].sort()]);
        }
        expect(met({ ...p, boxes: [...p.boxes].reverse(), arrows: [...p.arrows].reverse() })).toEqual(d);
      }),
      { numRuns: Number(process.env.RUNS ?? 60) },
    );
  });
});

test("the two pictures of a level are the same, whether they are drawn together or one by one", () => {
  const many = Array.from({ length: 20 }, (_, i) => `b${i}`); // too many for a phone
  const large = picture(many.map((id, i) => box(id, [(i % 5) * 48, Math.floor(i / 5) * 28])), many.slice(1).map((id, i) => arrow(`x${i}`, many[i]!, id)));
  for (const p of [two, madeUp(1), withSigns(madeUp(2)), large]) expect(drawBoth(p)).toEqual({ wide: draw(p), narrow: draw({ ...p, narrow: true }) });
  const { wide, narrow } = drawBoth(large);
  expect(narrow === wide).toBe(true); // so it is sent only once
  expect(drawBoth(madeUp(1)).narrow).not.toEqual(draw(madeUp(1)));
});
