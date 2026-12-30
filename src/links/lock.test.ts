// What is locked today has to open in every later version, so some of this is written down letter by letter: whoever makes one of those tests fail
// has made links that people have already sent somewhere lead to nothing.

import { gzipSync } from "node:zlib";
import * as fc from "fast-check";
import { describe, expect, test, vi } from "vitest";
import { ADDRESS, byChance, inBytes, inLetters, KEY, OWN } from "./letters.ts";
import { keyTo, listOf, lock, NO_MAP, proofFor, unlock } from "./lock.ts";

const OURS = "HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu"; // no key of anybody
const AT = "6Tn4GkB2eHcSVRSQ5zbmNZ";
const EASY = "1111111111111111111112"; // a key to try with: the number 1

const locked = async (text: string, key = EASY) => lock(text, key);
const changed = (bytes: Uint8Array<ArrayBuffer>, at: number, to = (b: number) => b ^ 1) => bytes.map((b, i) => (i === at ? to(b) : b));

/** Locks what is no text that this app would have packed, as somebody else could. */
async function lockedByHand(packed: Uint8Array<ArrayBuffer>, format = 1): Promise<Uint8Array<ArrayBuffer>> {
  const [iv, head] = [crypto.getRandomValues(new Uint8Array(12)), Uint8Array.of(format)];
  const key = await crypto.subtle.importKey("raw", inBytes(EASY, KEY)!, "AES-GCM", false, ["encrypt"]);
  return new Uint8Array(await new Blob([head, iv, await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: head }, key, packed)]).arrayBuffer());
}

describe("letters [system-map: parts/links]", () => {
  test("bytes become letters and digits, always as many, and the same bytes again", () => {
    fc.assert(
      fc.property(fc.constantFrom(ADDRESS, OWN).chain((size) => fc.uint8Array({ minLength: size, maxLength: size })), (bytes) => {
        const letters = inLetters(bytes);
        expect(letters).toMatch(/^[1-9A-HJ-NP-Za-km-z]+$/);
        expect(letters).toHaveLength(bytes.length === OWN ? 44 : 22);
        expect(inBytes(letters, bytes.length)).toEqual(new Uint8Array(bytes));
      }),
    );
    expect(inLetters(new Uint8Array(16))).toBe("1".repeat(22));
    expect(inLetters(new Uint8Array(16).fill(255))).toBe("YcVfxkQb6JRzqk5kF2tNLv");
  });
  test("what isn't letters for that many bytes is none", () => {
    for (const wrong of ["", "1", "1".repeat(21), "1".repeat(23), `${"1".repeat(21)}0`, `${"1".repeat(21)}-`, `${"1".repeat(21)}ä`, "z".repeat(22), "YcVfxkQb6JRzqk5kF2tNLw"]) expect([wrong, inBytes(wrong, KEY)]).toEqual([wrong, null]);
  });
  test("by chance they are never the same", () => {
    const all = Array.from({ length: 500 }, () => byChance(ADDRESS));
    expect(new Set(all).size).toBe(500);
    expect(all.filter((a) => inBytes(a, ADDRESS) === null)).toEqual([]);
  });
});

describe("the keys that come from somebody's own one", () => {
  test("are the same ones in every version", async () => {
    expect([await keyTo(OURS, AT), await proofFor(OURS, AT), await listOf(OURS)]).toMatchInlineSnapshot(`
      [
        "BQciwU3iSS9Pna4Bf952B6",
        "892Qv1gPNqnwWhzLumSfsYkEVy1nTMSTa7BjYrhvd5an",
        "L9VmcmZo1RMR4shG6vpF89",
      ]
    `);
  });
  test("are what HKDF makes of it, as docs/links.md says it for others", async () => {
    const { hkdfSync } = await import("node:crypto");
    const made = (forWhat: string, size: number) => inLetters(new Uint8Array(hkdfSync("sha256", inBytes(OURS, OWN)!, new Uint8Array(), `system-map-wiki 1: ${forWhat}`, size)));
    expect(await keyTo(OURS, AT)).toBe(made(`opens ${AT}`, 16));
    expect(await proofFor(OURS, AT)).toBe(made(`changes ${AT}`, 32));
    expect(await listOf(OURS)).toBe(made("the list", 16));
  });
  test("are different for every address, for every purpose and for everybody", async () => {
    const [own, other] = [byChance(OWN), byChance(OWN)];
    const [here, there] = [byChance(ADDRESS), byChance(ADDRESS)];
    const all = await Promise.all([keyTo(own, here), keyTo(own, there), keyTo(other, here), listOf(own), listOf(other)]);
    expect(new Set([...all, ...(await Promise.all([proofFor(own, here), proofFor(own, there), proofFor(other, here)]))]).size).toBe(8);
  });
  test("don't come from something else than a key", async () => {
    for (const wrong of ["", "a key", EASY]) await expect(keyTo(wrong, AT)).rejects.toThrow("no key of System Map Wiki");
  });
});

describe("locking and opening [system-map: arrows/open-this-link]", () => {
  test("what was locked comes out as it went in", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ unit: "binary", maxLength: 300 }).map((s) => s.toWellFormed()), async (text) => {
        const key = byChance(KEY);
        expect(await unlock(await lock(text, key), key)).toEqual({ text });
      }),
      { numRuns: 60 },
    );
    const long = "Ä 記事 🙂\r\n".repeat(60_000);
    expect(await unlock(await locked(long), EASY)).toEqual({ text: long });
  });
  test("a packet from the first day opens [system-map: parts/links]", async () => {
    const first = "AShc3E8q61I3XLGPPJMNGM0SObuDl154wcwZH6XnxE2A2beRh0HEZJdExCSmu2uyHE/yUf0OpJccJF82OGJkAliWB6MEkjOU0oZpwy7d70MAb6KfU7FkCW59Xos="; // 30 December 2026
    expect(await unlock(new Uint8Array(Buffer.from(first, "base64")), EASY)).toEqual({ text: "Somebody has put this link into a document." });
  });
  test("it is small, and says nothing of what it is", async () => {
    const text = "Anna asks who has the last word. ".repeat(400);
    const its = await locked(text);
    expect(its.length).toBeLessThan(text.length / 20);
    expect(Buffer.from(its).toString("latin1")).not.toContain("Anna");
  });
  test("the same text never looks the same twice", async () => {
    const [a, b] = [await locked("the same"), await locked("the same")];
    expect(a).not.toEqual(b);
  });
  test("with another key it doesn't open, and neither when a single bit is different anywhere", async () => {
    const its = await locked("Only one of them gets the room.");
    expect(await unlock(its, byChance(KEY))).toEqual({ cannot: expect.stringContaining("This key doesn't open the map") });
    expect(await unlock(its, "half a key")).toEqual({ cannot: expect.stringContaining("This key doesn't open the map") });
    for (let at = 1; at < its.length; at++) expect([at, await unlock(changed(its, at), EASY)]).toEqual([at, { cannot: expect.stringContaining("This key doesn't open the map") }]);
    for (const shorter of [its.length - 1, 30, 14, 13]) expect(await unlock(its.slice(0, shorter), EASY)).toHaveProperty("cannot");
  });
  test("what a newer version has locked says that, and what was never locked is no map", async () => {
    expect(await unlock(changed(await locked("x"), 0, () => 2), EASY)).toEqual({ cannot: expect.stringContaining("a newer version") });
    for (const none of [[], [0], [1], Array.from("<!doctype html><p>Please sign in</p>", (l) => l.charCodeAt(0) & 1)]) expect(await unlock(Uint8Array.from(none), EASY)).toHaveProperty("cannot");
  });
  test("a browser that is too old to unpack it says that, and nothing about the map", async () => {
    const its = await locked("x");
    vi.stubGlobal("DecompressionStream", undefined);
    try {
      expect(await unlock(its, EASY)).toEqual({ cannot: "This browser is too old to open the map. A newer one can." });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("something small that would unpack to something huge isn't unpacked", async () => {
    const huge = await lockedByHand(new Uint8Array(gzipSync(Buffer.alloc(200_000_000, "a"))));
    expect(huge.length).toBeLessThan(256 * 1024);
    const before = process.memoryUsage().rss;
    expect(await unlock(huge, EASY)).toEqual({ cannot: NO_MAP });
    expect(process.memoryUsage().rss - before).toBeLessThan(120_000_000);
  });
  test("what nobody could open again isn't locked", async () => {
    await expect(locked("a".repeat(1_000_001))).rejects.toThrow("This is too large for a link");
    const noise = Array.from({ length: 6000 }, () => byChance(OWN)).join("");
    await expect(locked(noise)).resolves.toBeInstanceOf(Uint8Array);
    await expect(locked(noise + noise)).rejects.toThrow(/^This is too large for a link\. It can have a million letters, a thousand pages, and 256 kB when it is packed\./);
  });
  test("what was packed wrongly, or is no text, is no map either", async () => {
    for (const packed of [new Uint8Array(0), Uint8Array.of(1, 2, 3), new Uint8Array(gzipSync(Uint8Array.of(0xff, 0xfe, 0x80))), new Uint8Array(gzipSync("half of it")).slice(0, 15)]) expect(await unlock(await lockedByHand(packed), EASY)).toEqual({ cannot: NO_MAP });
  });
});
