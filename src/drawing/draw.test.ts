import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { arrow, box, madeUp, picture, pictures } from "../../tests/a-picture.ts";
import { boxesOnEachOther, wordsOutside, wrongIn } from "./look-again.ts";
import { broken, draw, drawBoth, onTheFrame, type Picture, placesIn, widthOf } from "./index.ts";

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

test("the pictures for a wide window and for a phone are the same, whether they are drawn together or one by one", () => {
  const many = Array.from({ length: 20 }, (_, i) => `b${i}`); // too many for a phone
  const large = picture(many.map((id, i) => box(id, [(i % 5) * 48, Math.floor(i / 5) * 28])), many.slice(1).map((id, i) => arrow(`x${i}`, many[i]!, id)));
  for (const p of [madeUp(1), madeUp(2), large]) expect(drawBoth(p)).toEqual({ wide: draw(p), narrow: draw({ ...p, narrow: true }) });
  expect(drawBoth(large).narrow).toEqual(draw(large));
  expect(drawBoth(madeUp(1)).narrow).not.toEqual(draw(madeUp(1)));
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
  test("has room for its question mark also beside another arrow between the same two", () => {
    for (const to of [[2, 30], [48, 28], [60, 30], [50, 2]] as [number, number][]) {
      const p = picture([box("a", [0, 0]), box("b", to)], [arrow("x", "a", "b", "Please pay the shop"), arrow("y", "a", "b", "Can you get my money back?"), arrow("z", "b", "a", "Here it is")]);
      expect(wrongIn(draw(p)).filter((its) => its.startsWith("the marks of"))).toEqual([]);
    }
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

describe("whatever somebody puts on a map [system-map: arrows/where-does-it-all-stand]", () => {
  test("no box stands on another one, every box holds its words, and the picture is the same twice", async () => {
    await fc.assert(
      fc.property(pictures, (p) => {
        const d = draw(p);
        expect([...boxesOnEachOther(d), ...wordsOutside(d)]).toEqual([]);
        expect(JSON.stringify(d)).not.toMatch(/null,null|NaN/);
        for (const b of d.boxes) {
          const h = b.h - (b.holds ? 40 : 0);
          expect([b.w >= 170 && b.w <= 270, h >= 70 && h <= 110]).toEqual([true, true]);
          expect(b.steps.length).toBeGreaterThan(0);
        }
        for (const a of d.arrows) expect(a.steps.length).toBeGreaterThan(0);
        expect(draw({ ...p, boxes: [...p.boxes].reverse(), arrows: [...p.arrows].reverse() })).toEqual(d);
      }),
      { numRuns: Number(process.env.RUNS ?? 200) },
    );
  });
});
