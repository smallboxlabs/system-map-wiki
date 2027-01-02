// How somebody sees a map, as a small file. This page writes one, other programs can show the map in the same way, and an AI can write one in a chat. It names a map, and never
// has one in it, and the page never writes a key there.

import { nameFrom, nameIn } from "../core/index.ts";
import { type Link, LONGEST_NAME, readLink } from "../links/index.ts";
import { type Looks, looksFrom, notOpen, SEEN_AS } from "./looks.ts";

export type LooksFile = {
  /** Where the map stands. Empty, when the file doesn't say it: then the map came from a file, too, or an AI has written this one. */
  of: string;
  name: string;
  looks: Looks;
};

const STYLES: Record<Looks["signs"], string> = { signs: "explicit-signs", lines: "dotted-lines", both: "both" };
const MOST = 100_000; // letters, and whatever is longer is something else

const short = (name: string): string => [...nameIn(name)].slice(0, LONGEST_NAME).join("");
export const fileOfLooks = (name: string): string => `${nameFrom(name) || "map"}.smv`;

/** Nothing is open there, so only what always stands out has its name in it. */
export function asAFile({ of, name }: Omit<LooksFile, "looks">, looks: Looks): string {
  const { junctions, signs, words, names, colours, focus, circle, whole } = notOpen(looks);
  const appearance = { junctions, arrowStyle: STYLES[signs], arrowWords: words, boxNames: names, groupColours: colours, focus: focus || null, circle: circle || null, wholePicture: whole };
  return `${JSON.stringify({ map: of || null, name: short(name), appearance }, null, 2)}\n`;
}

/** What such a file says, also with the words of a chat around it. Null: it is none. Whatever isn't known there is passed over. */
export function fromALooksFile(text: string): LooksFile | null {
  const its = text.length > MOST ? null : inBraces(text);
  const how = isNamed(its) ? its.appearance : null;
  if (!isNamed(its) || !isNamed(how)) return null;
  const wordsIn = (one: unknown) => (typeof one === "string" ? one : "");
  const { junctions, arrowStyle, arrowWords: words, boxNames: names, groupColours, groupColors, focus, circle, wholePicture: whole } = how;
  const signs = SEEN_AS.find((one) => STYLES[one] === arrowStyle);
  return { of: wordsIn(its.map).trim(), name: short(wordsIn(its.name)), looks: looksFrom({ junctions, signs, words, names, colours: groupColours ?? groupColors, focus, circle, whole }) };
}

function inBraces(text: string): unknown {
  try {
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
}
const isNamed = (its: unknown): its is Record<string, unknown> => typeof its === "object" && its !== null && !Array.isArray(its);

/* ---------- which map it is for ---------- */

/** Was it made for the map with this name? One that says no name can be for every map. */
export const isFor = ({ name }: Pick<LooksFile, "name">, its: string): boolean => !name || short(its) === name;

/** Where somebody opens it. "own" is what the map is called that this wiki keeps, and "inHand" the same of one from a file that is open in this window. Null: there is none, and a hub never has one of its own. */
export type Around = { origin: string; own: string | null; inHand: string | null };
/** "asks": the map can stand here, and only the link to it is missing. */
export type Leads = { link: Link } | { at: "its own" | "in hand" } | { asks: true } | { says: string };

const isThisComputer = ({ hostname }: URL) => hostname === "127.0.0.1" || hostname === "localhost";

/** It goes to another website with nobody, and says only where that map stands. Anybody can write such a file. */
export function leadsTo({ of, name }: Omit<LooksFile, "looks">, { origin, own, inHand }: Around): Leads {
  const at = /^https?:/i.test(of) && URL.canParse(of) ? new URL(of) : null;
  const isIt = (its: string | null) => its !== null && isFor({ name }, its);
  if (!at) {
    if (isIt(inHand)) return { at: "in hand" };
    if (isIt(own)) return { at: "its own" };
    return own === null ? { asks: true } : { says: `This file is for "${name}", and the map here is "${short(own)}". Open that one first, and then the file there, under "How it looks".` };
  }
  if (at.origin === origin) {
    if (own !== null) return { at: "its own" };
    const link = readLink(of);
    return "cannot" in link || !link.secret ? { asks: true } : { link };
  }
  if (name && isIt(own) && isThisComputer(at)) return { at: "its own" }; // a wiki on somebody's own computer can have stood at another address before
  return { says: `This file is for a map at ${at.origin}. Open that map first, and then the file there, under "How it looks".` };
}
