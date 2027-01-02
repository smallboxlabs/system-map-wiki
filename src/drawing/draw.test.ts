import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { arrow, box, madeUp, picture, pictures, withSigns } from "../../tests/a-picture.ts";
import { boxesOnEachOther, wordsOutside, wrongIn } from "./look-again.ts";
import { broken, draw, type Drawn, hidesNames, LOOKS, onTheFrame, type Picture, placesIn, widthOf, withSentences } from "./index.ts";
import type { Rect, Spot } from "./shapes.ts";

const boxOf = (p: Picture, id: string) => draw(p).boxes.find((b) => b.id === id)!;

describe("words", () => {
  test("are as wide as their letters", () => {
    expect(widthOf("ii", "say")).toBeLessThan(widthOf("MM", "say") / 2);
    expect(widthOf("ready", "note")).toBeLessThan(widthOf("ready", "say"));
    expect(widthOf("é", "say")).toBe(widthOf("e", "say"));
    expect(widthOf("記事", "duty")).toBe(38); // a letter we don't have is as wide as it is high
    expect(widthOf("", "duty")).toBe(0);
  });
  test("are broken between two of them, and only one that is too long for a line is cut", () => {
    const most = { letters: 26, width: 238, lines: 3 };
    expect(broken("one map that people and Claude both read", "duty", most)).toEqual(["one map that people and", "Claude both read"]);
    expect(broken("a".repeat(60), "duty", most)).toEqual(["a".repeat(26), "a".repeat(26), "a".repeat(8)]);
    expect(broken("  ", "duty", most)).toEqual([]);
  });
  test("without an end are cut at once, too, and nobody waits for them", () => {
    const began = performance.now();
    expect(broken("a".repeat(400_000), "name", { letters: 16, width: 200, lines: 2 })).toEqual(["a".repeat(16), `${"a".repeat(14)} …`]);
    expect(broken("a ".repeat(200_000), "name", { letters: 16, width: 200, lines: 1 })).toHaveLength(1);
    expect(performance.now() - began).toBeLessThan(1000);
  });
  test("say with three dots that there is more", () => {
    expect(broken("one two three four five six", "duty", { letters: 9, width: 238, lines: 2 })).toEqual(["one two", "three …"]);
  });
});

describe("a box", () => {
  test("is as big as its words: 170 to 270 wide, and 70 to 110 high", () => {
    const { w, h } = boxOf(picture([box("a", [0, 0], { duty: "x" })]), "a");
    expect([w, h]).toEqual([170, 70]);
    const large = boxOf(picture([box("a", [0, 0], { title: "W".repeat(90), duty: "W".repeat(90) })]), "a");
    expect([large.w, large.h]).toEqual([270, 110]);
    expect(large.title.lines).toHaveLength(2);
    expect(large.duty!.lines).toHaveLength(2);
  });
  test("has under its name what it answers for, and nothing when nobody has said it", () => {
    const a = boxOf(picture([box("a", [0, 0])]), "a");
    expect(a.duty!.lines).toEqual(["making articles"]);
    expect(a.title.y).toBeLessThan(a.duty!.y);
    expect(boxOf(picture([box("a", [0, 0], { duty: "" })]), "a").duty).toBeNull();
  });
  test("that holds others shows their names in small boxes, and a door", () => {
    const names = (holds: string[]) => boxOf(picture([box("a", [0, 0], { holds })]), "a").holds!.names.map((n) => n.lines.join());
    const [plain, holding] = [boxOf(picture([box("a", [0, 0])]), "a"), boxOf(picture([box("a", [0, 0], { holds: ["Desk", "Calendar"] })]), "a")];
    expect(plain.holds).toBeNull();
    expect(holding.h - plain.h).toBe(40);
    expect(holding.holds!.door.lines).toEqual(["look inside"]);
    expect(holding.holds!.boxes).toHaveLength(2);
    expect(names(["Desk", "Calendar"])).toEqual(["Desk", "Calendar"]);
    // all of them, or how many there are
    expect(names(["Due", "Fetch", "Parse", "Regroup", "Canonicalise", "Check", "Sign off"])).toEqual(["7 parts"]);
    expect(names(["Hand over", "Pack", "Pick"])).toEqual(["3 parts"]);
    expect(names(["Subscription management", "Desk"])).toEqual(["Subscription …", "Desk"]);
    expect(names(["Subscription management"])).toEqual(["Subscription …"]);
  });
  test("stays exactly where somebody has placed it [system-map: arrows/where-does-it-all-stand]", () => {
    const { boxes } = draw(picture([box("a", [3, 4]), box("b", [50, 4]), box("c", [7, 40])], [arrow("x", "a", "b")]));
    const [a, b, c] = boxes;
    expect([b!.x - a!.x, b!.y - a!.y, c!.x - a!.x, c!.y - a!.y]).toEqual([470, 0, 40, 360]);
  });
  test("that would stand on another one is put beside it: the second one by name [system-map: arrows/where-does-it-all-stand]", () => {
    const d = draw(picture([box("b", [0, 0]), box("a", [2, 2]), box("c", [60, 0])]));
    const at = (id: string) => d.boxes.find((b) => b.id === id)!;
    expect([at("c").x - at("a").x, at("c").y - at("a").y]).toEqual([580, -20]);
    expect(at("b").x).toBeGreaterThan(at("a").x + at("a").w);
    expect(boxesOnEachOther(d)).toEqual([]);
  });
  test("without a place finds one", () => {
    const d = draw(picture([box("a", null), box("b", null), box("c", [0, 0]), box("d", null, { inside: false }), box("e", null, { inside: false })]));
    expect(boxesOnEachOther(d)).toEqual([]);
    const { frame } = d;
    for (const b of d.boxes) expect(b.x >= frame.x && b.x + b.w <= frame.x + frame.w && b.y >= frame.y && b.y + b.h <= frame.y + frame.h).toBe(["a", "b", "c"].includes(b.id));
  });
});

describe("a box that nobody has placed [system-map: arrows/where-does-it-all-stand]", () => {
  const ids = ["a", "b", "c", "d", "e", "f", "g"];
  const nobodyPlaced = (arrows: Picture["arrows"], outside: string[] = []) => picture(ids.map((id) => box(id, null, { inside: !outside.includes(id) })), arrows);
  const where = (p: Picture) => new Map(draw(p).boxes.map((b) => [b.id, b]));
  const wrong = (p: Picture) => [...onTheFrame(draw(p)), ...wrongIn(draw(p))];

  test("stands so that no arrow runs through another one, whoever has arrows with whom", () => {
    const star = nobodyPlaced(ids.slice(1).map((id, i) => arrow(`to-${id}`, "a", id, "Please do this", "", i)));
    const chain = nobodyPlaced(ids.slice(1).map((id, i) => arrow(`to-${id}`, ids[i]!, id, "Please do this", "", i)));
    const around = nobodyPlaced([...ids.slice(1).map((id, i) => arrow(`to-${id}`, ids[i]!, id, "And now this")), arrow("back", "g", "a", "Done"), arrow("more", "c", "f", "Is it there?")], ["a", "g"]);
    for (const p of [star, chain, around]) expect(wrong(p)).toEqual([]);
  });
  test("stands where a story can be read: it begins at the top, or on the left", () => {
    const at = where(nobodyPlaced([arrow("x", "d", "b", "First", "", 0), arrow("y", "b", "a", "Then", "", 1), arrow("z", "a", "c", "At last", "", 2)], ["d"]));
    const [first, second] = [at.get("d")!, at.get("b")!];
    expect(first.y < second.y || first.x < second.x).toBe(true);
    for (const one of at.values()) expect(one.y + one.h / 2 < first.y && one.x + one.w / 2 < first.x).toBe(false); // nothing stands both above and left of it
  });
  test("goes where there is room beside those that have a place, and they stay", () => {
    const placed = [box("a", [4, 0], { inside: false }), box("b", [4, 28]), box("c", [52, 28])];
    const d = draw(picture([...placed, box("d", null), box("e", null, { inside: false })], [arrow("x", "a", "b", "Ask"), arrow("y", "b", "c", "Ask"), arrow("z", "c", "d", "Ask"), arrow("w", "d", "e", "Tell")]));
    const at = (id: string) => d.boxes.find((b) => b.id === id)!;
    expect([at("b").x - at("a").x, at("b").y - at("a").y, at("c").x - at("b").x, at("c").y - at("b").y]).toEqual([0, 280, 480, 0]);
    expect([...onTheFrame(d), ...wrongIn(d)]).toEqual([]);
  });
  test("has a place that somebody can write down, and then the picture is the same", () => {
    const given = nobodyPlaced([arrow("x", "a", "b", "Ask", "", 0), arrow("y", "b", "c", "And this", "", 1), arrow("z", "d", "b", "Tell")], ["a"]);
    const again = (p: Picture) => {
      const places = placesIn(draw(p), (id) => p.boxes.find((b) => b.id === id)!.at);
      return { ...p, boxes: p.boxes.map((b) => ({ ...b, at: places[b.id]! })) };
    };
    const seen = (p: Picture) => [draw(p).boxes.map(({ id, x, y }) => [id, x, y]), draw(p).arrows.map(({ id, lines }) => [id, lines])];
    expect(seen(again(given))).toEqual(seen(given));
    const some = { ...given, boxes: given.boxes.map((b) => (b.id === "c" ? { ...b, at: [13, 7] as const } : b)) };
    expect(again(some).boxes.find((b) => b.id === "c")!.at).toEqual([13, 7]);
    expect(seen(again(some))).toEqual(seen(some));
  });
  test("keeps the one that somebody has given it, also when another box stood there and it was put beside that one", () => {
    const p = picture([box("a", [4, 4]), box("b", [4, 4]), box("c", null)], [arrow("x", "a", "b", "Ask"), arrow("y", "b", "c", "Ask")]);
    expect(placesIn(draw(p), (id) => p.boxes.find((b) => b.id === id)!.at)).toEqual({ a: [4, 4], b: [4, 4], c: [expect.any(Number), expect.any(Number)] });
  });
  test("hardly ever has something standing on it, whatever asks whom", () => {
    const some = Array.from({ length: 60 }, (_, i) => madeUp(i));
    expect(some.flatMap(wrong).length).toBeLessThan(8); // there are about four hundred arrows with their words. It would be three times as many without looking at a few ways
    const small = Array.from({ length: 60 }, (_, i) => madeUp(i, { isSmall: true }));
    expect(small.flatMap((p) => outOfItsPlace(draw(p)))).toEqual([]);
    expect(small.flatMap(wrong).length).toBeLessThan(8); // in most of them there are many arrows between the same two. It was about a hundred and fifty before the two got higher for that
  });
  test("stands on its own side of the frame on a large map, too, with no words on it, and hardly an arrow runs through it", () => {
    const hard = ([[24, 6], [24, 7], [26, 1], [30, 3], [30, 7], [30, 12]] as const).map(([many, n]) => madeUp(n, { many })); // the worst ones of many
    const all = hard.flatMap(wrong);
    expect(all.filter((w) => w.includes("belongs outside") || /" stands on b\d+$/.test(w))).toEqual([]);
    const most = (all: number[]) => Math.max(...all.map((n) => all.filter((m) => m === n).length));
    const out = hard.map((p) => draw(p).boxes).map((boxes) => 2 * boxes.length - most(boxes.map((b) => b.x % 480)) - most(boxes.map((b) => b.y % 280)));
    expect(out.reduce((a, b) => a + b)).toBeLessThan(20); // so few have left their row or their column, and only to let a line go past
    expect(all.filter((w) => w.includes(" goes through ")).length).toBeLessThan(24); // of 280 arrows, and all of them are straight. It was 60 when every try looked at everything, because then there is time for few
  });
  test("stands with very many others in a picture about as wide as it is high", () => {
    const many = Array.from({ length: 40 }, (_, i) => `b${i}`);
    const { width, height } = draw(picture(many.map((id) => box(id, null)), many.slice(1).map((id, i) => arrow(`x${i}`, many[i]!, id))));
    expect(width / height).toBeGreaterThan(0.7);
    expect(width / height).toBeLessThan(3);
  });
  test("gets one soon, also in a picture that is far too large", () => {
    const many = Array.from({ length: 70 }, (_, i) => `b${i}`);
    const p = picture(many.map((id, i) => box(id, null, { inside: i % 9 !== 0 })), many.slice(1).map((id, i) => arrow(`x${i}`, many[Math.floor(i / 3)]!, id)));
    const began = performance.now();
    expect(boxesOnEachOther(draw(p))).toEqual([]);
    expect(performance.now() - began).toBeLessThan(8000);
  });
});

describe("the name of the open part", () => {
  const named = (title: string) => {
    const { frame, boxes } = draw({ ...picture([box("a", [0, 0])]), frame: { id: "system", title } });
    return { lines: frame.title.lines, above: frame.title.y - frame.y, below: boxes[0]!.y - (frame.title.y + (frame.title.lines.length - 1) * 18) };
  };
  test("takes up to three lines when its frame is narrow, and there is room between it and the first box [system-map: arrows/where-does-it-all-stand]", () => {
    expect(named("Our system")).toEqual({ lines: ["OUR SYSTEM"], above: 28, below: 38 });
    expect(named("Who answers the lift button?")).toEqual({ lines: ["WHO ANSWERS THE", "LIFT BUTTON?"], above: 28, below: 20 });
    expect(named("How much medicine should the stock room order?")).toEqual({ lines: ["HOW MUCH MEDICINE", "SHOULD THE STOCK", "ROOM ORDER?"], above: 28, below: 20 });
    expect(named("How much medicine should the stock room of our hospital order?").lines).toEqual(["HOW MUCH MEDICINE", "SHOULD THE STOCK", "ROOM OF OUR …"]);
  });
});

describe("an arrow", () => {
  const line = (p: Picture, id = "x") => draw(p).arrows.find((a) => a.id === id)!.lines[0]!;
  test("goes straight down, up or to the side when it can, and ends at the edge of its box", () => {
    const p = picture([box("a", [0, 0]), box("b", [2, 30]), box("c", [60, 2])], [arrow("x", "a", "b"), arrow("y", "c", "a"), arrow("z", "b", "a")]);
    const [a, b, c] = ["a", "b", "c"].map((id) => boxOf(p, id));
    const [down, side, up] = [line(p, "x"), line(p, "y"), line(p, "z")];
    expect(down.from[0]).toBe(down.to[0]);
    expect([down.from[1], down.to[1]]).toEqual([a!.y + a!.h, b!.y]);
    expect(side.from[1]).toBe(side.to[1]);
    expect([side.from[0], side.to[0]]).toEqual([c!.x, a!.x + a!.w]);
    expect([up.from[1], up.to[1]]).toEqual([b!.y, a!.y + a!.h]);
    expect(Math.abs(up.from[0] - down.from[0])).toBeGreaterThanOrEqual(28); // side by side
    expect(wrongIn(draw(p))).toEqual([]);
  });
  test("goes slanted when there is no straight way", () => {
    const p = picture([box("a", [40, 0]), box("b", [0, 30]), box("c", [90, 30])], [arrow("x", "a", "b", "Take this one"), arrow("y", "a", "c", "And this one, please")]);
    expect(line(p).from[0]).toBeGreaterThan(line(p).to[0]);
    expect(wrongIn(draw(p))).toEqual([]);
  });
  test("ends at the frame when it is about the open part itself, from outside and from inside", () => {
    const p = picture([box("a", [0, 0]), box("b", [2, -30], { inside: false }), box("c", [50, 0])], [arrow("x", "b", "system"), arrow("y", "system", "a", "Go"), arrow("z", ["b", "a"], "c", "Both of us")]);
    const { frame } = draw(p);
    expect(line(p).to[1]).toBe(frame.y);
    expect([line(p, "y").from[0] === frame.x, line(p, "y").from[1] === frame.y, line(p, "y").from[1] === frame.y + frame.h]).toContain(true);
    expect(draw(p).arrows.find((a) => a.id === "z")!.lines).toHaveLength(2);
  });
  test("and another one between the same two are always two lines, wherever the two boxes stand, and neither goes through one of them", () => {
    const far = (p: readonly number[], q: readonly number[]) => Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!);
    const wrong: string[] = [];
    for (const back of [false, true])
      for (let x = 0; x <= 80; x += 4)
        for (let y = 0; y <= 40; y++) {
          if (x < 20 && y < 9) continue; // there they would stand on each other
          const d = draw(picture([box("a", [0, 0]), box("b", [x, y])], [arrow("x", "a", "b", "More"), back ? arrow("y", "b", "a", "Done") : arrow("y", "a", "b", "Done")]));
          const [one, other] = d.arrows.map((a) => a.lines[0]!);
          const [from, to] = back ? [other!.to, other!.from] : [other!.from, other!.to];
          const isOne = far(one!.from, from) + far(one!.to, to) < 50;
          if (isOne || wrongIn(d).some((w) => w.includes(" goes through "))) wrong.push(`${x}, ${y}${back ? ", there and back" : ""}`);
        }
    expect(wrong).toEqual([]);
  });
  test("has room for its question mark also beside another arrow between the same two", () => {
    for (const to of [[2, 30], [48, 28], [60, 30], [50, 2]] as [number, number][]) {
      const p = picture([box("a", [0, 0]), box("b", to)], [arrow("x", "a", "b", "Please pay the shop"), arrow("y", "a", "b", "Can you get my money back?"), arrow("z", "b", "a", "Here it is")]);
      expect(wrongIn(draw(p)).filter((its) => its.startsWith("the marks of"))).toEqual([]);
    }
  });
  test("and both go straight where there is room for the two of them, also near to a corner", () => {
    for (const [at, i] of [[[12, 20], 0], [[-12, -20], 0], [[30, 2], 1], [[-30, -2], 1]] as const) {
      const d = draw(picture([box("a", [0, 0]), box("b", [...at])], [arrow("x", "a", "b", "More"), arrow("y", "b", "a", "Done")]));
      const [one, other] = d.arrows.map((a) => a.lines[0]!);
      expect([at, one!.from[i] === one!.to[i], other!.from[i] === other!.to[i], Math.abs(one!.from[i] - other!.from[i]) >= 30]).toEqual([at, true, true, true]);
    }
  });
  test("has its question mark free of words that come there later, and of the number of another arrow", () => {
    const isOnAMark = (w: string) => / stands on the mark of a\d/.test(w);
    for (const n of [81, 123, 280, 290, 304, 352, 447]) for (const p of [madeUp(n, { isSmall: true }), withSigns(madeUp(n, { isSmall: true }))]) expect([n, wrongIn(draw(p)).filter(isOnAMark)]).toEqual([n, []]);
  });
  test("has its words and its note beside it, and room for a question mark", () => {
    const p = picture([box("backend", [0, 0], { note: "keeps each article until its day" }), box("pipeline", [44, 0], { note: "one at a time" })], [arrow("x", "backend", "pipeline", "Which articles are ready?", "ready means good enough, not that readers can see it")]);
    const d = draw(p);
    expect(d.arrows[0]!.title.lines.join(" ")).toBe("Which articles are ready?");
    expect(d.arrows[0]!.note!.lines.join(" ")).toBe("ready means good enough, not that readers can see it");
    const { from, to } = d.arrows[0]!.lines[0]!;
    expect(d.arrows[0]!.mark[1]).toBe(from[1]);
    expect(d.arrows[0]!.mark[0]).toBeGreaterThan(from[0]);
    expect(d.arrows[0]!.mark[0]).toBeLessThan(to[0]);
    expect(wrongIn(d)).toEqual([]);
  });
});

describe("a story that is told on the picture", () => {
  const twoWays = (first: number | null, second: number | null) => {
    const { arrows } = draw(picture([box("a", [0, 0]), box("b", [2, 30])], [arrow("x", "a", "b", "Ask", "", first), arrow("y", "a", "b", "Answer", "", second)]));
    return ["x", "y"].map((id) => arrows.find((a) => a.id === id)!.lines[0]!.from[0]) as [number, number];
  };
  test("goes from left to right: of two arrows beside each other, the one that comes first in it stands first", () => {
    const [x, y] = twoWays(0, 1);
    expect(x).toBeLessThan(y);
    const [later, earlier] = twoWays(1, 0);
    expect(earlier).toBeLessThan(later);
    const [untold, told] = twoWays(null, 3); // and before one that it doesn't tell of
    expect(told).toBeLessThan(untold);
  });
  test("has its numbers on the line, where the arrow begins, and free of everything", () => {
    const p = picture([box("a", [0, 0]), box("b", [2, 30]), box("c", [60, 2]), box("d", [60, 34])], [arrow("down", "a", "b"), arrow("side", "a", "c"), arrow("slanted", "c", "b", "And this one, please")]);
    const d = draw(p);
    for (const { lines: [line], steps, mark } of d.arrows) {
      const [first, second] = steps;
      const far = ([x, y]: readonly [number, number], [a, b]: readonly [number, number]) => Math.hypot(x - a, y - b);
      expect(far(first!, line!.from)).toBeLessThan(far(first!, line!.to));
      expect(far(line!.from, first!) + far(first!, line!.to)).toBeCloseTo(far(line!.from, line!.to), 0); // on the line
      expect(far(first!, second!)).toBeCloseTo(24, 0); // and the number of a later step stands behind the first
      expect(far(first!, mark)).toBeGreaterThan(22);
    }
    expect(wrongIn(d)).toEqual([]);
  });
  test("keeps the first number free, of words and of the question mark, also where it is narrow", () => {
    const three = [arrow("x", "b", "a", "What is new?"), arrow("y", "b", "a", "Can they have this room?"), arrow("z", "b", "a", "Write this name down")];
    expect(wrongIn(draw(picture([box("a", [40, 25], { duty: "" }), box("b", [16, 10], { duty: "" })], three)))).toEqual([]);
    expect(wrongIn(draw(picture([box("a", [16, 25], { duty: "" }), box("b", [40, 30], { duty: "" })], [arrow("x", "b", "a", "Reads the files")])))).toEqual([]);
    // an arrow that leaves its box past the corner where the box has its own question mark
    expect(wrongIn(draw(picture([box("a", [0, 28]), box("b", [40, 0], { inside: false })], [arrow("x", "a", "b", "Here is a copy of it")])))).toEqual([]);
  });
  test("has one also on the shortest arrow, and at a box on its upper edge", () => {
    const d = draw(picture([box("a", [0, 0]), box("b", [0, 10])], [arrow("x", "a", "b")]));
    expect(d.arrows[0]!.steps).toHaveLength(1);
    const { x, y, w, steps, mark } = d.boxes[0]!;
    expect(steps.length).toBeGreaterThan(3);
    for (const [left, top] of steps) expect([top, left > x && left < x + w && mark[0] - left > 22]).toEqual([y, true]);
  });
});

describe("three arrows and more between the same two", () => {
  const asks = [arrow("back", "asks", "gives", "Brings it back", "late, or never?", 2), arrow("ask", "asks", "gives", "Can I borrow it?", "through the app", 0), arrow("hand-over", "gives", "asks", "Hands it over", "where the two have said", 1)];
  const both = (d: Drawn) => d.boxes.filter((b) => b.id === "asks" || b.id === "gives");
  /** Each has its words above its own line, and under the line before. */
  const areInOrder = (d: Drawn, story: string[]) => {
    const its = story.map((id) => d.arrows.find((a) => a.id === id)!);
    for (const [i, { lines: [line], title, note }] of its.entries()) {
      expect([story[i], line!.from[1]]).toEqual([story[i], line!.to[1]]);
      const before = its[i - 1]?.lines[0]!.to[1] ?? -Infinity;
      expect([story[i], before < title.y && title.y < line!.to[1], before < note!.y && note!.y < line!.to[1]]).toEqual([story[i], true, true]);
    }
  };

  test("stand one under the other in the order of the story, and both boxes are as high as that needs", () => {
    for (const places of [[[0, 0], [48, 0]], [[48, 0], [0, 0]], [[0, 3], [48, 0]], [null, null]] as ([number, number] | null)[][]) {
      const d = draw(picture([box("asks", places[0]!), box("gives", places[1]!)], asks));
      areInOrder(d, ["ask", "hand-over", "back"]);
      const [a, b] = both(d);
      expect([a!.h > 150, a!.y + a!.h]).toEqual([true, b!.y + b!.h]);
      expect([...wrongIn(d), ...outOfItsPlace(d)]).toEqual([]);
    }
  });
  test("do so also beside a frame in which nothing stands, and with another box above or below", () => {
    const withTheApp = asks.map((a) => ({ ...a, from: a.from.map((id) => (id === "gives" ? "system" : id)), to: a.to === "gives" ? "system" : a.to }));
    const d = draw(picture([box("asks", null, { inside: false }), box("other", null, { inside: false })], [...withTheApp, arrow("x", "system", "other", "Here is the money")]));
    areInOrder(d, ["ask", "hand-over", "back"]);
    expect([...wrongIn(d), ...onTheFrame(d)]).toEqual([]);
    const more = draw(picture([box("asks", null), box("gives", null), box("bank", null), box("list", null)], [...asks, arrow("x", "asks", "bank", "Here is the money"), arrow("y", "gives", "list", "Writes it down")]));
    areInOrder(more, ["ask", "hand-over", "back"]);
    expect([...wrongIn(more), ...outOfItsPlace(more)]).toEqual([]);
  });
  test("make a frame higher, too, when they end at it, and not only the box", () => {
    const five = ["a", "b", "c", "d", "e"].map((id, i) => arrow(id, i % 2 ? "system" : "asks", i % 2 ? "asks" : "system", "Can I borrow it?", "through the app", i));
    const d = draw(picture([box("asks", null, { inside: false }), box("list", null)], five));
    areInOrder(d, ["a", "b", "c", "d", "e"]);
    expect([d.frame.h > 250, ...wrongIn(d), ...outOfItsPlace(d)]).toEqual([true]);
  });
  test("never make a box so high that it comes to another one, or to the frame", () => {
    const with_ = (other: Picture["boxes"][number]) => draw(picture([box("asks", [0, 0]), box("gives", [48, 0]), other], asks));
    for (const other of [box("under", [0, 14]), box("under", [48, 19]), box("outside", [20, 15], { inside: false })]) {
      const d = with_(other);
      expect([other.at, both(d).map((b) => b.h), boxesOnEachOther(d), onTheFrame(d), outOfItsPlace(d)]).toEqual([other.at, [70, 70], [], [], []]);
    }
    expect(both(with_(box("under", [0, 22]))).every((b) => b.h > 150)).toBe(true);
  });
  test("two of them need none of that", () => {
    expect(both(draw(picture([box("asks", [0, 0]), box("gives", [48, 0])], asks.slice(1)))).map((b) => b.h)).toEqual([70, 70]);
  });
});

/** An arrow that doesn't begin and end at the edge of its boxes, and a box that doesn't stand in the frame to which it belongs. */
function outOfItsPlace({ frame, boxes, arrows }: Drawn): string[] {
  const isAtTheEdge = ([x, y]: Spot, { x: left, y: top, w, h }: Rect) => x >= left && x <= left + w && y >= top && y <= top + h && (x === left || x === left + w || y === top || y === top + h);
  const lost = arrows.filter((a) => !a.lines.every(({ from, to }) => [from, to].every((spot) => [frame, ...boxes].some((b) => isAtTheEdge(spot, b)))));
  const outside = boxes.filter((b) => b.inside && !(b.x >= frame.x && b.y >= frame.y && b.x + b.w <= frame.x + frame.w && b.y + b.h <= frame.y + frame.h));
  return [...lost, ...outside].map(({ id }) => id);
}

describe("a frame in which nothing stands", () => {
  test("has room for its name", () => {
    const p = picture([box("a", null, { inside: false }), box("b", null, { inside: false })], [arrow("x", "a", "system", "Ask"), arrow("y", "system", "b", "Tell")]);
    expect(draw({ ...p, frame: { ...p.frame, title: "How an order gets to us" } }).frame.title.lines.join(" ")).toBe("HOW AN ORDER GETS TO US");
  });
  test("has a place like a box, also when somebody has placed all the others, and it stays there when they come back", () => {
    for (let n = 0; n < 60; n++) {
      const p = madeUp(n, { isSmall: true });
      if (p.boxes.some((b) => b.inside)) continue;
      const d = draw(p);
      expect([n, onTheFrame(d)]).toEqual([n, []]);
      const places = placesIn(d, () => null);
      const again = draw({ ...p, boxes: p.boxes.map((b) => ({ ...b, at: places[b.id]! })) });
      const where = ({ frame, boxes }: Drawn) => [frame, ...boxes].map((b) => [b.x - boxes[0]!.x, b.y - boxes[0]!.y, b.w, b.h]);
      expect([n, where(again)]).toEqual([n, where(d)]);
    }
  });
});

describe("a note beside an arrow", () => {
  test("stands between its title and the line, when both are above it", () => {
    const d = draw(picture([box("a", [0, 0]), box("b", [48, 0])], [arrow("x", "a", "b", "Which rooms are free?", "what was free a moment ago"), arrow("y", "a", "b", "Can they have this room?")]));
    const { title, note, lines } = d.arrows[0]!;
    const line = lines[0]!.from[1];
    expect([title.y < note!.y, note!.y < line, line - note!.y < 24]).toEqual([true, true, true]);
    expect(wrongIn(d)).toEqual([]);
  });
  test("stands under its title when there is another arrow on the other side", () => {
    for (const to of [[48, 0], [2, 40]] as [number, number][]) {
      const d = draw(picture([box("a", [0, 0]), box("b", to)], [arrow("x", "a", "b", "Can they have this room?"), arrow("y", "a", "b", "Which rooms are free?", "what was free a moment ago")]));
      expect(wrongIn(d)).toEqual([]);
      const { title, note } = d.arrows[1]!;
      expect([note!.y > title.y, note!.y - title.y < 40]).toEqual([true, true]);
    }
  });
});

describe("a note under a box", () => {
  test("has few places to stand, so the title of an arrow that is there goes somewhere else on its line", () => {
    const boxes = [
      box("delivery", [0, 56]), box("orders", [45, 56], { duty: "who gets which bread, on which day, at which door", note: "has the last word" }), box("phone-desk", [90, 56]),
      box("money", [0, 84]), box("night-plan", [45, 84]), box("customer", [45, 0], { inside: false }),
    ];
    const d = draw(picture(boxes, [
      arrow("a", "customer", "orders", "Bread for tomorrow, please"), arrow("b", "phone-desk", "money", "Give the money back"), arrow("c", "phone-desk", "orders", "Reads the orders"),
      arrow("d", "orders", "money", "Set the money aside"), arrow("e", "night-plan", "orders", "What is ordered for tomorrow?"), arrow("f", "delivery", "orders", "Which bags are ready?"),
    ]));
    expect(wrongIn(d)).toEqual([]);
  });
  test("never stands as near to another box as to its own, so nobody takes it for a note of that one", () => {
    const d = draw(picture([
      box("supplier", [0, 0], { inside: false }), box("old", [40, 0], { inside: false, note: "has the last word until 1 March" }), box("customer", [80, 0], { inside: false }),
      box("intake", [0, 28]), box("delivery", [80, 28]),
    ], [arrow("a", "intake", "old", "Here is a copy of it"), arrow("b", "delivery", "old", "Did you say the same?")]));
    const { note } = d.boxes.find((b) => b.id === "old")!;
    const [left, right] = [note!.x, note!.x + widthOf(note!.lines[0]!, "note")];
    for (const b of d.boxes.filter((o) => o.id !== "old")) expect([b.id, b.y > note!.y + 24 || b.x > right + 24 || b.x + b.w < left - 24]).toEqual([b.id, true]);
    expect(wrongIn(d)).toEqual([]);
  });
});

describe("with the names of everything that a box holds [system-map: arrows/where-does-it-all-stand]", () => {
  const MANY = ["Reusability", "Durability", "Preservation", "Resource management", "Integration", "Sharing", "Composability", "Automation & mechanization"];
  const withNames = (p: Picture): Picture => ({ ...p, names: true });
  const withoutThem = (p: Picture): Picture => ({ ...p, names: false });
  const namesIn = (b: Drawn["boxes"][number]) => b.holds!.names.map((n) => n.lines.join());
  /** What was on the left of another one, or above it, and isn't any more. */
  const wentPast = (before: Drawn, after: Drawn) => {
    const now = new Map(after.boxes.map((b) => [b.id, b]));
    return before.boxes.flatMap((a) => before.boxes.flatMap((b) => {
      const [x, y] = [now.get(a.id)!, now.get(b.id)!];
      return [...(a.x + a.w <= b.x && x.x + x.w > y.x ? [`${a.id} was on the left of ${b.id}`] : []), ...(a.y + a.h <= b.y && x.y + x.h > y.y ? [`${a.id} was above ${b.id}`] : [])];
    }));
  };

  test("each of them has a small box, in as many rows as they need, and the door stands in the last one or under it", () => {
    for (const holds of [MANY, MANY.slice(0, 3), MANY.slice(0, 7)]) {
      const p = picture([box("a", [0, 0], { holds })]);
      expect(namesIn(boxOf(p, "a"))).toEqual([`${holds.length} parts`]);
      const a = boxOf(withNames(p), "a");
      expect(namesIn(a)).toEqual(holds);
      expect(a.w).toBeLessThanOrEqual(270);
      expect(new Set(a.holds!.boxes.map((b) => b.y)).size).toBeGreaterThan(1);
      expect(a.holds!.door.y).toBeGreaterThanOrEqual(Math.max(...a.holds!.names.map((n) => n.y)));
      const beside = a.holds!.boxes.filter((b) => b.y >= a.holds!.lastRow); // where somebody clicks to go in
      for (const b of beside) expect(b.x + b.w).toBeLessThan(a.holds!.door.x);
      expect([a.holds!.lastRow < a.holds!.door.y, a.holds!.boxes.filter((b) => !beside.includes(b)).every((b) => b.y + b.h <= a.holds!.lastRow)]).toEqual([true, true]);
      expect(wrongIn(draw(withNames(p)))).toEqual([]);
      expect([hidesNames(p), hidesNames(withNames(p))]).toEqual([true, true]); // somebody can have them, and has them already
      expect([boxOf(p, "a").holds!.isOpened, a.holds!.isOpened]).toEqual([false, true]);
    }
  });

  test("a name is whole there, and only one that is longer than a row is cut", () => {
    const a = boxOf(withNames(picture([box("a", [0, 0], { holds: ["Subscription management", "Desk", "W".repeat(60)] })])), "a");
    expect(namesIn(a).slice(0, 2)).toEqual(["Subscription management", "Desk"]);
    expect(namesIn(a)[2]).toMatch(/^W{10,} …$/);
  });

  test("where all of them have room in one row, or nothing stands in a box, the picture is the same one", () => {
    const p = picture([box("a", [0, 0], { holds: ["Desk", "Calendar"] }), box("b", [60, 0])], [arrow("x", "a", "b")]);
    expect(draw(withNames(p))).toEqual(draw(p));
    expect(boxOf(withNames(p), "a").holds).toMatchObject({ isOpened: false, lastRow: boxOf(p, "a").holds!.y });
    expect([hidesNames(p), hidesNames(picture([box("a", [0, 0])]))]).toEqual([false, false]);
  });

  test("what stands beside that box or under it moves on by as much, and everything else stays", () => {
    const p = picture([box("many", [50, 40], { holds: MANY }), box("above", [50, 0]), box("left", [0, 40]), box("beside", [100, 40]), box("under", [50, 80]), box("under-the-left", [0, 80]), box("corner", [100, 80])]);
    const [before, after] = [draw(p), draw(withNames(p))].map(({ boxes }) => new Map(boxes.map((b) => [b.id, b])));
    const [small, large] = [before!.get("many")!, after!.get("many")!];
    const [wider, higher] = [large.w - small.w, large.h - small.h];
    expect(higher).toBeGreaterThan(50);
    const moved = (id: string) => [after!.get(id)!.x - before!.get(id)!.x, after!.get(id)!.y - before!.get(id)!.y];
    expect(["many", "above", "left"].map(moved)).toEqual([[0, 0], [0, 0], [0, 0]]);
    expect(moved("beside")).toEqual([wider, 0]);
    expect(moved("under")).toEqual([0, higher]);
    expect(moved("under-the-left")).toEqual([0, higher]); // so a row stays a row
    expect(moved("corner")).toEqual([wider, higher]);
  });

  test("of two such boxes in one row only the larger one counts for what stands under them, and of two under each other both", () => {
    const row = picture([box("a", [0, 0], { holds: MANY }), box("b", [50, 0], { holds: MANY.slice(0, 4) }), box("c", [0, 40], { holds: MANY }), box("d", [0, 80])]);
    const [before, after] = [draw(row), draw(withNames(row))].map(({ boxes }) => new Map(boxes.map((b) => [b.id, b])));
    const higher = (id: string) => after!.get(id)!.h - before!.get(id)!.h;
    const down = (id: string) => after!.get(id)!.y - before!.get(id)!.y;
    expect(higher("a")).toBeGreaterThan(higher("b"));
    expect([down("a"), down("b"), down("c"), down("d")]).toEqual([0, 0, higher("a"), higher("a") + higher("c")]);
  });

  test("boxes that nobody has placed make room, too, and don't look for other places", () => {
    for (const number of [1, 28, 35, 38]) {
      const p = madeUp(number);
      const full = { ...p, boxes: p.boxes.map((b, i) => ({ ...b, holds: i % 2 ? MANY : [] })) };
      expect([number, wentPast(draw(full), draw(withNames(full)))]).toEqual([number, []]);
    }
  });

  test("a frame in which nothing stands moves on, too", () => {
    const p = picture([box("a", [0, 0], { inside: false, holds: MANY }), box("b", [60, 0], { inside: false })], [arrow("x", "a", "system"), arrow("y", "b", "system")]);
    const written = { ...p, boxes: p.boxes.map((b) => ({ ...b, at: placesIn(draw(p), () => null)[b.id]! })) };
    for (const its of [p, written]) {
      const d = draw(withNames(its));
      expect([...boxesOnEachOther(d), ...onTheFrame(d)]).toEqual([]);
    }
  });

  test("whatever somebody puts on a map, two boxes that didn't touch still don't, and what was on one side of another one still is", async () => {
    const names = fc.array(fc.oneof(fc.constantFrom(...MANY), fc.string({ unit: "grapheme", maxLength: 40 })), { maxLength: 9 });
    await fc.assert(
      fc.property(pictures, fc.array(names, { minLength: 8, maxLength: 8 }), fc.boolean(), (given, holds, junctions) => {
        // with two arrows, because with three between the same two boxes these get higher, too, wherever there is room for that
        const p = { ...given, junctions, arrows: given.arrows.slice(0, 2), boxes: given.boxes.map((b, i) => ({ ...b, holds: holds[i]! })) };
        const [before, after] = [draw(withoutThem(p)), draw(withNames(p))];
        expect([...boxesOnEachOther(after), ...wordsOutside(after)]).toEqual([]);
        expect(onTheFrame(after).length).toBeLessThanOrEqual(onTheFrame(before).length);
        for (const b of after.boxes) {
          if (!b.holds) continue;
          expect(b.holds.names).toHaveLength(p.boxes.find((o) => o.id === b.id)!.holds.length);
          const [left, right] = [b.holds.boxes[0]!.x - b.x, b.holds.boxes.map((s) => b.x + b.w - s.x - s.w)];
          expect(Math.min(...right)).toBeGreaterThanOrEqual(left); // as much room on their right as on their left
        }
        expect(wentPast(before, after)).toEqual([]);
      }),
      { numRuns: Number(process.env.RUNS ?? 200) },
    );
  });
});

describe("sentences under a picture [system-map: arrows/where-does-it-all-stand]", () => {
  const SAYS = ["A dotted line is a minus.", 'Green boxes belong to the groups "What guests notice" and "What it brings in, and what it costs", to one of them or to several.'];

  test("stand below everything in it, each from a line of its own, and none of their words is missing", () => {
    for (const narrow of [false, true]) {
      const its = draw({ ...picture([box("a", null), box("b", null)], [arrow("x", "a", "b")]), narrow });
      const { height, under } = withSentences(its, SAYS);
      expect(under.map(({ lines }) => lines.join(" "))).toEqual(SAYS);
      let last = Math.max(...[its.frame, ...its.boxes].map((b) => b.y + b.h));
      for (const { x, y, look, lines } of under) {
        expect(y - LOOKS[look].size).toBeGreaterThan(last);
        last = y + (lines.length - 1) * LOOKS[look].line;
        for (const line of lines) expect([x >= Math.min(its.frame.x, ...its.boxes.map((b) => b.x)), x + widthOf(line, look) <= its.width - 8]).toEqual([true, true]);
      }
      expect(height).toBeGreaterThan(last + 8);
      expect(height).toBeLessThan(last + 40);
    }
  });

  test("are no wider than somebody reads well, also under a picture that is as wide as a wall", () => {
    const its = { ...draw(picture([box("a", null)])), width: 4000 };
    const { under } = withSentences(its, SAYS.map((one) => `${one} ${one} ${one}`));
    const wide = under.flatMap(({ look, lines }) => lines.map((line) => widthOf(line, look)));
    expect(Math.max(...wide)).toBeLessThanOrEqual(760);
    expect(Math.max(...wide)).toBeGreaterThan(600);
  });

  test("and without one the picture is as high as it was", () => {
    const its = draw(picture([box("a", null)]));
    expect(withSentences(its, [])).toEqual({ height: its.height, under: [] });
  });
});

describe("whatever somebody puts on a map [system-map: arrows/where-does-it-all-stand]", () => {
  test("no box stands on another one, every box holds its words, and the picture is the same twice", async () => {
    await fc.assert(
      fc.property(pictures, (p) => {
        const d = draw(p);
        expect([...boxesOnEachOther(d), ...wordsOutside(d)]).toEqual([]);
        expect(JSON.stringify(d)).not.toMatch(/null,null|NaN/);
        for (const b of d.boxes) {
          const h = b.h - (b.holds ? b.holds.h - 6 : 0);
          const others = p.arrows.flatMap((a) => a.from.flatMap((from) => (from === b.id ? [a.to] : a.to === b.id ? [from] : [])));
          const hasManyWithOne = others.some((id) => others.filter((o) => o === id).length > 2);
          expect([b.w >= 170 && b.w <= 270, h >= 70 && (h <= 110 || hasManyWithOne)]).toEqual([true, true]);
          expect(b.steps.length).toBeGreaterThan(0);
        }
        for (const a of d.arrows) expect(a.steps.length).toBeGreaterThan(0);
        expect(draw({ ...p, boxes: [...p.boxes].reverse(), arrows: [...p.arrows].reverse() })).toEqual(d);
      }),
      { numRuns: Number(process.env.RUNS ?? 200) },
    );
  });
});
