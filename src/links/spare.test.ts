// The spare key. What somebody has written down on paper has to work in ten years, so what comes out of it stands here, letter by letter.

import { createHash, createPrivateKey, createPublicKey, hkdfSync, verify } from "node:crypto";
import { describe, expect, test } from "vitest";
import { guardAt } from "./keys.ts";
import { byChance, fromBase64, inBytes, inLetters, KEY, OWN } from "./letters.ts";
import { ANOTHER_KEY, fromPaper, newSpare, onPaper, ownFrom, signedWith, signerOf } from "./spare.ts";

const [SPARE, HUB, ADDRESS] = ["PhNBmk2vAVNU3AbWKavfGF", "https://systemmapwiki.me", "6Tn4GkBybTYQUi2Vr2ZREa"]; // no key of anybody
const made = (from: string, what: string, size: number, itsSize = KEY) => inLetters(new Uint8Array(hkdfSync("sha256", inBytes(from, itsSize)!, new Uint8Array(), `system-map-wiki: ${what}`, size)));
/** The open half of an Ed25519 key, as Node makes it. */
const pairOf = (closed: string) =>
  createPublicKey(createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), inBytes(closed, OWN)!]), format: "der", type: "pkcs8" }));
const guardOf = async (...its: Parameters<typeof guardAt>) => {
  const { salt, puts } = await guardAt(...its);
  return { salt, ...puts };
};

describe("the spare key [system-map: parts/links]", () => {
  test("makes the same keys in every version", async () => {
    expect({ paper: await onPaper(SPARE), first: await ownFrom(SPARE, 1), second: await ownFrom(SPARE, 2), signer: await signerOf(SPARE), guard: await guardOf(await ownFrom(SPARE, 1), HUB, ADDRESS, await signerOf(SPARE)) }).toMatchInlineSnapshot(`
      {
        "first": "3Cw83bbTiktzaU1fJoeiyQJAvihrUwvzr1FScjjyJWLJ",
        "guard": {
          "guard": "04058ccbea66cbfff43b7da92451250b7e61ec891070866e4514e5253a6f07db",
          "salt": "ELcTqefAYutXev8LaKzkuhnaUghzxTa5jgXPtxsptF6j",
        },
        "paper": "5QSF-DR7K-DH4B-3D8H-B16M-NNY8-54E8",
        "second": "1giAXSRM2PZ82jgwMPTTZp7fNKQ9kQE2hGSNRZ2T2CKe",
        "signer": "WTyEnfGBEtiaIKjfriAFJboTgM3H4x/AMjsp2Urf9Y4=",
      }
    `);
  });

  test("and they are what HKDF, Ed25519 and SHA-256 make of it, as docs/links.md says it for others", async () => {
    const [own, signer] = [made(SPARE, "the key of my computers, 7", 32), pairOf(made(SPARE, "signs", 32)).export({ format: "der", type: "spki" }).subarray(-32).toString("base64")];
    expect([await ownFrom(SPARE, 7), await signerOf(SPARE)]).toEqual([own, signer]);
    const salt = made(own, `guards my place at ${HUB}/${ADDRESS}`, 32, OWN);
    const guard = (half: string) => createHash("sha256").update(half + salt).digest("hex");
    expect(await guardOf(own, `${HUB}/`, ADDRESS, signer)).toEqual({ salt, guard: guard(signer) });
    const another = await signerOf(newSpare()); // and one that waits has the same salt
    expect(await guardOf(own, HUB, ADDRESS, signer, { signer: another, from: 20848 })).toEqual({ salt, guard: guard(signer), waits: guard(another), counts: 20848 });
    expect(await ownFrom(SPARE, 0)).toBe(made(SPARE, "the key of my computers, 0", 32)); // which finds the others, and comes in nowhere
  });

  test("signs one thing at one place, and whoever has the open half can check it", async () => {
    const its = [ADDRESS, "0a".repeat(32), "0b".repeat(32), ""];
    const [sign, open] = [fromBase64(await signedWith(SPARE, ANOTHER_KEY, its)), pairOf(made(SPARE, "signs", 32))];
    expect(verify(null, Buffer.from(["system-map-wiki: another key", ...its].join("\n")), open, sign)).toBe(true);
    expect(verify(null, Buffer.from(["system-map-wiki: another owner", ...its].join("\n")), open, sign)).toBe(false);
  });
});

describe("the spare key on paper [system-map: parts/links]", () => {
  test("is seven groups of four, and none of its letters looks like another one", async () => {
    for (let i = 0; i < 40; i++) {
      const [spare, paper] = await onPaperAndBack();
      expect(paper).toMatch(/^[0-7][0-9A-HJKMNP-TV-Z]{3}(-[0-9A-HJKMNP-TV-Z]{4}){6}$/);
      expect(await fromPaper(paper)).toBe(spare);
    }
  });

  test("can be typed as somebody reads it", async () => {
    const zeros = inLetters(new Uint8Array(KEY));
    expect(await onPaper(zeros)).toMatch(/^0000-0000-0000-0000-0000-0000-0/);
    expect(await fromPaper((await onPaper(zeros)).replaceAll("0", "O"))).toBe(zeros);
    const paper = await onPaper(SPARE);
    for (const typed of [paper.toLowerCase(), paper.replaceAll("-", ""), ` ${paper.replaceAll("-", "  ")}\n`, paper.replaceAll("1", "l"), paper.replaceAll("1", "I"), paper.replaceAll("-", "–")]) {
      expect(await fromPaper(typed), typed).toBe(SPARE);
    }
  });

  test("says that something is wrong with it, and doesn't take it for another key", async () => {
    const paper = await onPaper(SPARE);
    const other = (at: number) => paper.slice(0, at) + (paper[at] === "7" ? "3" : "7") + paper.slice(at + 1);
    const turned = paper[0]! + paper[2]! + paper[1]! + paper.slice(3); // two letters the wrong way round
    for (const typed of [other(0), other(6), other(33), turned]) expect(await fromPaper(typed), typed).toEqual({ cannot: expect.stringContaining("One of the letters isn't right") });
    for (const typed of ["", paper.slice(0, -1), `${paper}7`, paper.replace(/^./, "U"), paper.replace(/^./, "Z"), "PhNBmk2vAVNU3AbWKavfGF"]) expect(await fromPaper(typed), typed).toEqual({ cannot: expect.stringContaining("28 letters and digits") });
  });
});

async function onPaperAndBack(): Promise<[string, string]> {
  const spare = newSpare();
  expect(inBytes(spare, KEY)).not.toBeNull();
  return [spare, await onPaper(spare)];
}

test("two places of one person show the hub nothing that is the same [system-map: parts/links]", async () => {
  const [own, signer] = [await ownFrom(SPARE, 1), await signerOf(SPARE)];
  const all = await Promise.all([[own, HUB, ADDRESS], [own, HUB, byChance(KEY)], [own, "https://maps.our-team.example", ADDRESS], [await ownFrom(SPARE, 2), HUB, ADDRESS]].map(([key, hub, address]) => guardAt(key!, hub!, address!, signer)));
  expect(new Set(all.flatMap(({ salt, puts }) => [salt, puts.guard])).size).toBe(8);
});
