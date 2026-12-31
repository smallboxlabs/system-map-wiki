// The spare key: sixteen bytes by chance, on paper or where somebody keeps their passwords. The key that lies on their computers is made from it, and when one
// of these is lost, so is the next one. And it signs. A hub lets nobody change a lock without that, so whoever has found a computer can't lock its owner out.
// None of this may ever change: what somebody has written down has to work in ten years.

import { join } from "./hpke.ts";
import { madeFrom } from "./keys.ts";
import { byChance, fromBase64, inBase64, inBytes, inLetters, KEY, OWN } from "./letters.ts";
import { type No, sha256, utf8, versionOf } from "./lock.ts";

export const newSpare = (): string => byChance(KEY);

/** The key of somebody's computers: the first one, or after so many were locked out the next one. */
export const ownFrom = (spare: string, nth: number): Promise<string> => madeFrom(spare, `the key of my computers, ${nth}`, OWN, KEY);

/* ---------- on paper ---------- */

/** Nobody takes one of these for another one while they copy it by hand. Others call this Crockford's base 32. */
const ON_PAPER = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const [LONG, GROUP, CHECKS] = [28, 4, 10n]; // 128 bits, and ten more that notice a mistake
const checkOf = async (bytes: Uint8Array<ArrayBuffer>): Promise<bigint> => {
  const [first, second] = await sha256(bytes);
  return BigInt((first! << 2) | (second! >> 6));
};

export async function onPaper(spare: string): Promise<string> {
  const bytes = inBytes(spare, KEY)!;
  let rest = (bytes.reduce((all, byte) => (all << 8n) | BigInt(byte), 0n) << CHECKS) | (await checkOf(bytes));
  let letters = "";
  for (; letters.length < LONG; rest >>= 5n) letters = ON_PAPER[Number(rest & 31n)] + letters;
  return letters.match(new RegExp(`.{${GROUP}}`, "g"))!.join("-");
}

/** Small letters are as good as large ones, and so is an O for a zero, and an I or an L for a one. What stands between the groups doesn't matter. */
export async function fromPaper(typed: string): Promise<string | No> {
  const letters = typed.toUpperCase().replace(/[\s\p{Pd}]+/gu, "").replaceAll("O", "0").replace(/[IL]/g, "1");
  let all = 0n;
  for (const letter of letters) all = (all << 5n) | BigInt(Math.max(0, ON_PAPER.indexOf(letter)));
  if (letters.length !== LONG || [...letters].some((letter) => !ON_PAPER.includes(letter)) || all >> (128n + CHECKS)) return { cannot: "This is no spare key. It has 28 letters and digits, in seven groups of four." };
  const bytes = Uint8Array.from({ length: KEY }, (_, i) => Number((all >> (CHECKS + BigInt(8 * (KEY - 1 - i)))) & 255n));
  return (await checkOf(bytes)) === (all & ((1n << CHECKS) - 1n)) ? inLetters(bytes) : { cannot: "One of the letters isn't right. Compare it with your spare key once more." };
}

/* ---------- signing ---------- */

const ED25519 = "Ed25519";
const PKCS8 = Uint8Array.of(0x30, 0x2e, 2, 1, 0, 0x30, 5, 6, 3, 0x2b, 0x65, 0x70, 4, 0x22, 4, 0x20); // what stands in front of 32 bytes, so that others take them for such a key
const closedHalf = async (spare: string) => crypto.subtle.importKey("pkcs8", join(PKCS8, inBytes(await madeFrom(spare, "signs", OWN, KEY), OWN)!), ED25519, true, ["sign"]);

/** The open half, in base 64, as the hub reads it. Their computers know it, and can't sign with it. */
export async function signerOf(spare: string): Promise<string> {
  const { x } = await crypto.subtle.exportKey("jwk", await closedHalf(spare));
  return inBase64(fromBase64(x!.replaceAll("-", "+").replaceAll("_", "/")));
}

export const [ANOTHER_KEY, ANOTHER_OWNER] = ["another key", "another owner"] as const;
/** "its" says for exactly what this is, one thing on each line. So nobody can use it for anything else. */
export const signedWith = async (spare: string, what: typeof ANOTHER_KEY | typeof ANOTHER_OWNER, its: readonly (string | number)[]): Promise<string> =>
  inBase64(new Uint8Array(await crypto.subtle.sign(ED25519, await closedHalf(spare), utf8([`system-map-wiki: ${what}`, ...its].join("\n")))));

/**
 * What the hub keeps at a place of theirs, so that only their spare key puts another key there. It is another one at every map, so it doesn't show the hub which
 * places belong together. Whoever uses the spare key shows the salt and the open half, and the hub sees that this is the guard.
 */
export async function guardAt(own: string, hub: string, address: string, signer: string): Promise<{ salt: string; guard: string }> {
  const salt = await madeFrom(own, `guards my place at ${new URL(hub).origin}/${address}`, OWN);
  return { salt, guard: await versionOf(utf8(signer + salt)) };
}
