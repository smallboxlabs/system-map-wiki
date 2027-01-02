// One map, and everybody who gets in there. The app of whoever looks after its list keeps it in order: when somebody has gone, or has said yes, the map gets a
// new key, and when the hub shows an older state than this computer has seen, the newest one goes there again. All of it can break off in the middle, and the
// next one goes on.

import { aLogin, AsksForLogin, type Hub, type Listed, type Login, type OnTheList, type PartOfIt, type Place, putWay, putWhole, type Signed, TakenAway, whatStandsAt, whoGetsIn } from "./hub.ts";
import { type Key, type Own, ownAt, SHORT, theirs } from "./keys.ts";
import { fromBase64, inBase64, LETTERS } from "./letters.ts";
import { isAddress } from "./link.ts";
import { lock, NO_MAP, unlock, versionOf } from "./lock.ts";
import { ALL, type Box, isNumber, MAY, parsed, thatHolds, type Waiting } from "./packets.ts";
import { canBring, firstWays, lineOf, linesOf, newKeys, openBox, type Opened, openList, stillHolds, type WayIn } from "./ways.ts";

/**
 * What this computer remembers of every map of theirs, by its address: what stood in the hub when it has looked last. It is locked there as in the hub, and only
 * their own key opens it. Somebody else opens the files, so this is told how. When nothing can be remembered, everything else works the same.
 */
export type Memory = { all(): Promise<string[]>; read(address: string): Promise<string | null>; keep(address: string, text: string | null): Promise<void> };
export const NO_MEMORY: Memory = { all: async () => [], read: async () => null, keep: async () => {} };
/** The addresses of these maps. Their own list lies beside them, under a name that is none. */
export const mapsIn = async (memory: Memory): Promise<string[]> => (await memory.all().catch(() => [])).filter(isAddress);

const A_DAY = 86_400_000;
/** In days since 1970, as the hub counts them. */
export const today = (): number => Math.floor(Date.now() / A_DAY);
/** And one of these as people write it: "2026-12-31". */
export const dayOn = (nth: number): string => new Date(nth * A_DAY).toISOString().slice(0, 10);
export const hasCome = (nth: number): boolean => nth <= today();

/** What lies on the computers of somebody, or in their browser: their own key, and the half with which a hub checks what only their spare key can say. Whoever has made their key before there were any has no "signer". "next" is another spare key that waits, for a place that is new. */
export type Keys<Its extends Key = Key> = { own: Its; signer?: string | undefined; next?: Waiting | undefined };

/**
 * An address, and what they show there. "first" is the secret in its first link, when they have sent the map themselves before there was a list of who gets in.
 * At a map that somebody else has sent it is empty. "hears" is told what is new on the list, once.
 */
export type At = { address: string; place: Place; own: Own; first: string; hears?: (news: News[]) => void };

export async function itsPlace({ own, signer, next }: Keys, hub: Hub, address: string): Promise<At> {
  const [its, mine] = [await ownAt(own, hub.address, address, signer, next), await theirs(own, "maps", address.slice(0, SHORT))];
  return { address, place: { hub, kind: "maps", address }, own: its, first: mine.address === address ? mine.key : "" };
}

/** What has happened on the list since this computer has looked. "offered" is what the invitation allowed, when whoever has come took less. "moved" comes with another key now. "knew" are the links that somebody knows who has gone, and "unread" is somebody whose yes nobody can open. */
export type News = { came: string; may: number; offered?: number } | { moved: string } | { gone: string; knew: string[] } | { unread: string } | { takes: string };

/**
 * The map as it stands in the hub, with everything that their own app can open. "locks" are the numbers of the keys that something is still locked with. The hub
 * doesn't tell them to somebody who doesn't look after the list, and "changes" is 0 then. Nor does it say for which "login" the map asks. "signIn": they have to sign in there first, so this is only
 * what belongs to themselves.
 */
export type State = Opened & { number: number; lock: number; changes: number; version: string; lines: Listed[]; locks: number[]; login?: Login | null | undefined; signIn?: string; /** What this computer remembers has just taken the place of what stood there. */ isBack?: true };
export const looksAfterIt = ({ keys }: Pick<State, "keys">): boolean => keys.list !== null;

/* ---------- what this computer remembers ---------- */

/** The numbers only go up. So whoever has seen them once knows when somebody shows them something older. "hub" is the one where the map stands, and "login" the one that it asks for. When that is nothing, this computer can't tell. */
export type Copy = { hub: string; number: number; lock: number; changes: number; version: string; locked: Uint8Array<ArrayBuffer>; ways: Listed[]; login?: Login | null | undefined };

const WHAT = "This is one of your maps as you have seen it in a hub last, and who gets in there. It is locked, and only your own key opens it. System Map Wiki needs it when the hub has lost something.";
const isAName = (x: unknown) => typeof x === "string" && x.length === 22 && [...x].every((letter) => LETTERS.includes(letter));

export async function copyOf(memory: Memory, address: string): Promise<Copy | null> {
  const { hub = "", number, lock: nth, changes, version, locked, ways, login } = parsed((await memory.read(address).catch(() => null)) ?? "");
  const areNumbers = [number, nth].every(isNumber) && (changes === 0 || isNumber(changes));
  if (!areNumbers || typeof hub !== "string" || typeof version !== "string" || typeof locked !== "string" || !Array.isArray(ways) || !ways.every((w: Partial<Listed> | null) => isAName(w?.way) && typeof w?.box === "string")) return null;
  return { hub, number: number as number, lock: nth as number, changes: changes as number, version, locked: fromBase64(locked), ways: (ways as Listed[]).map((line) => ({ ...line, since: line.since ?? [] })), login: aLogin(login) }; // a version from before hasn't written "since"
}

/** What it remembers of the map that stands at this place. What it has seen at another hub is no part of that, because whoever has found a computer can have named that one. */
export async function copyAt(memory: Memory, { address, place }: Pick<At, "address" | "place">): Promise<Copy | null> {
  const copy = await copyOf(memory, address);
  return copy && (!copy.hub || copy.hub === place.hub.address) ? copy : null;
}

export const remember = (memory: Memory, address: string, { locked, ways, ...its }: Copy): Promise<void> =>
  memory.keep(address, `${JSON.stringify({ "what this is": WHAT, ...its, locked: inBase64(locked), ways })}\n`).catch(() => {});

type Numbers = { number: number; lock: number; changes: number };
/** Is the list of who gets in there older than this one? Whoever ends a link or brings something back makes a new key, and it has a higher number than all that they know of. So that one counts first. */
const hasOlderList = (there: Numbers, seen: Numbers) => there.lock < seen.lock || (there.lock === seen.lock && there.changes < seen.changes);
export const isBehind = (there: Numbers, seen: Numbers): boolean => there.number < seen.number || hasOlderList(there, seen);

/* ---------- in order ---------- */

const MOST_TRIES = 8;
const NOT_READABLE = "What stands there can't be opened with your key. Take the map back, and send it again.";
const ONLY_THE_OWNER = "The hub shows an older state of this map than this computer has seen. Only the owner can bring the newer one back, so tell them. Until then nothing changes there from here.";
const NOT_ALL_OF_IT = "The hub doesn't show you all of the list of this map, although you look after it. So nothing changes there from here.";
export const NO_WAY_IN = "You don't get in at this map any more. Somebody has taken you off its list, or it isn't there any more.";
const NOT_FOR_YOU = "What stands there can't be opened with your key. Whoever looks after the list of this map can invite you to your place once more.";
const AGAIN = "This map has changed again and again on another computer. Try it once more.";

/**
 * How the map stands in the hub, after everything is done that is due: its first list, a new key, or what this computer remembers, when the hub shows something
 * older. "without" is a way in that has ended right now. Then the map gets a new key, whatever the hub says. Whoever doesn't look after the list can do nothing
 * of that, and sees their part of it. Null: nothing stands there, or this hub knows no lists. When the map asks for a login, and they haven't signed in there,
 * this ends with "AsksForLogin".
 */
export async function inOrder(at: At, memory: Memory, { without = "" } = {}): Promise<State | null> {
  const { address, place, own } = at;
  const news = new Map<string, News>();
  let [needsOne, isBack] = [without !== "", false];
  for (let round = 0; round < MOST_TRIES; round++) {
    const copy = await copyAt(memory, at); // before the hub is asked. Another program of theirs here can see something newer in between, and then the answer would look old
    const there = await whoGetsIn(place, own.proof);
    if (!there) return null;
    if ("signIn" in there) throw new AsksForLogin(there.signIn, address); // before anything is remembered: what the hub shows now is less than this computer knows
    const isAll = "changes" in there;
    const hasList = !isAll || there.changes > 0;
    const theirs = hasList ? await openList(address, there, own) : null;
    if (theirs && (looksAfterIt(theirs) !== isAll || (isAll && !theirs.ways.some(({ kind }) => kind === "owner")))) throw new Error(NOT_ALL_OF_IT);
    if (!isAll) {
      if (!theirs) throw new Error(NOT_FOR_YOU);
      const heard = whatIsNew(theirs, copy && (await openList(address, copy, own)), without); // about those whom they have let in
      const isOlder = copy !== null && isBehind({ ...there, changes: 0 }, { ...copy, changes: 0 });
      if (isOlder || !(await seen(at, memory, { ...there, changes: 0 }, copy, theirs.keys.map))) throw new Error(ONLY_THE_OWNER);
      if (heard.length) at.hears?.(heard.map(([, its]) => its));
      return { ...there, ...theirs, changes: 0, lines: there.ways, locks: [] };
    }
    const isOlder = copy !== null && (isBehind(there, copy) || (hasList && !theirs));
    const ours = isOlder ? await openList(address, copy, own) : null;
    if (hasList && !theirs && !ours) throw new Error(NOT_READABLE);
    if (isOlder && ours?.me.kind !== "owner") throw new Error(ONLY_THE_OWNER);
    for (const [way, its] of whatIsNew(theirs, copy && !isOlder && copy.changes < there.changes ? await openList(address, copy, own) : null, without)) news.set(way, its);
    if (theirs && !isOlder && !needsOne && !there.isDue && !needsAnother(theirs, there, copy)) {
      if (await seen(at, memory, there, copy, theirs.keys.map)) {
        if (news.size) at.hears?.([...news.values()]);
        return { ...there, ...theirs, lines: there.ways, ...(isBack && { isBack }) };
      }
      if (theirs.me.kind !== "owner") throw new Error(ONLY_THE_OWNER);
    }
    const stays = ours && !theirs && hasList && !isBehind(there, copy!) ? whoStays(ours, there.ways) : null;
    if (!(await anew(at, memory, there, { theirs, ours: ours && { ...ours, ...(stays && { ways: stays.ways }), copy: copy! }, without }))) continue; // somebody else was faster, so this has written nothing, and it begins again with what stands there now
    [needsOne, isBack] = [false, isBack || ours !== null];
    for (const [way, its] of stays?.news ?? []) news.set(way, its);
  }
  throw new Error(AGAIN);
}

/**
 * Whether the map needs a new key, as far as this computer can see that itself. A hub can be wrong, or on the side of whoever has gone. Somebody has said yes, or
 * has another key, and nobody has taken that in yet. Or this computer has seen somebody there with the key of now who isn't there any more. A window ends without.
 */
function needsAnother({ ways, unread }: Opened, there: OnTheList, copy: Copy | null): boolean {
  if (unread.length || ways.some(({ isNew, hasMoved }) => isNew || hasMoved)) return true;
  return copy !== null && copy.changes > 0 && copy.lock === there.lock && copy.ways.some((its) => its.kind !== "window" && !there.ways.some(({ way }) => way === its.way));
}

/**
 * The hub has lost nothing, and nobody can read its list any more: whoever had a key of theirs has written something there. So the one that this computer has seen last
 * takes its place. But whoever isn't there any more stays out, and so does everybody whose place has another key by now, because nobody can tell who has that one.
 */
function whoStays({ ways, me }: Opened, lines: readonly Listed[]): { ways: WayIn[]; news: [string, News][] } {
  const there = new Map(lines.map((line) => [line.way, line]));
  const isTheSame = (its: WayIn) => {
    const line = there.get(its.way);
    return line?.kind === its.kind && line.by === its.by && line.proof === its.proof && (line.place ?? null) === (its.kind === "invitation" ? its.place : null);
  };
  const [stays, goes] = [ways.filter((its) => its.way === me.way || isTheSame(its)), ways.filter((its) => its.way !== me.way && its.kind === "person" && !isTheSame(its))];
  return { ways: stays, news: goes.map((its) => [its.way, there.has(its.way) ? { unread: its.name } : { gone: its.name, knew: linksOf(its, stays).map(({ name }) => name) }]) };
}

/** The links that somebody knows whom this list has: those that they have made, and when they look after the list, all of them. */
export const linksOf = ({ way, may }: Pick<WayIn, "way" | "may">, ways: readonly WayIn[]): WayIn[] => ways.filter(({ kind, by }) => kind === "link" && (by === way || (may & MAY.manage) !== 0));

/**
 * "before" is the list as this computer has seen it last. Somebody else can have been there since, and has put in order what was new. So whoever isn't there
 * before has come. Nobody is news to themselves, and whoever has just been taken off by this command is none either.
 */
function whatIsNew(now: Opened | null, before: Opened | null, without: string): [string, News][] {
  if (!now) return [];
  const [seesAll, sawAll] = [now.keys.list !== null, before !== null && before.keys.list !== null]; // when that has changed, others are only seen now, or not any more
  const [isNoNews, sawAt] = [before === null || (seesAll && !sawAll), (way: string) => before?.ways.find((its) => its.way === way)];
  const hasSaidSo = (way: string) => before === null || before.ways.some((its) => its.way === way && its.takes);
  const came = now.ways.flatMap((its): [string, News][] => {
    const { way, kind, name, may, proof, isNew, offered, hasMoved, takes } = its;
    if (way === now.me.way || (kind !== "person" && !(kind === "owner" && seesAll))) return [];
    const was = sawAt(way);
    if (isNew || (!isNoNews && (!was || was.kind === "invitation"))) return [[way, { came: name, may, ...(offered && { offered }) }]];
    if (hasMoved || (!isNoNews && was?.proof !== proof)) return [[way, { moved: name }]];
    return takes && !hasSaidSo(way) ? [[way, { takes: name }]] : [];
  });
  const left = before && (seesAll || !sawAll) ? before.ways.filter(({ kind, way }) => kind === "person" && way !== without && !now.ways.some((its) => its.way === way)) : [];
  const knew = (its: WayIn) => linksOf(its, now.ways).map(({ name }) => name); // also what they have made since. One more than they know is better than one less
  return [...came, ...left.map((its): [string, News] => [its.way, { gone: its.name, knew: knew(its) }]), ...now.unread.map((name): [string, News] => [`unread ${name}`, { unread: name }])];
}

/** The same, only to look at, for a moment in which the hub takes nothing. */
export async function asItIs({ address, place, own, first }: At): Promise<State | null> {
  const there = await whoGetsIn(place, own.proof).catch(() => null);
  if (!there) return null;
  const changes = "changes" in there ? there.changes : 0;
  if (changes || !("changes" in there)) {
    const its = await openList(address, there, own);
    return its && { ...there, ...its, changes, lines: there.ways, locks: [] };
  }
  const ways = await firstWays("", first, own);
  const keys: Box = { map: first, ask: {}, list: "", owner: ways[0]!.way, cards: null, half: null, name: null, letter: null };
  return { ...there, keys, ways, me: { way: ways[0]!.way, kind: "owner", may: ALL }, unread: [], changes, lines: there.ways, locks: [] };
}

/** The same as it is in order, and for what somebody does at their own place. That goes without a sign-in, and then they see only what belongs to themselves. */
export const atTheirPlace = (at: At, memory: Memory): Promise<State | null> => inOrder(at, memory).catch((e: unknown) => (e instanceof AsksForLogin ? asItIs(at) : Promise.reject(e as Error)));

/** Locks the map with a new key, and writes the whole list for it. Everybody on it keeps their way in. False: somebody else was faster, so this has written nothing. */
async function anew(at: At, memory: Memory, there: OnTheList, { theirs, ours, without }: { theirs: Opened | null; ours: (Opened & { copy: Copy }) | null; without: string }): Promise<boolean> {
  // The newer map and the newer list, each by itself: another computer can have sent a version, or ended a link, since this one has looked
  const isOursTheMap = ours !== null && (ours.copy.number > there.number || (there.changes > 0 && !theirs));
  const isOursTheList = ours !== null && (!theirs || hasOlderList(there, ours.copy));
  const [number, nth] = [Math.max(there.number, ours?.copy.number ?? 0), Math.max(there.lock, ours?.copy.lock ?? 0) + 1];
  const text = await newestText(at, memory, number, { isLost: isOursTheMap });
  const ways = isOursTheList ? ours.ways : (theirs?.ways ?? (await firstWays(dayIn(text), at.first, at.own)));
  const older = stillNeeded({ ...theirs?.keys.ask, ...ours?.keys.ask }, there);
  const login = isOursTheList ? ours.copy.login : undefined; // it goes along with the list, so a hub that has lost something doesn't open the map to everybody
  return (await putAnew(at, memory, { number, lock: nth, text, older, ways: ways.filter(({ way }) => way !== without), login, stood: there.login }, there.changes)) === "written";
}
/** The keys for asking that something is still locked with. The one of now stays, too, because somebody can be asking something in this moment. */
const stillNeeded = (ask: Record<string, string>, { lock: nth, locks }: Pick<OnTheList, "lock" | "locks">) => Object.fromEntries(Object.entries(ask).filter(([lock]) => [...locks, nth].includes(Number(lock))));

/**
 * Writes the list once more, as "make" says it, and with a new key. When somebody else was faster, it is made again from what stands there then. "signs" is for
 * what only a spare key can do, and with a "login" the map asks for that one from then on, and with null for none. Null: this hub has no such map, or it knows no lists.
 */
export async function changeList(at: At, memory: Memory, make: (state: State) => readonly WayIn[], { signs = async () => undefined, login }: { signs?: (state: State) => Promise<Signed | undefined>; login?: Login | null } = {}): Promise<State | null> {
  for (let round = 0; round < MOST_TRIES; round++) {
    const state = await inOrder(at, memory);
    if (!state) return null;
    const ways = make(state);
    const text = await newestText(at, memory, state.number);
    if ((await putAnew(at, memory, { number: state.number, lock: state.lock + 1, text, older: stillNeeded(state.keys.ask, state), ways, signed: await signs(state), login, stood: state.login }, state.changes)) === "written") return state;
  }
  throw new Error(AGAIN);
}

/** On the day on which the map was sent its first link was made. */
const dayIn = (text: string) => String(parsed(text).day ?? "");
/**
 * Which version this is. Whoever has sent it has written that into it, where the hub can't change it, and the hub has a number for it, too. The lower one counts,
 * so neither of them makes an old version a newer one. One without a number is from before there were any.
 */
const numberOf = (text: string, hubs: number): number => {
  const { number } = parsed(text);
  return isNumber(number) ? Math.min(number, hubs) : 1;
};
/** What the map says, for its next key. Mostly that is what stands in the hub. It is what this computer has seen, when that is a newer version, or when the one in the hub "isLost". */
async function newestText(at: At, memory: Memory, number: number, { isLost = false } = {}): Promise<string> {
  const its = isLost ? null : await textThere(at);
  if (its && "cannot" in its) throw new Error(its.cannot);
  const ours = await inTheCopy(at, memory);
  if (its && (!ours || numberOf(its.text, number) >= ours.number)) return its.text;
  if (!ours) throw new Error(NOT_READABLE);
  return ours.text;
}

/** A hub takes no longer list. */
const MOST_WAYS = 200;
/**
 * What can still stand on a list: nothing that is over, and no window, browser or invitation of somebody who has gone, or to a place that is gone. A window is
 * over, too, when its person may do less by now than it. A browser that they have connected stays, and does as much as they do. An invitation brings no more
 * than whoever has made it can still give, and it is over when they can't invite anybody any more.
 */
function thatFit(ways: readonly WayIn[]): WayIn[] {
  const there = new Map(ways.filter((its) => stillHolds(its, today())).map((its) => [its.way, its]));
  const fit = [...there.values()].flatMap((its): WayIn[] => {
    const whose = there.get(its.by);
    if (its.kind === "browser") return whose ? [{ ...its, may: its.may & whose.may }] : [];
    if (its.kind === "window") return whose !== undefined && (its.may & ~whose.may) === 0 ? [its] : [];
    if (its.kind !== "invitation") return [its];
    const may = whose ? thatHolds(its.may & canBring(whose)) : 0;
    return may && (its.place === null || there.get(its.place)?.kind === "person") ? [{ ...its, may }] : [];
  });
  const [windows, others] = [fit.filter(({ kind }) => kind === "window"), fit.filter(({ kind }) => kind !== "window")];
  return [...others, ...windows.slice(Math.max(0, fit.length - MOST_WAYS))]; // as in the hub, the oldest windows go first
}

/** Sends a map with its whole list and a new key. "older" are the keys for asking that something is still locked with, and "instead" is the state that it takes the place of. It is null when nothing stands there. Without a "login" the one that "stood" there stays. */
export async function putAnew({ address, place, own }: At, memory: Memory, { number, lock: nth, text, older, ways, signed, login, stood }: { number: number; lock: number; text: string; older: Record<string, string>; ways: readonly WayIn[]; signed?: Signed | undefined; login: Login | null | undefined; stood: Login | null | undefined }, instead: number | null): Promise<Awaited<ReturnType<typeof putWhole>>> {
  const all = thatFit(ways);
  const keys = await newKeys(nth, older, all.find(({ kind }) => kind === "owner")!.way);
  const [locked, lines] = await Promise.all([lock(text, keys.map), linesOf(address, all, keys, nth)]);
  const is = await putWhole(place, own.proof, { number, lock: nth, locked, ways: lines, signed, login }, instead);
  if (is === "written") await remember(memory, address, { hub: place.hub.address, number: numberOf(text, number), lock: nth, changes: (instead ?? 0) + 1, version: await versionOf(locked), locked, ways: lines.map(asListed(nth)), login: login === undefined ? stood : login });
  return is;
}
const asListed = (nth: number) => (line: Awaited<ReturnType<typeof lineOf>>): Listed => ({ ...line, questions: 0, nameLock: line.name === undefined ? null : nth, since: [], takes: false });

/** Puts one more line on the list. When the map gets another key in this moment, the line is made once more. */
export async function addWay(at: At, memory: Memory, first: State, its: WayIn): Promise<void> {
  let state: State | null = first;
  for (let round = 0; round < MOST_TRIES && state; round++) {
    const line = await lineOf(at.address, its, state.keys, state.lock, { name: state.keys.name ?? "", knows: at.own.opens.knows });
    if (await putWay(at.place, at.own.proof, line, state.lock)) {
      const copy = await copyAt(memory, at);
      if (copy) await remember(memory, at.address, { ...copy, changes: copy.changes && copy.changes + 1, ways: [...copy.ways, asListed(state.lock)(line)] });
      return;
    }
    state = await atTheirPlace(at, memory);
  }
  throw new Error(AGAIN);
}

/**
 * What this computer remembers follows what stands in the hub. The map itself is only got when another computer has sent it, and "key" opens it. False: that one
 * is older than what this computer has seen, whatever number the hub gives it. Then it remembers nothing of this.
 */
async function seen({ address, place, own }: At, memory: Memory, there: PartOfIt & { changes: number; login?: Login | null | undefined }, copy: Copy | null, key: string): Promise<boolean> {
  const isSame = copy && copy.changes === there.changes && copy.lock === there.lock && copy.version === there.version;
  if (memory === NO_MEMORY || (isSame && (there.changes > 0 || JSON.stringify(copy.ways) === JSON.stringify(there.ways)))) return true; // whoever doesn't look after the list hears of no number of changes
  const locked = copy?.version === there.version ? copy.locked : (await whatStandsAt(place, own.proof).catch(() => null))?.locked;
  const its = locked && (await versionOf(locked)) === there.version ? await unlock(locked, key) : null;
  if (!its || "cannot" in its) return true; // somebody else was faster, and the next look sees that one
  const number = numberOf(its.text, there.number);
  if (copy && number < copy.number) return false;
  await remember(memory, address, { hub: place.hub.address, number, lock: there.lock, changes: there.changes, version: there.version, ways: there.ways, login: there.login, locked: locked! });
  return true;
}

/** What the map says, as this computer has seen it in the hub last. Null, when it remembers nothing that their key opens. */
async function inTheCopy(at: At, memory: Memory): Promise<{ text: string; number: number; isTheirs: boolean } | null> {
  const copy = await copyAt(memory, at);
  const its = copy && (await openList(at.address, copy, at.own));
  const map = its && (await unlock(copy!.locked, its.keys.map));
  return map && "text" in map ? { text: map.text, number: copy!.number, isTheirs: its!.me.kind === "owner" } : null;
}
/** The same, but only for their own map. The one of somebody else isn't lost when they don't get in any more. */
export async function textSeen(at: At, memory: Memory): Promise<{ text: string; number: number } | null> {
  const its = await inTheCopy(at, memory);
  return its?.isTheirs ? its : null;
}

/** What the map says, as it stands in the hub now. When nobody can know that, because the hub is silent, it ends with an error. */
export async function textThere({ address, place, own, first }: Pick<At, "address" | "place" | "own" | "first">): Promise<{ text: string; number: number | null } | { cannot: string; isGone?: true }> {
  const there = await whatStandsAt(place, own.proof).catch((e: unknown) => (e instanceof TakenAway ? e : Promise.reject(e)));
  if (there instanceof TakenAway) return { cannot: there.message };
  if (!there) return { cannot: first ? "This map isn't in the hub any more." : NO_WAY_IN, isGone: true };
  const { way, lock: nth, number } = there.door;
  const key = way ? (await openBox(address, way.name, nth, way.box, own.opens))?.map : first;
  if (!key) return { cannot: first ? NOT_READABLE : NOT_FOR_YOU };
  const its = await unlock(there.locked, key);
  return "cannot" in its ? { cannot: way ? NO_MAP : its.cannot } : { text: its.text, number };
}
