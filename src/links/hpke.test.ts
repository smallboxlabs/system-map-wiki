// The first of these examples stands in RFC 9180, under A.1.2: with the same keys, the same bytes come out here. So somebody else can open with their own
// program what System Map Wiki has locked, and the other way round.

import { describe, expect, test } from "vitest";
import { type Both, openHalfOf, seal, unseal } from "./hpke.ts";

const hex = (digits: string): Uint8Array<ArrayBuffer> => Uint8Array.from(digits.replace(/\s/g, "").match(/../g) ?? [], (two) => parseInt(two, 16));
const digits = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");
const text = (words: string) => new TextEncoder().encode(words);

const RFC = {
  info: hex("4f6465206f6e2061204772656369616e2055726e"),
  once: { open: "0ad0950d9fb9588e59690b74f1237ecdf1d775cd60be2eca57af5a4b0471c91b", closed: "463426a9ffb42bb17dbe6044b9abd1d4e4d95f9041cef0e99d7824eef2b6f588" },
  to: { open: "9fed7e8c17387560e92cc6462a68049657246a09bfa8ade7aefe589672016366", closed: "c5eb01eb457fe6c6f57577c5413b931550a162c71a03ac8d196babbd4e5ce0fd" },
  psk: hex("0247fd33b913760fa1fa51e1892d9f307fbe65eb171e8132c2af18555a738b82"),
  pskId: hex("456e6e796e20447572696e206172616e204d6f726961"),
  aad: hex("436f756e742d30"),
  says: hex("4265617574792069732074727574682c20747275746820626561757479"),
  locked: "e52c6fed7f758d0cf7145689f21bc1be6ec9ea097fef4e959440012f4feb73fb611b946199e681f4cfc34db8ea",
};
const { info, psk, pskId, aad } = RFC;
const both: Both = { info, psk, pskId, aad };

describe("a lock with two halves", () => {
  test("is the one of RFC 9180, bit by bit, with the keys of its example", async () => {
    for (const half of [RFC.once, RFC.to]) expect(digits(await openHalfOf(hex(half.closed)))).toBe(half.open);
    expect(digits(await seal(RFC.says, hex(RFC.to.open), both, hex(RFC.once.closed)))).toBe(RFC.once.open + RFC.locked);
    expect(digits(await unseal(hex(RFC.once.open + RFC.locked), hex(RFC.to.closed), both))).toBe(digits(RFC.says));
  });

  test("opens for whoever has the closed half, and each time it is locked anew", async () => {
    const closed = crypto.getRandomValues(new Uint8Array(32));
    const to = await openHalfOf(closed);
    const [one, two] = [await seal(text("a box"), to, both), await seal(text("a box"), to, both)];
    expect(digits(one)).not.toBe(digits(two));
    for (const its of [one, two]) expect(await unseal(its, closed, both)).toEqual(text("a box"));
    expect(await unseal(await seal(new Uint8Array(), to, both), closed, both)).toEqual(new Uint8Array());
  });

  test("opens for nobody else: with another half, another secret, another place, or when a single bit is another one", async () => {
    const closed = hex(RFC.to.closed);
    const its = await seal(text("a box"), await openHalfOf(closed), both);
    const other = (bytes: Uint8Array<ArrayBuffer>, at = 0) => bytes.map((b, i) => (i === at ? b ^ 1 : b));
    await expect(unseal(its, crypto.getRandomValues(new Uint8Array(32)), both)).rejects.toThrow();
    for (const what of ["info", "psk", "pskId", "aad"] as const) await expect(unseal(its, closed, { ...both, [what]: other(both[what]) }), what).rejects.toThrow();
    for (const at of [0, 31, 32, its.length - 1]) await expect(unseal(other(its, at), closed, both), `${at}`).rejects.toThrow();
    for (const cut of [0, 1, 31, 32, 40]) await expect(unseal(its.slice(0, cut), closed, both), `${cut}`).rejects.toThrow();
  });

  test("a half with which everybody would have the same secret is none", async () => {
    for (const none of [new Uint8Array(32), Uint8Array.of(1, ...new Uint8Array(31))]) await expect(seal(text("a box"), none, both)).rejects.toThrow();
  });
});
