// What the browser remembers for whoever sits in front of it: their name, which questions were theirs, and at a link what they have seen there. It is
// about them, and says nothing about the system. Where a browser remembers nothing, everything else works the same.

import type { Question } from "../core/index.ts";
import { isKey, type Link, newKey } from "../links/index.ts";

/** A question that was asked in this browser, and where. "seen": it is gone, and whoever asked it knows that. */
export type Mine = Pick<Question, "id" | "at" | "words"> & { seen?: boolean };

const MOST = 100;
const NAME = "system-map-wiki: name";
const OWN = "system-map-wiki: own key";
const asked = (where: string) => `system-map-wiki: asked at ${where}`;

let isOff = false;
/** In a map that somebody has sent only to read, nothing is remembered. What was remembered in a wiki of one's own doesn't belong there either. */
export const rememberNothing = (): void => void (isOff = true);

type Memory = () => Storage;
const always: Memory = () => localStorage;
/** Until this window is closed. */
const here: Memory = () => sessionStorage;

function get(what: string, from = always): unknown {
  if (isOff) return null;
  try {
    return JSON.parse(from().getItem(what) ?? "null");
  } catch {
    return null;
  }
}
function keep(what: string, says: unknown, to = always): void {
  if (isOff) return;
  try {
    to().setItem(what, JSON.stringify(says));
  } catch {
    // this browser doesn't want to
  }
}

export const nameHere = (): string => String(get(NAME) ?? "");
export const keepName = (name: string): void => keep(NAME, name);

const isMine = (x: unknown): x is Mine => typeof x === "object" && x !== null && ["id", "at", "words"].every((k) => typeof (x as Record<string, unknown>)[k] === "string");

/** "where" is the name of the map, and at a link the address at which the map stands. */
export function askedHere(where: string): Mine[] {
  const all = get(asked(where));
  return Array.isArray(all) ? all.filter(isMine) : [];
}
/** It begins with what stands there now, because somebody can have two windows open. */
export function keepAsked(where: string, change: (mine: Mine[]) => Mine[]): Mine[] {
  const now = change(askedHere(where)).slice(-MOST);
  keep(asked(where), now);
  return now;
}

/* ---------- at a link to ask ---------- */

/** When such a link was thrown away, everything begins anew with the next one to the same map. A few of its letters tell them apart, and nobody can ask with those. */
const at = (what: string, { address, asks = "" }: Link) => `system-map-wiki: ${what} at ${address} ${asks.slice(0, 7)}`;

/** Up to which number somebody has seen what was said there. Null: they were never here. */
export function seenHere(link: Link): number | null {
  const nth = get(at("seen", link));
  return typeof nth === "number" ? nth : null;
}
export const keepSeen = (link: Link, nth: number): void => keep(at("seen", link), nth);

let own = "";
/** The key of whoever asks in this browser. The tickets for their questions are made from it, and it goes nowhere. Where a browser remembers nothing, it is there as long as the page is. */
export function ownKeyHere(): string {
  const kept = get(OWN);
  own = isKey(kept) ? kept : own || newKey();
  keep(OWN, own);
  return own;
}

/** The proof to delete, for whoever has sent the map. It is there only for this window. */
export function proofHere(link: Link): string | undefined {
  const proof = get(at("deletes", link), here);
  return typeof proof === "string" ? proof : undefined;
}
export const keepProof = (link: Link, proof: string): void => keep(at("deletes", link), proof, here);
