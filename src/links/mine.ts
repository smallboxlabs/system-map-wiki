// The maps of somebody: the ones that they have sent, and those to which others have let them in. Their own key is all that this needs. From it come the proof
// that a place at a map is theirs, what opens it for them, and the place where their own list stands. Who else gets in at a map stands on the list of that map.

import { type Browsers, browsersOf } from "./browsers.ts";
import { type Asked, AsksForLogin, endWay, type Hub, keep, letComputersIn, type Login, lookAt, putGuard, putNext, sayThatTheyTakeIt, type Seen, sideBySide, takeAway, wasTakenBack } from "./hub.ts";
import { guardAt, type Key, newName, SHORT, theirs } from "./keys.ts";
import { byChance, KEY } from "./letters.ts";
import { type Link, linkForThem, linkTo } from "./link.ts";
import { lock, NO_MAP, TOO_LARGE, versionOf } from "./lock.ts";
import { addWay, asItIs, type At, atTheirPlace, type Copy, copyAt, copyOf, hasCome, inOrder, isBehind, itsPlace, linksOf, looksAfterIt, mapsIn, type Memory, type News, NO_MEMORY, NO_WAY_IN, putAnew, remember, type State, textSeen, textThere, today } from "./one-map.ts";
import { ownList } from "./own-list.ts";
import { ALL, ASKING, EMPTY, type Kept, type List, MAY, readMap, type Sent, textOfMap, tooLong, type Waiting, withItsNumber } from "./packets.ts";
import { askForLogin, change, giveTo, invite, type Invites, isOnIt, peopleOf, readInvitation, sayYesTo, type Somebody } from "./people.ts";
import { type AtTheLink, whatIsSaid } from "./said.ts";
import { aLink, aWindow, firstWays, openList, stillHolds, type WayIn } from "./ways.ts";

/** A map of theirs. "isLost": their list hasn't got it, and this computer still knows it. Then its name and its day stand only in the map itself, and are empty here. */
export type Found = Kept & { isLost?: true };

/**
 * What stands in the hub for a map of somebody: what they have sent last or something newer, something older, or nothing. That can also be because we have taken
 * it away. "no way in": somebody else has sent it, and they don't get in there any more, because they were taken off its list or the map was taken back. "asks for
 * login": they have to sign in at the login of a company first, and until then the hub says nothing of it. "silent": it stands at another hub than their own, and
 * that one doesn't answer. Somebody can have shut it down, and then everything else goes on all the same.
 */
export type Stands = "as sent" | "something else" | "nothing" | "taken away" | "no way in" | "asks for login" | "silent";
/**
 * "number": which version that is, when the hub says it. "may": what they may do there, when it has a list that says so. "asked": what people ask there, or null
 * when nobody can yet. "isBack": the hub had lost something, and this computer has just brought it there again. "isForgotten": nothing stands there, and this
 * computer doesn't know who got in, so the next version has other links. "waits": another spare key of theirs counts there from this day on, in days since 1970.
 * "signIn": the server at which they sign in first. "login": the one at which others do, when the map asks for that. "silent": the hub that doesn't answer.
 */
export type Looked = { is: Stands; number: number | null; may?: number; asked: Asked | null; isBack?: true; isForgotten?: true; waits?: number; signIn?: string; login?: string; silent?: string };

/** Who is on the list of a map, as this one sees it. "isAll": they look after it, and see everybody. Everybody else sees only themselves and whom they have let in. "me" is what they may do there. "login" is the one for which the map asks: only whoever looks after the list hears that. */
export type People = { login?: Login | null | undefined; all: (Omit<Somebody, "secret"> & { /** Of an invitation that is still open. */ link?: string })[]; isAll: boolean; me: { is: "owner" | "person"; may: number } };
/** What there is to say when somebody has gone: whom they had let in, and which links they know. Those go on, until somebody ends them. */
export type Gone = { letIn: string[]; knew: string[] };

/**
 * One link to a map of theirs. The usual ones have no name. "until" is its last day, in days since 1970, and "questions" says how many came with it and are
 * still there. "canEnd": can it end alone? An older hub knows only one, and that one goes with the map. "by" is the name of whoever has made it, when that is
 * somebody else.
 */
export type OneLink = { way: string; link: string; name: string; mayAsk: boolean; until: number | null; day: string; questions: number; canEnd: boolean; by?: string };

export type Mine = {
  /** All of them, the last one that was sent first. In front of them stands what their list has lost, as far as this computer remembers it, and nobody has taken it back. */
  all(): Promise<Found[]>;
  /** An address for a map that was never sent before. */
  newAddress(): Promise<string>;
  /** The address of theirs that has this short name, whether something stands there or not. */
  addressOf(name: string): Promise<string>;
  /** What stands in the hub for each of these, by their addresses. When it is older than what this computer remembers, that goes there again first. Asking doesn't count as a visit. */
  look(maps: readonly Kept[]): Promise<Map<string, Looked>>;
  /** All links to a map that they may see, in the order in which they came. An older hub knows only the first one. */
  links(address: string): Promise<OneLink[]>;
  /** The usual link to a map: only to read, or also to ask. It stays the same one until somebody ends it, and the first time this makes it. Null: this hub has no such map, or it can't keep questions. */
  usualLink(address: string, mayAsk: boolean): Promise<string | null>;
  /** One more link to a map, with a name of its own. Null: this hub knows only one. */
  newLink(address: string, its: Pick<OneLink, "name" | "mayAsk" | "until">): Promise<string | null>;
  /** Nobody gets in with this link any more. "withQuestions": what was asked with it goes, too. "but" says why the map hasn't got a new key yet, and then it gets that the next time. */
  endLink(address: string, way: string, how: { withQuestions: boolean }): Promise<{ but: string | null }>;
  /** The link with which they open their own map: they can ask there, and delete what was asked. It is for nobody else, and it ends after a week. "signIn": before the map opens, they sign in there. */
  linkToOpen(address: string): Promise<{ link: string; canAsk: boolean; signIn?: string }>;
  /** What people ask at a map of theirs, and what they do there themselves. */
  questionsAt(address: string): Promise<AtTheLink>;
  /**
   * Locks a map, sends it, and says which version it is now. "instead" is the number of the one that they have seen there, and null when nothing stood there.
   * When something else stands there by now, nothing goes. "link" is the usual link to read, or null when somebody has ended it. An older hub has no numbers,
   * and there "version" says which one it is: the SHA-256 of what was locked. "isOlder": they know that the hub shows an older state than they have seen.
   */
  send(address: string, name: string, sent: Sent, how: { instead: number | null; isOlder?: boolean }): Promise<Went>;
  /** Their links open nothing any more, and they go from the list. "but" says why it didn't get any further, and "gone" are the ones that are gone all the same. */
  takeBack(addresses: readonly string[]): Promise<{ gone: string[]; but: string | null }>;
  /** A map of theirs as it stands in the hub. When nothing stands there any more, it is the last version that this computer has seen there. */
  get(address: string): Promise<Sent>;
  /** The same, but only what stands there now. Null, when nothing does, or when nobody can open it. */
  asItStands(address: string): Promise<Sent | null>;

  /** Who is on the list of a map. Null: this hub has no such map, or it knows no lists. */
  people(address: string): Promise<People | null>;
  /** The name under which they invite others. It is empty, as long as they have invited nobody. */
  theirName(): Promise<string>;
  /** Lets somebody in, and gives the link for them. It works once, and for a week. "from" is the name under which they invite, and it is the same for all of their maps. Null: this hub knows no lists. */
  invite(address: string, whom: Omit<Invites, "day">): Promise<string | null>;
  /** From now on this person may do this there, and nothing else. */
  change(address: string, way: string, may: number): Promise<void>;
  /** This person, or this invitation, gets nobody in any more. It says what others may want to end now, too. */
  takeOff(address: string, way: string, how: { withQuestions: boolean }): Promise<Gone & { but: string | null }>;
  /**
   * Offers the map to this person, and when they have said that they take it, it is theirs. "name" is the one with which whoever gives it stands on the list
   * from then on. The last step needs the spare key, when there is one. "needs it": they have said that they take it, and "spare" wasn't there.
   */
  giveTo(address: string, way: string, name: string, spare?: string): Promise<"offered" | "given" | "needs it">;
  /** And this says that they take it. */
  takeIt(address: string): Promise<void>;
  /** From now on everybody but the owner also signs in there before this map opens, and with null nobody does. Only the owner can say that. */
  askForLogin(address: string, login: Login | null): Promise<void>;
  /** They have signed in there, in a window that this computer has opened, and "forAll" is what the page has heard for that. From now on each sign-in of theirs counts here, too. */
  signedIn(address: string, forAll: string): Promise<void>;
  /** Says yes to an invitation. "but" says why the map isn't on their own list. Then only this computer knows it. */
  sayYes(link: Link): Promise<{ address: string; called: string; name: string; may: number; but: string | null }>;
  /** They don't want to be on the list of this map any more. What they have sent and said there stays. "but" says why another hub couldn't be told. Then it goes only from their own list. */
  leave(address: string): Promise<{ but: string | null }>;

  /** The browsers that they have connected, such as the one on their phone. Whatever they do with their maps, those come along. */
  browsers: Omit<Browsers, "inStep">;
};

export type Went = { link: string | null } & ({ number: number } | { number: null; version: string });

const A_WEEK = 7;
const A_MOMENT = 10_000; // for all maps at other hubs together. Their own hub has more time
/** What the window may do in which somebody opens a map of their own: it can also delete what was asked, when they can. */
const IN_A_WINDOW = ASKING | MAY.clear;

const NEWER = "Something else stands there by now than what you have seen, so nothing was sent. Do it once more, and you see what it is.";
const OLDER = "The hub shows an older state of this map than you have seen on another computer, so nothing was sent. As soon as you look at your maps there, the newer one comes back.";
const NOT_ALLOWED = (what: string) => `You can't ${what}. Whoever looks after the list of this map can allow it.`;
export const MAY_NOT_CHANGE = `${NOT_ALLOWED("change this map")} Nothing was sent, and what you have changed stays in your folder.`;
const whyIn = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * "memory" is what this computer remembers, and "day" the day it is where they are: "2026-12-31". "hears" is told once what is new on the list of a map: whatever
 * they do with it, this can come up on the way. "signer" is the known half of their spare key, when they have one.
 */
export function whatIsMine(own: Key, hub: Hub, { memory = NO_MEMORY, day = () => new Date().toISOString().slice(0, 10), hears = () => {}, signer }: { signer?: string | undefined; memory?: Memory; day?: () => string; hears?: (address: string, news: readonly News[]) => void } = {}): Mine {
  const list = ownList(own, hub, memory);
  /** "next" is another spare key that waits. Only a place that is new needs it, and gets it with the same day as all others. */
  const placeAt = async (address: string, itsHub = hub, next?: Waiting): Promise<At> => ({ ...(await itsPlace({ own, signer, next }, itsHub, address)), hears: (news) => hears(address, news) });
  /** At which hub they know this address. One that was made with their key stands at their own, and a map of somebody else can stand in another one. What this computer remembers says which, or their list does. Null: they don't know it. */
  async function knownAt(address: string, maps: () => Promise<readonly Kept[]>): Promise<string | null> {
    if ((await theirs(own, "maps", address.slice(0, SHORT))).address === address) return hub.address;
    const [copy, kept] = [await copyOf(memory, address), (await maps()).find((m) => m.address === address)];
    return copy || kept ? copy?.hub || kept?.hub || hub.address : null;
  }
  /** The pass is only for their own hub. */
  async function at(address: string, until?: AbortSignal): Promise<At> {
    const its = await knownAt(address, () => list.read());
    if (!its) throw new Error(`${address} isn't an address of yours.`); // nobody has let them in there
    return placeAt(address, its === hub.address ? hub : { address: its, until });
  }
  const isElsewhere = ({ place }: At) => place.hub.address !== hub.address;
  const browsers = browsersOf({ list, hub, memory, at, day });
  /** What stands there for their phone follows what they have done. When that doesn't work now, the next look does it. */
  const theirBrowsers = (looks: [address: string, may: number | null][] = [], its: { isNew?: boolean; all?: List | null } = {}) => browsers.inStep(new Map(looks), its).catch(() => {});
  const linkAt = ({ address, place }: At, secret: string) => linkTo({ hub: place.hub.address, address, secret });
  /** What the list says of a map from now on. Whatever a newer version of this app has written there stays. */
  const onTheList = (its: Kept) => list.change((maps) => {
    const { version: _, number: __, lock: ___, ...before } = maps.find((m) => m.address === its.address) ?? ({} as Partial<Kept>);
    return [...maps.filter((m) => m.address !== its.address), { ...before, ...its }];
  });
  const forget = async (address: string) => {
    await memory.keep(address, null).catch(() => {});
    await list.change((maps) => maps.filter((m) => m.address !== address));
  };

  /** The maps that this computer remembers, and their list doesn't. What was taken back on another computer it forgets here, too, and so it does with a map at which they don't get in any more. */
  async function lostBy(maps: readonly Kept[]): Promise<Found[]> {
    const lost: Found[] = [];
    for (const address of (await mapsIn(memory)).filter((its) => !maps.some((m) => m.address === its))) {
      const its = await at(address).catch(() => null);
      const copy = its && (await copyAt(memory, its));
      const seen = its && copy && (await openList(address, copy, its.own)); // what was sent with another key isn't theirs
      if (!its || !copy || !seen) continue;
      const isOver = seen.me.kind === "owner" ? await wasTakenBack(its.place, its.own.proof) : (await lookAt(its.place, its.own.proof)).version === null;
      if (isOver) await memory.keep(address, null).catch(() => {});
      else lost.push({ address, name: "", day: "", number: copy.number, lock: copy.lock, isLost: true });
    }
    return lost;
  }

  /* ---------- the links ---------- */

  /** When nothing can be written right now, they still see what stands there. But at a map that asks for a login nobody sees the others on its list before they have signed in. */
  const lookedAfter = (its: At) => inOrder(its, memory).catch(async (e: unknown) => (e instanceof AsksForLogin ? null : await asItIs(its)) ?? Promise.reject(e as Error));
  const isUsual = (mayAsk: boolean) => ({ kind, name, may, until }: WayIn) => kind === "link" && !name && until === null && may === (mayAsk ? ASKING : MAY.read);

  async function addLink(its: At, state: State, { name, mayAsk, until }: Pick<OneLink, "name" | "mayAsk" | "until">): Promise<string> {
    if (!(state.me.may & MAY.link)) throw new Error(NOT_ALLOWED("make links to this map"));
    const secret = byChance(KEY);
    await addWay(its, memory, state, aLink({ by: state.me.way, may: mayAsk ? ASKING : MAY.read, until, name, day: day(), secret }));
    return secret;
  }
  /** The secret of the usual link. */
  const usual = async (its: At, state: State, mayAsk: boolean) => secretOf(state.ways.find(isUsual(mayAsk))) ?? addLink(its, state, { name: "", mayAsk, until: null });
  const secretOf = (its: WayIn | undefined) => (its?.kind === "link" ? its.secret : undefined);

  /** Whoever has gone still knows the key of the map. So it gets another one, when they look after the list, and otherwise the next one who does gives it that. */
  async function afterwards(its: At, way: string): Promise<{ but: string | null }> {
    let state: State | null;
    try {
      state = await inOrder(its, memory, { without: way });
      const nth = state?.lock ?? 0;
      await list.change((maps) => maps.map((m) => (m.address === its.address && (m.lock ?? 0) < nth ? { ...m, lock: nth } : m)));
    } catch (e) {
      return { but: whyIn(e) };
    }
    if (!state) throw new Error("No link has ended, because the hub has no list of who gets in at this map.");
    return { but: null };
  }

  /* ---------- what stands there ---------- */

  async function lookAfter(its: At, kept: Kept, next: Waiting | null | undefined): Promise<Looked> {
    const copy = await copyAt(memory, its);
    const isAllOfIt = copy !== null && copy.number >= (kept.number ?? 0) && copy.lock >= (kept.lock ?? 0); // or another computer has done something since
    const { isDue, waits, ...stands } = await seeing(its, kept, copy);
    if (stands.is === "nothing" && kept.lock !== undefined && !isAllOfIt) return { ...stands, isForgotten: true };
    const hasLost = stands.is === "something else" && isAllOfIt;
    if (hasLost || isDue) await inOrder(its, memory).catch(() => null); // the hub has lost something, or somebody has said yes or has gone
    if (!hasLost) return { ...stands, ...(await waiting(its, stands, waits, next)) };
    const { isDue: _, waits: now, ...then } = await seeing(its, kept, copy);
    return { ...then, ...(then.is === "as sent" && { isBack: true }), ...(await waiting(its, then, now, next)) };
  }

  /**
   * Another spare key of theirs waits at each of their places when their list says so, and nowhere else. So a place gets it that hasn't got it yet, and one that their list doesn't know goes, as long as
   * it doesn't count. They hear of that one all the same: somebody else can have put it there. "next" is undefined when their list couldn't be read, and then nothing changes.
   */
  async function waiting({ address, place, own: me }: At, { may, signIn }: Pick<Looked, "may" | "signIn">, there: Seen["waits"] | undefined, next: Waiting | null | undefined): Promise<Pick<Looked, "waits">> {
    if (may === undefined && !signIn) return {}; // nobody has a place of their own there
    const wanted = next ? (await guardAt(own, place.hub.address, address, next.signer)).puts.guard : null;
    const isRight = next === undefined || (there?.guard ?? null) === wanted || (wanted === null && hasCome(there!.counts));
    const counts = isRight ? null : await putGuard(place, me.proof, wanted).catch(() => null); // when that doesn't work now, the next look does it
    const day = counts ?? there?.counts;
    return day === undefined ? {} : { waits: day };
  }

  async function seeing({ place, own: me }: At, kept: Kept, copy: Copy | null): Promise<Omit<Looked, "waits"> & { isDue?: boolean; waits?: Seen["waits"] }> {
    const there = await lookAt(place, me.proof);
    if (there.version === null) return { is: kept.as !== undefined ? "no way in" : there.isTaken ? "taken away" : "nothing", number: null, asked: null };
    if (there.signIn) return { is: "asks for login", number: null, asked: null, signIn: there.signIn, waits: there.waits };
    const nth = Math.max(kept.lock ?? 0, copy?.lock ?? 0);
    const known = { number: Math.max(kept.number ?? 0, copy?.number ?? 0), lock: nth, changes: there.changes !== null && copy?.lock === nth ? copy.changes : 0 }; // their own list doesn't count the changes, and the hub tells them only to whoever looks after the one of the map
    const isOlder = there.number !== null && isBehind({ number: there.number, lock: there.lock, changes: there.changes ?? 0 }, known);
    const isOther = there.lock === 0 && Boolean(there.version && kept.version) && there.version !== kept.version; // before there were numbers, only this said which one it is
    return { is: isOlder || isOther ? "something else" : "as sent", number: there.number, ...(there.changes !== 0 && there.may !== null && { may: there.may }), ...(there.login && { login: there.login }), asked: there.asked, isDue: there.isDue, waits: there.waits };
  }

  /** A map can get another owner, and only its list says who that is. So somebody's own list follows as soon as they look. */
  async function whoseTheyAre(maps: readonly Kept[], stands: ReadonlyMap<string, Looked>): Promise<void> {
    const isWrong = ({ address, as }: Kept) => {
      const may = stands.get(address)?.may;
      return may !== undefined && (may === ALL) !== (as === undefined);
    };
    const wrong = maps.filter(isWrong).map((m) => m.address);
    if (!wrong.length) return;
    const name = await list.theirName();
    await list.change((all) => all.map(({ as, ...m }) => ({ ...m, ...(wrong.includes(m.address) ? as === undefined && { as: name } : as !== undefined && { as }) })));
  }

  /* ---------- sending ---------- */

  /** Nothing stands at this address, so the map goes there with its list. When this computer remembers who got in there, everybody gets in again. */
  async function sendAnew(its: At, kept: Kept | undefined, name: string, sent: Sent): Promise<Went> {
    const { address, place, own: me, first } = its;
    const copy = await copyAt(memory, its);
    const last = copy && copy.lock >= (kept?.lock ?? 0) ? await openList(address, copy, me) : null; // another computer can have ended a link since, and it mustn't open again
    if (kept?.as !== undefined && last?.me.kind !== "owner") throw new Error(NO_WAY_IN);
    const isOld = kept !== undefined && kept.lock === undefined; // it was sent before there were lists, and people have its first link
    const ways = last?.ways.filter((way) => stillHolds(way, today())) ?? (await firstWays(sent.day, isOld ? first : byChance(KEY), me));
    const hasArrived = copy !== null || (kept !== undefined && kept.number !== 1);
    const number = hasArrived ? Math.max(kept?.number ?? 1, copy?.number ?? 0) + 1 : 1;
    const nth = Math.max(kept?.lock ?? 0, copy?.lock ?? 0) + 1;
    if (!kept) await onTheList({ address, name, day: sent.day, number, lock: nth }); // first, so there is never a map in the hub that the list doesn't have
    const is = await putAnew(its, memory, { number, lock: nth, text: textOfMap({ ...sent, number }), older: {}, ways, login: copy?.login, stood: undefined }, null);
    if (is === "newer") throw new Error(NEWER);
    if (is === "written") {
      if (kept) await saySo({ address, name, day: sent.day, number, lock: nth });
      return { link: linkOf(its, ways), number };
    }
    // This hub knows no lists yet. So whoever has the first link can read the map, and nobody can ask
    const locked = await lock(textOfMap(sent), first);
    if (!(await keep(place, me.proof, locked, kept ? undefined : null))) throw new Error(NEWER);
    const version = await versionOf(locked);
    await saySo({ address, name, day: sent.day, version });
    return { link: linkAt(its, first), number: null, version };
  }
  const linkOf = (its: At, ways: readonly WayIn[]): string | null => {
    const secret = secretOf(ways.find(isUsual(false)));
    return secret === undefined ? null : linkAt(its, secret);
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
      const [stands, all, until] = [new Map<string, Looked>(), await list.whole().catch(() => null), AbortSignal.timeout(A_MOMENT)];
      await sideBySide(maps, async (one) => {
        const its = await at(one.address, until);
        const isSilent = (e: unknown): Looked | Promise<never> => (isElsewhere(its) ? { is: "silent", number: null, asked: null, silent: its.place.hub.address } : Promise.reject(e as Error));
        stands.set(one.address, await lookAfter(its, one, all ? (all.next ?? null) : undefined).catch(isSilent));
      });
      await whoseTheyAre(maps, stands).catch(() => {}); // the next time it is seen again
      const seen = [...stands].filter(([, { is }]) => is !== "asks for login" && is !== "silent"); // what their phone shows of such a one stays there
      await theirBrowsers(seen.map(([address, { is, may = ALL }]) => [address, is === "as sent" || is === "something else" ? may : null]), { all });
      return stands;
    },

    async links(address) {
      const its = await at(address);
      const state = await lookedAfter(its);
      const { ways, me } = state ?? { ways: await firstWays("", its.first, its.own), me: null };
      const madeBy = (by: string) => (me && by !== me.way ? { by: ways.find(({ way }) => way === by)?.name ?? "" } : {});
      return ways.flatMap((one) => (one.kind !== "link" ? [] : [{ way: one.way, link: linkAt(its, one.secret), name: one.name, mayAsk: (one.may & MAY.ask) !== 0, until: one.until, day: one.day, questions: one.questions, canEnd: state !== null, ...madeBy(one.by) }]));
    },

    async usualLink(address, mayAsk) {
      const its = await at(address);
      const state = await lookedAfter(its);
      if (state) return linkAt(its, await usual(its, state, mayAsk));
      const isThere = !mayAsk && its.first !== "" && (await lookAt(its.place, its.own.proof)).version !== null; // an older hub, and there the first link is the only one
      return isThere ? linkAt(its, its.first) : null;
    },

    async newLink(address, link) {
      const its = await at(address);
      const state = await inOrder(its, memory);
      return state && linkAt(its, await addLink(its, state, link));
    },

    async endLink(address, way, { withQuestions }) {
      const its = await at(address);
      await endWay(its.place, its.own.proof, way, withQuestions); // it opens nothing from now on
      return afterwards(its, way);
    },

    async linkToOpen(address) {
      const its = await at(address);
      const state = await inOrder(its, memory).catch(async (e: unknown) => (await asItIs(its)) ?? Promise.reject(e as Error));
      if (!state) return { link: linkAt(its, its.first), canAsk: false };
      const { signIn } = state; // and then there is only the window, because a link is nothing of their own
      const secret = looksAfterIt(state) && !signIn ? await usual(its, state, false) : ""; // everybody else doesn't know which links there are. Then the page opens with this window alone
      const window = byChance(KEY);
      const line = await aWindow({ by: state.me.way, may: state.me.may & IN_A_WINDOW, until: today() + A_WEEK, day: day(), secret: window });
      const canAsk = await addWay(its, memory, state, line).then(() => true, (e) => (secret ? false : Promise.reject(e as Error))); // they want to see their map. When nothing can be written right now, they still can
      return { link: canAsk ? linkForThem({ hub: its.place.hub.address, address, secret, window }) : linkAt(its, secret), canAsk: canAsk && (state.me.may & MAY.ask) !== 0, ...(signIn && { signIn }) };
    },

    async questionsAt(address) {
      const { place, own: me } = await at(address);
      return whatIsSaid({ ...place, kind: "questions" }, Promise.resolve(me), { isOnTheList: true, ownKey: () => own });
    },

    async send(address, name, sent, { instead, isOlder = false }) {
      if (!readMap(textOfMap(sent))) throw new Error(tooLong(sent) || TOO_LARGE); // nobody could open it
      await lock(textOfMap(sent), byChance(KEY)); // and it isn't too large when it is packed. So whatever is said no to here has gone nowhere
      const [its, { maps, next }] = [await at(address), await list.now()];
      const [kept, state] = [maps.find((m) => m.address === address), await inOrder(its, memory)];
      if (!state) {
        const went = await sendAnew(await placeAt(address, its.place.hub, next), kept, name, sent);
        await theirBrowsers([[address, ALL]], { isNew: true });
        return went;
      }
      if (!(state.me.may & MAY.change)) throw new Error(MAY_NOT_CHANGE);
      if (state.number !== instead) throw new Error(NEWER);
      if (state.lock < (kept?.lock ?? 0) && !isOlder) throw new Error(OLDER); // whoever has gone since then knows that key
      const number = Math.max(state.number, kept?.number ?? 0) + 1; // a number never stands for two versions, also when the hub has lost the last one
      const locked = await lock(textOfMap({ ...sent, number }), state.keys.map);
      if (!(await putNext(its.place, its.own.proof, { locked, number, instead: state.version }))) throw new Error(NEWER);
      await remember(memory, address, { hub: its.place.hub.address, number, lock: state.lock, changes: state.changes && state.changes + 1, version: await versionOf(locked), locked, ways: state.lines, login: state.login });
      await saySo({ address, name, day: sent.day, number, lock: state.lock });
      await theirBrowsers([[address, state.me.may]]);
      return { link: linkOf(its, state.ways), number };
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
      if (gone.length) await theirBrowsers();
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
    async asItStands(address) {
      const its = await textThere(await at(address));
      if ("cannot" in its) return null;
      const sent = readMap(its.text);
      return sent && withItsNumber(sent, its.number);
    },

    /* ---------- the people ---------- */

    async people(address) {
      const its = await at(address);
      const state = await lookedAfter(its);
      return state && { all: peopleOf(state).map(({ secret, ...one }) => ({ ...one, ...(secret && { link: linkTo({ hub: its.place.hub.address, address, secret }) }) })), isAll: looksAfterIt(state), login: state.login, me: { is: state.me.kind === "owner" ? "owner" : "person", may: state.me.may } };
    },
    theirName: () => list.theirName(),

    async invite(address, whom) {
      const its = await at(address);
      const secret = await invite(its, memory, { ...whom, day: day() });
      if (secret) await list.callThem(whom.from).catch(() => {}); // the next time they say it once more
      return secret && linkAt(its, secret);
    },

    async change(address, way, may) {
      if (!(await change(await at(address), memory, way, may))) throw new Error(NO_WAY_IN);
    },

    async takeOff(address, way, { withQuestions }) {
      const its = await at(address);
      const state = await inOrder(its, memory);
      const one = state?.ways.find((x) => x.way === way);
      if (!state || !one || !isOnIt(one)) throw new Error("They aren't on the list of this map any more.");
      await endWay(its.place, its.own.proof, way, withQuestions);
      const { but } = await afterwards(its, way);
      const letIn = one.kind === "person" ? state.ways.filter((x) => x.by === way && x.kind === "person" && x.way !== way).map(({ name }) => name) : [];
      return { but, letIn, knew: one.kind === "person" ? linksOf(one, state.ways).map(({ name }) => name) : [] };
    },

    async giveTo(address, way, name, spare) {
      const is = await giveTo(await at(address), memory, way, name, spare);
      if (is === "given") await list.change((maps) => maps.map((m) => (m.address === address ? { ...m, as: name } : m))).catch(() => {}); // whoever looks at it sees it, too
      return is;
    },
    takeIt: async (address) => {
      const its = await at(address);
      await sayThatTheyTakeIt(its.place, its.own.proof);
    },
    async askForLogin(address, login) {
      if (!(await askForLogin(await at(address), memory, login))) throw new Error("This hub has no list of who gets in at this map, so the map can't ask for a login.");
    },

    async signedIn(address, forAll) {
      const { place, own: its } = await at(address);
      await letComputersIn(place, its.proof, forAll);
    },

    async sayYes(link) {
      const theirHub = link.hub === hub.address ? hub : { address: link.hub };
      const { maps, next } = await list.now().catch(() => EMPTY);
      const known = await knownAt(link.address, async () => maps);
      const [there, right] = [link.hub, known ?? link.hub].map((its) => new URL(its).host);
      if (there !== right) throw new Error(`This invitation leads to ${there}, and you know this map at ${right}. A map stands only at one of them, so it wasn't made for yours, and nothing was sent. Ask whoever you have it from.`); // or that hub would hear with what they come in at the right one
      const [{ address }, { called, ...offered }] = [link, await readInvitation(link, theirHub)];
      const [its, isKnown] = [await placeAt(address, theirHub), maps.some((m) => m.address === address)];
      const onTheirs = (more: Partial<Kept>) => onTheList({ address, name: called, day: day(), as: offered.name, ...more, ...(link.hub !== hub.address && { hub: link.hub }) }).then(() => null, whyIn);
      const why = await onTheirs({}); // first, so they find the map again when the line breaks right after their yes
      if (why !== null && memory === NO_MEMORY) throw new Error(why); // then nothing else would know it
      const said = await sayYesTo(link, theirHub, { own, signer, next }, day()).catch(async (e: Error) => {
        const there = await atTheirPlace(its, memory).catch(() => null); // or before anybody heard of it here
        if (there?.me.kind === "person") return { name: there.keys.name ?? offered.name, may: there.me.may };
        if (!isKnown) await list.change((maps) => maps.filter((m) => m.address !== address)).catch(() => {});
        throw e;
      });
      const state = await inOrder(its, memory).catch(() => null); // so this computer remembers the map
      const but = await onTheirs({ as: said.name, ...(state && { number: state.number, lock: state.lock }) });
      await theirBrowsers([[address, said.may]], { isNew: true });
      return { address, called, name: said.name, may: said.may, but };
    },

    async leave(address) {
      const its = await at(address, AbortSignal.timeout(A_MOMENT));
      let but: string | null = null;
      const state = await atTheirPlace(its, memory).catch((e: unknown) => {
        if (!isElsewhere(its)) throw e;
        but = whyIn(e);
        return null;
      });
      if (state?.me.kind === "owner") throw new Error("This map is yours. Take it back, or give it to somebody else first.");
      if (state) await endWay(its.place, its.own.proof, state.me.way, false);
      await forget(address);
      await theirBrowsers();
      return { but };
    },

    browsers,
  };
}
