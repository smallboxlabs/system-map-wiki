// Letters that no screen shows. One or two of them join the signs of a family, or part a long word, and people need those. With the others somebody can
// write whole sentences behind everybody's back, because an AI reads them all the same.

/** Marks that turn the words behind them round: with those a page shows something else than what stands there. */
const TURNING = /[\u202A-\u202E\u2066-\u2069]/g;

/** The flags of England, Scotland and Wales are a black one, and behind it the letters of the country, which nobody sees. No others are written like that. */
const FLAGS = ["gbeng", "gbsct", "gbwls"].map((country) => `\u{1F3F4}${[...country].map((l) => String.fromCodePoint(0xe0000 + l.codePointAt(0)!)).join("")}\u{E007F}`);

/** Three in a row, which nothing that people write needs, and one alone when it says something by itself. What has no picture stands in a list of Unicode's. */
const HIDDEN = new RegExp(`(${FLAGS.join("|")})|\\p{Default_Ignorable_Code_Point}{3,}|[\\u{E0000}-\\u{E00FF}\\u{E01F0}-\\u{E0FFF}]`, "gu");

export const onlySeen = (text: string): string => text.replace(HIDDEN, (_, flag?: string) => flag ?? "").replace(TURNING, "");

/** Where the first of them stands with which somebody can write, or null. */
export function hiddenAt(text: string): number | null {
  for (const { index, 1: flag } of text.matchAll(HIDDEN)) if (flag === undefined) return index;
  return null;
}
