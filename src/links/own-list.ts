// The list of what somebody has sent, so that they find it again, also on another computer with the same key. It is one more locked packet in the hub.

import { type Hub, keep, type Place, whatStandsAt } from "./hub.ts";
import { listName, type Theirs, theirs } from "./keys.ts";
import { lock, unlock } from "./lock.ts";
import { EMPTY, type Kept, type List, readList, textOfList } from "./packets.ts";

export type OwnList = {
  read(): Promise<readonly Kept[]>;
  /** Two computers can have the same key. Whoever has read an older list hears that, and reads it again. */
  change(make: (maps: readonly Kept[]) => Kept[]): Promise<void>;
  /** The name under which they invite others. It is empty, as long as they have invited nobody. */
  theirName(): Promise<string>;
  callThem(name: string): Promise<void>;
};

const MOST_TRIES = 12;

export function ownList(own: string, hub: Hub): OwnList {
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

  /** "make" gives the same list again when nothing has to change. */
  async function write(make: (list: List) => List): Promise<void> {
    const { place, key, proof } = await itsPlace();
    for (let round = 0; round < MOST_TRIES; round++) {
      const { list, version } = await read();
      const next = make(list);
      if (next === list) return;
      const locked = await lock(textOfList(next), key).catch(() => null);
      if (!locked) throw new Error("Your list of what you have sent is full. Take back what nobody needs any more.");
      if (await keep(place, proof, locked, version)) return;
    }
    throw new Error("Your list has changed again and again on another computer. Try it once more.");
  }

  return {
    read: async () => (await read()).list.maps,
    change: (make) => write((list) => {
      const maps = make(list.maps);
      return maps.length === list.maps.length && maps.every((m, i) => m === list.maps[i]) ? list : { ...list, maps };
    }),
    theirName: async () => (await read()).list.me,
    callThem: (name) => write((list) => (list.me === name ? list : { ...list, me: name })),
  };
}
