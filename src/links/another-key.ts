// Somebody has lost a computer. Whoever has it now comes with the key that lies on it, so all of their places get another one: at every map, and for their own
// list. Their spare key makes it, and signs for each place, because the old key alone isn't enough for that. All of it can break off in the middle, and the
// next command goes on. It doesn't need the spare key again. And whoever can't find their spare key gets another one here, which counts after thirty days.

import { type Hub, lookAt, putKey, sideBySide, type Signed, wasTakenBack, whoGetsIn } from "./hub.ts";
import { forgetIts } from "./its-list.ts";
import { type Key, ownAt } from "./keys.ts";
import { fromBase64 } from "./letters.ts";
import { utf8, versionOf } from "./lock.ts";
import { type At, copyOf, dayOn, hasCome, inOrder, itsPlace, type Keys, linksOf, type Memory, NO_MEMORY, today } from "./one-map.ts";
import { dayWhenOver, ownList } from "./own-list.ts";
import { EMPTY, type Kept } from "./packets.ts";
import { ANOTHER_KEY, newSpare, ownFrom, signedWith, signerOf } from "./spare.ts";
import { openBox, openList, saysTheirKey, type WayIn } from "./ways.ts";

/** The keys that somebody goes away from, and what their spare key has signed for each map, by its address. It is good for this one step, and for nothing else. */
export type Moving<Its extends Key = Key> = { from: Keys<Its>; signs: Record<string, string> };

type Where = { hub: Hub; memory: Memory; day: string };

const MOST_TRIES = 8;
const AHEAD = 4; // so many keys further it looks for a list. Whoever has found a computer can take the older ones away, and never one that they don't know

/** The keys that this spare one has made and that somebody uses, or has used: the last one that has a list in the hub, and whether that one is over. Null: there is none. */
export async function newestFrom(spare: string, hub: Hub): Promise<{ nth: number; own: string } | null> {
  let newest: { nth: number; own: string } | null = null;
  for (let from = 1; ; from = newest!.nth + 1) {
    const some = await Promise.all(Array.from({ length: AHEAD }, async (_, i) => {
      const own = await ownFrom(spare, from + i);
      const list = await ownList(own, hub).whole().catch(() => null); // what can't be read was none of theirs
      return list && !list.over ? { nth: from + i, own } : null;
    }));
    const last = some.findLast((one) => one !== null);
    if (!last) return newest;
    newest = last;
  }
}

const isReplaced = (day: string | null) => `This spare key opens nothing any more. Another one has taken its place${day ? ` on ${day}` : ""}, so look for that one.`;
/** Why this spare key opens nothing any more. Null: it does, or nothing was ever sent with it. */
export async function whyItIsOver(spare: string, hub: Hub): Promise<string | null> {
  if (await newestFrom(spare, hub)) return null;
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
  await sideBySide(await allOf({ own }, where), async ({ address, hub }) => {
    if (said.some((day) => day <= early)) return;
    const { place, own: me } = await itsPlace({ own, signer }, hub, address);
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
  const [signer, newest, where] = [await signerOf(spare), await newestFrom(spare, hub), { hub, memory }];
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
  const { over, isOnPaper: _, isInABrowser: __, ...list } = (await ownList(from.own, hub).whole()) ?? EMPTY;
  const getsIn = await somewhere(from, { hub, memory });
  if (over && !getsIn) throw new Error(isReplaced(over)); // whoever has found a computer can write there that it is over. So the maps say whether that is true
  await ownList(to.own, hub).takeIn({ ...list, ...(to.signer === from.signer && { isOnPaper: true }) }); // it stays the same spare key only when they have it on paper
  const maps = await allOf(to, { hub, memory });
  const signs = await Promise.all(maps.map(async ({ address, hub: its }): Promise<[string, string]> => {
    const [before, after] = [await ownAt(from.own, its.address, address, from.signer), await ownAt(to.own, its.address, address, to.signer)];
    return [address, await signedWith(spare, ANOTHER_KEY, [address, await hashOf(before.proof), await hashOf(after.proof), after.guard?.puts.guard ?? ""])];
  }));
  return { from, signs: Object.fromEntries(signs) };
}

const CANT_YET = "This hub can't give a place another key yet.";

/**
 * Whether these keys get in anywhere, and whether the hub knows how to give a place another one. That has to be known before anything changes. The first map
 * that lets them in says it for all. One that doesn't answer keeps no lost computer in: it waits, and all others move.
 */
async function somewhere(from: Keys, where: Omit<Where, "day">): Promise<boolean> {
  for (const { address, hub } of await allOf(from, where)) {
    const { place, own } = await itsPlace(from, hub, address);
    const its = await whoGetsIn(place, own.proof).then((there) => ({ there }), () => null);
    if (its?.there) return true;
    if (its && (await lookAt(place, own.proof).catch(() => null))?.version) throw new Error(`${CANT_YET} Nothing has changed.`);
  }
  return false;
}

/** Every map that their list knows, or this computer. */
async function allOf(to: Keys, { hub, memory }: Omit<Where, "day">): Promise<{ address: string; name: string; hub: Hub }[]> {
  const listed = (await ownList(to.own, hub).whole())?.maps ?? [];
  const known = (await memory.all().catch(() => [])).filter((address) => !listed.some((m) => m.address === address));
  return [
    ...listed.map(({ address, name, hub: other }: Kept) => ({ address, name, hub: itsHub(hub, other) })),
    ...(await Promise.all(known.map(async (address) => ({ address, name: "", hub: itsHub(hub, (await copyOf(memory, address))?.hub) })))),
  ];
}

/** What somebody finds on the list of a map that has come there in their name since this computer has seen it last. */
export type Since = { links: string[]; people: string[] };
/**
 * How it has gone at one map. "knows" are the links that whoever has the lost computer knows, and those go on until somebody ends them. "no way in": they don't
 * get in there with either key, because somebody has taken them off, or the map is gone. "but" says why it has to be tried once more.
 */
export type Moved = { address: string; name: string } & ({ is: "moved"; since: Since; knows: string[] } | { is: "no way in" } | { is: "not yet"; but: string });

/** Goes from one map to the next. "left" is what has to be done once more: everything that couldn't be reached. When nothing is, the old list is over. */
export async function goOn<Its extends Key>(moving: Moving<Its>, to: Keys, { hub, memory, day }: Where): Promise<{ left: Moving<Its> | null; maps: Moved[] }> {
  const maps: Moved[] = [];
  const all = (await allOf(to, { hub, memory })).filter(({ address }) => address in moving.signs);
  await sideBySide(all, async ({ address, name, hub: its }) => {
    const moved = await atOneMap(await itsPlace(moving.from, its, address), await itsPlace(to, its, address), { sign: moving.signs[address]!, signer: moving.from.signer, memory, day }).catch((e: unknown) => ({ is: "not yet" as const, but: e instanceof Error ? e.message : String(e) }));
    maps.push({ address, name, ...moved });
  });
  const left = maps.filter(({ is }) => is === "not yet").map(({ address }) => address);
  if (!left.length) {
    const before = await ownList(moving.from.own, hub).whole();
    for (const { key } of before?.browsers ?? []) await forgetIts(key, hub); // whoever has the lost computer has their keys, too. At the maps they have gone with the old key
    await ownList(moving.from.own, hub).end(day);
  }
  return { left: left.length ? { ...moving, signs: Object.fromEntries(left.map((address) => [address, moving.signs[address]!])) } : null, maps: all.flatMap(({ address }) => maps.find((m) => m.address === address) ?? []) };
}

type OneMap = { is: "moved"; since: Since; knows: string[] } | { is: "no way in" };

async function atOneMap(from: At, to: At, { sign, signer, memory, day }: { sign: string; signer: string | undefined; memory: Memory; day: string }): Promise<OneMap> {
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
async function done(to: At, memory: Memory, its: { since: Since; knows: string[] }): Promise<OneMap> {
  await inOrder(to, memory, { isDue: true }).catch(() => null); // when that breaks off, the next look does it
  return { is: "moved", ...its };
}

function whatIsNew(now: readonly WayIn[], before: readonly WayIn[], me: string): Since {
  const isNew = now.filter(({ way, by }) => by === me && way !== me && !before.some((one) => one.way === way));
  const names = (kind: WayIn["kind"]) => isNew.filter((one) => one.kind === kind).map(({ name }) => name);
  return { links: names("link"), people: names("person") };
}
