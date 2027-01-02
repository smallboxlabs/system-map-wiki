import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { canMeet, level, pictureOf, read, type Texts, withAPicture } from "../src/core/index.ts";
import { boxesOnEachOther, draw, type Drawn, LOOKS, onTheFrame, wordsOutside, type Words, wrongIn } from "../src/drawing/index.ts";
import { damaged } from "./damage.ts";
import { canteen, newspaper, oldAndNew, ownMap, roomBooking, webShop } from "./maps.ts";

const drawn = (texts: Texts, part: string, narrow = false, junctions = false) => {
  const { map } = read(texts);
  return { map, picture: draw({ ...pictureOf(map, level(map, part)), narrow, junctions }) };
};

/** One line for everything on a picture. */
function inLines({ width, height, frame, boxes, arrows, junctions }: Drawn): string[] {
  const words = (w: Words | null) => (w ? `, "${w.lines.join(" / ")}" at ${w.x} ${Math.round(w.y)}` : "");
  const spot = ([x, y]: readonly [number, number]) => `${Math.round(x)} ${Math.round(y)}`;
  const line = (l: Drawn["junctions"][number]["line"]) => `${spot(l.from)} to ${spot(l.to)}`;
  const besides = ({ signs, strokes }: Drawn["arrows"][number]) => (signs.length ? `, sign ${signs.map(spot).join(" and ")}` : "") + (strokes.length ? `, strokes ${strokes.map(line).join(" and ")}` : "");
  const box = (b: Drawn["frame"], more = "") => `  ${b.id}: ${b.x} ${b.y}, ${b.w} x ${b.h}${words(b.title)}${more}, mark ${spot(b.mark)}`;
  return [
    `  ${width} x ${height}`,
    box(frame),
    ...boxes.map((b) => box(b, words(b.duty) + words(b.note))),
    ...arrows.map((a) => `  ${a.id}: ${a.lines.map(line).join(" and ")}${words(a.title)}${words(a.note)}, mark ${spot(a.mark)}, step ${spot(a.steps[0]!)}${besides(a)}`),
    ...junctions.map((j) => `  ${j.arrows.join(" and ")} meet, and go on: ${line(j.line)}`),
  ];
}

describe("the picture of an example [system-map: arrows/where-does-it-all-stand]", () => {
  const ours = {
    own: [ownMap, "system"], "own wiki": [ownMap, "wiki"], "own files": [ownMap, "map"], newspaper: [newspaper, "system"], "room-booking": [roomBooking, "system"], bookings: [roomBooking, "bookings"],
    "old and new": [oldAndNew, "systems"], new: [oldAndNew, "new-system"], pipeline: [oldAndNew, "pipeline"], check: [oldAndNew, "check"], "subsystem 2": [oldAndNew, "subsystem-2"], old: [oldAndNew, "old-system"], "old program": [oldAndNew, "old-program"],
  } as const;

  test("no arrow goes through a box, and no words stand on anything", () => {
    for (const [name, [texts, part]] of Object.entries(ours)) {
      const { picture } = drawn(texts, part);
      expect([name, wrongIn(picture), onTheFrame(picture)]).toEqual([name, [], []]);
    }
  });

  test("nothing on them has moved since somebody looked at them", async () => {
    // when something has: look at the pictures in the browser, and if they are as they should be, npx vitest run tests/picture.test.ts -u
    const examples = { ...ours, "web-shop": [webShop, "shop"], warehouse: [webShop, "warehouse"] } as const;
    const lines = Object.entries(examples).flatMap(([name, [texts, part]]) => [name, ...inLines(drawn(texts, part).picture), "", `${name}, on a phone`, ...inLines(drawn(texts, part, true).picture), ""]);
    const signed = ["canteen", "kitchen"].flatMap((part) => [part, ...inLines(drawn(canteen, part).picture), "", `${part}, where arrows meet`, ...inLines(drawn(canteen, part, false, true).picture), "", `${part}, on a phone`, ...inLines(drawn(canteen, part, true).picture), ""]);
    await expect([...lines, ...signed].join("\n")).toMatchFileSnapshot("pictures.txt");
  });

  test("with groups, signs and delays nothing stands on anything either, whether arrows meet or not, and on a phone", () => {
    for (const part of ["canteen", "kitchen"]) {
      const [alone, met, phone] = [drawn(canteen, part).picture, drawn(canteen, part, false, true).picture, drawn(canteen, part, true).picture];
      for (const picture of [alone, met, phone]) expect([part, wrongIn(picture), onTheFrame(picture)]).toEqual([part, [], picture === phone ? expect.anything() : []]);
      expect([part, alone.junctions.length, met.junctions.length, phone.junctions.length]).toEqual([part, 0, part === "canteen" ? 1 : 0, 0]);
      const { map } = drawn(canteen, part);
      for (const picture of [alone, met, phone])
        for (const a of picture.arrows) {
          const { sign, delay } = map.arrows.find((x) => `arrows/${x.name}` === a.id)!;
          expect([a.id, a.signs.length, a.strokes.length]).toEqual([a.id, sign ? a.lines.length : 0, delay ? 2 * a.lines.length : 0]);
        }
    }
  });

  test("somebody can let arrows meet where some picture of the map has room for that, and nowhere else", () => {
    for (const texts of [canteen, webShop, newspaper, roomBooking, oldAndNew, ownMap]) {
      const { map } = read(texts);
      expect([map.name, canMeet(map)]).toEqual([map.name, map.parts.some(({ name }) => drawn(texts, name, false, true).picture.junctions.length > 0)]);
    }
    expect(canMeet(read(newspaper).map)).toBe(false); // and there isn't even a button
  });

  test("its letters are about as large on every level, in an ordinary window", () => {
    const beside = { width: 1068, height: 650 }; // what is left for the picture in a window of 1536 x 730
    for (const [name, [texts, part]] of Object.entries(ours)) {
      const { width, height } = drawn(texts, part).picture;
      expect([name, Math.min(beside.width / width, beside.height / height) > 0.88]).toEqual([name, true]); // and a small one is never drawn larger than 1.1
    }
  });

  test("on a phone, too, nothing stands on anything, and nobody has to push it to the side to read it", () => {
    const phone = 378; // what is left for the picture on one that is 390 wide
    for (const [name, [texts, part]] of Object.entries({ ...ours, "web-shop": [webShop, "shop"], warehouse: [webShop, "warehouse"] } as const)) {
      const { picture } = drawn(texts, part, true);
      expect([name, wrongIn(picture)]).toEqual([name, []]);
      const least = name === "own wiki" ? 9 : 10; // eleven boxes and 22 lines. It is for whoever changes the app's code, and they seldom do that on a phone
      expect([name, (phone / picture.width) * LOOKS.say.size >= least]).toEqual([name, true]); // the letters beside an arrow
      expect([name, picture.boxes.map((b) => b.id).sort()]).toEqual([name, drawn(texts, part).picture.boxes.map((b) => b.id).sort()]);
    }
  });

  test("when nobody had placed a box, it could be read all the same, and most arrows would go down", () => {
    let [upwards, arrows] = [0, 0];
    for (const texts of [newspaper, roomBooking, oldAndNew, ownMap, webShop]) {
      const { map } = read({ ...texts, "places.json": "{}" });
      for (const { name } of withAPicture(map).filter((p) => !p.overview)) {
        const picture = draw(pictureOf(map, level(map, name)));
        const wrong = [...wrongIn(picture), ...onTheFrame(picture)];
        expect([name, wrong.length <= (texts === webShop && name === "shop" ? 2 : 0), wrong]).toEqual([name, true, wrong]); // twelve arrows between six boxes
        arrows += picture.arrows.length;
        upwards += picture.arrows.filter(({ lines: [line] }) => line!.to[1] < line!.from[1] - 20).length;
      }
    }
    expect(arrows).toBeGreaterThan(70);
    expect(upwards).toBeLessThan(15);
  });

  test("every box stands where places.json says", () => {
    for (const texts of [newspaper, roomBooking, oldAndNew, ownMap, webShop]) {
      const { map, picture } = drawn(texts, read(texts).map.opens);
      const places = map.places[map.opens]!;
      const [first] = picture.boxes;
      for (const b of picture.boxes) expect([b.id, b.x - first!.x, b.y - first!.y]).toEqual([b.id, (places[b.id]![0] - places[first!.id]![0]) * 10, (places[b.id]![1] - places[first!.id]![1]) * 10]);
    }
  });

  test("a part can have any name, also one that means something in JavaScript", () => {
    const texts = { ...roomBooking, "parts/constructor.md": "---\ninside: bookings\nresponsible for: x\n---\n# C\n", "arrows/to-string.md": "---\nfrom: constructor\nto: desk\ngets: x\n---\n# Hello\n" };
    for (const narrow of [false, true]) expect(drawn(texts, "bookings", narrow).picture.boxes.map((b) => b.id)).toContain("constructor");
  });

  test("the newspaper's fits into a picture 1,000 pixels wide", () => {
    const { width, height } = drawn(newspaper, "system").picture;
    expect(width).toBeLessThan(1000);
    expect(height).toBeLessThan(700);
  });

  test("a larger map keeps what a straight line can keep", () => {
    const { map, picture } = drawn(webShop, "shop");
    expect([...boxesOnEachOther(picture), ...wordsOutside(picture)]).toEqual([]);
    expect(picture.arrows).toHaveLength(level(map, "shop").arrows.length);
  });
});

test("a map to which somebody has done something still has a picture, and everything on it can be seen [system-map: arrows/where-does-it-all-stand]", async () => {
  await fc.assert(
    fc.property(damaged, (texts) => {
      const { map } = read(texts);
      for (const { name } of map.parts) {
        const seen = level(map, name);
        const picture = draw(pictureOf(map, seen));
        expect(picture.boxes.map((b) => b.id).sort()).toEqual(seen.boxes.map((b) => b.part).sort());
        expect(picture.arrows.map((a) => a.id).sort()).toEqual(seen.arrows.map((a) => a.arrow).sort());
        expect([...boxesOnEachOther(picture), ...wordsOutside(picture)]).toEqual([]);
        expect(picture.width).toBeLessThan(20_000);
        expect(picture.height).toBeLessThan(20_000);
      }
    }),
    { numRuns: Number(process.env.RUNS ?? 100) },
  );
});
