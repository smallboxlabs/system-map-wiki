// What is locked today has to open in every later version, so some of this is written down letter by letter: whoever makes one of those tests fail
// has made links that people have already sent somewhere lead to nothing.

import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import * as fc from "fast-check";
import { describe, expect, test, vi } from "vitest";
import { openHalfOf } from "./hpke.ts";
import { byChance, inBytes, inLetters, KEY, OWN } from "./letters.ts";
import { LARGER, lock, NO_MAP, unlock, versionOf } from "./lock.ts";

const EASY = "1111111111111111111112"; // a key to try with: the number 1

const closed = byChance(OWN);
const knows = byChance(OWN);
const TWO = { closed: { closed, knows }, open: { open: inLetters(await openHalfOf(inBytes(closed, OWN)!)), knows } }; // the two halves of somebody's own key

const locked = async (text: string, key = EASY) => lock(text, key);
const changed = (bytes: Uint8Array<ArrayBuffer>, at: number, to = (b: number) => b ^ 1) => bytes.map((b, i) => (i === at ? to(b) : b));

/** Locks what is no text that this app would have packed, as somebody else could. */
async function lockedByHand(packed: Uint8Array<ArrayBuffer>, format = 1): Promise<Uint8Array<ArrayBuffer>> {
  const [iv, head] = [crypto.getRandomValues(new Uint8Array(12)), Uint8Array.of(format)];
  const key = await crypto.subtle.importKey("raw", inBytes(EASY, KEY)!, "AES-GCM", false, ["encrypt"]);
  return new Uint8Array(await new Blob([head, iv, await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: head }, key, packed)]).arrayBuffer());
}

describe("letters [system-map: parts/links]", () => {
  test("bytes become letters and digits, always as many, and the same bytes again", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(KEY, OWN).chain((size) => fc.uint8Array({ minLength: size, maxLength: size })), (bytes) => {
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
    const all = Array.from({ length: 500 }, () => byChance(KEY));
    expect(new Set(all).size).toBe(500);
    expect(all.filter((a) => inBytes(a, KEY) === null)).toEqual([]);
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
    const long = "Ä 記事 🙂\r\n".repeat(50_000);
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
    for (const key of [EASY, TWO.closed]) expect(await unlock(changed(await locked("x"), 0, () => 3), key)).toEqual({ cannot: "This map was locked by a newer version of System Map Wiki than this one. The newest one opens it." });
    for (const none of [[], [0], [1], Array.from("<!doctype html><p>Please sign in</p>", (l) => l.charCodeAt(0) & 1)]) expect(await unlock(Uint8Array.from(none), EASY)).toHaveProperty("cannot");
  });
  test("for somebody else it is locked with the open half of their key, and with a secret that only those know who may do that [system-map: parts/links]", async () => {
    const its = await lock("Come in", TWO.open, "a place");
    expect(its[0]).toBe(2);
    expect(await unlock(its, TWO.closed, "a place")).toEqual({ text: "Come in" });
    const wrong = [{ ...TWO.closed, knows: byChance(OWN) }, { ...TWO.closed, closed: byChance(OWN) }];
    for (const key of wrong) expect(await unlock(its, key, "a place")).toEqual({ cannot: expect.stringContaining("This key doesn't open the map") });
    expect(await unlock(its, TWO.closed, "another place")).toHaveProperty("cannot");
    for (const at of [1, 33, its.length - 1]) expect(await unlock(changed(its, at), TWO.closed, "a place")).toHaveProperty("cannot");
    expect([await unlock(its, EASY, "a place"), await unlock(await locked("x"), TWO.closed)]).toEqual([{ cannot: NO_MAP }, { cannot: NO_MAP }]); // each of them has its own way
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
    expect(huge.length).toBeLessThan(256 * 1024); // the hub of a stranger can give out more than ours takes
    const before = process.memoryUsage().rss;
    expect(await unlock(huge, EASY)).toEqual({ cannot: LARGER });
    expect(process.memoryUsage().rss - before).toBeLessThan(120_000_000);
    expect(LARGER).toBe("This map is larger than this version of System Map Wiki can open. Perhaps the newest one can."); // one day more may fit into a link
  });
  test("what nobody could open again isn't locked", async () => {
    await expect(locked("a".repeat(500_000))).resolves.toBeInstanceOf(Uint8Array);
    await expect(locked("a".repeat(500_001))).rejects.toThrow("This is too large for a link");
    const noise = Array.from({ length: 3000 }, () => byChance(OWN)).join("");
    await expect(locked(noise)).resolves.toBeInstanceOf(Uint8Array);
    await expect(locked(noise + noise)).rejects.toThrow(/^This is too large for a link\. It can have 500,000 letters, 500 pages, and 128 kB when it is packed\./);
  });
  test("its version is its SHA-256, so everybody who has it can say it [system-map: arrows/give-me-a-link]", async () => {
    const its = await locked("x");
    expect(await versionOf(its)).toBe(createHash("sha256").update(its).digest("hex"));
  });
  test("what was packed wrongly, or is no text, is no map either", async () => {
    for (const packed of [new Uint8Array(0), Uint8Array.of(1, 2, 3), new Uint8Array(gzipSync(Uint8Array.of(0xff, 0xfe, 0x80))), new Uint8Array(gzipSync("half of it")).slice(0, 15)]) expect(await unlock(await lockedByHand(packed), EASY)).toEqual({ cannot: NO_MAP });
  });
});
