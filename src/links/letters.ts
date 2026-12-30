// Keys and addresses in letters and digits, as many as a link has to have. No sign stands among them at which a chat would cut a link off, or which a
// command would take for something else, and no two that look alike. Others call this base 58.

const LETTERS = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const EACH = BigInt(LETTERS.length);

/** How many bytes there are in an address, and in the key that stands in a link. In letters both are 22 long. */
export const [ADDRESS, KEY] = [16, 16];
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

/** Letters that nobody can guess. */
export const byChance = (size: number): string => inLetters(crypto.getRandomValues(new Uint8Array(size)));
