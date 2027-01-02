// Locks a map, and opens it again. It is locked on one computer and opened on another, in Node or in a browser, and both use these lines. They take
// only what both bring along. docs/links.md says how a locked map is written, so that somebody else can open one too.

import { type Both, seal, unseal } from "./hpke.ts";
import { inBytes, inLetters, KEY, OWN } from "./letters.ts";

export type No = { cannot: string };

/** What opens something: one key that both sides know. Or the closed half of somebody's own two, and with it a secret that those know who may lock something for them. */
export type Opens = string | { closed: string; knows: string };
/** And what locks it. */
export type Locks = string | { open: string; knows: string };

const [ONE_KEY, TWO_HALVES] = [1, 2]; // the first byte of everything that is locked. Whatever changes below gets a new number, and the old ones stay readable. No address and no key changes with it
const IV = 12;
/** Our largest map has about 50,000 letters, and 17 kB when it is packed. The hub takes no more than these bytes. They can go up on any day, and never down. */
export const MOST_BYTES = 128 * 1024;
type Most = { letters: number; bytes: number };
const A_MAP: Most = { letters: 500_000, bytes: MOST_BYTES };
/** One question, or one answer. */
export const A_PIECE: Most = { letters: 40_000, bytes: 16 * 1024 };
export const TOO_LARGE = `This is too large for a link. It can have 500,000 letters, 500 pages, and ${MOST_BYTES / 1024} kB when it is packed. A map of only what matters for them is easier to read, too.`;

const TOO_LONG = "This is too long for a link. Say it shorter.";

export const utf8 = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text);
export const sha256 = async (bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
/** Which version of something this is. The hub says the same one for what stands there, and nobody has to believe it: whoever has the bytes can say it, too. */
export const versionOf = async (locked: Uint8Array<ArrayBuffer>): Promise<string> => [...(await sha256(locked))].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** A few letters that stand for these words, and for no others. So somebody can say yes to exactly them. */
export const markOf = async (words: string): Promise<string> => inLetters(await sha256(utf8(words))).slice(0, 8);

type Bytes = Uint8Array<ArrayBuffer>;
const aes = (key: Bytes, may: "encrypt" | "decrypt") => crypto.subtle.importKey("raw", key, "AES-GCM", false, [may]);
/** It isn't locked, but nobody can change it without being noticed: the format, and for something that has a place among others, that place. */
const known = (format: number, where: string) => new Uint8Array([format, ...utf8(where)]);

/** Twelve bytes by chance, and what is locked behind them (AES-GCM). */
async function withOneKey(packed: Bytes, key: string, where: string): Promise<Bytes> {
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const locked = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: known(ONE_KEY, where) }, await aes(inBytes(key, KEY)!, "encrypt"), packed);
  return new Uint8Array(await new Blob([iv, locked]).arrayBuffer());
}
const openedWithOneKey = async (its: Bytes, key: string, where: string): Promise<Bytes> =>
  new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: its.subarray(0, IV), additionalData: known(ONE_KEY, where) }, await aes(inBytes(key, KEY)!, "decrypt"), its.subarray(IV)));

const OURS = utf8("system-map-wiki");
/** What both sides know of something that is locked with two halves (HPKE). */
const both = (knows: string, where: string): Both => ({ info: OURS, pskId: OURS, psk: inBytes(knows, OWN)!, aad: known(TWO_HALVES, where) });

/**
 * The format, and behind it the text, packed (gzip) and locked with what this one opens. It locks nothing that couldn't be opened again. What is locked for
 * one place "where" doesn't open at another one.
 */
export async function lock(text: string, key: Locks, where = "", most = A_MAP): Promise<Bytes> {
  const packed = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  const isOne = typeof key === "string";
  const locked = isOne ? await withOneKey(packed, key, where) : await seal(packed, inBytes(key.open, OWN)!, both(key.knows, where));
  const all = new Uint8Array(await new Blob([Uint8Array.of(isOne ? ONE_KEY : TWO_HALVES), locked]).arrayBuffer());
  if (text.length > most.letters || all.length > most.bytes) throw new Error(most === A_MAP ? TOO_LARGE : TOO_LONG);
  return all;
}

/** Whether anybody can lock something for whoever has the other half of this one. There are a few with which nobody can, and no app makes those. */
export const canLockFor = (open: string): Promise<boolean> => lock("", { open, knows: open }).then(() => true, () => false);

export const DOESNT_FIT = "This key doesn't open the map. Perhaps a letter of the link got lost on its way, so ask for the whole link again.";
const TOO_NEW = "This map was locked by a newer version of System Map Wiki than this one. The newest one opens it.";
export const NO_MAP = "What stands here isn't a map that this version of System Map Wiki can open. Perhaps the newest one can.";
/** The limits can go up one day, and then whoever has this version hears why a link doesn't open. */
export const LARGER = "This map is larger than this version of System Map Wiki can open. Perhaps the newest one can.";
const TOO_OLD = "This browser is too old to open the map. A newer one can.";

export async function unlock(locked: Bytes, key: Opens, where = "", most = A_MAP): Promise<{ text: string } | No> {
  if (typeof DecompressionStream === "undefined") return { cannot: TOO_OLD };
  const isOne = typeof key === "string";
  if (locked[0] !== (isOne ? ONE_KEY : TWO_HALVES)) return { cannot: locked.length > IV && locked[0]! > TWO_HALVES ? TOO_NEW : NO_MAP };
  let packed: Bytes;
  try {
    packed = isOne ? await openedWithOneKey(locked.subarray(1), key, where) : await unseal(locked.subarray(1), inBytes(key.closed, OWN)!, both(key.knows, where));
  } catch {
    return { cannot: DOESNT_FIT };
  }
  try {
    const text = await unpacked(packed, most.letters);
    return text === null ? { cannot: LARGER } : { text };
  } catch {
    return { cannot: NO_MAP };
  }
}

/** Something small can unpack to something huge, and whoever has sent it may have wanted that. So it stops in time, and gives back null. */
async function unpacked(packed: Bytes, most: number): Promise<string | null> {
  const parts = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const letters = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  for (let next = await parts.read(); !next.done; next = await parts.read()) {
    text += letters.decode(next.value, { stream: true });
    if (text.length > most) {
      await parts.cancel();
      return null;
    }
  }
  return text + letters.decode();
}
