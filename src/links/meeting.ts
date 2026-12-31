// Somebody connects a browser, such as the one on their phone. It meets their computer once, at a place in the hub that only these two know. The computer makes a
// pair for that, and shows the open half: as a code to scan, and as a link. The browser makes a key, leaves it there locked for the closed half, and shows a
// number. Whoever sees that number types it at the computer. When somebody else has seen the code and was faster, the right browser shows none.

import { type Hub, keep, type Place, takeAway, whatStandsAt } from "./hub.ts";
import { listName, madeFrom, openOf, theirs } from "./keys.ts";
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
/** And as long as the computer waits, what it has left stands there. */
export const isStillThere = async (hub: Hub, open: string): Promise<boolean> => (await whatStandsAt((await placeOf(open, hub)).place)) !== null;

const LONGEST_NAME = 60;
/** The computer looks. Null: nobody has come yet. */
export async function whoHasCome(hub: Hub, { closed, open }: Meeting): Promise<Comes | null> {
  const { place, knows } = await placeOf(open, hub);
  const there = await whatStandsAt(place);
  if (!there) return null;
  const its = await unlock(there.locked, { closed, knows }, place.address, A_PIECE);
  const { key, number, name } = "text" in its ? parsed(its.text) : {};
  if (typeof key !== "string" || !inBytes(key, OWN) || typeof number !== "string" || !new RegExp(`^\\d{${DIGITS}}$`).test(number) || typeof name !== "string") throw new Error("Something else has come in the place of your browser. Make a new code, and don't let anybody see it.");
  return { key, number, name: [...name.replace(/[\s\p{C}]+/gu, " ").trim()].slice(0, LONGEST_NAME).join("") || "A browser" };
}

/** Nobody meets there any more. */
export async function nobodyWaits(hub: Hub, open: string): Promise<void> {
  const { place, proof } = await placeOf(open, hub);
  await takeAway(place, proof);
}
