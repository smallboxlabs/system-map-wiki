// The list that a connected browser shows: all maps of its person. Their computers write it, so a map that they have just sent stands on their phone, too. The
// browser itself writes only on which day it was here last. It is one more locked packet in the hub, and its place and what opens it are made from the key of
// that browser. So whoever has that key finds it, and that is the browser itself and the computers of its person.

import { type Hub, keep, lookAt, type Place, type Seen, sideBySide, takeAway, whatStandsAt } from "./hub.ts";
import { itsOwn, type Key, listName, theirs } from "./keys.ts";
import { readLink } from "./link.ts";
import { lock, unlock } from "./lock.ts";
import { today } from "./one-map.ts";
import { type Its, readIts, textOfIts } from "./packets.ts";

const MOST_TRIES = 8;
const A_WEEK = 7;

type Where = { place: Place; opens: string; proof: string };
async function placeOf(browser: Key, hub: Hub): Promise<Where> {
  const { address, key, proof } = await theirs(browser, "lists", await listName(browser));
  return { place: { hub, kind: "lists", address }, opens: key, proof };
}

async function read({ place, opens }: Where): Promise<{ its: Its; version: string } | null> {
  const there = await whatStandsAt(place);
  if (!there) return null;
  const opened = await unlock(there.locked, opens);
  const its = "cannot" in opened ? null : readIts(opened.text);
  if (!its) throw new Error("What this browser shows can't be read here. Perhaps a newer version of System Map Wiki has written it.");
  return { its, version: there.version };
}

/** Null: this browser isn't connected, or not any more. */
export const itsList = async (browser: Key, hub: Hub): Promise<Its | null> => (await read(await placeOf(browser, hub)))?.its ?? null;

/** Every computer of theirs can write there, and the browser itself. Whoever has read an older one hears that, and reads it again. "make" gives the same one again when nothing has to change, or null when there is none and none shall come. */
export async function changeIts(browser: Key, hub: Hub, make: (its: Its | null) => Its | null): Promise<void> {
  const where = await placeOf(browser, hub);
  for (let round = 0; round < MOST_TRIES; round++) {
    const there = await read(where);
    const [before, next] = [there?.its ?? null, make(there?.its ?? null)];
    if (next === null || next === before) return;
    if (await keep(where.place, where.proof, await lock(textOfIts(next), where.opens), there?.version ?? null)) return;
  }
  throw new Error("What this browser shows has changed again and again. Try it once more.");
}

/** The same for the page in that browser. Once in a week it writes down there that it is still being used. */
export async function myMaps(browser: Key, hub: Hub): Promise<Its | null> {
  const its = await itsList(browser, hub);
  if (its && its.came < today() - A_WEEK) await changeIts(browser, hub, (now) => now && { ...now, came: today() }).catch(() => {}); // the next time, then
  return its;
}

/**
 * Then it looks at each of these maps, and so it stays on their lists for another month. "hears" gets what it finds there, one after the other: which version
 * stands there by now, what people ask, whether another spare key of its person waits there, and whether somebody has to sign in first. Null: this browser doesn't get in there any more. It says so on its own list, and the next look of a computer lets
 * it in once more, or takes the map away here. A page can ask no other hub than its own.
 */
export async function lookAtEach(browser: Key, hub: Hub, { maps }: Its, hears: (address: string, its: Pick<Seen, "number" | "asked" | "waits" | "signIn"> | null) => void): Promise<void> {
  const out: string[] = [];
  await sideBySide(maps, async ({ address, link }) => {
    const its = readLink(link ?? "");
    if ("cannot" in its || !its.window || its.hub !== hub.address) return;
    const there = await lookAt({ hub, kind: "maps", address }, (await itsOwn(its.window)).proof).catch(() => null);
    if (!there) return; // it doesn't answer, and that says nothing about this map
    if (there.version === null) out.push(address);
    hears(address, there.version === null ? null : { number: there.number, asked: there.asked, waits: there.waits, signIn: there.signIn });
  });
  const isOut = ({ address }: { address: string }) => out.includes(address);
  if (out.length) await changeIts(browser, hub, (now) => now && { ...now, maps: now.maps.map((one) => (isOut(one) ? { ...one, link: null } : one)) }).catch(() => {});
}

/** From now on the page there says that this browser isn't connected. Its lines at the maps end only when a computer has seen that. */
export async function forgetIts(browser: Key, hub: Hub): Promise<void> {
  const { place, proof } = await placeOf(browser, hub);
  await takeAway(place, proof);
}
