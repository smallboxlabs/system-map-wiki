// What somebody has sent. Their own key is all that this needs: from it come the key in every link, the proof that a map is theirs, and the place where
// their list stands. The list is one more locked packet in the hub.

import { type Hub, isThere, keep, type Place, takeAway, whatStandsAt } from "./hub.ts";
import { ADDRESS, byChance } from "./letters.ts";
import { linkTo } from "./link.ts";
import { keyTo, listOf, lock, NO_MAP, proofFor, TOO_LARGE, unlock } from "./lock.ts";
import { type Kept, readList, readMap, type Sent, textOfList, textOfMap } from "./packets.ts";

export type Mine = {
  /** All of them, the last one that was sent first. */
  all(): Promise<(Kept & { link: string })[]>;
  /** Which of these addresses still have a map. Asking doesn't count as a visit. */
  stillThere(maps: readonly Kept[]): Promise<Set<string>>;
  /** Locks a map and sends it. At an address of theirs it takes the place of what stands there. Whoever has the link gets this one then. */
  send(address: string, name: string, sent: Sent): Promise<string>;
  /** It is gone in the hub, and on the list. */
  takeBack(address: string): Promise<void>;
  /** A map of theirs, as they have sent it. */
  get(address: string): Promise<Sent>;
};

const MOST_TRIES = 12;
const AT_ONCE = 6;

/** An address for a map that was never sent before. */
export const newAddress = (): string => byChance(ADDRESS);

export function whatIsMine(own: string, hub: Hub): Mine {
  const at = (address: string): Place => ({ hub, kind: "maps", address });
  const linkOf = async (address: string) => linkTo({ hub: hub.address, address, key: await keyTo(own, address) });
  const theList = async () => {
    const address = await listOf(own);
    return { place: { hub, kind: "lists", address } satisfies Place, key: await keyTo(own, address), proof: await proofFor(own, address) };
  };

  async function readIt(): Promise<{ maps: Kept[]; version: string | null }> {
    const { place, key } = await theList();
    const there = await whatStandsAt(place);
    if (!there) return { maps: [], version: null };
    const opened = await unlock(there.locked, key);
    const maps = "cannot" in opened ? null : readList(opened.text);
    if (!maps) throw new Error("cannot" in opened ? `Your list can't be read. ${opened.cannot}` : "Your list can't be read.");
    return { maps, version: there.version };
  }

  /** Two computers can have the same key. Whoever has read an older list hears that, and reads it again. */
  async function change(make: (maps: Kept[]) => Kept[]): Promise<void> {
    const { place, key, proof } = await theList();
    for (let round = 0; round < MOST_TRIES; round++) {
      const { maps, version } = await readIt();
      if (await keep(place, proof, await lock(textOfList(make(maps)), key), version)) return;
    }
    throw new Error("Your list has changed again and again on another computer. Try it once more.");
  }

  return {
    async all() {
      const { maps } = await readIt();
      return Promise.all(maps.toReversed().map(async (m) => ({ ...m, link: await linkOf(m.address) })));
    },

    async stillThere(maps) {
      const there = new Set<string>();
      const left = [...maps];
      const some = async () => {
        for (let next = left.pop(); next; next = left.pop()) if (await isThere(at(next.address))) there.add(next.address);
      };
      await Promise.all(Array.from({ length: AT_ONCE }, some));
      return there;
    },

    // first the list and then the map, so there is never a map in the hub that the list doesn't have
    async send(address, name, sent) {
      const text = textOfMap(sent);
      if (!readMap(text)) throw new Error(TOO_LARGE); // nobody could open it
      const locked = await lock(text, await keyTo(own, address));
      await change((maps) => [...maps.filter((m) => m.address !== address), { address, name, day: sent.day }]);
      await keep(at(address), await proofFor(own, address), locked);
      return linkOf(address);
    },

    // and here the other way round, for the same reason
    async takeBack(address) {
      await takeAway(at(address), await proofFor(own, address));
      await change((maps) => maps.filter((m) => m.address !== address));
    },

    async get(address) {
      const there = await whatStandsAt(at(address));
      if (!there) throw new Error("This map isn't in the hub any more.");
      const opened = await unlock(there.locked, await keyTo(own, address));
      const sent = "cannot" in opened ? null : readMap(opened.text);
      if (!sent) throw new Error("cannot" in opened ? opened.cannot : NO_MAP);
      return sent;
    },
  };
}
