// Somebody has lost a computer. Whoever has it now comes with the key that lies on it, so all of their places get another one: at every map, and for their own
// list. Their spare key makes it, and signs for each place, because the old key alone isn't enough for that. All of it can break off in the middle, and the
// next command goes on. It doesn't need the spare key again. And whoever can't find their spare key gets another one here, which counts after thirty days.

import { type Hub, lookAt, putKey, sideBySide, type Signed, wasTakenBack, whoGetsIn } from "./hub.ts";
import { forgetIts } from "./its-list.ts";
import { type Key, ownAt, SHORT, theirs } from "./keys.ts";
import { fromBase64 } from "./letters.ts";
import { utf8, versionOf } from "./lock.ts";
import { type At, copyOf, dayOn, hasCome, inOrder, itsPlace, type Keys, linksOf, mapsIn, type Memory, NO_MEMORY, today } from "./one-map.ts";
import { dayWhenOver, Full, ownList } from "./own-list.ts";
import { EMPTY, type Kept, type List } from "./packets.ts";
import { ANOTHER_KEY, newSpare, ownFrom, signedWith, signerOf } from "./spare.ts";
import { openBox, openList, saysTheirKey, type WayIn } from "./ways.ts";

/**
 * The keys that somebody goes away from, and what their spare key has signed for each place at which one of their maps can stand. It is good for this one step, and
 * for nothing else. A place is an address, and one at another hub than their own begins with that hub: "https://maps.example/6Tn4GkBybTYQUi2Vr2ZREa". "older" are
 * maps that may not stand on the new list yet, such as those from a list before. They come onto it as soon as they have moved. "since" is the day on which it began.
 */
export type Moving<Its extends Key = Key> = { from: Keys<Its>; signs: Record<string, string>; older?: Kept[]; since?: number };
/** The addresses of the maps that couldn't be reached yet. */
export const stillWaits = ({ signs }: Pick<Moving, "signs">): string[] => [...new Set(Object.keys(signs).map((place) => standsAt(place).address))];

type Stands = { address: string; /** Nothing: their own one. */ other?: string };
const placeOf = ({ address, other }: Stands) => (other ? `${other}/${address}` : address);
const standsAt = (place: string): Stands => {
  const at = place.lastIndexOf("/");
  return { address: place.slice(at + 1), ...(at > 0 && { other: place.slice(0, at) }) };
};

type Where = { hub: Hub; memory: Memory; day: string };

const MOST_TRIES = 8;
const AHEAD = 4; // so many keys further it looks for a list. Whoever has found a computer can take the older ones away, and never one that they don't know

/** "list" is what stands there. When somebody has ended it, it is what stood there last before that. */
export type Newest = { nth: number; own: string; list: List; isEnded: boolean };
/** The last one of the keys that this spare one has made, and that somebody uses. Null: there is none, or it gets in nowhere any more. */
export async function newestFrom(spare: string, hub: Hub, memory: Memory = NO_MEMORY): Promise<Newest | null> {
  let newest: Newest | null = null;
  for (let from = 1; ; from = newest.nth + 1) {
    const some = await Promise.all(Array.from({ length: AHEAD }, async (_, i): Promise<Newest | null> => {
      const own = await ownFrom(spare, from + i);
      const { list, isEnded } = await stoodThere(own, hub);
      return list && { nth: from + i, own, list, isEnded };
    }));
    const last = some.findLast((one) => one !== null);
    if (!last) break;
    newest = last;
  }
  if (!newest?.isEnded) return newest;
  // whoever has found a computer can write there that it is over, or take the list away. So the maps say whether that is true
  const { places } = await whatIsKnown(newest.own, { hub, memory });
  return (await somewhere({ own: newest.own, signer: await signerOf(spare) }, places, hub).catch(() => false)) ? newest : null;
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
const [MOST_PLACES, MOST_HUBS] = [3_000, 20];

/**
 * Every place at which a map of theirs can stand. Whoever has found a computer can write on their list what they want. So everything counts that stood there in the last
 * thirty days, and what this computer remembers. Each address is looked for at each hub that was ever named for it, and at their own. One that was made with
 * this key stands only there. What is oldest comes first, because it stood there before anybody else had the key. "maps" are all that were ever named, as they
 * were named last, and "wasThere" says it of those that stood there before the list of now.
 */
async function whatIsKnown(own: Key, { hub, memory }: Omit<Where, "day">): Promise<{ list: List; over: string | undefined; places: Stands[]; maps: Kept[]; wasThere(address: string): boolean }> {
  const { now, list: its, before } = await stoodThere(own, hub, { withAll: true });
  const list = its ?? EMPTY;
  const [all, others] = [new Map<string, Stands>(), new Set<string>()];
  const isOfThisKey = async (address: string) => (await theirs(own, "maps", address.slice(0, SHORT))).address === address;
  const stands = async (address: string, other = hub.address) => {
    if (all.size >= MOST_PLACES) return;
    all.set(address, { address });
    if (other === hub.address || (!others.has(other) && others.size >= MOST_HUBS) || (await isOfThisKey(address))) return;
    others.add(other);
    all.set(placeOf({ address, other }), { address, other });
  };
  const known = await mapsIn(memory);
  for (const address of known) await stands(address, (await copyOf(memory, address))?.hub);
  const maps = new Map<string, Kept>();
  for (const one of [...before, list])
    for (const its of one.maps) {
      await stands(its.address, its.hub);
      maps.set(its.address, its); // and it keeps its place in the row
    }
  const wasThere = new Set([...known, ...before.flatMap((one) => one.maps.map(({ address }) => address))]);
  return { list, over: now?.over, places: [...all.values()], maps: [...maps.values()], wasThere: (address) => wasThere.has(address) };
}

/** Puts as many of these maps there as there is room for, and the sure ones first. Whoever has found a computer can have filled the list. It gives those that stand there then. */
async function asManyAsFit(maps: readonly Kept[], isSure: (address: string) => boolean, put: (goes: (one: Kept) => boolean) => Promise<void>): Promise<ReadonlySet<string>> {
  const all = maps.map(({ address }) => address);
  const sorted = [...all.filter(isSure), ...all.filter((address) => !isSure(address))];
  for (let many = all.length; ; many = Math.floor(many / 2)) {
    const some = new Set(sorted.slice(0, many));
    const isIn = await put(({ address }) => some.has(address)).then(() => true, (e: unknown) => (e instanceof Full ? false : Promise.reject(e as Error)));
    if (isIn) return some;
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
export type Next<Its extends Key = Key> = { from: Keys<Its | string> | null; to: { own: string; signer: string; nth: number }; /** Another spare key, when the one of now can lie on the lost computer, or when they want one. From now on only this one is any good. */ fresh: string | null };
const NOT_THIS_ONE = "This is a spare key, and not the one that belongs here.";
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
  await atEach((await whatIsKnown(own, where)).places, where.hub, async ({ address }, its) => {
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

/**
 * From which keys to which ones somebody goes who locks out a computer. "here" is what lies on the one in front of them. Null: nothing, or they have only the
 * paper. When another computer of theirs has begun already, this one goes to the same key. "from" is null when nothing was ever sent with any of them, and
 * its "signer" belongs to the spare key that they have typed. "isAnother": they want another spare key, whatever it is with the one of now.
 */
export async function nextFrom<Its extends Key>(spare: string, onIt: KeysHere<Its> | null, hub: Hub, { isAnother = false, memory = NO_MEMORY }: { isAnother?: boolean; memory?: Memory } = {}): Promise<Next<Its>> {
  const [signer, newest, where] = [await signerOf(spare), await newestFrom(spare, hub, memory), { hub, memory }];
  let here: KeysHere<Its | string> | null = onIt;
  let waits: number | null = null; // from this day on it counts beside the one that belongs here
  if (onIt && onIt.signer !== undefined && onIt.signer !== signer) {
    waits = await countsFrom(signer, onIt, where);
    if (waits === null && !(await dayWhenOver(onIt.own, hub))) throw new Error(NOT_THIS_ONE);
    if (waits === null) here = null; // it was locked out, and they come with a spare key that is newer than what lies there
  }
  if (!here && !newest) {
    const its = await whereItWaits(spare, where, today());
    [here, waits] = [its?.now ?? null, its?.from ?? null];
  }
  if (waits !== null && !hasCome(waits)) throw new Error(NOT_YET(waits));
  const isNext = waits !== null;

  const nthHere = isNext ? 0 : (here?.nth ?? 0); // the key of now is none that this one has made
  const isAhead = newest !== null && newest.nth > nthHere;
  const isBegun = isAhead && here !== null && !(await ownList(here.own, hub).whole())?.over;
  const from = isAhead && !isBegun ? { own: newest.own, signer } : here && { own: here.own, signer: isNext ? signer : here.signer };
  const saysWhere = isNext && from?.own === here?.own ? await ownFrom(spare, 0) : from?.own; // on this list stands whether they have this spare key on paper
  if (from?.signer && (isAnother || here?.hasSpare || !(await ownList(saysWhere!, hub).whole())?.isOnPaper)) {
    const fresh = newSpare();
    return { from, to: { own: await ownFrom(fresh, 1), signer: await signerOf(fresh), nth: 1 }, fresh };
  }
  const nth = isBegun ? newest.nth : Math.max(nthHere, newest?.nth ?? 0) + 1;
  return { from, to: { own: await ownFrom(spare, nth), signer, nth }, fresh: null };
}

/** The hub in which a map stands: their own one, or the one of whoever has let them in there. */
const itsHub = (hub: Hub, other: string | undefined): Hub => (other && other !== hub.address ? { address: other } : hub);
const hashOf = (proof: string) => versionOf(utf8(proof));

/**
 * Gets everything ready, and changes nothing at any map yet: from now on their list stands at its new place, too, and the spare key has signed for each map.
 * "spare" is the one that belongs to the keys from which they go away.
 */
export async function getReady<Its extends Key>(from: Keys<Its>, to: Keys, spare: string, { hub, memory }: Omit<Where, "day">): Promise<Moving<Its>> {
  const { list: { isOnPaper: _, isInABrowser: __, ...list }, over, places, maps, wasThere } = await whatIsKnown(from.own, { hub, memory });
  if (!(await somewhere(from, places, hub)) && over) throw new Error(isReplaced(over));
  const { others, more } = JSON.stringify([list.others, list.more]).length > A_LOT ? EMPTY : list;
  const its = { ...list, others, more, ...(to.signer === from.signer && { isOnPaper: true as const }) }; // it stays the same spare key only when they have it on paper
  const isThere = await asManyAsFit(list.maps, wasThere, (goes) => ownList(to.own, hub).takeIn({ ...its, maps: list.maps.filter(goes) }));
  const older = maps.filter(({ address }) => !isThere.has(address));
  const signs = await Promise.all(places.map(async (one): Promise<[string, string]> => {
    const [{ address }, its] = [one, itsHub(hub, one.other).address];
    const [before, after] = [await ownAt(from.own, its, address, from.signer), await ownAt(to.own, its, address, to.signer)];
    return [placeOf(one), await signedWith(spare, ANOTHER_KEY, [address, await hashOf(before.proof), await hashOf(after.proof), after.guard?.puts.guard ?? ""])];
  }));
  return { from, signs: Object.fromEntries(signs), ...(older.length && { older }), since: today() };
}

const A_LOT = 20_000; // letters. No version of this app writes so much on a list that an older one doesn't know
const CANT_YET = "This hub can't give a place another key yet.";

/**
 * Whether these keys get in anywhere, and whether the hub knows how to give a place another one. That has to be known before anything changes. One map that lets
 * them in says it for all. One that doesn't answer keeps no lost computer in: it waits, and all others move.
 */
async function somewhere(from: Keys, places: readonly Stands[], hub: Hub): Promise<boolean> {
  const is = { in: false, tooOld: false };
  await atEach(places, hub, async ({ address }, its) => {
    if (is.in) return;
    const { place, own } = await itsPlace(from, its, address);
    const said = await whoGetsIn(place, own.proof).then((there) => ({ there }), () => null);
    if (said?.there) is.in = true;
    else if (said && (await lookAt(place, own.proof).catch(() => null))?.version) is.tooOld = true;
  });
  if (!is.in && is.tooOld) throw new Error(`${CANT_YET} Nothing has changed.`);
  return is.in;
}

/** What somebody finds on the list of a map that has come there in their name since this computer has seen it last. */
export type Since = { links: string[]; people: string[] };
/**
 * How it has gone at one map. "knows" are the links that whoever has the lost computer knows, and those go on until somebody ends them. "no way in": they don't
 * get in there with either key, because somebody has taken them off, or the map is gone. "but" says why it has to be tried once more. "wasOff": it didn't stand on their
 * list any more, or with another hub beside it, and only somebody with their key can have done that.
 */
export type Moved = { address: string; name: string; wasOff?: true } & AtOne;
type AtOne = { is: "moved"; since: Since; knows: string[] } | { is: "no way in" } | { is: "not yet"; but: string };

/**
 * Goes from one map to the next. "left" is what has to be done once more: everything that couldn't be reached. When nothing is, the old list is over. "atMost" is how long
 * all other hubs than their own have together. One of these that hasn't answered for thirty days isn't tried any more.
 */
export async function goOn<Its extends Key>(moving: Moving<Its>, to: Keys, { hub, memory, day, atMost }: Where & { atMost?: number }): Promise<{ left: Moving<Its> | null; maps: Moved[] }> {
  const [list, older, isOld] = [ownList(to.own, hub), moving.older ?? [], today() - (moving.since ?? today()) >= WAITS_FOR];
  const places = Object.keys(moving.signs).map((place) => ({ ...standsAt(place), it: { is: "no way in" } as AtOne }));
  const [who, how] = [moving.from, { signer: moving.from.signer, memory, day }];
  await atEach(places, hub, async (one, its) => {
    one.it = await atOneMap(await itsPlace(who, its, one.address), await itsPlace(to, its, one.address), { ...how, sign: moving.signs[placeOf(one)]! }).catch((e: unknown) => ({ is: "not yet", but: e instanceof Error ? e.message : String(e) }));
    if (isOld && one.other && one.it.is === "not yet") one.it = { is: "no way in" };
  }, atMost);

  // a map stands at one hub. At their own nobody else can say that it has moved. Any other one could be there only to say so, and then the right one may still wait
  const whereItIs = (address: string) => {
    const its = places.filter((one) => one.address === address);
    return its.find(({ other, it }) => !other && it.is === "moved") ?? its.find(({ it }) => it.is === "not yet") ?? its.find(({ it }) => it.is === "moved") ?? its[0];
  };
  const isNow = (address: string) => whereItIs(address)?.it.is;
  const left = places.filter(({ address, it }) => it.is === "not yet" && isNow(address) === "not yet");

  // from now on their list has the maps at which they get in, and what still waits. Everything else is gone, or they have left it, or somebody has only written it there
  const listed = (await list.whole())?.maps ?? [];
  const isRight = ({ address, hub: other }: Kept) => isNow(address) !== "moved" || itsHub(hub, other).address === itsHub(hub, whereItIs(address)!.other).address;
  const asItIs = ({ hub: _, ...one }: Kept): Kept => ({ ...one, ...(whereItIs(one.address)?.other && { hub: whereItIs(one.address)!.other! }) });
  const back = older.filter(({ address }) => isNow(address) === "moved" && !listed.some((one) => one.address === address));
  const from = (maps: readonly Kept[]) => [...back.filter(({ address }) => !maps.some((one) => one.address === address)), ...maps.filter(({ address }) => isNow(address) !== "no way in")].map((one) => (isRight(one) ? one : asItIs(one)));
  await asManyAsFit(from(listed), (address) => isNow(address) !== "not yet", (goes) => list.change((maps) => from(maps).filter(goes)));

  const maps = [...new Set([...listed, ...places].map(({ address }) => address))].flatMap((address): Moved[] => {
    const [its, known, was] = [whereItIs(address), listed.find((one) => one.address === address), older.find((one) => one.address === address)];
    if (!its || (!known && its.it.is === "no way in")) return []; // that one they have taken back or left themselves, or it is gone for everybody
    return [{ address, name: (known ?? was)?.name ?? "", ...its.it, ...(its.it.is === "moved" && (known ? !isRight(known) : was) && { wasOff: true }) }];
  });
  if (!left.length) {
    const before = ownList(moving.from.own, hub, memory);
    for (const { key } of (await before.whole())?.browsers ?? []) await forgetIts(key, hub); // whoever has the lost computer has their keys, too. At the maps they have gone with the old key
    await before.end(day);
  }
  const stays = [...older, ...listed.filter(({ address }) => !older.some((one) => one.address === address))].filter(({ address }) => left.some((one) => one.address === address));
  const { older: _, ...its } = moving;
  return { left: left.length ? { ...its, signs: Object.fromEntries(left.map((one) => [placeOf(one), moving.signs[placeOf(one)]!])), ...(stays.length && { older: stays }) } : null, maps };
}

async function atOneMap(from: At, to: At, { sign, signer, memory, day }: { sign: string; signer: string | undefined; memory: Memory; day: string }): Promise<AtOne> {
  const { address, place, own } = from;
  let is: { since: Since; knows: string[] } = { since: { links: [], people: [] }, knows: [] };
  for (let round = 0; round < MOST_TRIES; round++) {
    const there = await whoGetsIn(place, own.proof).catch(async (e: unknown) => ((await wasTakenBack(place, own.proof)) ? null : Promise.reject(e as Error)));
    if (!there) {
      if (await whoGetsIn(place, to.own.proof)) return done(to, memory, is);
      if ((await lookAt(place, own.proof)).version !== null) throw new Error(CANT_YET);
      return { is: "no way in" };
    }
    if ("changes" in there && !there.changes) {
      await inOrder(from, memory); // it was sent before there were lists, so it gets one first
      continue;
    }
    const [now, copy] = [await openList(address, there, own), await copyOf(memory, address)];
    const line = now && there.ways.find(({ way }) => way === now.me.way);
    const box = line && (await openBox(address, line.way, there.lock, fromBase64(line.box), own.opens));
    if (!box) throw new Error("What stands there can't be opened with your key.");
    const before = copy && (await openList(address, copy, own));
    const { ways } = "signIn" in there ? (before ?? now) : now; // who hasn't signed in doesn't see them there, and this computer still knows them
    is = { since: before ? whatIsNew(now.ways, before.ways, now.me.way) : is.since, knows: linksOf(now.me, ways).map(({ name }) => name) };
    const signed: Signed | undefined = own.guard && signer ? { open: signer, salt: own.guard.salt, sign } : undefined;
    const next = await saysTheirKey(address, there.lock, { way: line.way, box }, own, to.own, day);
    if ((await putKey(place, own.proof, { ...next, lock: there.lock, signed })) === "written") return done(to, memory, is);
  }
  throw new Error("This map has changed again and again on another computer.");
}

/** They come with the new key now. When they look after the list, the map gets one, too, whatever the hub says. Otherwise the next one who does gives it that. */
async function done(to: At, memory: Memory, its: { since: Since; knows: string[] }): Promise<AtOne> {
  await inOrder(to, memory, { isDue: true }).catch(() => null); // when that breaks off, the next look does it
  return { is: "moved", ...its };
}

function whatIsNew(now: readonly WayIn[], before: readonly WayIn[], me: string): Since {
  const isNew = now.filter(({ way, by }) => by === me && way !== me && !before.some((one) => one.way === way));
  const names = (kind: WayIn["kind"]) => isNew.filter((one) => one.kind === kind).map(({ name }) => name);
  return { links: names("link"), people: names("person") };
}
