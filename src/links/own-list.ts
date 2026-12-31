// The list of what somebody has sent, so that they find it again, also on another computer with the same key. It is one more locked packet in the hub.

import { type Hub, keep, type Place, whatStandsAt } from "./hub.ts";
import { type Key, listName, type Theirs, theirs } from "./keys.ts";
import { lock, unlock } from "./lock.ts";
import { type Before, type Connected, EMPTY, type Kept, type List, readList, textOfList, type Waiting } from "./packets.ts";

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
  disconnect(key: string): Promise<void>;
  /** All of it, also when its key is over. Null: nothing stands there. */
  whole(): Promise<List | null>;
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

/** The day on which this key was over. Null: it isn't. */
export const dayWhenOver = async (own: Key, hub: Hub): Promise<string | null> => (await ownList(own, hub).whole())?.over ?? null;

export function ownList(own: Key, hub: Hub): OwnList {
  const itsPlace = async (): Promise<Theirs & { place: Place }> => {
    const mine = await theirs(own, "lists", await listName(own));
    return { ...mine, place: { hub, kind: "lists", address: mine.address } };
  };

  async function read(): Promise<{ list: List; version: string | null }> {
    const { place, key } = await itsPlace();
    const there = await whatStandsAt(place);
    if (!there) return { list: EMPTY, version: null };
    const opened = await unlock(there.locked, key);
    const list = "cannot" in opened ? null : readList(opened.text);
    if (!list) throw new Error("cannot" in opened ? `Your list can't be read. ${opened.cannot}` : "Your list can't be read.");
    return { list, version: there.version };
  }

  const readIt = async () => {
    const { list } = await read();
    if (list.over) throw new Error(isOver(list.over));
    return list;
  };

  /** "make" gives the same list again when nothing has to change. */
  async function write(make: (list: List) => List, { isLast = false, isFirst = false } = {}): Promise<void> {
    const { place, key, proof } = await itsPlace();
    for (let round = 0; round < MOST_TRIES; round++) {
      const { list, version } = await read();
      if (list.over && !isLast) throw new Error(isOver(list.over));
      const next = make(list);
      if (next === list && !(isFirst && version === null)) return;
      const locked = await lock(textOfList(next), key).catch(() => null);
      if (!locked) throw new Error("Your list of what you have sent is full. Take back what nobody needs any more.");
      if (await keep(place, proof, locked, version)) return;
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
    disconnect: (key) => write((list) => (list.browsers.some((one) => one.key === key) ? { ...list, browsers: list.browsers.filter((one) => one.key !== key) } : list)),
    whole: async () => {
      const { list, version } = await read();
      return version === null ? null : list;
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
    end: (day) => write((list) => (list.over ? list : { ...EMPTY, over: day }), { isLast: true }),
  };
}
