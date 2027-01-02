// What the browser remembers for whoever sits in front of it: their name, which questions were theirs, what they have seen, and at a link where they have come
// from. It is about them, and says nothing about the system. Where a browser remembers nothing, everything else works the same.

import { type AsItWas, COUNTED_AS, type Question, type Texts } from "../core/index.ts";
import { isKey, type Link, newKey, type OnTheWay, WAITS } from "../links/index.ts";
import { type Looks, looksFrom } from "./looks.ts";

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
const says = (from: Memory) => !isOff || from !== always;
let theirs = always;
/** A map from a file is open in this window only, and so is what somebody has asked there, under which name, and how they see it. */
export const rememberOnlyHere = (): void => void (theirs = here);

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

export const nameHere = (): string => String(get(NAME, theirs) ?? get(NAME) ?? "");
export const keepName = (name: string): void => keep(NAME, name, theirs);

const isMine = (x: unknown): x is Mine => typeof x === "object" && x !== null && ["id", "at", "words"].every((k) => typeof (x as Record<string, unknown>)[k] === "string");

/** "where" is the name of the map, and at a link the address at which the map stands. */
export function askedHere(where: string): Mine[] {
  const all = get(asked(where), theirs);
  return Array.isArray(all) ? all.filter(isMine) : [];
}
/** It begins with what stands there now, because somebody can have two windows open. */
export function keepAsked(where: string, change: (mine: Mine[]) => Mine[]): Mine[] {
  const now = change(askedHere(where)).slice(-MOST);
  keep(asked(where), now, theirs);
  return now;
}

/** How somebody sees this map. Every window of this browser knows it, and where a browser keeps nothing for long, only this one. */
const looks = (where: string) => `system-map-wiki: how somebody sees ${where}`;
export const looksHere = (where: string): Looks => looksFrom(get(looks(where), theirs) ?? get(looks(where), here));
export const keepLooks = (where: string, its: Looks): void => [theirs, here].forEach((to) => keep(looks(where), its, to));

/** How wide somebody has made the page beside the map. That is the same for every map. */
const WIDTH = "system-map-wiki: how wide the page is";
export const widthHere = (): number | null => {
  const its = get(WIDTH) ?? get(WIDTH, here);
  return typeof its === "number" && Number.isFinite(its) ? its : null;
};
export const keepWidth = (width: number | null): void => [always, here].forEach((to) => keep(WIDTH, width, to));

/* ---------- how a map was when somebody saw it last ---------- */

/** "day" is the last one on which nothing on the map was different to them, and "was" how each of its pages was when they saw it. "asked" are the questions that stood there, and how many answers each of them had. */
export type Last = { day: string; was: AsItWas; asked: Readonly<Record<string, number>> };

const [MAPS, LETTERS] = [20, 100_000]; // and no more of one map, so there is always room for a name and a key
const SEEN = "system-map-wiki: maps that somebody has seen";
const itWas = (where: string) => `system-map-wiki: how somebody has seen ${where}`;
const isNamed = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** Null: they were never here, or it was counted in another way then. */
export function lastHere(where: string): Last | null {
  const its = get(itWas(where));
  if (!isNamed(its) || its.how !== COUNTED_AS || typeof its.day !== "string" || !isNamed(its.was) || !Object.values(its.was).every(Array.isArray) || !isNamed(its.asked)) return null;
  return { day: its.day, was: its.was as AsItWas, asked: its.asked as Last["asked"] };
}
export function keepLast(where: string, its: Last): void {
  const all = { how: COUNTED_AS, ...its };
  if (JSON.stringify(all).length > LETTERS) return;
  const before = get(SEEN);
  const maps = [where, ...(Array.isArray(before) ? before.filter((one) => one !== where) : [])];
  maps.slice(MAPS).forEach((one) => take(itWas(String(one)), always)); // the ones that nobody has opened for longest
  keep(SEEN, maps.slice(0, MAPS));
  keep(itWas(where), all);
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

/** Where the app waits on the computer that has opened this window, and until when. This window forgets it a minute earlier, and when they have said whether that computer is theirs. */
type Waits = { to: string; until: number };
export const keepBack = (address: string, to: string): void => keep(at("back", address), { to, until: Date.now() + WAITS - 60_000 } satisfies Waits, here);
export const forgetBack = (address: string): void => void take(at("back", address));
export function backHere(address: string): Waits | null {
  const its = get(at("back", address), here) as Waits | null;
  return its && its.until > Date.now() ? its : null;
}

/* ---------- at a map that asks for the login of a company ---------- */

/**
 * A sign-in counts for the browser in which somebody has done it. "browser" is what that one shows, made by chance for this one sign-in: so nobody can tell from
 * it who comes to two maps, and whoever has seen an older one doesn't get in with a newer sign-in. With "forAll" it can count on their computers, too. Every window
 * of this browser knows it, and where a browser keeps nothing for long, only this one. It is asked for, and kept, before anybody knows whether the link is only to
 * read.
 */
type SignedIn = { browser: string; forAll: string | null };
/** Each link has its own, and so has somebody's place on the list, in whichever window they come. The first letters say which link it was, and open nothing. */
const signedInWith = ({ address, secret, window }: Link) => at(`signed in ${window === undefined ? `with ${secret.slice(0, 4)}` : "from the list"}`, address);
const isASignIn = (its: unknown): its is SignedIn => typeof its === "object" && its !== null && isKey((its as SignedIn).browser);
export const signedInHere = (link: Link): SignedIn | undefined => [always, here].map((from) => get(signedInWith(link), from)).find(isASignIn);
export const keepSignedIn = (link: Link, its: SignedIn): void => [always, here].forEach((to) => keep(signedInWith(link), its, to));

/** It is good once, and then it is gone. */
function take(what: string, from = here): unknown {
  const its = get(what, from);
  try {
    if (says(from)) from().removeItem(what);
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
  if (!its) return null;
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
