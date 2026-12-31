// Whose is it? A link that was sent once has to lead to the same place for ever, so what comes out of a key is written down here, letter by letter.

import { createHash, createPrivateKey, createPublicKey, hkdfSync } from "node:crypto";
import { describe, expect, test } from "vitest";
import { fits } from "../../tests/a-hub.ts";
import { forAnswers, isInvitation, itsOwn, listName, madeOf, newName, opensCards, opensTheirCards, ownAt, saysAnotherKey, saysItsMine, saysYes, theirs, ticketFor } from "./keys.ts";
import { byChance, inBytes, inLetters, KEY, OWN } from "./letters.ts";

const OURS = "HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu"; // no key of anybody
const NAME = "6Tn4GkB";
const [ADDRESS, HUB] = ["6Tn4GkBybTYQUi2Vr2ZREa", "https://systemmapwiki.me"];
const made = (from: string, what: string, size: number, itsSize = OWN) => inLetters(new Uint8Array(hkdfSync("sha256", inBytes(from, itsSize)!, new Uint8Array(), `system-map-wiki: ${what}`, size)));
/** The open half of an X25519 key, as Node makes it. */
const openOf = (closed: string) => {
  const its = createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b656e04220420", "hex"), inBytes(closed, OWN)!]), format: "der", type: "pkcs8" });
  return inLetters(new Uint8Array(createPublicKey(its).export({ format: "der", type: "spki" }).subarray(-32)));
};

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
    const list = made(OURS, "the list", 16).slice(-7);
    expect(await listName(OURS)).toBe(list);
    for (const [kind, name] of [["maps", NAME], ["lists", list]] as const) {
      const [key, proof] = [made(OURS, `opens ${kind}/${name}`, 16), made(OURS, `changes ${kind}/${name}`, 32)];
      const behind = inLetters(new Uint8Array(createHash("sha256").update(name + proof).digest())).slice(-15);
      expect(await theirs(OURS, kind, name)).toEqual({ address: name + behind, key, proof });
    }
  });

  test("from the secret in a link come two more, and the cards have keys of their own. The same ones in every version, and as docs/links.md says it", async () => {
    const [secret, list, way] = ["PhNBmk2vAVNU3AbWKavfGF", "5QSgdDAhURi5RqonpkLMJG", "WmTqL8dZcY3vNfJr5XeKpB"];
    expect(await madeOf(secret)).toEqual({ proof: made(secret, "comes in", 32, KEY), opens: made(secret, "opens the box", 16, KEY) });
    expect(await opensCards(list, way)).toBe(made(list, `opens the cards of ${way}`, 16, KEY));
    expect(await opensTheirCards(list)).toBe(made(list, "opens the cards of people", 16, KEY));
    const closed = made(list, "opens the answers", 32, KEY);
    expect(await forAnswers(list)).toEqual({ closed, open: openOf(closed) });
    expect({ link: await madeOf(secret), cards: await opensCards(list, way), people: await opensTheirCards(list), answers: await forAnswers(list) }).toMatchInlineSnapshot(`
      {
        "answers": {
          "closed": "C48JJqMyzWXETqKWE5PJWLECzpSGqEFEs2Y4woKTcBbJ",
          "open": "A8rb6z8BmEK2ZjbH1aDfDfCwXcjQR8GixBmSYGYYp6ao",
        },
        "cards": "UmzRjoLswL9fkMmKSPzcWk",
        "link": {
          "opens": "En5Km6fp2jyumPh8Lp15rN",
          "proof": "8yPyrqeHuSH1xnKCU2S3tGu6opfn7tvrn5ryz3epRAR4",
        },
        "people": "7R8BC65GWjBgjmvJnM159m",
      }
    `);
  });

  test("somebody comes to a map with their own key. Whoever sent it first shows what its address was made from, and everybody else something for this one place", async () => {
    const at = `${HUB}/${ADDRESS}`;
    const closed = made(OURS, `opens my box at ${at}`, 32);
    const opens = { closed, knows: made(OURS, `knows who fills my box at ${at}`, 32) };
    expect(await ownAt(OURS, HUB, ADDRESS)).toEqual({ proof: made(OURS, `changes maps/${NAME}`, 32), opens, open: openOf(closed) });
    const another = byChance(OWN);
    expect((await ownAt(another, HUB, ADDRESS)).proof).toBe(made(another, `comes in at ${at}`, 32));
    expect(await ownAt(OURS, HUB, ADDRESS)).toMatchInlineSnapshot(`
      {
        "open": "HVLfr4vSYubBJVVwoCBLqf48Eu2YJeajgLVTLaGK5VQ1",
        "opens": {
          "closed": "Ft8b4UGaHckFhLEgJNhcP4MwXshbRLHL1h4srknXsyp5",
          "knows": "5TL2mRXEPnhx3XKa9yAN4cgGKayd7apxTqZTBVvqdJ73",
        },
        "proof": "5Hac6rsqzVmk3BJf64QC5rCgCaW5bayUHgJWfXL7Zi4y",
      }
    `);
  });

  test("what somebody shows and knows is another one at every map and at every hub. Nobody can carry it on, and the way in which a hub is written changes nothing", async () => {
    const own = byChance(OWN);
    const all = await Promise.all([ownAt(own, HUB, ADDRESS), ownAt(own, HUB, byChance(KEY)), ownAt(own, "https://hub.example", ADDRESS), ownAt(byChance(OWN), HUB, ADDRESS)]);
    expect(new Set(all.flatMap(({ proof, open, opens }) => [proof, open, opens.closed, opens.knows])).size).toBe(16);
    expect(await ownAt(own, "https://SystemMapWiki.me/", ADDRESS)).toEqual(all[0]);
  });

  test("an invitation has a longer secret than a link, so everybody sees what it is. What both know for a yes comes from it", async () => {
    const [invitation, link] = [byChance(OWN), byChance(KEY)];
    expect([invitation, link, "", "no secret"].map(isInvitation)).toEqual([true, false, false, false]);
    expect(await madeOf(invitation)).toEqual({ proof: made(invitation, "comes in", 32), opens: made(invitation, "opens the box", 16) });
    expect(await saysYes(invitation)).toBe(made(invitation, "says yes", 32));
  });

  test("a window has two halves as somebody has them who comes with their own key, and they are made from its secret alone", async () => {
    const secret = "PhNBmk2vAVNU3AbWKavfGF";
    const [closed, knows] = [made(secret, "opens my box", 32, KEY), made(secret, "knows who fills my box", 32, KEY)];
    expect(await itsOwn(secret)).toEqual({ proof: made(secret, "comes in", 32, KEY), opens: { closed, knows }, open: openOf(closed) });
  });

  test("with what stands on somebody's card, two more things can be locked for whoever looks after the list: their next key, and the card of a window", async () => {
    const knows = byChance(OWN);
    expect([await saysAnotherKey(knows), await saysItsMine(knows)]).toEqual([made(knows, "another key", 32), made(knows, "a way in of mine", 32)]);
  });

  test("whoever has the first link to a map knows nothing of what whoever has sent it comes with", async () => {
    const { key } = await theirs(OURS, "maps", NAME);
    const { proof, open, opens } = await ownAt(OURS, HUB, ADDRESS);
    expect(new Set([key, ...Object.values(await madeOf(key)), proof, open, opens.closed, opens.knows]).size).toBe(7);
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
