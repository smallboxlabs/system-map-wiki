// Whatever somebody does to the files of a map, there is an answer. This is slower than the other tests of core, so it stands alone.

import * as fc from "fast-check";
import { expect, test } from "vitest";
import { damaged } from "../../tests/damage.ts";
import { explanationOf } from "./explanation.ts";
import { level, openFor, opensAt } from "./level.ts";
import { allPages } from "./map.ts";
import { read } from "./read.ts";

test("whatever somebody does to a page, there is an answer, and every mistake names a line that is there [system-map: arrows/what-does-this-map-mean]", async () => {
  await fc.assert(
    fc.property(damaged, (texts) => {
      const { map, wrong, look } = read(texts);
      expect(map.parts).toHaveLength(3);
      for (const r of [...wrong, ...look]) {
        expect(r.line).toBeGreaterThanOrEqual(1);
        expect(r.line).toBeLessThanOrEqual((texts[r.file] ?? "").split(/\r\n|\n|\r/).length);
      }
      // and whoever shows the map can go on with it
      expect(opensAt(map)).not.toBeNull();
      const levels = map.parts.map((p) => level(map, p.name));
      for (const l of levels) for (const a of l.arrows) expect(map.arrows.map((x) => x.page)).toContain(a.arrow);
      // whatever can be seen somewhere is seen in the part that is open for it
      const isSeen = (l: (typeof levels)[number], p: string) => [`parts/${l.part}`, ...l.boxes.map((b) => `parts/${b.part}`), ...l.arrows.map((a) => a.arrow)].includes(p);
      for (const p of [...map.parts, ...map.arrows]) if (levels.some((l) => isSeen(l, p.page))) expect([p.page, isSeen(level(map, openFor(map, p)!), p.page)]).toEqual([p.page, true]);
      for (const p of allPages(map)) expect(map.parts.map((x) => x.name)).toContain(openFor(map, p));
      // and every picture can be told in words, with the name of every box of the map
      for (const { name } of map.parts) {
        const text = explanationOf(map, [], { part: name, open: "", day: "" });
        for (const p of map.parts) expect(text).toContain(p.title);
      }
    }),
    { numRuns: Number(process.env.RUNS ?? 200) },
  );
});
