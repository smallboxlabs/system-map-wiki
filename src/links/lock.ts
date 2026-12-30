// Locks a map, and opens it again. It is locked on one computer and opened on another, in Node or in a browser, and both use these lines. They take
// only what both bring along. docs/links.md says how a locked map is written, so that somebody else can open one too.

import { inBytes, inLetters, KEY } from "./letters.ts";

export type No = { cannot: string };

const FORMAT = 1; // the first byte of everything that is locked. Whatever changes below gets a new number, and the old one stays readable. No address and no key changes with it
const IV = 12;
/** Our largest map has about 50,000 letters, and 17 kB when it is packed. The hub takes no more than these bytes. They can go up on any day, and never down. */
const MOST_LETTERS = 500_000;
export const MOST_BYTES = 128 * 1024;
export const TOO_LARGE = `This is too large for a link. It can have 500,000 letters, 500 pages, and ${MOST_BYTES / 1024} kB when it is packed. A map of only what matters for them is easier to read, too.`;

export const utf8 = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text);
export const sha256 = async (bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
/** Which version of something this is. The hub says the same one for what stands there, and nobody has to believe it: whoever has the bytes can say it, too. */
export const versionOf = async (locked: Uint8Array<ArrayBuffer>): Promise<string> => [...(await sha256(locked))].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** A few letters that stand for these words, and for no others. So somebody can say yes to exactly them. */
export const markOf = async (words: string): Promise<string> => inLetters(await sha256(utf8(words))).slice(0, 8);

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
/** The limits can go up one day, and then whoever has this version hears why a link doesn't open. */
export const LARGER = "This map is larger than this version of System Map Wiki can open. Perhaps the newest one can.";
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
    const text = await unpacked(packed);
    return text === null ? { cannot: LARGER } : { text };
  } catch {
    return { cannot: NO_MAP };
  }
}

/** Something small can unpack to something huge, and whoever has sent it may have wanted that. So it stops in time, and gives back null. */
async function unpacked(packed: ArrayBuffer): Promise<string | null> {
  const parts = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const letters = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  for (let next = await parts.read(); !next.done; next = await parts.read()) {
    text += letters.decode(next.value, { stream: true });
    if (text.length > MOST_LETTERS) {
      await parts.cancel();
      return null;
    }
  }
  return text + letters.decode();
}
