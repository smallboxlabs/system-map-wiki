// Keys and addresses in letters and digits, as many as a link has to have. No sign stands among them at which a chat would cut a link off, or which a
// command would take for something else, and no two that look alike. Others call this base 58.

export const LETTERS = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const EACH = BigInt(LETTERS.length);

/** How many bytes there are in the key that stands in a link: 22 letters. */
export const KEY = 16;
/** And in somebody's own key, and in the proof that something is theirs: 44 letters. */
export const OWN = 32;

const howMany = (bytes: number) => Math.ceil((bytes * 8) / Math.log2(LETTERS.length));

/** For the same number of bytes always the same number of letters. */
export function inLetters(bytes: Uint8Array): string {
  let rest = bytes.reduce((all, byte) => all * 256n + BigInt(byte), 0n);
  let letters = "";
  for (let left = howMany(bytes.length); left > 0; left--) {
    letters = LETTERS[Number(rest % EACH)] + letters;
    rest /= EACH;
  }
  return letters;
}

/** The bytes again, or null when these aren't letters for that many. */
export function inBytes(letters: string, size: number): Uint8Array<ArrayBuffer> | null {
  if (letters.length !== howMany(size)) return null;
  let all = 0n;
  for (const letter of letters) {
    const at = LETTERS.indexOf(letter);
    if (at < 0) return null;
    all = all * EACH + BigInt(at);
  }
  if (all >> BigInt(size * 8)) return null;
  const bytes = new Uint8Array(size);
  for (let i = size - 1; i >= 0; i--) {
    bytes[i] = Number(all & 255n);
    all >>= 8n;
  }
  return bytes;
}

/** Longer things go as others write them, in base 64. */
export function inBase64(bytes: Uint8Array): string {
  let text = "";
  for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...bytes.subarray(at, at + 8192)); // all at once would be too many for one call
  return btoa(text);
}
/** Nothing, when it is no such text. */
export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  try {
    return Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
  } catch {
    return new Uint8Array();
  }
}

/** Letters that nobody can guess. */
export const byChance = (size: number): string => inLetters(crypto.getRandomValues(new Uint8Array(size)));
