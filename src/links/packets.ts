// What stands in the packets, before they are locked and after they are opened. Anybody can send one, so nothing is taken for granted.

import type { Inside } from "./inside.ts";
import { inBytes, KEY, OWN } from "./letters.ts";
import { isAddress, isHub } from "./link.ts";

/** The files of a folder, by their names: "arrows/save-this.md". */
export type Texts = Record<string, string>;

/**
 * A map as it was sent, with what people had asked about it, and the day. "toTry": whoever opens it can ask and answer there, on their own page. "number":
 * which version of the map this is. One that was sent before there were numbers has none. "inside" are the links that lie in its boxes.
 */
export type Sent = { day: string; map: Texts; questions: Texts; toTry?: true; number?: number; inside?: Inside };

/**
 * What somebody knows of a map of theirs: where it stands, what it is called, the day on which they have last sent it, which version that was, and the number
 * of the key that it was locked with. "version" stands only at one that was sent before there were numbers: the SHA-256 of what was locked. A map to which
 * somebody else has let them in has "as", their name there, and "hub", when it stands in another one than their own.
 */
export type Kept = { address: string; name: string; day: string; number?: number; lock?: number; version?: string; as?: string; hub?: string };

/** A browser that somebody has connected, such as the one on their phone: its key, how it is called, and since when. "isLeaving": they have ended it, and at some map it may still get in. */
export type Connected = { key: string; name: string; day: string; isLeaving?: true };

/** Another spare key of somebody, before they have typed it: the half with which a hub checks what it signs, and the first day on which it counts, in days since 1970. */
export type Waiting = { signer: string; from: number };
/** And on a list that only that one finds stands which key is the one of now. */
export type Before = { key: string; nth: number; signer: string };

/** "number" goes up with each change. "me" is the name under which they invite others. "browsers" are the ones that they have connected. "over" is the day on which its key was over, because somebody was locked out with their spare key. And everything that a newer version of this app has written into the list: that one needs it again, so whoever changes the list keeps all of it. */
export type List = { number?: number; maps: Kept[]; me: string; over?: string; /** They have written down their spare key, and it lies on no computer of theirs any more. */ isOnPaper?: true; /** They have no computer with the app, and their key lies in a browser. */ isInABrowser?: true; next?: Waiting; before?: Before; browsers: Connected[]; others: unknown[]; more: Record<string, unknown> };
export const EMPTY: List = { maps: [], me: "", browsers: [], others: [], more: {} };

export const textOfMap = (sent: Sent): string => JSON.stringify({ is: "map", ...sent });
/** So it stands on somebody's own list, on their card and in what they leave there: their key lies in a browser. */
const inABrowser = ({ isInABrowser }: { isInABrowser?: true }) => isInABrowser && { key: IN_A_BROWSER };
const isInABrowser = (key: unknown) => key === IN_A_BROWSER && ({ isInABrowser: true } as const);
export const textOfList = ({ number, maps, me, over, isOnPaper, next, before, browsers, others, more, ...its }: List): string =>
  JSON.stringify({ ...more, is: "list", ...(number && { number }), ...(me && { me }), ...(over && { over }), ...(isOnPaper && { spare: ON_PAPER }), ...inABrowser(its), ...(next && { next }), ...(before && { before }), ...(browsers.length && { browsers }), maps: [...others, ...maps] });
const [ON_PAPER, IN_A_BROWSER] = ["on paper", "in a browser"];

/** A map on the page of a connected browser: what it is called, what this browser may do there, and the link with which it opens it. Null: that one opens only on a computer. */
export type ItsMap = { address: string; name: string; may: number; link: string | null };
/** What stands on that page. The computers of its person write it, and "came" the browser itself: the day on which it was here last, in days since 1970. */
export type Its = { name: string; day: string; came: number; maps: ItsMap[]; more: Record<string, unknown> };
export const textOfIts = ({ more, ...its }: Its): string => JSON.stringify({ ...more, is: "browser", ...its });

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MOST_FILES = 500; // with many more, a browser would stand still for whoever opens it
const LONGEST = 40_000; // and with a page that is much longer than this. Our longest one has 12,000 letters
export const TOO_LARGE = `This map is larger than anybody could look at. It can have ${MOST_FILES} pages, and each of them ${LONGEST.toLocaleString("en-US")} letters.`;

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const LONG_LINK = 300;
/** Whether one of them leads somewhere, only the map can tell. */
const linksIn = (x: unknown): Inside => Object.fromEntries((isObject(x) ? Object.entries(x) : []).filter((one): one is [string, string] => typeof one[1] === "string" && one[1].length <= LONG_LINK).slice(0, MOST_FILES));
const areTexts = (x: unknown): x is Texts => isObject(x) && Object.keys(x).length <= MOST_FILES && Object.values(x).every((text) => typeof text === "string" && text.length <= LONGEST);
export const isNumber = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 1;
/** One with something else in the place of its address or its hub leads nowhere, so it is none. */
export const isKept = (x: unknown): x is Kept =>
  isObject(x) && isText(x.address) && isAddress(x.address) && isText(x.name) && isText(x.day) && [x.version, x.as, x.hub].every((its) => its === undefined || isText(its)) && (!x.hub || ((x.hub as string).length <= LONG_LINK && isHub(x.hub as string))) && [x.number, x.lock].every((n) => n === undefined || isNumber(n));

const isSigner = (x: unknown): x is string => isText(x) && /^[A-Za-z0-9+/]{43}=$/.test(x);
const isWaiting = (x: unknown): x is Waiting => isObject(x) && isSigner(x.signer) && isNumber(x.from);
const isBefore = (x: unknown): x is Before => isObject(x) && isOwn(x.key) && isNumber(x.nth) && isSigner(x.signer);
const isConnected = (x: unknown): x is Connected => isObject(x) && isOwn(x.key) && [x.name, x.day].every(isText);

/** Nobody reads more of the name of a map. */
export const LONGEST_NAME = 100;
/** And this is the longest that somebody gives to a person, or to a link. */
export const LONGEST_FOR_ONE = 60;
const A_LITTLE = 1_000;
const MOST_BROWSERS = 20; // a hub takes five of somebody, and some can still be on their way out
const LONGEST_WORDS: Record<string, number> = { name: LONGEST_NAME, as: LONGEST_NAME, day: 10, version: 64 };
export const upTo = (text: string, most: number) => [...text.slice(0, 2 * most)].slice(0, most).join("");
/**
 * Whoever has found a computer of somebody can write on the list what they want, and one long name would take the room of everything else. So each thing there
 * has only as much as an app writes. What a newer version has written beside it stays, when that is little.
 */
function asAnAppWrites<Its extends object>(one: Its, known: readonly string[]): Its {
  const all = Object.entries(one);
  const more = all.filter(([word]) => !known.includes(word));
  const stays = JSON.stringify(more).length > A_LITTLE ? all.filter(([word]) => known.includes(word)) : all;
  return Object.fromEntries(stays.map(([word, its]) => [word, isText(its) && LONGEST_WORDS[word] ? upTo(its, LONGEST_WORDS[word]) : its])) as Its;
}
const ITS_WORDS = { map: ["address", "name", "day", "number", "lock", "version", "as", "hub"], browser: ["key", "name", "day", "isLeaving"] };

export function parsed(text: string): Record<string, unknown> {
  try {
    const said: unknown = JSON.parse(text);
    return isObject(said) ? said : {};
  } catch {
    return {};
  }
}

/** Why nobody could open this when it is sent, or nothing. */
export function tooLong({ map, questions }: Sent): string {
  const [file] = [map, questions].flatMap((of) => Object.keys(of).filter((name) => of[name]!.length > LONGEST));
  return file ? `${file} is too long for a link. A page can have ${LONGEST.toLocaleString("en")} letters, and more than that nobody reads.` : "";
}

export function readMap(text: string): Sent | null {
  const { is, ...its } = parsed(text);
  return is === "map" ? asSent(its) : null;
}

/** Whoever has sent a map has written its number into it, and the hub can't change that one. For a map from before there were numbers, the hub's own is all there is. */
export const withItsNumber = (sent: Sent, number: number | null): Sent => (sent.number === undefined && number !== null ? { ...sent, number } : sent);

/** Only what somebody can look at. It can also come from elsewhere than the hub, such as a file. */
export function asSent({ day, map, questions, toTry, number, inside }: Record<string, unknown>): Sent | null {
  if (typeof day !== "string" || !DAY.test(day) || !areTexts(map) || !areTexts(questions)) return null;
  const links = linksIn(inside);
  return { day, map, questions, ...(toTry === true && { toTry }), ...(isNumber(number) && { number }), ...(Object.keys(links).length && { inside: links }) };
}

export function readList(text: string): List | null {
  const { is, number, maps, me, over, spare, key, next, before, browsers, ...more } = parsed(text);
  if (is !== "list" || !Array.isArray(maps)) return null;
  return {
    ...(isNumber(number) && { number }),
    maps: maps.filter(isKept).map((one) => asAnAppWrites(one, ITS_WORDS.map)),
    me: isText(me) ? upTo(me, LONGEST_NAME) : "",
    ...(typeof over === "string" && DAY.test(over) && { over }),
    ...(spare === ON_PAPER && { isOnPaper: true }),
    ...isInABrowser(key),
    ...(isWaiting(next) && { next }),
    ...(isBefore(before) && { before }),
    browsers: Array.isArray(browsers) ? browsers.filter(isConnected).slice(0, MOST_BROWSERS).map((one) => asAnAppWrites(one, ITS_WORDS.browser)) : [],
    others: maps.filter((one) => !isKept(one)),
    more,
  };
}

const isItsMap = (x: unknown): x is ItsMap => isObject(x) && isText(x.address) && isText(x.name) && Number.isSafeInteger(x.may) && (x.link === null || isText(x.link));
export function readIts(text: string): Its | null {
  const { is, name, day, came, maps, ...more } = parsed(text);
  return is === "browser" && isText(name) && isText(day) && isNumber(came) && Array.isArray(maps) ? { name, day, came, maps: maps.filter(isItsMap), more } : null;
}

/* ---------- who gets in at a map ---------- */

/** What somebody may do at a map. All of it together is one number, the sum. The hub checks it, and docs/links.md says all of them. */
export const MAY = { read: 1, ask: 2, change: 4, link: 8, invite: 16, takeBack: 32, manage: 64, own: 128, clear: 256 } as const;
export const ALL = 511;
/** Only the owner gives these to somebody. */
export const STRONG = MAY.invite | MAY.takeBack | MAY.manage;
export const ASKING = MAY.read | MAY.ask;
const CHANGING = ASKING | MAY.change | MAY.clear;
const LOOKING_AFTER = CHANGING | MAY.link | MAY.invite | MAY.manage;

/**
 * What goes with it: whoever may change the map also takes away the questions that it answers now, and whoever looks after the list has everything that they
 * can take from others.
 */
export const withAllOfIt = (may: number): number => MAY.read | may | (may & (MAY.change | MAY.clear) && CHANGING) | (may & MAY.manage && LOOKING_AFTER);
/** So much of it as somebody can have on a list: half of what goes together is none of it, and whoever can't read can do nothing. */
export function thatHolds(may: number): number {
  if (!(may & MAY.read)) return 0;
  const its = (may & CHANGING) === CHANGING ? may : may & ~(MAY.change | MAY.clear);
  return (its & LOOKING_AFTER) === LOOKING_AFTER ? its : its & ~MAY.manage;
}

/** Each of them as somebody types it, and what it lets them do with the map. */
const RIGHTS: readonly (readonly [right: number, word: string, does: string])[] = [
  [MAY.read, "read", "read it"], [MAY.ask, "ask", "ask and answer"], [MAY.change | MAY.clear, "change", "change it"], [MAY.link, "links", "make links to it"],
  [MAY.invite, "invite", "invite others"], [MAY.takeBack, "take back", "take it back"], [MAY.manage, "people", "change who gets in"],
];
export const RIGHTS_IN_WORDS: readonly string[] = RIGHTS.map(([, word]) => word);
/** What somebody has typed, such as "ask, links", or the first word of it that is none of these. */
export function rightsFrom(typed: string): number | { isNone: string } {
  let may = 0;
  for (const word of typed.split(",").map((w) => w.trim().toLowerCase().replace(/[\s-]+/g, " ")).filter(Boolean)) {
    const its = RIGHTS.find(([, known]) => known === word);
    if (!its) return { isNone: word };
    may |= its[0];
  }
  return may && withAllOfIt(may);
}
const theirs = (may: number) => RIGHTS.filter(([right]) => (may & right) === right);
/** What this lets somebody do, one by one: as somebody would say it, and as somebody types it. */
export const whatTheyCan = (may: number): string[] => theirs(may).map(([, , does]) => does);
export const rightsInWords = (may: number): string[] => theirs(may).map(([, word]) => word);

/** What an invitation says to whoever has got it: what the map is called, and who lets them in. */
export type Letter = { called: string; from: string };
/**
 * What lies in the box of somebody, so much of it as they need. "map" is the key of the map, and "ask" has the ones for what people ask, by the number of the
 * key that they came with: something can still be locked with an older one. "list" opens the whole list, and "owner" says whose line is the one of the owner.
 * "cards" opens the lines that somebody has made who doesn't look after the list. "half" is the one with which an answer to an invitation is locked. "name" is
 * the one under which somebody stands on the list.
 */
export type Box = { map: string; ask: Record<string, string>; list: string | null; owner: string | null; cards: string | null; half: string | null; name: string | null; letter: Letter | null };

type OnEach = { may: number; /** The last day, in days since 1970. */ until: number | null; /** The usual links have none. */ name: string; day: string };
/**
 * What a way in is, as whoever has made it wrote it down. The secret of a window or of a connected browser stands nowhere. With "open" and "knows" somebody
 * locks the box of a person, a window or a browser, and "proof" is the hash of what this one shows, so that the hub can't let in somebody else there. Older
 * cards don't say it. "place" is the line of somebody who is on the list already, when an invitation gives their place a new key. "isInABrowser": this person has only a browser, and their key lies there. The last day of a browser stands on no card: the hub moves it whenever that one comes.
 */
export type Card = OnEach &
  ({ kind: "owner" | "person" | "window" | "browser"; open: string; knows: string; proof?: string; isInABrowser?: true } | { kind: "link"; secret: string } | ({ kind: "invitation"; secret: string; place: string | null } & Letter));

const are = (size: number) => (x: unknown): x is string => typeof x === "string" && inBytes(x, size) !== null;
const [isKey, isOwn] = [are(KEY), are(OWN)];
const isText = (x: unknown): x is string => typeof x === "string";
const aDay = (text: string) => (DAY.test(text) ? text : "");
const LAST = 2_932_896; // 31 December 9999. Nobody can read a later one
/** A last day, in days since 1970, as others have written it. */
export const aLastDay = (until: number | null): number | null => until && Math.min(until, LAST);

export const textOfBox = (its: Box): string => JSON.stringify(its, (_, value: unknown) => value ?? undefined); // what isn't there doesn't stand there
export function readBox(text: string): Box | null {
  const { map, ask, list, owner, cards, half, name, letter } = parsed(text);
  if (!isKey(map)) return null;
  const { called, from } = isObject(letter) ? letter : {};
  return {
    map,
    ask: Object.fromEntries(Object.entries(isObject(ask) ? ask : {}).filter((one): one is [string, string] => isKey(one[1]))),
    list: isKey(list) ? list : null,
    owner: isKey(owner) ? owner : null,
    cards: isKey(cards) ? cards : null,
    half: isOwn(half) ? half : null,
    name: isText(name) ? name : null,
    letter: isText(called) && isText(from) ? { called, from } : null,
  };
}

export const textOfCard = (its: Card): string => {
  const { kind, may, until, name, day } = its;
  const more = "open" in its ? { open: its.open, knows: its.knows, ...(its.proof && { proof: its.proof }), ...inABrowser(its) } : kind === "link" ? { secret: its.secret } : kind === "invitation" ? { secret: its.secret, from: its.from, called: its.called, ...(its.place && { place: its.place }) } : {};
  return JSON.stringify({ kind, may, until: kind === "browser" ? null : until, ...(name && { name }), day, ...more });
};
/**
 * A link and a connected browser never do more than ask, whatever stands on their card, and a window of somebody never more than ask and take questions away.
 * Everybody on a list writes some of its cards, and whoever looks after it writes all of them once more with each new key. So nobody has more on a card than an
 * app writes. Otherwise one long name would make a line that the hub doesn't keep, and with it no list at all.
 */
export function readCard(text: string): Card | null {
  const { kind, may, until, name = "", day, secret, open, knows, proof, key, from, called, place = null } = parsed(text);
  if (!isNumber(may) || !(may & MAY.read) || (until !== null && !isNumber(until)) || !isText(name) || !isText(day)) return null;
  const each = { may, until: aLastDay(until), name: upTo(name, LONGEST_FOR_ONE), day: aDay(day) };
  const comes = isText(proof) && { proof };
  if (kind === "owner" || kind === "person") return isOwn(open) && isOwn(knows) ? { ...each, kind, open, knows, ...comes, ...isInABrowser(key) } : null;
  if (kind === "link") return isKey(secret) && (may & ~ASKING) === 0 ? { ...each, kind, secret } : null;
  if (kind === "window" || kind === "browser") return isOwn(open) && isOwn(knows) && (may & ~(kind === "window" ? ASKING | MAY.clear : ASKING)) === 0 ? { ...each, kind, open, knows, ...comes } : null;
  return kind === "invitation" && isOwn(secret) && isText(from) && isText(called) && (place === null || isKey(place)) ? { ...each, kind, secret, from: upTo(from, LONGEST_FOR_ONE), called: upTo(called, LONGEST_NAME), place } : null;
}

/** What somebody leaves at their line when they say yes, for whoever looks after the list: the hash of what they show there from now on, with what others lock their box, and whether their key lies in a browser. */
export type Answer = { proof: string; open: string; knows: string; day: string; isInABrowser?: true };
export const textOfAnswer = ({ proof, open, knows, day, ...its }: Answer): string => JSON.stringify({ proof, open, knows, day, ...inABrowser(its) });
export function readAnswer(text: string): Answer | null {
  const { proof, open, knows, day, key } = parsed(text);
  return isText(proof) && isOwn(open) && isOwn(knows) && isText(day) ? { proof, open, knows, day: aDay(day), ...isInABrowser(key) } : null;
}
