// Somebody has lost a computer. Whoever has it now comes with the key that lies on it, so all of their places get another one: at every map, and for their own
// list. Their spare key makes it, and signs for each place, because the old key alone isn't enough for that. All of it can break off in the middle, and the
// next command goes on. It doesn't need the spare key again. And whoever can't find their spare key gets another one here, which counts after thirty days.

import { AsksForLogin, type Hub, lookAt, putKey, sideBySide, type Signed, Silent, wasTakenBack, whoGetsIn } from "./hub.ts";
import { forgetIts } from "./its-list.ts";
import { type Key, ownAt, SHORT, theirs } from "./keys.ts";
import { fromBase64 } from "./letters.ts";
import { utf8, versionOf } from "./lock.ts";
import { asItIs, type At, copyAt, copyOf, dayOn, hasCome, inOrder, itsPlace, type Keys, linksOf, mapsIn, type Memory, type News, NO_MEMORY, remember, type State, today } from "./one-map.ts";
import { dayWhenOver, Full, listInALockOut, ownList } from "./own-list.ts";
import { type Box, EMPTY, type Kept, type List } from "./packets.ts";
import { ANOTHER_KEY, newSpare, ownFrom, signedWith, signerOf } from "./spare.ts";
import { openBox, type Opened, openList, saysTheirKey } from "./ways.ts";

/**
 * The keys that somebody goes away from, and what their spare key has signed for each place at which one of their maps can stand. It is good for this one step, and
 * for nothing else. A place is an address, and one at another hub than their own begins with that hub: "https://maps.example/6Tn4GkBybTYQUi2Vr2ZREa".
 */
export type Step<Its extends Key = Key> = { from: Keys<Its>; signs: Record<string, string> };
/**
 * The last step leads to the keys of now. "earlier" are those before it, when a map can still be at one of them: each leads to the keys of the next, and the
 * oldest comes first. "older" are maps that may not stand on the new list yet, such as those from a list before. They come onto it as soon as they have
 * moved. "since" is the day on which it began.
 */
export type Moving<Its extends Key = Key> = Step<Its> & { earlier?: Step<Its>[]; older?: Kept[]; since?: number };
const stepsOf = <Its extends Key>({ earlier = [], from, signs }: Moving<Its>): Step<Its>[] => [...earlier, { from, signs }];
const placesIn = (steps: readonly Pick<Step, "signs">[]): string[] => [...new Set(steps.flatMap(({ signs }) => Object.keys(signs)))];
/** The addresses of the maps that couldn't be reached yet. */
export const stillWaits = (moving: Moving): string[] => [...new Set(placesIn(stepsOf(moving)).map((place) => standsAt(place).address))];

type Stands = { address: string; /** Nothing: their own one. */ other?: string };
const placeOf = ({ address, other }: Stands) => (other ? `${other}/${address}` : address);
const standsAt = (place: string): Stands => {
  const at = place.lastIndexOf("/");
  return { address: place.slice(at + 1), ...(at > 0 && { other: place.slice(0, at) }) };
};

type Where = { hub: Hub; memory: Memory; day: string };

const MOST_TRIES = 8;
const AHEAD = 4; // so many keys further it looks for a list. Whoever has found a computer can take the older ones away, and never one that they don't know

/** "list" is what stands there. When somebody has ended it, it is what stood there last before that. "isInABrowser": it has said so in the last thirty days, so a page from the hub has had this key. */
export type Newest = { nth: number; own: string; list: List; isEnded: boolean; isInABrowser: boolean };
/** The last one of the keys that this spare one has made, and that somebody uses. Null: there is none, or it gets in nowhere any more. */
export async function newestFrom(spare: string, hub: Hub, memory: Memory = NO_MEMORY): Promise<Newest | null> {
  let newest: Omit<Newest, "isInABrowser"> | null = null;
  for (let from = 1; ; from = newest.nth + 1) {
    const some = await Promise.all(Array.from({ length: AHEAD }, async (_, i): Promise<Omit<Newest, "isInABrowser"> | null> => {
      const own = await ownFrom(spare, from + i);
      const { list, isEnded } = await stoodThere(own, hub);
      return list && { nth: from + i, own, list, isEnded };
    }));
    const last = some.findLast((one) => one !== null);
    if (!last) break;
    newest = last;
  }
  if (!newest) return null;
  const { own, list, isEnded } = newest;
  // whoever has found a computer can write there that it is over, or take the list away. So the maps say whether that is true
  if (isEnded) {
    const { places } = await whatIsKnown([own], { hub, memory });
    if (!(await somewhere([{ own, signer: await signerOf(spare) }], places, hub).catch(() => false))) return null;
  }
  return { ...newest, isInABrowser: [list, ...(await ownList(own, hub).older())].some((one) => one.isInABrowser) };
}

/** What somebody reads who only wants to let one more computer or browser in, with a spare key whose list was ended and that still gets in. */
export const SOMEBODY_ENDED_IT = "The list of your maps was ended, although this spare key still gets in at them. Somebody who has a computer or a phone of yours can have done that. So lock all others out with it, and everything is back.";

/** The list of this key. When it is over, or when it is none, it is the last good one that stood there, as long as the hub keeps that. "before" has all of those, when somebody wants them or when it takes them. */
async function stoodThere(own: Key, hub: Hub, { withAll = false } = {}): Promise<{ now: List | null; list: List | null; isEnded: boolean; before: List[] }> {
  const now = await ownList(own, hub).whole();
  const isEnded = !now || now.over !== undefined;
  const before = isEnded || withAll ? await ownList(own, hub).older() : [];
  return { now, list: isEnded ? (before.findLast(({ over }) => !over) ?? null) : now, isEnded, before };
}

/** Nobody has more places than this, or more hubs beside their own. But whoever has found a computer can write thousands on a list, and then it would take hours. */
const [MOST_PLACES, LEAST_PLACES, MOST_HUBS] = [3_000, 1_000, 20];

/**
 * Every place at which a map of theirs can stand. Whoever has found a computer can write on the list of that one what they want. So everything counts that stood on the lists of
 * these keys in the last thirty days, and what this computer remembers. The keys come with the newest first, because that one is the last that anybody else has found.
 * Each address is looked for at their own hub, and at the one that was named for it first: a map never goes from one hub to another, so whoever names one later
 * has made that up. An address that was made with one of their keys stands only at their own. What only this computer still knows comes before
 * everything else, because nobody can have written thousands there, and then what was named first. "maps" are all
 * that were ever named, as they were named last. "to" is the key to which they go, and "waits" and "older" come from a time before.
 */
async function whatIsKnown(keys: readonly Key[], { hub, memory }: Omit<Where, "day">, { to, waits = [], older = [], most = MOST_PLACES }: { to?: Key; waits?: readonly Stands[]; older?: readonly Kept[]; most?: number } = {}): Promise<{ list: List; over: string | undefined; places: Stands[]; maps: Kept[] }> {
  const lists = await Promise.all(keys.map((own) => stoodThere(own, hub, { withAll: true })));
  const those = [...lists.map(({ before, list }) => [...before, ...(list ? [list] : [])].flatMap((one) => one.maps)), older];

  const maps = new Map<string, Kept>();
  for (const some of those) for (const [address, one] of new Map(some.map((its) => [its.address, its]))) if (!maps.has(address)) maps.set(address, one);

  const first = new Map<string, string>(); // at which hub each of them was named first
  const onlyHere = new Map<string, string>(); // no list says anything of these any more
  const named = new Set<string>();
  for (const { address, hub: other } of those.flat()) {
    if (!first.has(address)) first.set(address, other || hub.address);
    named.add(placeOf({ address, other: other || hub.address }));
  }
  for (const address of await mapsIn(memory)) {
    const its = (await copyOf(memory, address))?.hub || hub.address;
    const wasThereBefore = its !== hub.address && !named.has(placeOf({ address, other: its })); // this computer has seen it there before all of these lists
    if (!first.has(address)) onlyHere.set(address, its);
    else if (wasThereBefore) first.set(address, its);
  }

  const [all, others] = [new Map<string, Stands>(), new Set<string>()];
  const isRoomFor = (other: string) => others.has(other) || others.size < MOST_HUBS;
  const put = (one: Stands) => {
    if (all.size >= most || (one.other && !isRoomFor(one.other))) return;
    if (one.other) others.add(one.other);
    all.set(placeOf(one), one);
  };
  const isOfTheirs = async (address: string) => {
    for (const own of [...keys, ...(to ? [to] : [])]) if ((await theirs(own, "maps", address.slice(0, SHORT))).address === address) return true;
    return false;
  };
  waits.forEach(put);
  for (const [address, other] of [...onlyHere, ...first]) {
    if (all.size >= most) break;
    put({ address });
    if (other !== hub.address && isRoomFor(other) && !(await isOfTheirs(address))) put({ address, other });
  }
  return { list: lists[0]?.list ?? EMPTY, over: lists[0]?.now?.over, places: [...all.values()], maps: [...maps.values()] };
}

/** Puts as many of these maps there as there is room for, and the first ones first. Whoever has found a computer can have filled the list. "goes" says it of an address, and it gives those that stand there then. */
async function asManyAsFit(addresses: readonly string[], put: (goes: (address: string) => boolean) => Promise<void>): Promise<ReadonlySet<string>> {
  for (let many = addresses.length; ; many = Math.floor(many / 2)) {
    const out = new Set(addresses.slice(many));
    const isIn = await put((address) => !out.has(address)).then(() => true, (e: unknown) => (e instanceof Full ? false : Promise.reject(e as Error)));
    if (isIn) return new Set(addresses.slice(0, many));
    if (!many) throw new Full("There is no room on your list.");
  }
}

const AT_MOST = 2 * 60_000;
/** Goes to each of these places, and first to those at their own hub. All others have some time together, because somebody can have written hubs on the list that never answer. */
async function atEach<T extends Stands>(places: readonly T[], hub: Hub, does: (one: T, its: Hub) => Promise<void>, atMost = AT_MOST): Promise<void> {
  await sideBySide(places.filter(({ other }) => !other), (one) => does(one, hub));
  const until = AbortSignal.timeout(atMost);
  await sideBySide(places.filter(({ other }) => other), (one) => does(one, { address: one.other!, until }));
}

const isReplaced = (day: string | null) => `This spare key opens nothing any more. Another one has taken its place${day ? ` on ${day}` : ""}, so look for that one.`;
/** Why this spare key opens nothing any more. Null: it does, or nothing was ever sent with it. */
export async function whyItIsOver(spare: string, hub: Hub, memory: Memory = NO_MEMORY): Promise<string | null> {
  if (await newestFrom(spare, hub, memory)) return null;
  const now = await leadsTo(spare, hub); // it has waited for its day, and that has never come
  const day = (await dayWhenOver(await ownFrom(spare, 1), hub)) ?? (now && (await dayWhenOver(now.own, hub)));
  return day || now ? isReplaced(day) : null;
}

/** The keys on a computer. "nth" says which of those it is that the spare one makes, and one that is older than any spare key has none. "hasSpare": that one lies there, too. */
export type KeysHere<Its extends Key = Key> = Keys<Its> & { nth?: number | undefined; hasSpare?: boolean };
/**
 * From which keys somebody goes to which ones. "earlier" are the keys before those, with which a map can still be open that nobody has reached since. Where "signs" stands, a spare key
 * has signed that step already. "older" are maps that waited already.
 */
export type Next<Its extends Key = Key> = {
  from: Keys<Its | string>;
  to: { own: string; signer: string; nth: number };
  earlier: { from: Keys<Its | string>; signs?: Record<string, string> }[];
  older: readonly Kept[];
  /** Another spare key, when the one of now can lie on the lost computer, or when they want one. From now on only this one is any good. */
  fresh: string | null;
};
export const NOT_THIS_ONE = "This is a spare key, and not the one that belongs here.";
const NOT_YET = (from: number) => `This spare key counts from ${dayOn(from)}. Until then only the one from before can do that.`;

/* ---------- a spare key that waits ---------- */

const WAITS_FOR = 30;

/**
 * They can't find their spare key, and have made this one. It counts after thirty days, because whoever has found a computer of theirs could do the same. First it learns
 * which key is the one of now, so it is enough by itself when no computer is left. Then their list says that it waits, and whoever looks at their maps puts it there, too.
 */
export async function letItWait(spare: string, { own, nth = 1, signer }: KeysHere<string>, hub: Hub): Promise<void> {
  if (!signer) throw new Error("There is no spare key yet for which this one could wait.");
  await ownList(await ownFrom(spare, 0), hub).leadsTo({ key: own, nth, signer });
  await ownList(own, hub).next({ signer: await signerOf(spare), from: today() + WAITS_FOR });
}

/** They have written down the one that waits. So it is enough for the next key, and they get no other one with that. */
export const isOnPaper = async (spare: string, hub: Hub): Promise<void> => ownList(await ownFrom(spare, 0), hub).onPaper();

/** The key number 0 of a spare key comes in nowhere. On its list stands which key was the one of now when it began to wait. */
async function leadsTo(spare: string, hub: Hub): Promise<KeysHere<string> | null> {
  const before = (await ownList(await ownFrom(spare, 0), hub).whole().catch(() => null))?.before;
  return before ? { own: before.key, nth: before.nth, signer: before.signer } : null;
}

/** The key of now, for whoever has only a spare key that waits, or whose day has come and that nobody has typed since. "early" is as in countsFrom. Null: it doesn't wait any more, or it never did. */
export async function whereItWaits(spare: string, where: Omit<Where, "day">, early = Infinity): Promise<{ now: KeysHere<string>; from: number } | null> {
  const now = await leadsTo(spare, where.hub);
  const from = now && (await countsFrom(await signerOf(spare), now, where, early));
  return from === null ? null : { now: now!, from };
}

/** Whether this spare key can do here right now what only a spare key can: it belongs here, or it is another one whose day has come. When it can't, this says why. */
export async function isGoodHere(spare: string, { own, signer: itsOwn }: KeysHere<string>, where: Omit<Where, "day">): Promise<void> {
  const signer = await signerOf(spare);
  if (itsOwn === undefined || itsOwn === signer) return;
  const from = await countsFrom(signer, { own }, where);
  if (from === null) throw new Error(NOT_THIS_ONE);
  if (!hasCome(from)) throw new Error(NOT_YET(from));
}

/**
 * From which day on this spare key counts beside the one from before. Their list says it, and the maps do, because whoever has found a computer can write on that list what they want.
 * It asks no further as soon as it has heard of a day that isn't later than "early". Zero: it has taken the place of the one from before there. Null: nobody knows it.
 */
async function countsFrom(signer: string, { own }: Keys, where: Omit<Where, "day">, early = today()): Promise<number | null> {
  const next = (await ownList(own, where.hub).whole())?.next;
  const said = next?.signer === signer ? [next.from] : [];
  await atEach((await whatIsKnown([own], where)).places, where.hub, async ({ address }, its) => {
    if (said.some((day) => day <= early)) return;
    const { place, own: me } = await itsPlace({ own, signer }, its, address);
    const [there, guard] = [await lookAt(place, me.proof).catch(() => null), me.guard!.puts.guard];
    if (!there || there.version === null) return;
    if (there.waits?.guard === guard) return void said.push(there.waits.counts);
    const [list, proof] = [await whoGetsIn(place, me.proof).catch(() => null), await hashOf(me.proof)];
    if (list?.ways.some((line) => line.proof === proof && line.guard === guard)) said.push(0);
  });
  return said.length ? Math.min(...said) : null;
}

/* ---------- from one key to the next ---------- */

const MOST_EARLIER = 3; // nobody loses more computers than this within thirty days, and after that nobody waits for a map any more

/**
 * From which keys to which ones somebody goes who locks out a computer. "here" is what lies on the one in front of them. Null: nothing, or they have only the
 * paper. Nobody can tell which of their computers is the lost one. So it is always a key that nobody has yet, also when another computer has begun already, and all keys
 * before it go that way. "from" is the newest of them, and its "signer" belongs to the spare key that they have typed. "isAnother": they want another spare
 * key, whatever it is with the one of now. "before" is what lies here still from the last time. This is null when nothing was ever sent with any of them.
 */
export async function nextFrom<Its extends Key>(spare: string, onIt: KeysHere<Its> | null, hub: Hub, { isAnother = false, memory = NO_MEMORY, before = null }: { isAnother?: boolean; memory?: Memory; before?: Moving<Its> | null | undefined } = {}): Promise<Next<Its> | null> {
  const [signer, newest, where] = [await signerOf(spare), await newestFrom(spare, hub, memory), { hub, memory }];
  let here: KeysHere<Its | string> | null = onIt;
  let waits: number | null = null; // from this day on it counts beside the one that belongs here
  if (onIt && onIt.signer !== undefined && onIt.signer !== signer) {
    waits = await countsFrom(signer, onIt, where);
    if (waits === null) {
      if (!(await isLockedOut(onIt, newest, where))) throw new Error(NOT_THIS_ONE);
      here = null; // and they come with a spare key that is newer than what lies there
    }
  }
  if (!here && !newest) {
    const its = await whereItWaits(spare, where, today());
    if (!its) return null;
    [here, waits] = [its.now, its.from];
  }
  if (waits !== null && !hasCome(waits)) throw new Error(NOT_YET(waits));
  const isNext = waits !== null;

  const nthHere = isNext ? 0 : (here?.nth ?? 0); // the key of now is none that this one has made
  const isAhead = newest !== null && newest.nth > nthHere;
  const last = isAhead ? newest.nth : nthHere;
  const mine = here && { own: here.own, signer: isNext ? signer : here.signer };
  const from = isAhead ? { own: newest.own, signer } : mine!;
  const made = (first: number, end: number) => Promise.all(Array.from({ length: Math.max(0, end - first) }, async (_, i) => ({ from: { own: await ownFrom(spare, first + i), signer } })));
  const still = here && before ? stepsOf(before) : []; // they lead to the key that lies here
  const earlier = [
    ...(still.length ? still : await made(Math.max(1, nthHere - MOST_EARLIER), nthHere)),
    ...(isAhead ? [...(mine ? [{ from: mine }] : []), ...(await made(Math.max(nthHere + 1, last - MOST_EARLIER), last))] : []),
  ].slice(-MOST_EARLIER);
  const its = { from, earlier, older: here ? (before?.older ?? []) : [] };

  const isTheirs = from.signer === undefined || (!isAnother && !here?.hasSpare && (await isSaidToBeOnPaper(isNext && !isAhead ? await ownFrom(spare, 0) : from.own, hub)));
  if (isTheirs) return { ...its, to: { own: await ownFrom(spare, last + 1), signer, nth: last + 1 }, fresh: null };
  const fresh = newSpare();
  return { ...its, to: { own: await ownFrom(fresh, 1), signer: await signerOf(fresh), nth: 1 }, fresh };
}

/**
 * Whether their list says that their spare key is on paper, and lies on no computer of theirs. Whoever has found one on which it does lie can write that in their place, and
 * would lock them out with it. So it counts only when it has stood there for as long as the hub keeps what stood there before.
 */
async function isSaidToBeOnPaper(own: Key, hub: Hub): Promise<boolean> {
  const { now, before } = await stoodThere(own, hub, { withAll: true });
  return [now, ...before].every((one) => one?.isOnPaper === true);
}

/**
 * Whether what lies on a computer was locked out. Its own list says that. But whoever has had it can have written something else there. So when somebody comes with a
 * spare key that has made a newer one, the maps say it.
 */
export const isLockedOut = async (keys: Keys, newest: Newest | null, where: Omit<Where, "day">): Promise<boolean> => (await dayWhenOver(keys.own, where.hub)) !== null || (newest !== null && (await getsInNowhere(keys, where)));

/** Whether these keys open nothing any more, or never did, as far as somebody can say that. A place that doesn't answer says nothing. */
async function getsInNowhere(keys: Keys, where: Omit<Where, "day">): Promise<boolean> {
  const [{ places }, said] = [await whatIsKnown([keys.own], where), { yes: false, no: false }];
  await atEach(places, where.hub, async ({ address }, its) => {
    if (said.yes) return;
    const { place, own } = await itsPlace(keys, its, address);
    const there = await lookAt(place, own.proof).catch(() => null);
    if (there) said[there.version === null ? "no" : "yes"] = true;
  });
  return !said.yes && (said.no || !places.length);
}

/** The hub in which a map stands: their own one, or the one of whoever has let them in there. */
const itsHub = (hub: Hub, other: string | undefined): Hub => (other && other !== hub.address ? { address: other } : hub);
const hashOf = (proof: string) => versionOf(utf8(proof));

/**
 * Gets everything ready, and changes nothing at any map yet: from now on their list stands at its new place, too, and the spare key has signed for each map.
 * "spare" is the one that belongs to the keys from which they go away.
 */
export async function getReady<Its extends Key>({ from, to, earlier, older: still }: Next<Its>, spare: string, { hub, memory }: Omit<Where, "day">): Promise<Moving<Its | string>> {
  const row: Next<Its>["earlier"] = [...earlier, { from }];
  const waits = placesIn(earlier.map(({ signs = {} }) => ({ signs }))).map(standsAt);
  const most = Math.max(LEAST_PLACES, Math.floor(MOST_PLACES / row.length));
  const { list, over, places, maps } = await whatIsKnown(row.map((step) => step.from.own).toReversed(), { hub, memory }, { to: to.own, waits, older: still, most });
  if (!(await somewhere(row.map((step) => step.from), places, hub)) && over) throw new Error(isReplaced(over));

  // what names a hub for a map that isn't asked for it goes: on this computer, and on their list until it has moved
  const [asked, addresses] = [new Set(places.map(placeOf)), new Set(places.map(({ address }) => address))];
  const isAsked = (address: string, other: string | undefined) => asked.has(placeOf({ address, ...(other && other !== hub.address && { other }) }));
  for (const address of await mapsIn(memory)) {
    const copy = addresses.has(address) ? await copyOf(memory, address) : null;
    if (copy && !isAsked(address, copy.hub)) await memory.keep(address, null).catch(() => {});
  }
  const stays = new Map<string, Kept>();
  for (const one of list.maps) if (isAsked(one.address, one.hub) && !stays.has(one.address)) stays.set(one.address, one);

  const { others, more } = JSON.stringify([list.others, list.more]).length > A_LOT ? EMPTY : list;
  const its = { ...EMPTY, me: list.me, others, more, ...(to.signer === from.signer && { isOnPaper: true as const }) }; // it stays the same spare key only when they have it on paper
  const inOrderOfTheirNames = maps.map(({ address }) => address).filter((address) => stays.has(address));
  const isThere = await asManyAsFit(inOrderOfTheirNames, (goes) => listInALockOut(to.own, hub).takeIn({ ...its, maps: [...stays.values()].filter(({ address }) => goes(address)) }));
  const older = maps.filter(({ address }) => addresses.has(address) && !isThere.has(address));

  const signsFor = async (before: Keys, after: Keys) => Object.fromEntries(await Promise.all(places.map(async (one): Promise<[string, string]> => {
    const [{ address }, at] = [one, itsHub(hub, one.other).address];
    const [goes, comes] = [await ownAt(before.own, at, address, before.signer), await ownAt(after.own, at, address, after.signer)];
    return [placeOf(one), await signedWith(spare, ANOTHER_KEY, [address, await hashOf(goes.proof), await hashOf(comes.proof), comes.guard?.puts.guard ?? ""])];
  })));
  const steps: Step<Its | string>[] = [];
  for (const [i, step] of row.entries()) steps.push({ from: step.from, signs: step.signs ?? (await signsFor(step.from, row[i + 1]?.from ?? to)) });
  const last = steps.pop()!;
  return { ...last, ...(steps.length && { earlier: steps }), ...(older.length && { older }), since: today() };
}

const A_LOT = 20_000; // letters. No version of this app writes so much on a list that an older one doesn't know
const CANT_YET = "This hub can't give a place another key yet.";

/**
 * Whether one of these keys gets in anywhere, and whether the hub knows how to give a place another one. That has to be known before anything changes. One map that lets
 * them in says it for all. One that doesn't answer keeps no lost computer in: it waits, and all others move.
 */
async function somewhere(row: readonly Keys[], places: readonly Stands[], hub: Hub): Promise<boolean> {
  const is = { in: false, tooOld: false };
  await atEach(places, hub, async ({ address }, its) => {
    for (const keys of row.toReversed()) {
      if (is.in) return;
      const { place, own } = await itsPlace(keys, its, address);
      const said = await whoGetsIn(place, own.proof).then((there) => ({ there }), () => null);
      if (!said) return;
      if (said.there) is.in = true;
      else if ((await lookAt(place, own.proof).catch(() => null))?.version) is.tooOld = true;
    }
  });
  if (!is.in && is.tooOld) throw new Error(`${CANT_YET} Nothing has changed.`);
  return is.in;
}

/**
 * What somebody finds at a map at which they come in with the new key. "knows" are the links that whoever has the lost computer knows, and those go on until somebody ends
 * them. "people" are all others who get in there, as far as they can see that. "links" and "news" are what has come there since this computer has seen it last: the links
 * in their name, and what has happened on the list. "isBack": nobody could read any more what stood there, so it stands there again as this computer has seen
 * it last. "but": they come in, and still something is wrong there.
 */
type Found = { links: string[]; knows: string[]; people: string[]; news: News[]; isBack?: true; but?: string };
/**
 * How it has gone at one map. "no way in": they don't get in there with any of their keys, because somebody has taken them off, or the map is gone. "not yet": the
 * lost computer still gets in, and it has to be tried once more. "given up": so it was for thirty days, and nobody tries it any more. "but" says why.
 * "wasOff": it didn't stand on their list any more, or with another hub beside it, and only somebody with their key can have done that.
 */
export type Moved = { address: string; name: string; wasOff?: true } & AtOne;
type AtOne = ({ is: "moved" } & Found) | { is: "no way in" } | { is: "not yet" | "given up"; but: string };
/** A map can stand at their own hub, and at one more that somebody has named for it. What comes first here counts for both. */
const FIRST: readonly AtOne["is"][] = ["not yet", "moved", "given up", "no way in"];

/**
 * Goes from one map to the next. "left" is what has to be done once more: everything that couldn't be reached. When nothing is, the old lists are over. "atMost" is how long
 * all other hubs than their own have together. After thirty days nobody waits any more for one of those, or for a map that says no.
 */
export async function goOn<Its extends Key>(moving: Moving<Its>, to: Keys, { hub, memory, day, atMost }: Where & { atMost?: number }): Promise<{ left: Moving<Its> | null; maps: Moved[] }> {
  const { older = [], since = today() } = moving;
  const [list, steps, isOld] = [listInALockOut(to.own, hub), stepsOf(moving), today() - since >= WAITS_FOR];
  const places = placesIn(steps).map((place) => ({ ...standsAt(place), place, it: { is: "no way in" } as AtOne }));
  const atHome = new Map(places.filter(({ other }) => !other).map((one) => [one.address, one]));
  await atEach(places, hub, async (one, its) => {
    const home = one.other ? atHome.get(one.address)?.it : undefined;
    if (home?.is === "moved") return; // a map stands at one hub, and about one at their own nobody else has anything to say
    if (home?.is === "not yet") return void (one.it = home); // and nobody else is asked before that one has said that it isn't there
    const row = steps.slice(steps.findIndex(({ signs }) => Object.hasOwn(signs, one.place)));
    one.it = await atOneMap(row.map(({ from, signs }) => ({ from, sign: signs[one.place] })), to, { hub: its, address: one.address, memory, day })
      .catch((e: unknown) => ({ is: isOld && (one.other || !(e instanceof Silent)) ? "given up" : "not yet", but: whyIn(e) }));
  }, atMost);

  const isAt = new Map<string, (typeof places)[number]>();
  for (const one of places) if (FIRST.indexOf(one.it.is) < FIRST.indexOf(isAt.get(one.address)?.it.is ?? "no way in") || !isAt.has(one.address)) isAt.set(one.address, one);
  const isNow = (address: string) => isAt.get(address)?.it.is;
  const left = places.filter(({ address, it }) => isNow(address) === "not yet" && it.is !== "no way in");

  // from now on their list has the maps at which they get in, and what still waits. Everything else is gone, or they have left it, or somebody has only written it there
  const listed = (await list.whole())?.maps ?? [];
  const isRight = ({ address, hub: other }: Kept) => isNow(address) !== "moved" || itsHub(hub, other).address === itsHub(hub, isAt.get(address)!.other).address;
  const asItStands = ({ hub: _, ...one }: Kept): Kept => ({ ...one, ...(isAt.get(one.address)?.other && { hub: isAt.get(one.address)!.other! }) });
  const fromNowOn = (maps: readonly Kept[]) => {
    const there = new Set(maps.map(({ address }) => address));
    const back = older.filter(({ address }) => isNow(address) === "moved" && !there.has(address));
    return [...back, ...maps.filter(({ address }) => !["no way in", "given up"].includes(isNow(address) ?? ""))].map((one) => (isRight(one) ? one : asItStands(one)));
  };
  const next = new Set(fromNowOn(listed).map(({ address }) => address));
  await asManyAsFit([...[...next].filter((address) => !isAt.has(address)), ...[...isAt.keys()].filter((address) => next.has(address))], (goes) => list.change((maps) => fromNowOn(maps).filter(({ address }) => goes(address))));

  const [onIt, before] = [new Map(listed.map((one) => [one.address, one])), new Map(older.map((one) => [one.address, one]))];
  const maps = [...new Set([...onIt.keys(), ...isAt.keys()])].flatMap((address): Moved[] => {
    const [its, known, was] = [isAt.get(address)?.it, onIt.get(address), before.get(address)];
    if (!its || (!known && !was && its.is === "no way in")) return []; // only this computer still knew that one
    return [{ address, name: (known ?? was)?.name ?? "", ...its, ...(its.is === "moved" && (known ? !isRight(known) : was) && { wasOff: true as const }) }];
  });
  if (left.length) {
    const [waits, those] = [new Set(left.map(({ place }) => place)), new Set(left.map(({ address }) => address))];
    const row = steps.map((step) => ({ ...step, signs: Object.fromEntries(Object.entries(step.signs).filter(([place]) => waits.has(place))) }));
    const [last, earlier] = [row.at(-1)!, row.slice(0, -1)];
    const stays = [...older, ...listed.filter(({ address }) => !before.has(address))].filter(({ address }) => those.has(address));
    const some = earlier.slice(earlier.findIndex(({ signs }) => Object.keys(signs).length)).filter(({ signs }, i) => i || Object.keys(signs).length);
    return { left: { ...last, ...(some.length && { earlier: some }), ...(stays.length && { older: stays }), since }, maps };
  }
  for (const { own } of steps.map(({ from }) => from)) {
    const its = listInALockOut(own, hub, memory);
    const stood = await its.whole();
    if (own !== moving.from.own && !stood) continue; // the last one always says that it is over. One before it can have been left out, and then nothing stands there
    await sideBySide(stood?.browsers ?? [], ({ key }) => forgetIts(key, hub)); // whoever has the lost computer has their keys, too. At the maps they have gone with the old key
    await its.end(day);
  }
  return { left: null, maps };
}
const whyIn = (e: unknown) => (e instanceof Error ? e.message : String(e));

const NOT_THERE = "The hub doesn't show your own place on the list of this map.";

/** At one map: from the newest of their keys that gets in there to the next one, until only the last one does. Each step needs what their spare key has signed for it. */
async function atOneMap(row: readonly { from: Keys; sign: string | undefined }[], to: Keys, { hub, address, memory, day }: Where & { address: string }): Promise<AtOne> {
  const keys = [...row.map(({ from }) => from), to];
  const places = new Map<number, At>();
  const at = async (nth: number): Promise<At> => places.get(nth) ?? (places.set(nth, await itsPlace(keys[nth]!, hub, address)), places.get(nth)!);
  const comesIn = async ({ place, own: { proof } }: At) => whoGetsIn(place, proof).catch(async (e: unknown) => ((await wasTakenBack(place, proof)) ? null : Promise.reject(e as Error)));
  for (let round = 0; round < MOST_TRIES + row.length; round++) {
    let [nth, there]: [number, Awaited<ReturnType<typeof whoGetsIn>>] = [row.length, null];
    while (!there && nth > 0) there = await comesIn(await at(--nth));
    if (!there) {
      if (await comesIn(await at(row.length))) return done(at, row.length, memory, day);
      const { place, own } = await at(row.length - 1);
      if ((await lookAt(place, own.proof)).version !== null) throw new Error(CANT_YET);
      return { is: "no way in" };
    }
    const [goes, comes] = [await at(nth), await at(nth + 1)];
    if ("changes" in there && !there.changes) {
      await inOrder(goes, memory); // it was sent before there were lists, so it gets one first
      continue;
    }
    const [shown, { from: { signer }, sign }, { ways, lock }] = [await hashOf(goes.own.proof), row[nth]!, there];
    const line = ways.find(({ proof }) => proof === shown);
    if (!line) throw new Error(NOT_THERE);
    // whoever has found a computer can have broken what lies there. That keeps them in nowhere
    const box = (await openBox(address, line.way, lock, fromBase64(line.box), goes.own.opens)) ?? (await boxSeen(at, row.length, { way: line.way, lock }, memory));
    const signed: Signed | undefined = goes.own.guard && signer && sign ? { open: signer, salt: goes.own.guard.salt, sign } : undefined;
    await putKey(goes.place, goes.own.proof, { ...(await saysTheirKey(address, lock, { way: line.way, box }, goes.own, comes.own, day)), lock, signed }); // and the next look says whether it stands there
  }
  throw new Error("This map has changed again and again on another computer.");
}

/** What lay in their box when this computer has looked last. It is still good when the map has the same key. */
async function boxSeen(at: (nth: number) => Promise<At>, last: number, { way, lock }: { way: string; lock: number }, memory: Memory): Promise<Box | null> {
  const copy = await copyAt(memory, await at(last));
  const line = copy?.lock === lock ? copy.ways.find((one) => one.way === way) : undefined;
  for (let nth = last; line && nth >= 0; nth--) {
    const { address, own } = await at(nth);
    const box = await openBox(address, way, lock, fromBase64(line.box), own.opens);
    if (box) return box;
  }
  return null;
}

/** They come with the new key now. When they look after the list, the map gets one, too: their card still has the key from before, so it is due, whatever the hub says. Otherwise the next one who does gives it that. */
async function done(at: (nth: number) => Promise<At>, last: number, memory: Memory, day: string): Promise<AtOne> {
  const [to, before, news] = [await at(last), await takesAlong(at, last, memory, day), [] as News[]];
  let [state, but]: [State | null, string | null] = [null, null];
  try {
    state = await inOrder({ ...to, hears: (its) => void news.push(...its) }, memory);
  } catch (e) {
    if (!(e instanceof Silent || e instanceof AsksForLogin)) but = whyIn(e); // when it has only broken off, the next look does it
  }
  const seen = state ?? before ?? (await asItIs(to)); // who hasn't signed in doesn't see them there, and this computer still knows them
  const isNew = state && before ? state.ways.filter(({ kind, by, way }) => kind === "link" && by === state.me.way && !before.ways.some((one) => one.way === way)) : [];
  return {
    is: "moved", news,
    links: isNew.map(({ name }) => name),
    knows: seen ? linksOf(seen.me, seen.ways).map(({ name }) => name) : [],
    people: state ? state.ways.filter(({ kind, way }) => kind === "person" && way !== state.me.way).map(({ name }) => name) : [],
    ...(state?.isBack && { isBack: true }), ...(but !== null && { but }),
  };
}

/**
 * What this computer has seen there last opens with the new key from now on, too. So it still knows what is new there, and can bring it back. Everything that belonged to
 * their place goes from it, as it has gone in the hub: whoever has the lost computer has the keys of their browsers. It gives what it was.
 */
async function takesAlong(at: (nth: number) => Promise<At>, last: number, memory: Memory, day: string): Promise<Opened | null> {
  const to = await at(last);
  const copy = await copyAt(memory, to);
  for (let nth = last; copy && nth >= 0; nth--) {
    const { address, own } = await at(nth);
    const its = await openList(address, copy, own);
    if (!its) continue;
    if (nth === last) return its;
    const line = copy.ways.find(({ way }) => way === its.me.way)!;
    const { answer, guard, ...next } = await saysTheirKey(address, copy.lock, { way: line.way, box: await openBox(address, line.way, copy.lock, fromBase64(line.box), own.opens) }, own, to.own, day);
    const { guard: _, ...asItWas } = line;
    const ways = copy.ways.filter((one) => one === line || one.belongs !== line.way).map((one) => (one === line ? { ...asItWas, ...next, ...(guard && { guard }), since: [...line.since, { key: answer }] } : one));
    await remember(memory, address, { ...copy, ways });
    return its;
  }
  return null;
}
