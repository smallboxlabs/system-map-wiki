// How somebody talks to the hub. It keeps locked packets at addresses, and for each map the list of who gets in. What it says no with is said on.

import { type Guards, type Kind, SHORT } from "./keys.ts";
import { fromBase64, inBase64, LETTERS } from "./letters.ts";
import { LARGER, MOST_BYTES, utf8, versionOf } from "./lock.ts";
import { aLastDay, type Card } from "./packets.ts";

export type Hub = {
  /** "https://systemmapwiki.me" */
  address: string;
  /** Some hubs take maps only from people who have a pass. */
  pass?: string | undefined;
  /** Where somebody asks it, when that is elsewhere. The page with all maps of somebody stands at another address of the same hub, and a page may ask only where it comes from. */
  door?: string | undefined;
  /** At a map that asks for a login, a sign-in counts for one browser. This is what that one shows, with a link and in a window, made by chance for this map alone. */
  browser?: string | undefined;
  /** From then on nobody asks it any more, and what is on its way ends. */
  until?: AbortSignal | undefined;
  /** Somebody is locking out a lost computer. It takes the lists that belong to that also on a day on which it takes nothing else any more. */
  isLockOut?: boolean | undefined;
};

/** A map stands in the hub for two years after somebody has opened it last. The list of what somebody has sent stays longer. What people ask at a map stands at its address, too. */
export type Place = { hub: Hub; kind: Kind | "questions"; address: string };

const LOCKED = "application/octet-stream";
const PATIENCE = 10_000;
const TRIES = 3;
const SILENT = "The hub doesn't answer. Look whether you are online, and try it again in a moment.";
const TOO_MUCH = "That was a lot in a short time. Try it again in a minute."; // what stands in front of the hub can say it too, and then without words
const LONGEST_NO = 300;
/** One sentence for all of it, because the hub doesn't say which of them it is. */
export const NOTHING_HERE = "This link opens nothing any more. Whoever has sent the map has ended this link or taken the map back, or nobody has opened it for two years. Ask them for a new one.";
const SOMETHING_ELSE = (status: number) => `${SILENT} Something else has answered (${status}).`;

/** It can be over in a moment. When the hub is full or closed (507 and 503), it says so, and asking again doesn't help. */
const isAHiccup = (status: number) => status >= 500 && ![503, 507].includes(status);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
/**
 * What stands in front of a hub can say no for some seconds to everybody who comes from one address, such as from an office, and then it says for how long. Not
 * all of them come again in the same moment. Null: nobody has said so, or it is too long to wait for.
 */
const LONGEST_WAIT = 15;
const waitsFor = ({ status, headers }: Response): number | null => {
  const seconds = status === 429 ? numberIn(headers, "retry-after") : null;
  return seconds === null || seconds > LONGEST_WAIT ? null : (seconds + Math.random()) * 1000;
};

const AT_ONCE = 6;
/** Does this for each of them, and never for more than a few at once. */
export async function sideBySide<T>(all: readonly T[], each: (one: T) => Promise<void>): Promise<void> {
  const left = [...all];
  const some = async () => {
    for (let next = left.shift(); next !== undefined; next = left.shift()) await each(next);
  };
  await Promise.all(Array.from({ length: AT_ONCE }, some));
}

type Asks = { proof?: string | undefined; body?: Uint8Array<ArrayBuffer> | string; headers?: Record<string, string> };

/** Everything that is asked here can be asked twice, and the hub is the same afterwards. So a line that breaks is tried again. */
async function ask(method: "GET" | "HEAD" | "PUT" | "DELETE" | "POST", { hub, kind, address }: Place, { proof, body, headers }: Asks = {}, more = ""): Promise<Response> {
  const init: RequestInit = {
    method,
    headers: { ...headers, ...(proof && { Authorization: `Bearer ${proof}` }), ...(proof && hub.pass && { "Hub-Pass": hub.pass }), ...(proof && hub.browser && { "Hub-Browser": hub.browser }), ...(body !== undefined && { "Content-Type": typeof body === "string" ? "application/json" : LOCKED }) },
    ...(body !== undefined && { body }),
    cache: "no-store",
    credentials: "omit",
    redirect: "manual", // a hub answers itself. One of a stranger could send this computer on to something that only this computer can reach
  };
  for (let round = 1; ; round++) {
    let ms = 300 * round;
    try {
      const answer = await fetch(`${hub.door ?? hub.address}/api/${kind}/${address}${more}`, { ...init, signal: hub.until ? AbortSignal.any([hub.until, AbortSignal.timeout(PATIENCE)]) : AbortSignal.timeout(PATIENCE) });
      const waits = isAHiccup(answer.status) ? ms : waitsFor(answer);
      if (waits === null || round === TRIES) return answer;
      ms = waits;
    } catch (cause) {
      if (round === TRIES || hub.until?.aborted) throw new Silent(SILENT, { cause });
    }
    await pause(ms);
  }
}

/** What came with an answer, or null when that is more than it can be. The hub can be one of a stranger, and it stops there. */
async function upTo(most: number, answer: Response): Promise<Uint8Array<ArrayBuffer> | null> {
  const [parts, coming] = [[] as Uint8Array<ArrayBuffer>[], answer.body?.getReader()];
  let size = 0;
  for (let next = await coming?.read(); next && !next.done; next = await coming!.read()) {
    if ((size += next.value.length) > most) {
      await coming!.cancel();
      return null;
    }
    parts.push(next.value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

/** What stood there was taken away by whoever keeps the hub, and nothing can stand there any more. It says why. */
export class TakenAway extends Error {}
/** Nobody has said no: the hub doesn't answer, something else does in its place, or it can't just now. So the same can work in a moment. */
export class Silent extends Error {}

const A_SERVER = /^[\w.-]{1,255}(?::\d{1,5})?$/;
/** The server at which a map asks people to sign in. Whoever gets in hears it, too. */
const loginIn = (headers: Headers): string | null => (A_SERVER.test(headers.get("hub-sign-in") ?? "") ? headers.get("hub-sign-in") : null);
/** And when it is the hub's no, whoever has come has to do that first. */
const signInFirst = ({ status, headers }: Response): string | null => (status === 401 ? loginIn(headers) : null);

/** The map asks for the login of a company, and whoever comes hasn't signed in there, or it was more than twelve hours ago. "signIn" is the server where somebody does that. Only a browser can. */
export class AsksForLogin extends Error {
  readonly signIn: string;
  constructor(signIn: string, address: string) {
    super(`This map asks for the login of a company, and you haven't signed in there for this computer in the last twelve hours. This opens the map in your browser, and there you sign in at ${signIn}: npx system-map-wiki links ${address.slice(0, SHORT)} --open\nAfter that, do this here once more.`);
    this.signIn = signIn;
  }
}

/** Why the hub says no: in its own words, on one line, and behind its name. Something else can answer in its place, such as a page that wants somebody to sign in to a network. */
async function whyNot(answer: Response, { hub, address }: Place): Promise<Error> {
  const signIn = signInFirst(answer);
  if (signIn) return new AsksForLogin(signIn, address);
  const { cannot: why } = await jsonIn(answer, 10_000);
  const { status } = answer;
  if (typeof why !== "string") return new Silent(status === 429 ? TOO_MUCH : SOMETHING_ELSE(status));
  const letters = [...why.replace(/[\s\p{C}]+/gu, " ").trim()];
  return new (status === 410 ? TakenAway : status === 429 || status >= 500 ? Silent : Error)(`${new URL(hub.address).host} says: ${letters.length > LONGEST_NO ? `${letters.slice(0, LONGEST_NO).join("")} …` : letters.join("")}`);
}

/** Nothing, when it is no JSON, or more than it can be. */
async function jsonIn(answer: Response, most: number): Promise<Record<string, unknown>> {
  try {
    const said: unknown = JSON.parse(new TextDecoder().decode((await upTo(most, answer)) ?? new Uint8Array()));
    return typeof said === "object" && said !== null ? (said as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const numberIn = (headers: Headers, name: string): number | null => {
  const its = headers.get(name);
  return its !== null && /^\d{1,9}$/.test(its) ? Number(its) : null;
};
const versionIn = (headers: Headers): string => /^(?:W\/)?"([0-9a-f]{64})"$/.exec(headers.get("etag") ?? "")?.[1] ?? "";

/* ---------- what stands at an address ---------- */

const NAME = `[${LETTERS}]{22}`;
const isName = (x: unknown): x is string => typeof x === "string" && new RegExp(`^${NAME}$`).test(x);

/** What the hub says about a map with every answer. An older hub, and one that has no list for it yet, says only a part of it. */
export type Door = {
  /** Which version stands there, and with which key it is locked. Null: the hub doesn't say. */
  number: number | null;
  lock: number;
  /** What whoever has come may do there. */
  may: number;
  /** The way by which they come in, and their box. Null: there is no list yet, and everybody gets the map who knows its address. */
  way: { name: string; box: Uint8Array<ArrayBuffer> } | null;
  /** The server at which everybody but its owner has to sign in, too. Null: the map asks for no login, or an older hub doesn't say it. */
  login: string | null;
};

function doorOf(headers: Headers): Door {
  const [name, box] = [headers.get("hub-way"), headers.get("hub-box")];
  return { number: numberIn(headers, "hub-number"), lock: numberIn(headers, "hub-lock") ?? 0, may: numberIn(headers, "hub-may") ?? 1, way: isName(name) && box ? { name, box: fromBase64(box) } : null, login: loginIn(headers) };
}

export type There = { locked: Uint8Array<ArrayBuffer>; version: string; door: Door };

/** Null, when nothing stands there for whoever shows this. When there was something, and we have taken it away, it ends with "TakenAway", and that says why. */
export async function whatStandsAt(place: Place, proof?: string): Promise<There | null> {
  const answer = await ask("GET", place, { proof });
  if (answer.status === 404) return null;
  if (!answer.ok || answer.headers.get("content-type") !== LOCKED) throw await whyNot(answer, place);
  const locked = await upTo(MOST_BYTES, answer).catch((cause) => Promise.reject(new Silent(SILENT, { cause })));
  if (!locked) throw new Error(LARGER);
  return { locked, version: await versionOf(locked), door: doorOf(answer.headers) };
}

/** How many questions are open at a map, and how much has come since whoever has sent it has looked. */
export type Asked = { questions: number; fresh: number };
/** What stands there, without getting it. "version" is empty when the hub doesn't say which one it is, "changes" goes up with every change of the map or of its list, and "may" is what they may do there. "isDue": the map needs a new key. "waits" is the guard of another spare key at their place, and the first day on which it counts. "signIn": the map asks for a login, and they haven't signed in there. Then the hub says nothing of it but "waits". */
export type Seen = { signIn: string | null; login: string | null; version: string; number: number | null; lock: number; changes: number | null; may: number | null; isDue: boolean; asked: Asked | null; waits: { guard: string; counts: number } | null };
const waitsIn = (headers: Headers): Seen["waits"] => {
  const [, counts, guard] = /^(\d{1,9}) ([0-9a-f]{64})$/.exec(headers.get("hub-waits") ?? "") ?? [];
  return guard ? { guard, counts: Number(counts) } : null;
};

/** Null, when nothing stands there, or when we have taken it away. Asking for this doesn't count as a visit. */
export async function lookAt(place: Place, proof: string): Promise<Seen | { version: null; isTaken: boolean }> {
  const answer = await ask("HEAD", place, { proof });
  const { headers } = answer;
  const [questions, fresh, signIn] = [numberIn(headers, "hub-questions"), numberIn(headers, "hub-new"), signInFirst(answer)];
  if (answer.ok || signIn) return { signIn, login: loginIn(headers), version: versionIn(headers), number: numberIn(headers, "hub-number"), lock: numberIn(headers, "hub-lock") ?? 0, changes: numberIn(headers, "hub-changes"), may: numberIn(headers, "hub-may"), isDue: headers.get("hub-due") === "1", asked: questions === null ? null : { questions, fresh: fresh ?? 0 }, waits: waitsIn(headers) };
  if (answer.status === 404 || answer.status === 410) return { version: null, isTaken: answer.status === 410 };
  throw await whyNot(await ask("GET", place, { proof }), place); // such an answer has no words in it, so the hub says it once more
}

/**
 * Puts a packet there: the locked list of somebody's own maps, or a map in a hub that knows no lists of who gets in. "instead" is the version that somebody has read,
 * and null when nothing may stand there yet. "keepsOlder": from now on the hub keeps what stood at this list for thirty days, and nobody can take that away.
 * False: another one stands there by now, so nothing was written.
 */
export async function keep(place: Place, proof: string, locked: Uint8Array<ArrayBuffer>, instead?: string | null, { keepsOlder = false } = {}): Promise<boolean> {
  const headers: Record<string, string> = { ...(instead ? { "If-Match": `"${instead}"` } : instead === null && { "If-None-Match": "*" }), ...(keepsOlder && { "Hub-Older": "keep" }), ...(place.hub.isLockOut && { "Hub-For": "lock-out" }) };
  return isWritten(await ask("PUT", place, { proof, body: locked, headers }), place);
}

const [MOST_DAYS, MOST_OF_A_DAY] = [31, 1_000_000];
/** What stood at somebody's own list in the last thirty days, the oldest first. A hub that doesn't keep it knows nothing of this. */
export async function olderAt(place: Place, proof: string): Promise<Uint8Array<ArrayBuffer>[]> {
  const asks = async (more: string): Promise<Record<string, unknown>> => {
    const answer = await ask("GET", place, { proof }, more);
    if (answer.status === 404) return {};
    if (!answer.ok) throw await whyNot(answer, place);
    return jsonIn(answer, MOST_OF_A_DAY);
  };
  const all = new Map<unknown, unknown[]>((listIn((await asks("/older")).days).filter(Number.isSafeInteger)).slice(-MOST_DAYS).map((day) => [day, []]));
  await sideBySide([...all.keys()], async (day) => void all.set(day, listIn((await asks(`/older/${String(day)}`)).older)));
  return [...all.values()].flat().flatMap((locked) => (typeof locked === "string" ? [fromBase64(locked)] : []));
}
const listIn = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

async function isWritten(answer: Response, place: Place): Promise<boolean> {
  if (!answer.ok && answer.status !== 412) throw await whyNot(answer, place);
  return answer.ok;
}

/** The next version of a map, locked with the key of now. False: another one stands there by now than the one that somebody has read. */
export const putNext = async (place: Place, proof: string, { locked, number, instead }: { locked: Uint8Array<ArrayBuffer>; number: number; instead: string }): Promise<boolean> =>
  isWritten(await ask("PUT", place, { proof, body: locked, headers: { "If-Match": `"${instead}"`, "Hub-Number": `${number}` } }), place);

/** It is gone afterwards, also when it was gone before. */
export async function takeAway(place: Place, proof: string): Promise<void> {
  const answer = await ask("DELETE", place, { proof });
  if (!answer.ok && answer.status !== 404 && answer.status !== 410) throw await whyNot(answer, place);
}

/* ---------- who gets in at a map ---------- */

/** What only the spare key of somebody can say: docs/links.md, "The spare key". */
export type Signed = { open: string; salt: string; sign: string };

/**
 * One way in, as the hub keeps it. It can't open the box, the card or the name, and knows only the hash of what somebody shows there. "until" is the last day,
 * in days since 1970, and "place" the line of somebody else, when an invitation gives that one a new key. With a "guard" only the spare key puts another key there.
 */
export type Line = Partial<Guards> & { way: string; kind: Card["kind"]; belongs: string; by: string; proof: string; may: number; until: number | null; box: string; card: string; place?: string; name?: string };
/**
 * What a person has left at their place: with a yes, or with another key. When the invitation has become this line itself, its card stands on the line. Of one
 * that led to a place which was there already the hub keeps the name, who has made it, and the card.
 */
export type Left = { key: string } | { yes: string; to?: { way: string; by: string; card: string } };
/**
 * "questions": so many came by this way, and are still there. "nameLock" is the number of the key that the name is locked with. "since" is what this person has
 * left here since the list was written last, one after the other. "takes": they want to be the owner.
 */
export type Listed = Line & { questions: number; nameLock: number | null; since: Left[]; takes: boolean };
/** The login of a company that a map asks for: where it stands, what our page is called there, and what it has to say about somebody, besides that it knows them. Nothing of it is secret. "code" and "id_token" are the two ways in which a login can answer a page. */
export type Login = { issuer: string; client: string; scope: string; type: "code" | "id_token"; only: Record<string, string> };
/** Null: none. Nothing: this version can't tell, and then it doesn't change it either. */
export function aLogin(x: unknown): Login | null | undefined {
  if (x === null) return null;
  const { issuer, client, scope, type, only } = (x ?? {}) as Record<string, unknown>;
  const claims = typeof only === "object" && only !== null ? Object.values(only) : [null];
  if (![issuer, client, scope, ...claims].every((its) => typeof its === "string") || (type !== "code" && type !== "id_token") || !URL.canParse(issuer as string)) return undefined;
  return { issuer, client, scope, type, only } as Login;
}

/** What somebody gets of the list who doesn't look after it: their own line, and what they have made. With "signIn" they have to sign in there first, and until then it is only what belongs to themselves. */
export type PartOfIt = { version: string; number: number; lock: number; ways: Listed[]; signIn?: string };
/** The whole list. "changes" is 0 for a map that has none yet. "locks" are the numbers of the keys that something is still locked with, and "login" is the one that the map asks for. */
export type OnTheList = Omit<PartOfIt, "signIn"> & { changes: number; isDue: boolean; locks: number[]; login: ReturnType<typeof aLogin> };

const MOST_ON_A_LIST = 2_000_000;

/** Of a map that isn't there any more: was it taken back? Only whoever has sent it hears that, and then it isn't lost. */
export const wasTakenBack = async (place: Place, proof: string): Promise<boolean> => (await ask("GET", place, { proof }, "/ways")).status === 410;

/** Null: this hub has no such map, or it knows no lists. */
export async function whoGetsIn(place: Place, proof: string): Promise<OnTheList | PartOfIt | null> {
  const answer = await ask("GET", place, { proof }, "/ways");
  if (answer.status === 404) return null;
  if (!answer.ok) throw await whyNot(answer, place);
  const changes = /^(?:W\/)?"(\d{1,9})"$/.exec(answer.headers.get("etag") ?? "")?.[1];
  const { version, number, lock, isDue, ways, locks, login, signIn } = await jsonIn(answer, MOST_ON_A_LIST);
  if (typeof version !== "string" || typeof number !== "number" || typeof lock !== "number" || !Array.isArray(ways) || (changes !== undefined) !== Array.isArray(locks)) throw new Silent(SOMETHING_ELSE(answer.status));
  const its = { version, number, lock, ways: (ways as unknown[]).flatMap(aLine) };
  if (changes === undefined) return { ...its, ...(typeof signIn === "string" && A_SERVER.test(signIn) && { signIn }) };
  return { ...its, changes: Number(changes), isDue: isDue === true, login: aLogin(login), locks: (locks as unknown[]).filter((n): n is number => typeof n === "number") };
}

function aLine(x: unknown): Listed[] {
  const { way, kind, belongs, by, proof, may, until, box, card, place, name, guard, nameLock, since, takes, questions } = (x ?? {}) as Record<string, unknown>;
  const isOne = [way, belongs, by].every(isName) && [kind, proof, box, card].every((its) => typeof its === "string") && typeof may === "number" && (until === null || typeof until === "number");
  if (!isOne) return [];
  return [{
    ...({ way, kind, belongs, by, proof, may, until: aLastDay(until), box, card } as Line),
    ...(isName(place) && { place }),
    ...(typeof name === "string" && { name }),
    ...(typeof guard === "string" && { guard }),
    nameLock: typeof nameLock === "number" ? nameLock : null,
    since: Array.isArray(since) ? since.map(aLeft) : [],
    takes: takes === 1,
    questions: typeof questions === "number" ? questions : 0,
  }];
}

/** What is none of them stays as one that nobody can open. When it went, whoever looks after the list would read the others as if nothing had been there. */
function aLeft(x: unknown): Left {
  const { key, yes, way, by, card } = (x ?? {}) as Record<string, unknown>;
  if (typeof key === "string") return { key };
  return { yes: typeof yes === "string" ? yes : "", ...(isName(way) && isName(by) && typeof card === "string" && { to: { way, by, card } }) };
}

/** A map with everybody who gets in, and the key that it is locked with from now on. Without a "login" the one stays that the map asks for, and null takes it away. */
export type Whole = { number: number; lock: number; locked: Uint8Array<ArrayBuffer>; ways: Line[]; login?: Login | null | undefined };
/** "instead" is the state that somebody has read, and null when nothing may stand there yet. "signed" is there when the map gets another owner. "no lists": this is an older hub. */
export async function putWhole(place: Place, proof: string, { locked, ...its }: Whole & { signed?: Signed | undefined }, instead: number | null): Promise<"written" | "newer" | "no lists"> {
  const answer = await ask("PUT", place, { proof, body: JSON.stringify({ ...its, locked: inBase64(locked) }), headers: instead === null ? { "If-None-Match": "*" } : { "If-Match": `"${instead}"` } }, "/ways");
  if (answer.status === 404) return "no lists";
  return (await isWritten(answer, place)) ? "written" : "newer";
}

/** One more way in, made for the key with this number. False: the map has another key by now. */
export const putWay = async (place: Place, proof: string, line: Line, lock: number): Promise<boolean> => isWritten(await ask("PUT", place, { proof, body: JSON.stringify({ ...line, lock }) }, `/ways/${line.way}`), place);

/** Nobody comes in this way from now on, also when nobody did before. What was asked by it goes only when somebody wants that. */
export async function endWay(place: Place, proof: string, way: string, withQuestions: boolean): Promise<void> {
  const answer = await ask("DELETE", place, { proof, ...(withQuestions && { headers: { "Hub-With-Questions": "yes" } }) }, `/ways/${way}`);
  if (!answer.ok && answer.status !== 404) throw await whyNot(answer, place);
}

/* ---------- saying yes ---------- */

/** What an invitation offers: its line, and what somebody would be able to do with it right now. "signIn": the map asks for a login, and this is where. Null: it opens nothing any more. When somebody has said yes to it already, it says so. */
export async function whatIsOffered(place: Place, proof: string): Promise<{ lock: number; gets: number; line: Listed; signIn: string | null } | null> {
  const answer = await ask("GET", place, { proof }, "/ways");
  if (answer.status === 404) return null;
  if (!answer.ok) throw await whyNot(answer, place);
  const { lock, gets, ways, signIn } = await jsonIn(answer, MOST_ON_A_LIST);
  const [line] = Array.isArray(ways) ? (ways as unknown[]).flatMap(aLine) : [];
  if (typeof lock !== "number" || typeof gets !== "number" || !line) throw new Silent(SOMETHING_ELSE(answer.status));
  return { lock, gets, line, signIn: typeof signIn === "string" && A_SERVER.test(signIn) ? signIn : null };
}

/** Says yes to an invitation, with the proof of that one. "yes" has what somebody shows from now on, and in "may" the most that they want to do there. It gives their line, and what they may do. Null: the map has another key by now. */
export async function sayYes(place: Place, proof: string, yes: Partial<Guards> & { shows: string; box: string; answer: string; lock: number; may: number }): Promise<{ way: string; may: number } | null> {
  const answer = await ask("POST", place, { proof, body: JSON.stringify(yes) }, "/yes");
  if (!(await isWritten(answer, place))) return null;
  const { way, may } = await jsonIn(answer, 10_000);
  if (!isName(way) || typeof may !== "number") throw new Silent(SOMETHING_ELSE(answer.status));
  return { way, may };
}

/** From now on somebody comes to their own place with another key. "gone": nobody comes in with this proof any more. "newer": the map has another key by now. */
export async function putKey(place: Place, proof: string, next: { proof: string; box: string; answer: string; lock: number; guard?: string | undefined; signed?: Signed | undefined }): Promise<"written" | "newer" | "gone"> {
  const answer = await ask("POST", place, { proof, body: JSON.stringify(next) }, "/keys");
  if (answer.status === 404) return "gone";
  return (await isWritten(answer, place)) ? "written" : "newer";
}

/** Another guard waits at somebody's own place from now on, and with null none does. It gives the first day on which one counts there beside the first, or null. */
export async function putGuard(place: Place, proof: string, guard: string | null): Promise<number | null> {
  const answer = await ask("POST", place, { proof, body: JSON.stringify({ guard }) }, "/guard");
  if (!answer.ok) throw await whyNot(answer, place);
  const { counts } = await jsonIn(answer, 10_000);
  return typeof counts === "number" ? counts : null;
}

/** Whoever the owner wants to give the map to says that they take it. */
export async function sayThatTheyTakeIt(place: Place, proof: string): Promise<void> {
  const answer = await ask("POST", place, { proof }, "/yes");
  if (!answer.ok) throw await whyNot(answer, place);
}

/* ---------- the login of a company ---------- */

/** What somebody needs who goes to sign in. "nonce" is good for an hour or two, and only for whoever shows this proof. */
export type WhereToSignIn = { signIn: string; issuer: string; authorize: string; token: string; client: string; scope: string; type: Login["type"]; mode: "fragment" | "query"; another: "select_account" | "login"; nonce: string };
const WORDS = ["signIn", "issuer", "authorize", "token", "client", "scope", "nonce"];

/** Null: nobody comes in with this any more, or the map asks for no login by now. */
export async function whereToSignIn(place: Place, proof: string): Promise<WhereToSignIn | null> {
  const answer = await ask("GET", place, { proof }, "/login");
  if (answer.status === 404) return null;
  if (!answer.ok) throw await whyNot(answer, place);
  const its = await jsonIn(answer, 10_000);
  if (!WORDS.every((word) => typeof its[word] === "string") || ![its["authorize"], its["token"]].every((one) => URL.canParse(one as string) && /^https?:$/.test(new URL(one as string).protocol))) throw new Silent(SOMETHING_ELSE(answer.status));
  return {
    ...(its as Omit<WhereToSignIn, "type" | "mode" | "another">), type: its["type"] === "id_token" ? "id_token" : "code", mode: its["mode"] === "query" ? "query" : "fragment",
    another: its["another"] === "login" ? "login" : "select_account",
  };
}

/**
 * Gives the hub what the login has said about somebody. It checks that, and throws it away. For somebody on the list it gives back a few letters. With them this
 * sign-in can count on their computers, too. Null: it does already, or they have come with a link.
 */
export async function giveToken(place: Place, proof: string, token: string): Promise<string | null> {
  const answer = await ask("POST", place, { proof, body: JSON.stringify({ token }) }, "/login");
  if (!answer.ok) throw await whyNot(answer, place);
  const { forAll } = await jsonIn(answer, 10_000);
  return typeof forAll === "string" && /^[0-9a-f]{32}$/.test(forAll) ? forAll : null;
}
/** And a computer that has the key of their place brings them back. From then on each sign-in of theirs counts wherever they are. */
export async function letComputersIn(place: Place, proof: string, forAll: string): Promise<void> {
  const answer = await ask("POST", place, { proof, body: JSON.stringify({ forAll }) }, "/login");
  if (!answer.ok) throw await whyNot(answer, place);
}

/* ---------- what people ask at a map ---------- */

/** One piece of what was said there, as it is locked, and with which key. An answer stands at "<question>/<answer>". "way" says by which way it came, when that is the one of a person on the list. */
export type Said = { nth: number; at: string; lock: number; locked: Uint8Array<ArrayBuffer>; way?: string };
/**
 * All of it, in the order in which it came, and what the map is like by now. "names" are the locked names of people who have said something, and "owner" is the
 * way of whoever the map belongs to. "seen" is there only for whoever has a way of their own: up to this number they have seen it. Whoever says the "tag" at
 * the next look hears only whether something is new. An older hub gives none.
 */
export type AllSaid = { said: Said[]; names: { way: string; lock: number; name: string }[]; owner: string | null; number: number; lock: number; way: string; box: Uint8Array<ArrayBuffer>; seen?: number; tag: string | null };

const AT = new RegExp(`^${NAME}(?:/${NAME})?$`);
const MOST_SAID = 1_000_000;

/** Null: nobody comes in with this any more. With the "tag" of the last look, the hub can also say that nothing is new since. */
export async function whatWasSaid(place: Place, proof: string, tag?: string | null): Promise<AllSaid | "nothing new" | null> {
  const answer = await ask("GET", place, { proof, ...(tag && { headers: { "If-None-Match": tag } }) });
  if (answer.status === 404) return null;
  if (answer.status === 304 && tag) return "nothing new";
  if (!answer.ok) throw await whyNot(answer, place);
  const { said, names, owner, number, lock, way, box, seen } = await jsonIn(answer, MOST_SAID);
  if (!Array.isArray(said) || typeof number !== "number" || typeof lock !== "number" || !isName(way) || typeof box !== "string") throw new Silent(SOMETHING_ELSE(answer.status));
  return { said: (said as unknown[]).flatMap(aPiece), names: Array.isArray(names) ? (names as unknown[]).flatMap(aName) : [], owner: isName(owner) ? owner : null, number, lock, way, box: fromBase64(box), ...(typeof seen === "number" && { seen }), tag: answer.headers.get("etag") };
}
function aName(x: unknown): AllSaid["names"] {
  const { way, lock, name } = (x ?? {}) as Record<string, unknown>;
  return isName(way) && typeof lock === "number" && typeof name === "string" ? [{ way, lock, name }] : [];
}

/** The hub says the same when a question is gone and when nobody comes in with this any more. So whoever hears it looks which of them it is. */
async function areStillIn(place: Place, proof: string): Promise<void> {
  if (!(await whatWasSaid(place, proof))) throw new Error(NOTHING_HERE);
}

/** The hub can be one of a stranger, so nothing is taken for granted. What has no name of a piece is none. */
function aPiece(x: unknown): Said[] {
  const { nth, at, lock, locked, way } = (x ?? {}) as Record<string, unknown>;
  return typeof nth === "number" && typeof at === "string" && AT.test(at) && typeof lock === "number" && typeof locked === "string" ? [{ nth, at, lock, locked: fromBase64(locked), ...(isName(way) && { way }) }] : [];
}

/** Puts one piece there, under a name that nothing else has, and gives its number. With "ticket" somebody can take this question back later. The hub gets only a hash of it. Null: the map has another key by now. */
export async function say(place: Place, proof: string, { at, lock, locked, ticket }: { at: string; lock: number; locked: Uint8Array<ArrayBuffer>; ticket?: string | undefined }): Promise<number | null> {
  const answer = await ask("PUT", place, { proof, body: locked, headers: { "Hub-Lock": `${lock}`, ...(ticket && { "Hub-Takes-Back": await versionOf(utf8(ticket)) }) } }, `/${at}`);
  if (answer.status === 404) await areStillIn(place, proof);
  if (!(await isWritten(answer, place))) return null;
  const { nth } = await jsonIn(answer, 10_000);
  return typeof nth === "number" ? nth : Infinity; // it is the last one, whatever its number is
}

/** Deletes a question with its answers, as long as it has so many. Says whether it is gone: not when somebody has answered since. Whoever hasn't sent the map needs the ticket for it. */
export async function removeSaid(place: Place, proof: string, question: string, answers: number, ticket?: string): Promise<boolean> {
  const answer = await ask("DELETE", place, { proof, headers: { "If-Match": `"${answers}"`, ...(ticket && { "Hub-Ticket": ticket }) } }, `/${question}`);
  if (answer.status === 412) return false;
  if (answer.status === 404) await areStillIn(place, proof);
  if (!answer.ok && answer.status !== 404) throw await whyNot(answer, place);
  return true;
}

/** Whoever has a way of their own has seen everything up to this number. When the hub doesn't hear it, that is no trouble. */
export async function saySeen(place: Place, proof: string, nth: number): Promise<void> {
  await ask("POST", place, { proof }, `/seen/${nth}`).catch(() => {});
}

/** Somebody has the map on their screen. When the hub doesn't hear it, that is no trouble for them. */
export async function sayOpened(place: Place, proof: string): Promise<void> {
  await ask("POST", place, { proof }, "/opened").catch(() => {});
}
