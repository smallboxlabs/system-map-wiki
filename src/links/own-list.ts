// The list of what somebody has sent, so that they find it again, also on another computer with the same key. It is one more locked packet in the hub. Whoever has found
// a computer of theirs can write there what they want. So the hub keeps what stood there before for some days, and each computer remembers the newest one that it has seen.

import { type Hub, keep, olderAt, type Place, whatStandsAt } from "./hub.ts";
import { type Key, listName, type Theirs, theirs } from "./keys.ts";
import { fromBase64, inBase64 } from "./letters.ts";
import { lock, unlock, versionOf } from "./lock.ts";
import { type Memory, NO_MEMORY } from "./one-map.ts";
import { type Before, type Connected, EMPTY, type Kept, type List, parsed, readList, textOfList, type Waiting } from "./packets.ts";

export type OwnList = {
  read(): Promise<readonly Kept[]>;
  /** All of it, as long as its key is good. */
  now(): Promise<List>;
  /** Two computers can have the same key. Whoever has read an older list hears that, and reads it again. */
  change(make: (maps: readonly Kept[]) => Kept[]): Promise<void>;
  /** The name under which they invite others. It is empty, as long as they have invited nobody. */
  theirName(): Promise<string>;
  callThem(name: string): Promise<void>;
  /** From now on this browser belongs to them, or it doesn't any more. Whoever looks at their maps lets each of them in there. */
  connect(browser: Connected): Promise<void>;
  /** They have ended it, and it isn't out at each map yet. Whoever looks next goes on with that. */
  isLeaving(key: string): Promise<void>;
  disconnect(key: string): Promise<void>;
  /** All of it, also when its key is over. Null: nothing stands there, or nothing that is a list of theirs. */
  whole(): Promise<List | null>;
  /** What stood here in the last thirty days, the oldest first. Nobody can take that away, also not with this key. */
  older(): Promise<List[]>;
  /** From now on another spare key waits for its day. The same one once more keeps the day that it has. Null: none does. */
  next(next: Waiting | null): Promise<void>;
  /** This is the list that only a spare key finds which waits, and there stands which key is the one of now. */
  leadsTo(now: Before): Promise<void>;
  /** They have written down their spare key, and it lies on no computer of theirs any more. */
  onPaper(): Promise<void>;
  /** Their key lies in a browser. So a computer that comes with their spare key takes the next one, and nobody gives that browser more than it should have. */
  inABrowser(): Promise<void>;
  /** Everything that stands on another list of theirs stands here from now on, too, but for their browsers. What stands here already stays as it is. There is a list here then, also an empty one. */
  takeIn(other: List): Promise<void>;
  /** Nothing stands here any more but the day, so a computer that comes with this key later hears what has happened. */
  end(day: string): Promise<void>;
};

/** What a computer reads there that was locked out. */
export const isOver = (day: string) => `This computer was locked out on ${day}, with your spare key, and gets in nowhere any more. When it is yours, and you have it back, let it in again: npx system-map-wiki me`;

const MOST_TRIES = 12;
/** There is no room for more on their list. */
export class Full extends Error {}
const WHAT = "The list of your maps, as it stood in the hub when this computer has seen it last. It is locked, and only your own key opens it.";
/** Under this name a computer remembers it, beside its maps. */
const beside = (address: string) => `list-${address}`;

/** The day on which this key was over. Null: it isn't. */
export const dayWhenOver = async (own: Key, hub: Hub): Promise<string | null> => (await ownList(own, hub).whole())?.over ?? null;

/** The list of this key, for somebody who is locking out a lost computer. */
export const listInALockOut = (own: Key, hub: Hub, memory?: Memory): OwnList => ownList(own, { ...hub, isLockOut: true }, memory);

/** "memory" is for the computer on which their key lies. It never goes back behind the newest list that it has seen, whatever the hub shows. */
export function ownList(own: Key, hub: Hub, memory: Memory = NO_MEMORY): OwnList {
  const itsPlace = async (): Promise<Theirs & { place: Place }> => {
    const mine = await theirs(own, "lists", await listName(own));
    return { ...mine, place: { hub, kind: "lists", address: mine.address } };
  };

  const listIn = async (locked: Uint8Array<ArrayBuffer>, key: string) => {
    const opened = await unlock(locked, key);
    return "cannot" in opened ? { why: `Your list can't be read. ${opened.cannot}` } : (readList(opened.text) ?? { why: "Your list can't be read." });
  };
  const remember = ({ address, place }: { address: string; place: Place }, locked: Uint8Array<ArrayBuffer>) => memory.keep(beside(address), `${JSON.stringify({ "what this is": WHAT, hub: place.hub.address, locked: inBase64(locked) })}\n`).catch(() => {});
  async function remembered({ address, key }: Theirs): Promise<{ list: List; locked: Uint8Array<ArrayBuffer> } | null> {
    const its = parsed((await memory.read(beside(address)).catch(() => null)) ?? "");
    if (its.hub !== hub.address || typeof its.locked !== "string") return null;
    const [locked, list] = [fromBase64(its.locked), await listIn(fromBase64(its.locked), key)];
    return "why" in list ? null : { list, locked };
  }

  /** "why" stands there when it is no list of theirs: whoever has their key can have put something else there. */
  async function read(): Promise<{ list: List; version: string | null; why?: string }> {
    const mine = await itsPlace();
    const [there, copy] = [await whatStandsAt(mine.place), await remembered(mine)];
    const its = there && (await listIn(there.locked, mine.key));
    const list = its && !("why" in its) ? its : null;
    const isOlder = there === null || (list !== null && !list.over && (list.number ?? 0) < (copy?.list.number ?? 0)); // what can't be read can be from a newer version of this app. So it is never written over
    if (copy && isOlder) {
      const isBack = await keep(mine.place, mine.proof, copy.locked, there?.version ?? null, { keepsOlder: true }).catch(() => false); // the hub has lost something, or doesn't say all that it knows
      return { list: copy.list, version: isBack ? await versionOf(copy.locked) : (there?.version ?? null) };
    }
    if (there && list && !(copy && inBase64(copy.locked) === inBase64(there.locked))) await remember(mine, there.locked);
    return { list: list ?? EMPTY, version: there?.version ?? null, ...(its && "why" in its && its) };
  }

  const readIt = async () => {
    const { list, why } = await read();
    if (why) throw new Error(why);
    if (list.over) throw new Error(isOver(list.over));
    return list;
  };

  /** "make" gives the same list again when nothing has to change. */
  async function write(make: (list: List) => List, { isLast = false, isFirst = false } = {}): Promise<void> {
    const mine = await itsPlace();
    for (let round = 0; round < MOST_TRIES; round++) {
      const { list, version, why } = await read();
      if (why && !isLast) throw new Error(why);
      if (list.over && !isLast) throw new Error(isOver(list.over));
      const next = make(list);
      if (next === list && !(isFirst && version === null)) return;
      const locked = await lock(textOfList({ ...next, number: (list.number ?? 0) + 1 }), mine.key).catch(() => null);
      if (!locked) throw new Full("Your list of what you have sent is full. Take back what nobody needs any more.");
      if (await keep(mine.place, mine.proof, locked, version, { keepsOlder: !next.before })) return remember(mine, locked); // one that only a spare key finds, no computer knows
    }
    throw new Error("Your list has changed again and again on another computer. Try it once more.");
  }

  return {
    read: async () => (await readIt()).maps,
    now: readIt,
    change: (make) => write((list) => {
      const maps = make(list.maps);
      return maps.length === list.maps.length && maps.every((m, i) => m === list.maps[i]) ? list : { ...list, maps };
    }),
    theirName: async () => (await readIt()).me,
    callThem: (name) => write((list) => (list.me === name ? list : { ...list, me: name })),
    connect: (browser) => write((list) => (list.browsers.some(({ key }) => key === browser.key) ? list : { ...list, browsers: [...list.browsers, browser] })),
    isLeaving: (key) => write((list) => (list.browsers.some((one) => one.key === key && !one.isLeaving) ? { ...list, browsers: list.browsers.map((one) => (one.key === key ? { ...one, isLeaving: true } : one)) } : list)),
    disconnect: (key) => write((list) => (list.browsers.some((one) => one.key === key) ? { ...list, browsers: list.browsers.filter((one) => one.key !== key) } : list)),
    whole: async () => {
      const { list, version, why } = await read();
      return why || (version === null && list === EMPTY) ? null : list;
    },
    older: async () => {
      const { place, proof, key } = await itsPlace();
      const all = await Promise.all((await olderAt(place, proof)).map((locked) => listIn(locked, key)));
      return all.filter((list): list is List => !("why" in list));
    },
    next: (next) => write((list) => {
      if (next?.signer === list.next?.signer) return list;
      const { next: _, ...rest } = list;
      return { ...rest, ...(next && { next }) };
    }),
    leadsTo: (now) => write((list) => (JSON.stringify(list.before) === JSON.stringify(now) ? list : { ...list, before: now }), { isFirst: true }),
    onPaper: () => write((list) => (list.isOnPaper ? list : { ...list, isOnPaper: true })),
    inABrowser: () => write((list) => (list.isInABrowser ? list : { ...list, isInABrowser: true }), { isFirst: true }),
    takeIn: ({ maps, me, isOnPaper = false, others, more }) => write((list) => {
      const isNew = maps.filter((m) => !list.maps.some(({ address }) => address === m.address));
      const isMore = Object.keys(more).some((name) => !(name in list.more)) || (me !== "" && !list.me) || (isOnPaper && !list.isOnPaper) || others.some((one) => !list.others.some((its) => JSON.stringify(its) === JSON.stringify(one)));
      if (!isNew.length && !isMore) return list;
      return { ...list, ...(isOnPaper && { isOnPaper }), maps: [...isNew, ...list.maps], me: list.me || me, others: [...list.others, ...others.filter((one) => !list.others.some((its) => JSON.stringify(its) === JSON.stringify(one)))], more: { ...more, ...list.more } };
    }, { isFirst: true }),
    async end(day) {
      await write((list) => (list.over ? list : { ...EMPTY, over: day }), { isLast: true });
      await memory.keep(beside((await itsPlace()).address), null).catch(() => {}); // it helps nobody any more
    },
  };
}
