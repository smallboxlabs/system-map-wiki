// What the browser remembers for whoever sits in front of it: their name, and which questions were theirs. It is about them, and says nothing
// about the system. Where a browser remembers nothing, everything else works the same.

import type { Question } from "../core/index.ts";
import { IS_SENT } from "./sent.ts";
import { IS_TO_TRY } from "./server.ts";

/** A question that was asked in this browser, and where. "seen": it is gone, and whoever asked it knows that. */
export type Mine = Pick<Question, "id" | "at" | "words"> & { seen?: boolean };

const MOST = 100;
const NAME = "system-map-wiki: name";
const asked = (map: string) => `system-map-wiki: asked at ${map}`;

function get(what: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(what) ?? "null");
  } catch {
    return null;
  }
}
function keep(what: string, says: unknown): void {
  if (IS_TO_TRY || IS_SENT) return; // what a visitor does there is gone with the page, and so is this
  try {
    localStorage.setItem(what, JSON.stringify(says));
  } catch {
    // this browser doesn't want to
  }
}

export const nameHere = (): string => String(get(NAME) ?? "");
export const keepName = (name: string): void => keep(NAME, name);

const isMine = (x: unknown): x is Mine => typeof x === "object" && x !== null && ["id", "at", "words"].every((k) => typeof (x as Record<string, unknown>)[k] === "string");

export function askedHere(map: string): Mine[] {
  const all = get(asked(map));
  return Array.isArray(all) ? all.filter(isMine) : [];
}
/** It begins with what stands there now, because somebody can have two windows open. */
export function keepAsked(map: string, change: (mine: Mine[]) => Mine[]): Mine[] {
  const now = change(askedHere(map)).slice(-MOST);
  keep(asked(map), now);
  return now;
}
