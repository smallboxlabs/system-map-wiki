// One map that somebody has sent, and everybody who gets in there. Their app looks after it: when a link has ended, the map gets a new key, and when the hub
// shows an older state than this computer has seen, the newest one goes there again. All of it can break off in the middle, and the next one goes on.

import { type Hub, type Listed, type OnTheList, type Place, putWhole, whatStandsAt, whoGetsIn } from "./hub.ts";
import { ownAt, SHORT, type Shows, theirs } from "./keys.ts";
import { fromBase64, inBase64, LETTERS } from "./letters.ts";
import { lock, NO_MAP, unlock, versionOf } from "./lock.ts";
import { isNumber, type Keys, parsed } from "./packets.ts";
import { firstWays, linesOf, newKeys, openBox, openList, stillHolds, type WayIn } from "./ways.ts";

/**
 * What this computer remembers of every map of theirs, by its address: what stood in the hub when it has looked last. It is locked there as in the hub, and only
 * their own key opens it. Somebody else opens the files, so this is told how. When nothing can be remembered, everything else works the same.
 */
export type Memory = { all(): Promise<string[]>; read(address: string): Promise<string | null>; keep(address: string, text: string | null): Promise<void> };
export const NO_MEMORY: Memory = { all: async () => [], read: async () => null, keep: async () => {} };

/** In days since 1970, as the hub counts them. */
export const today = (): number => Math.floor(Date.now() / 86_400_000);

/** An address of theirs. "first" is the secret in its first link, when the map was sent before there was a list of who gets in. */
export type At = { address: string; place: Place; own: Shows; first: string };

/** An address belongs to whoever has the key that it was made with. Of one that isn't theirs, their key can say nothing. */
export async function itsPlace(own: string, hub: Hub, address: string): Promise<At> {
  const mine = await theirs(own, "maps", address.slice(0, SHORT));
  if (mine.address !== address) throw new Error(`${address} isn't an address of yours.`);
  return { address, place: { hub, kind: "maps", address }, own: await ownAt(own, address.slice(0, SHORT)), first: mine.key };
}

/** The map as it stands in the hub, with everything that its own app can open. */
export type State = { number: number; lock: number; changes: number; version: string; keys: Keys; ways: WayIn[]; lines: Listed[] };

/* ---------- what this computer remembers ---------- */

/** The numbers only go up. So whoever has seen them once knows when somebody shows them something older. */
export type Copy = { number: number; lock: number; changes: number; version: string; locked: Uint8Array<ArrayBuffer>; ways: Listed[] };

const WHAT = "This is what you have sent to a hub last, for one of your maps, and who gets in there. It is locked, and only your own key opens it. System Map Wiki needs it when the hub has lost something.";
const isAName = (x: unknown) => typeof x === "string" && x.length === 22 && [...x].every((letter) => LETTERS.includes(letter));

export async function copyOf(memory: Memory, address: string): Promise<Copy | null> {
  const { number, lock: nth, changes, version, locked, ways } = parsed((await memory.read(address).catch(() => null)) ?? "");
  if (![number, nth, changes].every(isNumber) || typeof version !== "string" || typeof locked !== "string" || !Array.isArray(ways) || !ways.every((w: Partial<Listed> | null) => isAName(w?.way) && typeof w?.box === "string")) return null;
  return { number: number as number, lock: nth as number, changes: changes as number, version, locked: fromBase64(locked), ways: ways as Listed[] };
}

export const remember = (memory: Memory, address: string, { locked, ways, ...its }: Copy): Promise<void> =>
  memory.keep(address, `${JSON.stringify({ "what this is": WHAT, ...its, locked: inBase64(locked), ways: ways.filter((line) => line.kind !== "window") })}\n`).catch(() => {});

type Numbers = { number: number; lock: number; changes: number };
/** Is the list of who gets in there older than this one? Whoever ends a link or brings something back makes a new key, and it has a higher number than all that they know of. So that one counts first. */
const hasOlderList = (there: Numbers, seen: Numbers) => there.lock < seen.lock || (there.lock === seen.lock && there.changes < seen.changes);
export const isBehind = (there: Numbers, seen: Numbers): boolean => there.number < seen.number || hasOlderList(there, seen);

/* ---------- in order ---------- */

const MOST_TRIES = 8;
const NOT_READABLE = "What stands there can't be opened with your key. Take the map back, and send it again.";

/**
 * How the map stands in the hub, after everything is done that is due: its first list, a new key, or what this computer remembers, when the hub shows something
 * older. "without" is a way in that has ended right now. Null: nothing stands there, or this hub knows no lists.
 */
export async function inOrder(at: At, memory: Memory, without = ""): Promise<State | null> {
  const { address, place, own } = at;
  for (let round = 0; round < MOST_TRIES; round++) {
    const [there, copy] = [await whoGetsIn(place, own.proof), await copyOf(memory, address)];
    if (!there) return null;
    const theirs = there.changes ? await openList(address, there, own) : null;
    const isOlder = copy !== null && (isBehind(there, copy) || (there.changes > 0 && !theirs));
    const ours = isOlder ? await openList(address, copy, own) : null;
    if (there.changes && !theirs && !ours) throw new Error(NOT_READABLE);
    if (theirs && !ours && !there.isDue && !theirs.ways.some(({ way }) => way === without)) {
      await seen(at, memory, there, copy);
      return { ...there, ...theirs, lines: there.ways };
    }
    await anew(at, memory, there, { theirs, ours: ours && { ...ours, copy: copy! }, without }); // when somebody else was faster, this has written nothing, and it begins again with what stands there now
  }
  throw new Error("This map has changed again and again on another computer. Try it once more.");
}

/** The same, only to look at, for a moment in which the hub takes nothing. */
export async function asItIs({ address, place, own, first }: At): Promise<State | null> {
  const there = await whoGetsIn(place, own.proof).catch(() => null);
  const its = there && (there.changes ? await openList(address, there, own) : { keys: { map: first, ask: {}, list: "" }, ways: firstWays("", first) });
  return there && its && { ...there, ...its, lines: there.ways };
}

type Opened = { keys: Keys; ways: WayIn[] };

/** Locks the map with a new key, and writes the whole list for it. Everybody on it keeps their way in, but for the windows. */
async function anew({ address, place, own, first }: At, memory: Memory, there: OnTheList, { theirs, ours, without }: { theirs: Opened | null; ours: (Opened & { copy: Copy }) | null; without: string }): Promise<void> {
  // The newer map and the newer list, each by itself: another computer can have sent a version, or ended a link, since this one has looked
  const isOursTheMap = ours !== null && (ours.copy.number > there.number || (there.changes > 0 && !theirs));
  const isOursTheList = ours !== null && (!theirs || hasOlderList(there, ours.copy));
  const its = isOursTheMap ? await unlock(ours.copy.locked, ours.keys.map) : await textThere({ address, place, own, first });
  if ("cannot" in its) throw new Error(its.cannot);
  const [number, nth] = [Math.max(there.number, ours?.copy.number ?? 0), Math.max(there.lock, ours?.copy.lock ?? 0) + 1];
  const ways = isOursTheList ? ours.ways.filter((way) => stillHolds(way, today())) : (theirs?.ways ?? firstWays(dayIn(its.text), first));
  const older = Object.entries({ ...theirs?.keys.ask, ...ours?.keys.ask }).filter(([lock]) => [...there.locks, there.lock].includes(Number(lock))); // somebody can be asking something in this moment
  await put({ address, place, own }, memory, { number, lock: nth, text: its.text, keys: newKeys(nth, Object.fromEntries(older)), ways: ways.filter((way) => way.kind !== "window" && way.way !== without) }, there.changes);
}

/** On the day on which the map was sent its first link was made. */
const dayIn = (text: string) => String(parsed(text).day ?? "");

/** Sends a map with its whole list. "instead" is the state that it takes the place of, and null when nothing stands there. */
export async function put({ address, place, own }: Pick<At, "address" | "place" | "own">, memory: Memory, { number, lock: nth, text, keys, ways }: { number: number; lock: number; text: string; keys: Keys; ways: WayIn[] }, instead: number | null): Promise<Awaited<ReturnType<typeof putWhole>>> {
  const [locked, lines] = await Promise.all([lock(text, keys.map), linesOf(address, ways, own, keys, nth)]);
  const is = await putWhole(place, own.proof, { number, lock: nth, locked, ways: lines }, instead);
  if (is === "written") await remember(memory, address, { number, lock: nth, changes: (instead ?? 0) + 1, version: await versionOf(locked), locked, ways: lines.map((line) => ({ ...line, questions: 0 })) });
  return is;
}

/** What this computer remembers follows what stands in the hub. The map itself is only got when another computer has sent it. */
async function seen({ address, place, own }: At, memory: Memory, there: OnTheList, copy: Copy | null): Promise<void> {
  if (memory === NO_MEMORY || copy?.changes === there.changes) return;
  const locked = copy?.version === there.version ? copy.locked : (await whatStandsAt(place, own.proof).catch(() => null))?.locked;
  if (locked && (await versionOf(locked)) === there.version) await remember(memory, address, { ...there, locked });
}

/** What the map says, as this computer has seen it in the hub last. Null, when it remembers nothing that their key opens. */
export async function textSeen({ address, own }: At, memory: Memory): Promise<{ text: string; number: number } | null> {
  const copy = await copyOf(memory, address);
  const its = copy && (await openList(address, copy, own));
  const map = its && (await unlock(copy.locked, its.keys.map));
  return map && "text" in map ? { text: map.text, number: copy.number } : null;
}

/** What the map says, as it stands in the hub now. */
export async function textThere({ address, place, own, first }: At): Promise<{ text: string; number: number | null } | { cannot: string; isGone?: true }> {
  const there = await whatStandsAt(place, own.proof);
  if (!there) return { cannot: "This map isn't in the hub any more.", isGone: true };
  const { way, lock: nth, number } = there.door;
  const key = way ? (await openBox(address, way.name, nth, way.box, own.opens))?.map : first;
  if (!key) return { cannot: NOT_READABLE };
  const its = await unlock(there.locked, key);
  return "cannot" in its ? { cannot: way ? NO_MAP : its.cannot } : { text: its.text, number };
}
