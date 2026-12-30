// How wide words are, and where they are broken.

import { LETTERS, WIDTHS } from "./letters.ts";
import type { Rect } from "./shapes.ts";

/** The four looks that words have in the picture. The page uses the same numbers. */
export const LOOKS = {
  name: { size: 14, line: 18, apart: 1.26, letters: WIDTHS.name },
  duty: { size: 19, line: 22, apart: 0, letters: WIDTHS.duty },
  say: { size: 14.5, line: 19, apart: 0, letters: WIDTHS.say },
  note: { size: 13, line: 17, apart: 0, letters: WIDTHS.say },
};
export type Look = keyof typeof LOOKS;

/** Lines of words. "x" is their left edge, and "y" what the letters of the first one stand on. */
export type Words = { x: number; y: number; look: Look; lines: string[] };

const AT = new Map([...LETTERS].map((l, i) => [l, i]));

export function widthOf(text: string, look: Look): number {
  const { size, apart, letters } = LOOKS[look];
  let sum = 0;
  for (const letter of text) sum += (widthOfLetter(letter, letters) * size) / 1000 + apart;
  return sum;
}

export const widest = (lines: readonly string[], look: Look): number => Math.max(0, ...lines.map((l) => widthOf(l, look)));

/** The rectangle in which they stand. */
export function areaOf({ x, y, look, lines }: Words): Rect {
  const { size, line } = LOOKS[look];
  return { x, y: y - size * 0.8, w: widest(lines, look), h: (lines.length - 1) * line + size * 1.05 };
}

function widthOfLetter(letter: string, letters: readonly number[]): number {
  const at = AT.get(letter) ?? AT.get(letter.normalize("NFD").charAt(0)); // é is as wide as e
  if (at !== undefined) return letters[at]!;
  return /\p{M}/u.test(letter) ? 0 : 1000; // a letter that our typefaces don't have
}

/** Breaks words into lines. A word that is longer than a line is cut, and three dots say that there is more than there is room for. */
export function broken(text: string, look: Look, most: { letters: number; width: number; lines: number }): string[] {
  const fits = (line: string) => [...line].length <= most.letters && widthOf(line, look) <= most.width;
  /** As many letters of a word as there is room for, and one at least. */
  const start = (word: string) => {
    let its = "";
    for (const letter of word) {
      if (its && !fits(its + letter)) break;
      its += letter;
    }
    return its;
  };
  const lines: string[] = [];
  for (let word of text.split(/\s+/).filter(Boolean)) {
    if (lines.length > most.lines) break; // nobody sees the others
    const longer = lines.length ? `${lines.at(-1)} ${word}` : "";
    if (longer && fits(longer)) {
      lines[lines.length - 1] = longer;
      continue;
    }
    for (let its = start(word); its !== word && lines.length <= most.lines; its = start(word)) {
      lines.push(its);
      word = word.slice(its.length);
    }
    lines.push(word);
  }
  if (lines.length <= most.lines) return lines;
  const kept = lines.slice(0, most.lines);
  let last = kept.pop() ?? "";
  while (last && !fits(`${last} …`)) last = last.includes(" ") ? last.slice(0, last.lastIndexOf(" ")) : [...last].slice(0, -1).join("");
  return [...kept, last ? `${last} …` : "…"];
}
