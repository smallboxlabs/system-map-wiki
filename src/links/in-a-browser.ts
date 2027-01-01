// Somebody who has only a browser. They say yes to an invitation there, and their own key lies there from then on, so that the page can use it and nobody can take
// it out. But that page comes from the hub. So with a yes from there somebody reads and asks, and never more, and the page takes no spare key of a computer.

import { getReady, goOn, type Moving, type Newest, newestFrom, nextFrom, SOMEBODY_ENDED_IT, whereItWaits, whyItIsOver } from "./another-key.ts";
import type { Hub } from "./hub.ts";
import { type Hidden, hidden } from "./keys.ts";
import { isAddress, type Link } from "./link.ts";
import { type Mine, whatIsMine } from "./mine.ts";
import { NO_MEMORY } from "./one-map.ts";
import { dayWhenOver, ownList } from "./own-list.ts";
import { fromPaper, newSpare, onPaper, ownFrom, signerOf } from "./spare.ts";

/**
 * What lies in such a browser: their own key, which one it is of those that their spare key makes, and the half with which a hub checks what that one signs. The
 * spare key itself lies there as it stands on paper, until they have written it down, and "moving" while their places go from one key to another one.
 */
export type InABrowser = { own: Hidden; nth: number; signer: string; spare?: string; moving?: Moving<Hidden> };

/** For somebody who has none yet, with the spare key that makes it. */
export async function firstKey(): Promise<InABrowser> {
  const spare = newSpare();
  return { own: await hidden(await ownFrom(spare, 1)), nth: 1, signer: await signerOf(spare), spare: await onPaper(spare) };
}

export const mineThere = ({ own, signer }: InABrowser, hub: Hub, day: string): Mine => whatIsMine(own, hub, { signer, day: () => day });

/** Their list says first where this key lies. So whatever comes with their spare key later knows that a page from the hub has had it. */
export async function sayYesThere(link: Link, its: InABrowser, hub: Hub, day: string): ReturnType<Mine["sayYes"]> {
  await ownList(its.own, hub).inABrowser();
  return mineThere(its, hub, day).sayYes(link);
}

const LAST = 4;
/** They have the spare key elsewhere, and show it with its last letters. From now on it doesn't lie there any more, and their list says so. */
export async function isWrittenDown(its: InABrowser, last: string, hub: Hub): Promise<InABrowser> {
  const { spare, ...rest } = its;
  if (spare === undefined) return its;
  if (last.trim().toUpperCase() !== spare.slice(-LAST)) throw new Error("That isn't how it ends. Look at it once more, where you have written it down.");
  await ownList(its.own, hub).onPaper();
  return rest;
}

/* ---------- with the spare key ---------- */

const NOBODY = "Nobody has said yes to an invitation with this spare key. So there is nothing to show here.";
const OF_A_COMPUTER = "This spare key belongs to a computer with System Map Wiki. Type it only there, and into no page on the internet. To see your maps here, connect this browser. Type this on that computer: npx system-map-wiki me";

/** The spare key that they have typed, and the last one of the keys that it has made. It has to be one from a browser. */
async function read(typed: string, hub: Hub): Promise<{ spare: string; newest: Newest }> {
  const spare = await fromPaper(typed);
  if (typeof spare !== "string") throw new Error(spare.cannot);
  const newest = await newestFrom(spare, hub);
  if (!newest) {
    if (await whereItWaits(spare, { hub, memory: NO_MEMORY })) throw new Error(OF_A_COMPUTER);
    throw new Error((await whyItIsOver(spare, hub)) ?? NOBODY);
  }
  if (!newest.list.isInABrowser) throw new Error(OF_A_COMPUTER);
  return { spare, newest };
}

/** The same key in one more browser, or in one that has forgotten it. Nobody goes out by that. */
export async function letIn(typed: string, hub: Hub): Promise<InABrowser> {
  const { spare, newest } = await read(typed, hub);
  if (newest.isEnded) throw new Error(SOMEBODY_ENDED_IT);
  return { own: await hidden(newest.own), nth: newest.nth, signer: await signerOf(spare) };
}

/**
 * They have lost a phone or a computer. Everything is ready to go to the next key, and nothing has changed yet: what this gives has to lie in the browser first.
 * "its" is what lies there now, or null.
 */
export async function lockOthersOut(typed: string, its: InABrowser | null, hub: Hub): Promise<InABrowser> {
  const { spare } = await read(typed, hub);
  const { from, to, fresh } = await nextFrom(spare, its && { own: its.own, nth: its.nth, signer: its.signer, hasSpare: its.spare !== undefined }, hub);
  if (!from) throw new Error(NOBODY);
  const { from: _, signs, ...moving } = await getReady(from, to, spare, { hub, memory: NO_MEMORY });
  const here = Object.entries(signs).filter(([place]) => isAddress(place)); // and at no other hub: a page can ask only its own one, so nobody has said yes here to a map that stands elsewhere
  await ownList(to.own, hub).inABrowser();
  const before = typeof from.own === "string" ? await hidden(from.own) : from.own;
  return { own: await hidden(to.own), nth: to.nth, signer: to.signer, ...(fresh && { spare: await onPaper(fresh) }), moving: { from: { own: before, signer: from.signer }, signs: Object.fromEntries(here), ...moving } };
}

/** Goes from one map to the next, and gives what lies there from then on. "waits" are the maps that couldn't be reached. The lost one still gets in at these. */
export async function goOnThere(its: InABrowser, hub: Hub, day: string): Promise<{ its: InABrowser; waits: string[] }> {
  const { moving, ...rest } = its;
  if (!moving) return { its, waits: [] };
  const { left, maps } = await goOn(moving, rest, { hub, memory: NO_MEMORY, day });
  return { its: { ...rest, ...(left && { moving: left }) }, waits: maps.flatMap(({ is, name }) => (is === "not yet" ? [name] : [])) };
}

/** The day on which this key was over, because their spare key was used elsewhere. Null: it isn't. */
export const whenOver = ({ own }: InABrowser, hub: Hub): Promise<string | null> => dayWhenOver(own, hub);
