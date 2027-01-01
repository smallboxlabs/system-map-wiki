// What the browser remembers for whoever sits in front of it: their name, which questions were theirs, and at a link what they have seen there, and where they
// have come from. It is about them, and says nothing about the system. Where a browser remembers nothing, everything else works the same.

import type { Question, Texts } from "../core/index.ts";
import { isKey, type Link, newKey, type OnTheWay } from "../links/index.ts";

/** A question that was asked in this browser, and where. "seen": it is gone, and whoever asked it knows that. */
export type Mine = Pick<Question, "id" | "at" | "words"> & { seen?: boolean };

const MOST = 100;
const NAME = "system-map-wiki: name";
const OWN = "system-map-wiki: own key";
const asked = (where: string) => `system-map-wiki: asked at ${where}`;

let isOff = false;
/** In a map that somebody has sent only to read, nothing is remembered for longer than its window is open. What was remembered in a wiki of one's own doesn't belong there either. */
export const rememberNothing = (): void => void (isOff = true);

type Memory = () => Storage;
const always: Memory = () => localStorage;
/** Until this window is closed. */
const here: Memory = () => sessionStorage;
/** As long as "always", and also where nothing else is remembered. */
const stays: Memory = () => localStorage;
const says = (from: Memory) => !isOff || from !== always;

function get(what: string, from = always): unknown {
  if (!says(from)) return null;
  try {
    return JSON.parse(from().getItem(what) ?? "null");
  } catch {
    return null;
  }
}
function keep(what: string, its: unknown, to = always): void {
  if (!says(to)) return;
  try {
    to().setItem(what, JSON.stringify(its));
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

/** All links to a map have the same address, so it is the same with each of them. */
const at = (what: string, address: string) => `system-map-wiki: ${what} at ${address}`;

/** Up to which number somebody has seen what was said there. Null: they were never here. */
export function seenHere(address: string): number | null {
  const nth = get(at("seen", address));
  return typeof nth === "number" ? nth : null;
}
export const keepSeen = (address: string, nth: number): void => keep(at("seen", address), nth);

let own = "";
/** The key of whoever asks in this browser. The tickets for their questions are made from it, and it goes nowhere. Where a browser remembers nothing, it is there as long as the page is. */
export function ownKeyHere(): string {
  const kept = get(OWN);
  own = isKey(kept) ? kept : own || newKey();
  keep(OWN, own);
  return own;
}

/**
 * The secret with which somebody has opened a map from their own list. It is there only for this window, and only behind the link that it came with: whoever puts
 * another link to the same map in here wants to see what others see.
 */
export function windowHere({ address, secret }: Pick<Link, "address" | "secret">): string | undefined {
  const [link, window] = String(get(at("window", address), here) ?? "").split("~");
  return link === secret ? window : undefined;
}
export const keepWindow = ({ address, secret }: Link, window: string): void => keep(at("window", address), `${secret}~${window}`, here);

/* ---------- at a map that asks for the login of a company ---------- */

/**
 * With a link a sign-in counts for the browser in which somebody has done it, and this is what that one shows. It is made by chance for this one sign-in, so
 * nobody can tell from it who comes to two maps. Every window of this browser shows it, and where a browser keeps nothing for long, only this one.
 */
export const browserHere = (address: string): string | undefined => [get(at("this browser", address), stays), get(at("this browser", address), here)].find(isKey);
export const keepBrowser = (address: string, secret: string): void => [stays, here].forEach((to) => keep(at("this browser", address), secret, to));

/** It is good once, and then it is gone. */
function take(what: string): unknown {
  const its = get(what, here);
  try {
    here().removeItem(what);
  } catch {
    // this browser remembers nothing
  }
  return its;
}

/** Then nobody can come back from the login. */
export const KEEPS_NOTHING = "This browser keeps nothing for this page, so nobody can sign in here. In another one it goes.";
/**
 * Somebody is at the login. "to" is where they come back to: the address of the map, with everything in it. "asked" is with what the answer is checked, and what
 * this browser shows at that map from then on.
 */
type WhileAway = { to: string; asked: { its: OnTheWay; address: string; browser: string } | null };
const AWAY = "system-map-wiki: at the login of a company";
/** False: this browser keeps nothing. */
export const keepOnTheWay = (its: WhileAway): boolean => (keep(AWAY, its, here), get(AWAY, here) !== null);
/** What was asked is good once. The way back stays, for whoever comes by here again with the button of their browser. */
export function takeOnTheWay(): WhileAway | null {
  const its = get(AWAY, here) as WhileAway | null;
  if (!its?.to.startsWith(`${window.location.origin}/`)) return null;
  keep(AWAY, { to: its.to, asked: null } satisfies WhileAway, here);
  return its;
}

/** What the login has said, on its way to the page of the map. */
type Answer = { token: string; browser: string };
const ANSWER = "what a login has said";
export const keepAnswer = (address: string, its: Answer): boolean => (keep(at(ANSWER, address), its, here), get(at(ANSWER, address), here) !== null);
export const takeAnswer = (address: string): Answer | null => take(at(ANSWER, address)) as Answer | null;

/** What somebody has typed and not yet sent, in every field, and their name. It waits here while they are at the login. */
export type Unsent = { words: Record<string, string>; who: string };
const TYPED = "typed";
export const keepTyped = (address: string, its: Unsent | null): void => keep(at(TYPED, address), its, here);
export const takeTyped = (address: string): Unsent | null => take(at(TYPED, address)) as Unsent | null;

/* ---------- a map from a file ---------- */

/** What is open in this window: the text as it came, and the questions as they stand there by now, when somebody has asked something. "isTaken": all of them have gone along since. */
export type Opened = { text: string; questions?: Texts; isTaken?: true };
const OPENED = "system-map-wiki: opened from a file";
export function keepOpened(its: Opened): void {
  take(OPENED); // when there isn't room for this one, nobody should find an older one in its place
  keep(OPENED, its, here);
}
export function openedHere(): Opened | null {
  const its = get(OPENED, here) as Partial<Opened> | null;
  return typeof its?.text === "string" ? { text: its.text, ...(its.questions && { questions: its.questions }), ...(its.isTaken && { isTaken: true }) } : null;
}

/* ---------- inside a box of another map ---------- */

/** The map from which somebody has come to this one: what it is called, and the whole address of the page on which they were. */
export type WayBack = { name: string; to: string };
export const keepWayBack = (address: string, { name, to }: WayBack): void => keep(at("the way back", address), { name, to }, here);
export function wayBackTo(address: string): WayBack | null {
  const its = get(at("the way back", address), here) as Partial<WayBack> | null;
  return typeof its?.name === "string" && its.to?.startsWith(`${window.location.origin}/`) ? { name: its.name, to: its.to } : null;
}
