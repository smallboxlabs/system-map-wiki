// Locks a map, and opens it again. It is locked on one computer and opened on another, in Node or in a browser, and both use these lines. They take
// only what both bring along. docs/links.md says how a locked map is written, so that somebody else can open one too.

import { inBytes, inLetters, KEY, OWN } from "./letters.ts";

export type No = { cannot: string };

const FORMAT = 1; // the first byte of everything that is locked. Whatever changes below gets a new number, and the old one stays readable
const IV = 12;
/** Our largest map has about 50,000 letters, and 17 kB when it is packed. The hub takes no more than these bytes. */
const MOST_LETTERS = 1_000_000;
export const MOST_BYTES = 256 * 1024;
export const TOO_LARGE = `This is too large for a link. It can have a million letters, a thousand pages, and ${MOST_BYTES / 1024} kB when it is packed. A map of only what matters for them is easier to read, too.`;

const utf8 = (text: string) => new TextEncoder().encode(text);

/* ---------- keys ---------- */

/** Another key for every purpose, made from somebody's own one (HKDF). None of them tells anything about the own one, or about another. */
async function madeFrom(own: string, forWhat: string, size: number): Promise<string> {
  const its = inBytes(own, OWN);
  if (!its) throw new Error("This is no key of System Map Wiki.");
  const all = await crypto.subtle.importKey("raw", its, "HKDF", false, ["deriveBits"]);
  const info = utf8(`system-map-wiki ${FORMAT}: ${forWhat}`);
  return inLetters(new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info }, all, size * 8)));
}

/** The key that stands in the link to one address, and opens what stands there. */
export const keyTo = (own: string, address: string): Promise<string> => madeFrom(own, `opens ${address}`, KEY);
/** Whoever has this one may change what stands at one address. The hub gets it, and it is good for nothing else. */
export const proofFor = (own: string, address: string): Promise<string> => madeFrom(own, `changes ${address}`, OWN);
/** Where the list stands of everything that somebody has sent. */
export const listOf = (own: string): Promise<string> => madeFrom(own, "the list", KEY);

/* ---------- locking and opening ---------- */

const aes = (key: Uint8Array<ArrayBuffer>, may: "encrypt" | "decrypt") => crypto.subtle.importKey("raw", key, "AES-GCM", false, [may]);
const head = Uint8Array.of(FORMAT); // it isn't locked, but nobody can change it without being noticed

/** The format, twelve bytes by chance, and behind them the text, packed (gzip) and locked (AES-GCM). It locks nothing that couldn't be opened again. */
export async function lock(text: string, key: string): Promise<Uint8Array<ArrayBuffer>> {
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const packed = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  const locked = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: head }, await aes(inBytes(key, KEY)!, "encrypt"), packed);
  const all = new Uint8Array(await new Blob([head, iv, locked]).arrayBuffer());
  if (text.length > MOST_LETTERS || all.length > MOST_BYTES) throw new Error(TOO_LARGE);
  return all;
}

const DOESNT_FIT = "This key doesn't open the map. Perhaps a letter of the link got lost on its way, so ask for the whole link again.";
const TOO_NEW = "This map was locked by a newer version of System Map Wiki than this one.";
export const NO_MAP = "What stands here isn't a map.";
const TOO_OLD = "This browser is too old to open the map. A newer one can.";

export async function unlock(locked: Uint8Array<ArrayBuffer>, key: string): Promise<{ text: string } | No> {
  if (typeof DecompressionStream === "undefined") return { cannot: TOO_OLD };
  if (locked[0] !== FORMAT) return { cannot: locked.length > IV && locked[0]! > FORMAT ? TOO_NEW : NO_MAP };
  const its = inBytes(key, KEY);
  if (!its) return { cannot: DOESNT_FIT };
  let packed: ArrayBuffer;
  try {
    packed = await crypto.subtle.decrypt({ name: "AES-GCM", iv: locked.subarray(1, 1 + IV), additionalData: head }, await aes(its, "decrypt"), locked.subarray(1 + IV));
  } catch {
    return { cannot: DOESNT_FIT };
  }
  try {
    return { text: await unpacked(packed) };
  } catch {
    return { cannot: NO_MAP };
  }
}

/** Something small can unpack to something huge, and whoever has sent it may have wanted that. So it stops in time. */
async function unpacked(packed: ArrayBuffer): Promise<string> {
  const parts = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const letters = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  for (let next = await parts.read(); !next.done; next = await parts.read()) {
    text += letters.decode(next.value, { stream: true });
    if (text.length > MOST_LETTERS) {
      await parts.cancel();
      throw new Error("That is more than a map.");
    }
  }
  return text + letters.decode();
}
