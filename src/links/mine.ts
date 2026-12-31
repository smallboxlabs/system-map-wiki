// What somebody has sent. Their own key is all that this needs: from it come the proof that a map is theirs, what opens it for them, and the place where their
// list stands. Whoever else gets in at a map stands on the list of that map, which their app looks after.

import { type Asked, endWay, type Hub, keep, lookAt, putNext, putWay, takeAway, wasTakenBack } from "./hub.ts";
import { madeOf, newName, theirs } from "./keys.ts";
import { byChance, KEY } from "./letters.ts";
import { linkForThem, linkTo } from "./link.ts";
import { lock, NO_MAP, TOO_LARGE, versionOf } from "./lock.ts";
import { asItIs, type At, type Copy, copyOf, inOrder, isBehind, itsPlace, type Memory, NO_MEMORY, put, remember, type State, textSeen, textThere, today } from "./one-map.ts";
import { ownList } from "./own-list.ts";
import { type Kept, MAY, readMap, type Sent, textOfMap, tooLong, withItsNumber } from "./packets.ts";
import { type AtTheLink, whatIsSaid } from "./said.ts";
import { aLink, firstWays, lineOf, newKeys, openList, stillHolds, type WayIn } from "./ways.ts";

/** A map of theirs. "isLost": their list hasn't got it, and this computer still knows it. Then its name and its day stand only in the map itself, and are empty here. */
export type Found = Kept & { isLost?: true };

/** What stands in the hub for a map that somebody has sent: what they have sent last, something older, or nothing. That can also be because we have taken it away. */
export type Stands = "as sent" | "something else" | "nothing" | "taken away";
/**
 * "number": which version that is, when the hub says it. "asked": what people ask there, or null when nobody can yet. "isBack": the hub had lost something, and
 * this computer has just brought it there again. "isForgotten": nothing stands there, and this computer doesn't know who got in, so the next version has other links.
 */
export type Looked = { is: Stands; number: number | null; asked: Asked | null; isBack?: true; isForgotten?: true };

/**
 * One link to a map of theirs. The usual ones have no name. "until" is its last day, in days since 1970, and "questions" says how many came with it and are
 * still there. "canEnd": can it end alone? An older hub knows only one, and that one goes with the map.
 */
export type OneLink = { way: string; link: string; name: string; mayAsk: boolean; until: number | null; day: string; questions: number; canEnd: boolean };

/** An address belongs to whoever has the key that it was made with. All of these say so when it is somebody else's. */
export type Mine = {
  /** All of them, the last one that was sent first. In front of them stands what their list has lost, as far as this computer remembers it, and nobody has taken it back. */
  all(): Promise<Found[]>;
  /** An address for a map that was never sent before. */
  newAddress(): Promise<string>;
  /** The address of theirs that has this short name, whether something stands there or not. */
  addressOf(name: string): Promise<string>;
  /** What stands in the hub for each of these, by their addresses. When it is older than what this computer remembers, that goes there again first. Asking doesn't count as a visit. */
  look(maps: readonly Kept[]): Promise<Map<string, Looked>>;
  /** All links to a map, in the order in which they came. An older hub knows only the first one. */
  links(address: string): Promise<OneLink[]>;
  /** The usual link to a map: only to read, or also to ask. It stays the same one until somebody ends it, and the first time this makes it. Null: this hub has no such map, or it can't keep questions. */
  usualLink(address: string, mayAsk: boolean): Promise<string | null>;
  /** One more link to a map, with a name of its own. Null: this hub knows only one. */
  newLink(address: string, its: Pick<OneLink, "name" | "mayAsk" | "until">): Promise<string | null>;
  /** Nobody gets in with this link any more. "withQuestions": what was asked with it goes, too. "but" says why the map hasn't got a new key yet, and then it gets that the next time. */
  endLink(address: string, way: string, how: { withQuestions: boolean }): Promise<{ but: string | null }>;
  /** The link with which they open their own map: they can ask there, and delete what was asked. It is for nobody else, and it ends after a week. */
  linkToOpen(address: string): Promise<{ link: string; canAsk: boolean }>;
  /** What people ask at a map of theirs, and what they do there themselves. */
  questionsAt(address: string): Promise<AtTheLink>;
  /**
   * Locks a map, sends it, and says which version it is now. "instead" is the number of the one that they have seen there, and null when nothing stood there.
   * When something else stands there by now, nothing goes. "link" is the usual link to read, or null when somebody has ended it. An older hub has no numbers,
   * and there "version" says which one it is: the SHA-256 of what was locked.
   */
  send(address: string, name: string, sent: Sent, how: { instead: number | null }): Promise<Went>;
  /** Their links open nothing any more, and they go from the list. "but" says why it didn't get any further, and "gone" are the ones that are gone all the same. */
  takeBack(addresses: readonly string[]): Promise<{ gone: string[]; but: string | null }>;
  /** A map of theirs as it stands in the hub. When nothing stands there any more, it is the last version that this computer has seen there. */
  get(address: string): Promise<Sent>;
};

export type Went = { link: string | null } & ({ number: number } | { number: null; version: string });

const AT_ONCE = 6;
const MOST_TRIES = 4;
const A_WEEK = 7;
const ASKING = MAY.read | MAY.ask;
/** What the window may do in which somebody opens a map of their own: it can also delete what was asked. */
const IN_A_WINDOW = ASKING | MAY.clear;

const NEWER = "Something else stands there by now than what you have seen, so nothing was sent. Do it once more, and you see what it is.";
const AGAIN = "This map has changed again and again on another computer. Try it once more.";
const whyIn = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** "memory" is what this computer remembers, and "day" the day it is where they are: "2026-12-31". */
export function whatIsMine(own: string, hub: Hub, { memory = NO_MEMORY, day = () => new Date().toISOString().slice(0, 10) }: { memory?: Memory; day?: () => string } = {}): Mine {
  const list = ownList(own, hub);
  const at = (address: string) => itsPlace(own, hub, address);
  const linkWith = (address: string, secret: string) => linkTo({ hub: hub.address, address, secret });
  /** What the list says of a map from now on. Whatever a newer version of this app has written there stays. */
  const onTheList = (its: Kept) => list.change((maps) => {
    const { version: _, number: __, lock: ___, ...before } = maps.find((m) => m.address === its.address) ?? ({} as Partial<Kept>);
    return [...maps.filter((m) => m.address !== its.address), { ...before, ...its }];
  });

  /** The maps that this computer remembers, and their list doesn't. What was taken back on another computer it forgets here, too. */
  async function lostBy(maps: readonly Kept[]): Promise<Found[]> {
    const lost: Found[] = [];
    for (const address of (await memory.all().catch(() => [])).filter((its) => !maps.some((m) => m.address === its))) {
      const its = await at(address).catch(() => null); // what was sent with another key isn't theirs
      const copy = its && (await copyOf(memory, address));
      if (!copy) continue;
      if (await wasTakenBack(its.place, its.own.proof)) await memory.keep(address, null).catch(() => {});
      else lost.push({ address, name: "", day: "", number: copy.number, lock: copy.lock, isLost: true });
    }
    return lost;
  }

  /* ---------- the links ---------- */

  /** When nothing can be written right now, they still see what stands there. */
  const lookedAfter = (its: At) => inOrder(its, memory).catch(async (e: unknown) => (await asItIs(its)) ?? Promise.reject(e as Error));
  const isUsual = (mayAsk: boolean) => ({ kind, name, may, until }: WayIn) => kind === "link" && !name && until === null && may === (mayAsk ? ASKING : MAY.read);
  const ownerOf = ({ ways }: State) => ways.find(({ kind }) => kind === "owner")!.way;

  /** Puts one more line on the list. Whoever comes that way has this secret. When the map gets another key in this moment, the line is made once more. */
  async function addWay(its: At, first: State, make: (by: string) => WayIn, secret: string): Promise<void> {
    let state: State | null = first;
    for (let round = 0; round < MOST_TRIES && state; round++) {
      const line = await lineOf(its.address, make(ownerOf(state)), await madeOf(secret), state.keys, state.lock);
      if (await putWay(its.place, its.own.proof, line, state.lock)) {
        const copy = await copyOf(memory, its.address);
        if (copy) await remember(memory, its.address, { ...copy, changes: copy.changes + 1, ways: [...copy.ways, { ...line, questions: 0 }] });
        return;
      }
      state = await inOrder(its, memory);
    }
    throw new Error(AGAIN);
  }

  async function addLink(its: At, state: State, { name, mayAsk, until }: Pick<OneLink, "name" | "mayAsk" | "until">): Promise<string> {
    const secret = byChance(KEY);
    const link = aLink("", { may: mayAsk ? ASKING : MAY.read, until, name, day: day(), secret });
    await addWay(its, state, (by) => ({ ...link, by }), secret);
    return secret;
  }
  /** The secret of the usual link. */
  const usual = async (its: At, state: State, mayAsk: boolean) => state.ways.find(isUsual(mayAsk))?.secret ?? addLink(its, state, { name: "", mayAsk, until: null });

  /* ---------- what stands there ---------- */

  async function lookAfter(kept: Kept): Promise<Looked> {
    const its = await at(kept.address);
    const copy = await copyOf(memory, kept.address);
    const isAllOfIt = copy !== null && copy.number >= (kept.number ?? 0) && copy.lock >= (kept.lock ?? 0); // or another computer has done something since
    const stands = await seeing(its, kept, copy);
    if (stands.is === "nothing" && kept.lock !== undefined && !isAllOfIt) return { ...stands, isForgotten: true };
    if (stands.is !== "something else" || !isAllOfIt) return stands;
    await inOrder(its, memory).catch(() => null);
    const then = await seeing(its, kept, copy);
    return then.is === "as sent" ? { ...then, isBack: true } : then;
  }

  async function seeing({ place, own: me }: At, kept: Kept, copy: Copy | null): Promise<Looked> {
    const there = await lookAt(place, me.proof);
    if (there.version === null) return { is: there.isTaken ? "taken away" : "nothing", number: null, asked: null };
    const nth = Math.max(kept.lock ?? 0, copy?.lock ?? 0);
    const known = { number: Math.max(kept.number ?? 0, copy?.number ?? 0), lock: nth, changes: copy?.lock === nth ? copy.changes : 0 }; // the list doesn't count the changes
    const isOlder = there.number !== null && isBehind({ number: there.number, lock: there.lock, changes: there.changes ?? 0 }, known);
    const isOther = there.lock === 0 && Boolean(there.version && kept.version) && there.version !== kept.version; // before there were numbers, only this said which one it is
    return { is: isOlder || isOther ? "something else" : "as sent", number: there.number, asked: there.asked };
  }

  /* ---------- sending ---------- */

  /** Nothing stands at this address, so the map goes there with its list. When this computer remembers who got in there, everybody gets in again. */
  async function sendAnew(its: At, kept: Kept | undefined, name: string, sent: Sent): Promise<Went> {
    const { address, place, own: me, first } = its;
    const copy = await copyOf(memory, address);
    const last = copy && copy.lock >= (kept?.lock ?? 0) ? await openList(address, copy, me) : null; // another computer can have ended a link since, and it mustn't open again
    const isOld = kept !== undefined && kept.lock === undefined; // it was sent before there were lists, and people have its first link
    const ways = last?.ways.filter((way) => stillHolds(way, today())) ?? firstWays(sent.day, isOld ? first : byChance(KEY));
    const hasArrived = copy !== null || (kept !== undefined && kept.number !== 1);
    const number = hasArrived ? Math.max(kept?.number ?? 1, copy?.number ?? 0) + 1 : 1;
    const nth = Math.max(kept?.lock ?? 0, copy?.lock ?? 0) + 1;
    if (!kept) await onTheList({ address, name, day: sent.day, number, lock: nth }); // first, so there is never a map in the hub that the list doesn't have
    const is = await put(its, memory, { number, lock: nth, text: textOfMap({ ...sent, number }), keys: newKeys(nth, {}), ways }, null);
    if (is === "newer") throw new Error(NEWER);
    if (is === "written") {
      if (kept) await saySo({ address, name, day: sent.day, number, lock: nth });
      return { link: linkOf(address, ways), number };
    }
    // This hub knows no lists yet. So whoever has the first link can read the map, and nobody can ask
    const locked = await lock(textOfMap(sent), first);
    if (!(await keep(place, me.proof, locked, kept ? undefined : null))) throw new Error(NEWER);
    const version = await versionOf(locked);
    await saySo({ address, name, day: sent.day, version });
    return { link: linkWith(address, first), number: null, version };
  }
  const linkOf = (address: string, ways: readonly WayIn[]): string | null => {
    const its = ways.find(isUsual(false));
    return its ? linkWith(address, its.secret) : null;
  };
  const saySo = (its: Kept) => onTheList(its).catch((e) => Promise.reject(new Error(`The new version stands at its link. Only your list of what you have sent doesn't say so yet. ${whyIn(e)}`)));

  return {
    async all() {
      const maps = (await list.read()).toReversed();
      return [...(await lostBy(maps)), ...maps];
    },
    newAddress: async () => (await theirs(own, "maps", newName())).address,
    addressOf: async (name) => (await theirs(own, "maps", name)).address,

    async look(maps) {
      const stands = new Map<string, Looked>();
      const left = [...maps];
      const some = async () => {
        for (let next = left.pop(); next; next = left.pop()) stands.set(next.address, await lookAfter(next));
      };
      await Promise.all(Array.from({ length: AT_ONCE }, some));
      return stands;
    },

    async links(address) {
      const its = await at(address);
      const state = await lookedAfter(its);
      const { ways } = state ?? { ways: firstWays("", its.first) };
      return ways.filter(({ kind }) => kind === "link").map(({ way, secret, name, may, until, day, questions }) => ({ way, link: linkWith(address, secret), name, mayAsk: (may & MAY.ask) !== 0, until, day, questions, canEnd: state !== null }));
    },

    async usualLink(address, mayAsk) {
      const its = await at(address);
      const state = await lookedAfter(its);
      if (state) return linkWith(address, await usual(its, state, mayAsk));
      const isThere = !mayAsk && (await lookAt(its.place, its.own.proof)).version !== null; // an older hub, and there the first link is the only one
      return isThere ? linkWith(address, its.first) : null;
    },

    async newLink(address, link) {
      const its = await at(address);
      const state = await inOrder(its, memory);
      return state && linkWith(address, await addLink(its, state, link));
    },

    async endLink(address, way, { withQuestions }) {
      const its = await at(address);
      await endWay(its.place, its.own.proof, way, withQuestions); // it opens nothing from now on. They still know the key of the map, so that one gets another
      let state: State | null;
      try {
        state = await inOrder(its, memory, way);
        const nth = state?.lock ?? 0;
        await list.change((maps) => maps.map((m) => (m.address === address && (m.lock ?? 0) < nth ? { ...m, lock: nth } : m)));
      } catch (e) {
        return { but: whyIn(e) };
      }
      if (!state) throw new Error("No link has ended, because the hub has no list of who gets in at this map.");
      return { but: null };
    },

    async linkToOpen(address) {
      const its = await at(address);
      const state = await lookedAfter(its);
      if (!state) return { link: linkWith(address, its.first), canAsk: false };
      const [secret, window] = [await usual(its, state, false), byChance(KEY)];
      const line: Omit<WayIn, "by"> = { kind: "window", may: IN_A_WINDOW, until: today() + A_WEEK, name: "", day: day(), secret: "", way: byChance(KEY), questions: 0 };
      const canAsk = await addWay(its, state, (by) => ({ ...line, by }), window).then(() => true, () => false); // they want to see their map. When nothing can be written right now, they still can
      return { link: canAsk ? linkForThem({ hub: hub.address, address, secret, window }) : linkWith(address, secret), canAsk };
    },

    async questionsAt(address) {
      const { place, own: me } = await at(address);
      return whatIsSaid({ ...place, kind: "questions" }, Promise.resolve(me), { isTheirs: true });
    },

    async send(address, name, sent, { instead }) {
      if (!readMap(textOfMap(sent))) throw new Error(tooLong(sent) || TOO_LARGE); // nobody could open it
      await lock(textOfMap(sent), byChance(KEY)); // and it isn't too large when it is packed. So whatever is said no to here has gone nowhere
      const its = await at(address);
      const [kept, state] = [(await list.read()).find((m) => m.address === address), await inOrder(its, memory)];
      if (!state) return sendAnew(its, kept, name, sent);
      if (state.number !== instead) throw new Error(NEWER);
      const number = Math.max(state.number, kept?.number ?? 0) + 1; // a number never stands for two versions, also when the hub has lost the last one
      const locked = await lock(textOfMap({ ...sent, number }), state.keys.map);
      if (!(await putNext(its.place, its.own.proof, { locked, number, instead: state.version }))) throw new Error(NEWER);
      await remember(memory, address, { number, lock: state.lock, changes: state.changes + 1, version: await versionOf(locked), locked, ways: state.lines });
      await saySo({ address, name, day: sent.day, number, lock: state.lock });
      return { link: linkOf(address, state.ways), number };
    },

    async takeBack(addresses) {
      const gone: string[] = [];
      let but: string | null = null;
      try {
        for (const address of addresses) {
          const { place, own: me } = await at(address);
          await takeAway(place, me.proof);
          await memory.keep(address, null).catch(() => {});
          gone.push(address);
        }
      } catch (e) {
        but = whyIn(e);
      }
      if (gone.length) await list.change((maps) => maps.filter((m) => !gone.includes(m.address))).catch((e) => void (but ??= whyIn(e)));
      return { gone, but };
    },

    async get(address) {
      const place = await at(address);
      const there = await textThere(place);
      const its = "cannot" in there && there.isGone ? ((await textSeen(place, memory)) ?? there) : there;
      if ("cannot" in its) throw new Error(its.cannot);
      const sent = readMap(its.text);
      if (!sent) throw new Error(NO_MAP);
      return withItsNumber(sent, its.number);
    },
  };
}
