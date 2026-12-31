// Whose is it? A link that was sent once has to lead to the same place for ever, so what comes out of a key is written down here, letter by letter.

import { createHash, hkdfSync } from "node:crypto";
import { describe, expect, test } from "vitest";
import { fits } from "../../tests/a-hub.ts";
import { asksAt, listName, madeOf, newName, theirs, ticketFor } from "./keys.ts";
import { byChance, inBytes, inLetters, KEY, OWN } from "./letters.ts";

const OURS = "HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu"; // no key of anybody
const NAME = "6Tn4GkB";

describe("the keys that come from somebody's own one [system-map: parts/links]", () => {
  test("are the same ones in every version", async () => {
    expect([await theirs(OURS, "maps", NAME), await theirs(OURS, "lists", await listName(OURS))]).toMatchInlineSnapshot(`
      [
        {
          "address": "6Tn4GkBybTYQUi2Vr2ZREa",
          "key": "4hA3gDjHv5HPTZp6xE1aLT",
          "proof": "5Hac6rsqzVmk3BJf64QC5rCgCaW5bayUHgJWfXL7Zi4y",
        },
        {
          "address": "aPitTR4rY1dn6hpcfUibEg",
          "key": "5YjfzNTbDegaT3bxziBhm2",
          "proof": "1YG6VBAYXVe3tgVBfRDAN9VhC3kH93zZjyRBCsqvVCXd",
        },
      ]
    `);
  });

  test("are what HKDF and SHA-256 make of it, as docs/links.md says it for others", async () => {
    const made = (what: string, size: number) => inLetters(new Uint8Array(hkdfSync("sha256", inBytes(OURS, OWN)!, new Uint8Array(), `system-map-wiki: ${what}`, size)));
    const list = made("the list", 16).slice(-7);
    expect(await listName(OURS)).toBe(list);
    for (const [kind, name] of [["maps", NAME], ["lists", list]] as const) {
      const [key, proof] = [made(`opens ${kind}/${name}`, 16), made(`changes ${kind}/${name}`, 32)];
      const behind = inLetters(new Uint8Array(createHash("sha256").update(name + proof).digest())).slice(-15);
      expect(await theirs(OURS, kind, name)).toEqual({ address: name + behind, key, proof });
    }
  });

  test("for a link to ask there are three more, the same ones in every version, and as docs/links.md says it", async () => {
    const made = (from: Uint8Array, what: string, size: number) => inLetters(new Uint8Array(hkdfSync("sha256", from, new Uint8Array(), `system-map-wiki: ${what}`, size)));
    for (const nth of [0, 1]) {
      const { asks, deletes } = await asksAt(OURS, NAME, nth);
      expect([nth, asks, deletes]).toEqual([nth, made(inBytes(OURS, OWN)!, `asks at maps/${NAME}/${nth}`, 16), made(inBytes(OURS, OWN)!, `deletes at maps/${NAME}/${nth}`, 32)]);
      expect([nth, await madeOf(asks)]).toEqual([nth, { opens: made(inBytes(asks, KEY)!, "opens questions", 16), proof: made(inBytes(asks, KEY)!, "asks", 32) }]);
    }
    const { asks, deletes } = await asksAt(OURS, NAME, 0);
    expect({ asks, deletes, ...(await madeOf(asks)) }).toMatchInlineSnapshot(`
      {
        "asks": "PhNBmk2vAVNU3AbWKavfGF",
        "deletes": "GZQ4TcnfgEUE7iwUsc1iCaQhLG83tAPahK27DEau4jcW",
        "opens": "5QSgdDAhURi5RqonpkLMJG",
        "proof": "2HM4vtcvJFg4V34wPjwD2XTaVz7jPJpHBwhvVwMKBiCG",
      }
    `);
  });

  test("each question at a link has a ticket of its own, the same one in every version, and as docs/links.md says it", async () => {
    const [address, question, another] = ["6Tn4GkBybTYQUi2Vr2ZREa", "WmTqL8dZcY3vNfJr5XeKpB", "WmTqL8dZcY3vNfJr5XeKpC"];
    expect(await ticketFor(OURS, address, question)).toBe(inLetters(new Uint8Array(hkdfSync("sha256", inBytes(OURS, OWN)!, new Uint8Array(), `system-map-wiki: takes back questions/${address}/${question}`, 32))));
    expect(await ticketFor(OURS, address, question)).toMatchInlineSnapshot(`"3x1NaBpbxshfTmhWPfxD2BBYnpfhHv4dTqM5hQbif4Zp"`);
    const others = await Promise.all([ticketFor(OURS, address, another), ticketFor(OURS, address.replace("6", "7"), question), ticketFor(byChance(OWN), address, question)]);
    expect(new Set([await ticketFor(OURS, address, question), ...others]).size).toBe(4);
  });

  test("are different for every map, for maps and lists, and for everybody", async () => {
    const [own, other] = [byChance(OWN), byChance(OWN)];
    const [here, there] = [newName(), newName()];
    const all = await Promise.all([theirs(own, "maps", here), theirs(own, "maps", there), theirs(own, "lists", here), theirs(other, "maps", here)]);
    expect(new Set(all.flatMap((its) => [its.address, its.key, its.proof])).size).toBe(12);
  });

  test("don't come from something else than a key", async () => {
    for (const wrong of ["", "a key", "1111111111111111111112"]) await expect(theirs(wrong, "maps", NAME)).rejects.toThrow("no key of System Map Wiki");
  });
});

describe("an address says itself whose it is [system-map: parts/links, arrows/keep-this-locked-map]", () => {
  test("the proof fits it, and no other one does, also not that of another address with the same short name", async () => {
    const [own, other, name] = [byChance(OWN), byChance(OWN), newName()];
    const [mine, theirsNow, list, another] = await Promise.all([theirs(own, "maps", name), theirs(other, "maps", name), theirs(own, "lists", name), theirs(own, "maps", newName())]);
    expect(fits(mine.address, mine.proof)).toBe(true);
    for (const { proof } of [theirsNow, list, another]) expect(fits(mine.address, proof)).toBe(false);
    expect([mine, theirsNow, list].map((its) => its.address.slice(0, 7))).toEqual([name, name, name]);
  });

  test("its short name stands in front, seven letters by chance, and all of it is as long as a link has room for", async () => {
    const names = Array.from({ length: 500 }, newName);
    expect(new Set(names).size).toBe(500);
    for (const name of names) expect(name).toMatch(/^[1-9A-HJ-NP-Za-km-z]{7}$/);
    expect(new Set(names.join("")).size).toBe(58); // every letter comes
    expect((await theirs(OURS, "maps", names[0]!)).address).toMatch(/^[1-9A-HJ-NP-Za-km-z]{22}$/);
  });
});
