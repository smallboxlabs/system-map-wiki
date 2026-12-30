// What somebody has sent. Their own key is all that this needs: from it come the key in every link, the proof that a map is theirs, and the place where
// their list stands. The list is one more locked packet in the hub.

import { type Hub, keep, type Place, takeAway, versionAt, whatStandsAt } from "./hub.ts";
import { listName, newName, SHORT, type Theirs, theirs } from "./keys.ts";
import { linkTo } from "./link.ts";
import { lock, NO_MAP, TOO_LARGE, unlock, versionOf } from "./lock.ts";
import { EMPTY, type Kept, type List, readList, readMap, type Sent, textOfList, textOfMap, tooLong } from "./packets.ts";

/** What stands in the hub for a map that somebody has sent: what they have sent last, something else, or nothing. That can also be because we have taken it away. */
export type Stands = "as sent" | "something else" | "nothing" | "taken away";

/** An address belongs to whoever has the key that it was made with. All of these say so when it is somebody else's. */
export type Mine = {
  /** All of them, the last one that was sent first. */
  all(): Promise<Kept[]>;
  /** An address for a map that was never sent before. */
  newAddress(): Promise<string>;
  /** The address of theirs that has this short name, whether something stands there or not. */
  addressOf(name: string): Promise<string>;
  /** Whoever sees this link can open the map. */
  linkTo(address: string): Promise<string>;
  /** What stands in the hub for each of these, by their addresses. Asking doesn't count as a visit. */
  look(maps: readonly Kept[]): Promise<Map<string, Stands>>;
  /** Locks a map, sends it, and gives the link, and which version this is. One that isn't new takes the place of what stands there, and whoever has the link gets this one from then on. */
  send(address: string, name: string, sent: Sent, how: { isNew: boolean }): Promise<{ link: string; version: string }>;
  /** Their links open nothing any more, and they go from the list. "but" says why it didn't get any further, and "gone" are the ones that are gone all the same. */
  takeBack(addresses: readonly string[]): Promise<{ gone: string[]; but: string | null }>;
  /** A map of theirs as it stands in the hub, and which version that is. */
  get(address: string): Promise<{ sent: Sent; version: string }>;
};

const MOST_TRIES = 12;
const AT_ONCE = 6;

const whyIn = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function whatIsMine(own: string, hub: Hub): Mine {
  const at = (address: string): Place => ({ hub, kind: "maps", address });

  /** What belongs to an address of theirs. Of one that isn't, their key can say nothing. */
  async function its(address: string): Promise<Theirs> {
    const mine = await theirs(own, "maps", address.slice(0, SHORT));
    if (mine.address !== address) throw new Error(`${address} isn't an address of yours.`);
    return mine;
  }

  /* ---------- the list ---------- */

  const theList = async (): Promise<Theirs & { place: Place }> => {
    const mine = await theirs(own, "lists", await listName(own));
    return { ...mine, place: { hub, kind: "lists", address: mine.address } };
  };

  async function readIt(): Promise<{ list: List; version: string | null }> {
    const { place, key } = await theList();
    const there = await whatStandsAt(place);
    if (!there) return { list: EMPTY, version: null };
    const opened = await unlock(there.locked, key);
    const list = "cannot" in opened ? null : readList(opened.text);
    if (!list) throw new Error("cannot" in opened ? `Your list can't be read. ${opened.cannot}` : "Your list can't be read.");
    return { list, version: there.version };
  }

  /** Two computers can have the same key. Whoever has read an older list hears that, and reads it again. */
  async function change(make: (maps: readonly Kept[]) => Kept[]): Promise<void> {
    const { place, key, proof } = await theList();
    for (let round = 0; round < MOST_TRIES; round++) {
      const { list, version } = await readIt();
      const maps = make(list.maps);
      if (maps.length === list.maps.length && maps.every((m, i) => m === list.maps[i])) return;
      const next = await lock(textOfList({ ...list, maps }), key).catch(() => null);
      if (!next) throw new Error("Your list of what you have sent is full. Take back what nobody needs any more.");
      if (await keep(place, proof, next, version)) return;
    }
    throw new Error("Your list has changed again and again on another computer. Try it once more.");
  }

  return {
    all: async () => (await readIt()).list.maps.toReversed(),
    newAddress: async () => (await theirs(own, "maps", newName())).address,
    addressOf: async (name) => (await theirs(own, "maps", name)).address,
    linkTo: async (address) => linkTo({ hub: hub.address, address, key: (await its(address)).key }),

    async look(maps) {
      const stands = new Map<string, Stands>();
      const left = [...maps];
      const some = async () => {
        for (let next = left.pop(); next; next = left.pop()) {
          const there = await versionAt(at(next.address));
          const isSame = !there.version || !next.version || there.version === next.version;
          stands.set(next.address, there.version === null ? (there.isTaken ? "taken away" : "nothing") : isSame ? "as sent" : "something else");
        }
      };
      await Promise.all(Array.from({ length: AT_ONCE }, some));
      return stands;
    },

    async send(address, name, sent, { isNew }) {
      const text = textOfMap(sent);
      if (!readMap(text)) throw new Error(tooLong(sent) || TOO_LARGE); // nobody could open it
      const { key, proof } = await its(address);
      const locked = await lock(text, key);
      const version = await versionOf(locked);
      const onTheList = () => change((maps) => [...maps.filter((m) => m.address !== address), { ...maps.find((m) => m.address === address), address, name, day: sent.day, version }]);
      if (isNew) {
        await onTheList(); // first, so there is never a map in the hub that the list doesn't have
        if (!(await keep(at(address), proof, locked, null))) throw new Error("Something else stands at this address already, so the map wasn't sent. Try it again, and it gets another one.");
      } else {
        await keep(at(address), proof, locked); // first, so the list says what stands there, also when the hub doesn't take the new one
        await onTheList().catch((e) => Promise.reject(new Error(`The new version stands at its link. Only your list of what you have sent doesn't say so yet. ${whyIn(e)}`)));
      }
      return { link: linkTo({ hub: hub.address, address, key }), version };
    },

    async takeBack(addresses) {
      const gone: string[] = [];
      let but: string | null = null;
      try {
        for (const address of addresses) {
          await takeAway(at(address), (await its(address)).proof);
          gone.push(address);
        }
      } catch (e) {
        but = whyIn(e);
      }
      if (gone.length) await change((maps) => maps.filter((m) => !gone.includes(m.address))).catch((e) => void (but ??= whyIn(e)));
      return { gone, but };
    },

    async get(address) {
      const { key } = await its(address);
      const there = await whatStandsAt(at(address));
      if (!there) throw new Error("This map isn't in the hub any more.");
      const opened = await unlock(there.locked, key);
      const sent = "cannot" in opened ? null : readMap(opened.text);
      if (!sent) throw new Error("cannot" in opened ? opened.cannot : NO_MAP);
      return { sent, version: there.version };
    },
  };
}
