// The code that somebody scans with their phone. Another program has drawn the same codes, and a third one has read them: the frozen ones here are from that one.

import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { codeToScan, type Squares } from "./code-to-scan.ts";

const drawn = (its: Squares) => its.map((row) => row.map((isDark) => (isDark ? "#" : ".")).join(""));
const LINK = "https://my.systemmapwiki.me/#";

describe("the code to scan [system-map: parts/links]", () => {
  test("is the one that every program draws for these words", () => {
    expect(drawn(codeToScan("map"))).toEqual([
      "#######..#....#######",
      "#.....#.#####.#.....#",
      "#.###.#..###..#.###.#",
      "#.###.#..##...#.###.#",
      "#.###.#.###.#.#.###.#",
      "#.....#...#.#.#.....#",
      "#######.#.#.#.#######",
      "..........###........",
      "#.#.#.#..#.#....#..#.",
      "##.#.#..##....#..#.##",
      "#########...#...#####",
      "#...##...##...#......",
      ".####.#...#.#.#.##.#.",
      "........####.#.#.#.##",
      "#######..#.#.###..###",
      "#.....#...####.###..#",
      "#.###.#.##.#.###..#.#",
      "#.###.#..##...#...##.",
      "#.###.#.#...#...#...#",
      "#.....#.......#...##.",
      "#######.#...#.#.#.###",
    ]);
  });

  test.each([
    ["1", 1, "e3ed058604681728"],
    ["a small one", 1, "829b3607b89c5353"],
    ["x".repeat(26), 2, "4da660857725e0a2"],
    ["Zoë, Åse and 😀", 2, "396387b327686a81"],
    [`${LINK}${"7Fq".repeat(14)}7F`, 5, "931b0a79ebc86451"], // as long as one of ours
    [`${LINK}${"Ab9".repeat(18)}`, 5, "fa72a3d674eb63bc"],
    [`https://maps.example.org/my#${"7Fq".repeat(14)}7F${"?".repeat(40)}`, 7, "92a71c5914a94d5a"],
    ["y".repeat(150), 8, "b7dc8e79a150f6cd"],
    ["z".repeat(180), 9, "a8c514ba708b8dc3"],
    [`https://system-map.wiki/${"0123456789".repeat(18)}`, 10, "06b6dde82a2c1d14"],
  ])("%s", (text, version, hash) => {
    const its = codeToScan(text);
    expect([its.length, createHash("sha256").update(drawn(its).join("\n")).digest("hex").slice(0, 16)]).toEqual([version * 4 + 17, hash]);
  });

  test("takes the smallest size that has room, and says when there is none", () => {
    const sizes = [14, 15, 26, 27, 42, 43, 62, 63, 84, 85, 106, 107, 122, 123, 152, 153, 180, 181, 213].map((n) => (codeToScan("a".repeat(n)).length - 17) / 4);
    expect(sizes).toEqual([1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10]);
    expect(() => codeToScan("a".repeat(214))).toThrow("This is too long for a code to scan.");
  });
});
