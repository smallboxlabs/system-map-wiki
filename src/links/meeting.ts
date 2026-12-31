// Somebody connects a browser, such as the one on their phone. It meets their computer once, at a place in the hub that only these two know. The computer makes a
// pair for that, and shows the open half: as a code to scan, and as a link. The browser makes a key, leaves it there locked for the closed half, and shows a
// number. Whoever sees that number types it at the computer. When somebody else has seen the code and was faster, the right browser shows none.

import { type Hub, keep, type Place, takeAway, whatStandsAt } from "./hub.ts";
import { hidden, type Hidden, listName, madeFrom, openOf, theirs } from "./keys.ts";
import { byChance, inBytes, OWN } from "./letters.ts";
import { A_PIECE, lock, unlock } from "./lock.ts";
import { parsed } from "./packets.ts";

export type Meeting = { closed: string; open: string };
export async function aMeeting(): Promise<Meeting> {
  const closed = byChance(OWN);
  return { closed, open: await openOf(closed) };
}

/** What a browser leaves there: its key, the number that it shows, and what it says that it is, such as "Safari on an iPhone". */
export type Comes = { key: string; number: string; name: string };

const DIGITS = 6;
/** Six digits by chance. Whoever wants to guess them has three tries. */
export const aNumber = (): string => `${crypto.getRandomValues(new Uint32Array(1))[0]! % 10 ** DIGITS}`.padStart(DIGITS, "0");

async function placeOf(open: string, hub: Hub): Promise<{ place: Place; proof: string; knows: string }> {
  const { address, proof } = await theirs(open, "lists", await listName(open));
  return { place: { hub, kind: "lists", address }, proof, knows: await madeFrom(open, "connects a browser", OWN) };
}

/** The browser comes. False: somebody was there before it. */
export async function comeTo(hub: Hub, open: string, its: Comes): Promise<boolean> {
  const { place, proof, knows } = await placeOf(open, hub);
  return keep(place, proof, await lock(JSON.stringify({ is: "a browser", ...its }), { open, knows }, place.address, A_PIECE), null);
}
/** What a browser makes before it is connected: a key that nobody can take out of it, and a number to show. "comes" leaves both there for the computer, and says false when somebody was there before it. */
export async function aNewBrowser(hub: Hub, open: string, name: string): Promise<{ key: Hidden; number: string; comes(): Promise<boolean> }> {
  const [letters, number] = [byChance(OWN), aNumber()];
  return { key: await hidden(letters), number, comes: () => comeTo(hub, open, { key: letters, number, name }) };
}
/** And as long as the computer waits, what it has left stands there. */
export const isStillThere = async (hub: Hub, open: string): Promise<boolean> => (await whatStandsAt((await placeOf(open, hub)).place)) !== null;

const LONGEST_NAME = 60;
/** The computer looks. Null: nobody has come yet. */
export async function whoHasCome(hub: Hub, { closed, open }: Meeting): Promise<Comes | "no browser" | null> {
  const { place, knows } = await placeOf(open, hub);
  const there = await whatStandsAt(place);
  if (!there) return null;
  const its = await unlock(there.locked, { closed, knows }, place.address, A_PIECE);
  const { key, number, name } = "text" in its ? parsed(its.text) : {};
  if (typeof key !== "string" || !inBytes(key, OWN) || typeof number !== "string" || !new RegExp(`^\\d{${DIGITS}}$`).test(number) || typeof name !== "string") return "no browser";
  return { key, number, name: [...name.replace(/[\s\p{C}]+/gu, " ").trim()].slice(0, LONGEST_NAME).join("") || "A browser" };
}

const BROWSERS: [is: RegExp, name: string][] = [[/Edg(?:A|iOS)?\//, "Edge"], [/SamsungBrowser\//, "Samsung Internet"], [/OPR\/|OPT\//, "Opera"], [/Firefox\/|FxiOS\//, "Firefox"], [/Chrome\/|CriOS\//, "Chrome"], [/Safari\//, "Safari"]];
const DEVICES: [is: RegExp, name: string][] = [[/iPhone/, "an iPhone"], [/iPad/, "an iPad"], [/Android.*Mobile/, "an Android phone"], [/Android/, "an Android tablet"], [/CrOS/, "a Chromebook"], [/Windows/, "Windows"], [/Macintosh/, "a Mac"], [/Linux/, "Linux"]];
/** What a browser is, as far as it says so to every page. An iPad says that it is a Mac, and no Mac can be touched. */
export function whatItIs(says: string, canBeTouched: boolean): string {
  const [browser, device] = [BROWSERS, DEVICES].map((all) => all.find(([is]) => is.test(says))?.[1]);
  return `${browser ?? "A browser"} on ${device === "a Mac" && canBeTouched ? "an iPad" : (device ?? "some computer")}`;
}

/** Nobody meets there any more. */
export async function nobodyWaits(hub: Hub, open: string): Promise<void> {
  const { place, proof } = await placeOf(open, hub);
  await takeAway(place, proof);
}
