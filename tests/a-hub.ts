// A hub that isn't on the internet, for the tests of whoever talks to one. It keeps to what the map promises under "Keep this, locked" and "What stands
// at this address?", and says what it was sent. The real one has a repository of its own, and is tried there with this app.

import { createHash, createPublicKey, verify } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import type { Login } from "../src/links/index.ts";
import { type ALogin, CLIENT } from "./a-company-login.ts";
import { ALL, EVERYBODY, holds, isAList, type Line, MAY, NAME, type OnTheList, type Who, whoShows, whyNotAdded } from "./who-gets-in.ts";

const MOST = 128 * 1024;
const KINDS: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".txt": "text/plain" };
/** The page may ask its own hub, and nobody else. Only the one to which a login leads people back asks that login, and no map opens there. */
const policy = (asks: string) => `default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src ${asks}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;

export type { Line } from "./who-gets-in.ts";
/** One question, or one answer: by which way it came, and with which key it is locked. "ticket" is the hash of the one with which whoever has asked it takes it back. */
type Said = { nth: number; at: string; way: string; lock: number; locked: Buffer; ticket?: string };
/** What stands at an address. "why" stands there when somebody has reported it, and it was taken away. A map without any "changes" was sent before there were lists. */
export type There = {
  locked: Buffer; opened: number; why?: string; number: number; lock: number; changes: number; isDue: boolean; last: number;
  /** Somebody's own list that has said that the ones before are kept. */
  keeps?: boolean;
  ways: OnTheList[]; said: Said[];
  /** The names of people on the list. One stays as long as something stands there that they have said. */
  names: { way: string; lock: number; name: string }[];
  /** The login that it asks for, and who has signed in there: at which place, in which browser, and for how many hours that still counts. Without a browser it counts for the whole place. */
  login?: Login | null; signedIn?: SignedIn[];
};
type SignedIn = { way: string; browser: string; who: string; hours: number };
/** Something that goes wrong on the way: before the hub has heard anything, or after it has done it and before anybody hears that. */
export type Breaks = "before" | "after";

export type Hub = {
  address: string;
  /** Everything that stands there now: "maps/7Fq..." */
  there: Map<string, There>;
  /** The maps that were taken back, and what their last owner has shown. Nothing can stand at their addresses any more. */
  gone: Map<string, string>;
  /** What stood on somebody's own list before, by its address, and on which day something else has taken its place. */
  older: Map<string, { day: number; locked: Buffer }[]>;
  /** Every request, in the order in which it came. */
  heard: { method: string; path: string; /** As it came, with everything behind the path. */ url: string; headers: IncomingMessage["headers"]; body: Buffer; /** The number that it has answered with. */ said?: number }[];
  /** The next requests that "which" is true for break off like this. What comes back ends it before that. */
  break(how: Breaks, times: number, which?: (method: string, path: string) => boolean): () => void;
  /** Called before a request is done, so a test can do something in between. */
  before: ((method: string, path: string) => Promise<void> | void) | null;
  /** What it says to everybody, whatever they ask, as when something else answers in its place. Or only to those requests that "to" is true for. */
  answers: { status: number; body: string; type: string; /** What it says besides, such as after how many seconds somebody may come again. */ more?: Record<string, string>; to?: (method: string, path: string) => boolean } | null;
  /** What it says in place of the truth. It gets what would go out, and says what goes out. */
  lies: ((method: string, path: string, says: Says) => Says) | null;
  /** So much has come today that it takes only what belongs to a lock-out. */
  isFull: boolean;
  /** The logins of companies that it can reach, by their address. */
  logins: Map<string, ALogin>;
  /** So many hours later. */
  later(hours: number): void;
  /** What it keeps of older lists is so many days older from now on. After thirty it has forgotten them. */
  listsAreOlder(days: number): void;
  /** Remembers how everything stands. What comes back sets the hub to that day again, as when somebody has brought back an older copy of it. */
  asItIs(): () => void;
  close(): Promise<void>;
};

const LETTERS = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export const sha256 = (what: string | Buffer) => createHash("sha256").update(what).digest("hex");
export const etagOf = (locked: Buffer) => `"${sha256(locked)}"`;
const today = () => Math.floor(Date.now() / 86_400_000);
/** Something that stands there as it did before there were lists of who gets in. */
export const asBefore = (locked: Buffer): There => ({ locked, opened: 0, number: 1, lock: 0, changes: 0, isDue: false, last: 0, ways: [], said: [], names: [] });

/** What a hub had on some day, as it is kept in tests/sent. Without "whoGetsIn" it is from before there were lists. */
type WhoGetsIn = Omit<There, "locked" | "opened" | "said"> & { said: (Omit<There["said"][number], "locked"> & { locked: string })[] };
export type KeptThere = { address: string; standsAt: Record<string, string>; whoGetsIn?: WhoGetsIn; /** More maps that stood there, by their address. */ others?: Record<string, WhoGetsIn> };
/** Puts it into this hub. */
export function standsAgain(hub: Hub, { address, standsAt, whoGetsIn, others }: KeptThere): void {
  for (const [at, locked] of Object.entries(standsAt)) hub.there.set(at, asBefore(Buffer.from(locked, "base64")));
  for (const [at, its] of Object.entries({ ...others, ...(whoGetsIn && { [address]: whoGetsIn }) }))
    Object.assign(hub.there.get(`maps/${at}`)!, structuredClone(its), {
      ways: its.ways.map((line) => ({ ...line, since: line.since ?? [] })), // on the first days nobody had left anything there
      said: its.said.map((s) => ({ ...s, locked: Buffer.from(s.locked, "base64") })),
    });
}

/** From now on this hub answers in the place of another one, so that something can be made or opened under that name. What comes back ends it. */
export function answersFor(hub: Hub, address: string): () => void {
  const before = globalThis.fetch;
  globalThis.fetch = (where, init) => before(String(where).replace(address, hub.address), init);
  return () => void (globalThis.fetch = before);
}

/** An address says itself whose it is: docs/links.md, "The keys". It is worked out here once more, so a mistake in the app doesn't fit itself. */
export function fits(address: string, proof: string): boolean {
  let left = BigInt(`0x${sha256(address.slice(0, 7) + proof)}`);
  for (const letter of [...address.slice(7)].reverse()) {
    if (letter !== LETTERS[Number(left % 58n)]) return false;
    left /= 58n;
  }
  return address.length === 22;
}

/** What only a spare key can do: docs/links.md, "The spare key". "open" is the half that is known, and the guard was made from it. */
type Signed = { open: string; salt: string; sign: string };
/** Why not, or null. Another spare key that waits at this place is as good as the first one from its day on. */
function notSigned({ guard, waits, counts }: Pick<Line, "guard" | "waits" | "counts">, signed: Signed | null | undefined, what: string, its: (string | number)[]): Says | null {
  if (!guard || isSigned(guard, signed, what, its)) return null;
  if (!waits || !isSigned(waits, signed, what, its)) return no(403, "Only the spare key of whoever has this place can do that.");
  return counts! > today() ? no(403, `This spare key counts here from ${new Date(counts! * 86_400_000).toISOString().slice(0, 10)} on. Until then only the one from before can do that.`) : null;
}
function isSigned(guard: string, signed: Signed | null | undefined, what: string, its: (string | number)[]): boolean {
  if (!signed || sha256(signed.open + signed.salt) !== guard) return false;
  const key = createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(signed.open, "base64")]), format: "der", type: "spki" });
  return verify(null, Buffer.from([`system-map-wiki: ${what}`, ...its].join("\n")), key, Buffer.from(signed.sign, "base64"));
}

/** A lie: no map ever needs a new key. */
export const nothingIsDue: NonNullable<Hub["lies"]> = (_, path, [status, what, headers = {}]) => [status, path.endsWith("/ways") && "isDue" in what ? { ...what, isDue: false } : what, { ...headers, ...("Hub-Due" in headers && { "Hub-Due": "0" }) }];

type Headers = IncomingMessage["headers"];
export type Says = [status: number, what: object | Buffer, headers?: Record<string, string>];
const no = (status: number, cannot: string): Says => [status, { cannot }];
const yes = (what: object = {}, headers: Record<string, string> = {}): Says => [200, what, headers];
const NOTHING = no(404, "Nothing stands here.");
const NO_PROOF = no(401, "Whoever changes something here has to show that it is theirs.");
const NOT_THEIRS = no(403, "This belongs to somebody else, so only they can change it.");
const NO_PASS = no(401, "This hub takes maps only from people who have its pass.");
const TOO_LARGE = no(413, "This is too large. The hub takes up to 128 kB.");
const FULL = no(503, "So much was sent to the hub today that it takes nothing more before tomorrow. Every link still opens, and a lost computer can still be locked out.");
const NEWER = no(412, "Something newer stands here.");
const TAKEN_BACK = no(410, "The map that stood here was taken back, so nothing can stand here any more.");
const OTHER_KEY = no(412, "The map has another key by now. Read it again.");
const NO_LIST = no(400, "This is no list that the hub could keep.");
const GONE = no(404, "This question isn't there any more.");
const NOBODY_HERE = no(405, "Nobody can do that here.");
const NO_WAY_IN = no(400, "This is no way in that the hub could keep.");
const SAME_NAME = no(409, "Something else has this name already.");
const USED = no(410, "Somebody has said yes to this invitation already, so it opens nothing any more.");
const IS_THEIRS = no(409, "This map belongs to you already.");
const cannot = ({ kind }: Pick<Who, "kind">, what: string) =>
  no(403, kind === "invitation" ? "This is an invitation. It opens the map as soon as somebody has said yes to it." : kind === "person" ? `You can't ${what}. Whoever looks after the list of this map can allow it.` : `With this link nobody can ${what}.`);
const signInAt = ({ issuer }: Login) => new URL(issuer).host;
const PLACE = new RegExp(`^/api/(maps|lists|questions)/(${NAME})((?:/[^/]+)*)$`);
const proofIn = (headers: Headers) => new RegExp(`^Bearer ([${LETTERS}]{44})$`).exec(headers.authorization ?? "")?.[1];

/** "page" is the folder of the built page, for a hub that somebody opens in a browser. One that is "older" keeps maps, and doesn't know that there can be a list of who gets in. */
export async function aHub({ pass = "", page = "", older = false } = {}): Promise<Hub> {
  const breaks: { how: Breaks; left: number; which: (method: string, path: string) => boolean }[] = [];
  const server = createServer((request, answer) => {
    const parts: Buffer[] = [];
    request.on("data", (d: Buffer) => parts.push(d));
    request.on("end", () => void done(Buffer.concat(parts)).catch(() => request.socket.destroy()));
    const done = async (body: Buffer) => {
      const [method, at] = [request.method!, new URL(request.url!, "http://hub").pathname];
      const heard: Hub["heard"][number] = { method, path: at, url: request.url!, headers: request.headers, body };
      hub.heard.push(heard);
      const broken = breaks.find((b) => b.left > 0 && b.which(method, at));
      if (broken) broken.left--;
      if (broken?.how === "before") return void request.socket.destroy();
      if (hub.answers && (hub.answers.to?.(method, at) ?? true)) return void answer.writeHead(hub.answers.status, { "Content-Type": hub.answers.type, ...hub.answers.more }).end(hub.answers.body);
      if (page && !at.startsWith("/api/")) return void give(at, answer);
      await hub.before?.(method, at);
      const truth = act(method, at, request.headers, body);
      const [status, says, more] = hub.lies?.(method, at, truth) ?? truth;
      heard.said = status;
      if (broken) return void request.socket.destroy();
      if (status === 304) return void answer.writeHead(status, more).end();
      const isBytes = Buffer.isBuffer(says);
      answer.writeHead(status, { "Content-Type": isBytes ? "application/octet-stream" : "application/json", ...more });
      answer.end(method === "HEAD" ? undefined : isBytes ? says : JSON.stringify(says));
    };
  });

  /** A file of the page, and for every other address the page itself, which reads the rest of its address in the browser. The one with all maps of somebody stands at /my. */
  function give(at: string, answer: ServerResponse) {
    const isBack = at.startsWith("/back/");
    const file = path.join(page, at === "/my" ? "my.html" : isBack ? "login.html" : at);
    const its = existsSync(file) && statSync(file).isFile() ? file : path.join(page, "index.html");
    answer.writeHead(200, { "Content-Type": KINDS[path.extname(its)] ?? "text/plain", "Content-Security-Policy": policy(isBack ? "https:" : "'self'"), "Referrer-Policy": "no-referrer", "Cross-Origin-Opener-Policy": "same-origin" }).end(readFileSync(its));
  }

  /** Nobody comes in any more by a way whose last day is over. */
  const thatHold = ({ ways }: There) => ways.filter((w) => holds(w, today()));
  /** Who comes to a map, and what they may do there. Whoever isn't let in hears the same as where nothing stands. */
  const whoComes = (is: There, proof: string | undefined) => (is.changes ? whoShows(is.ways, sha256(proof ?? ""), today()) : EVERYBODY);

  /** A sign-in counts for the browser that shows this. Whoever comes with a key shows nothing. */
  const browserOf = (who: Who, headers: Headers) => (who.kind === "link" || who.kind === "window" ? String(headers["hub-browser"] ?? "") : "");
  /** What the page hears after a sign-in at a place on the list, and the computer with the key of that place brings back. */
  const forAll = (at: string, { way, browser, who }: SignedIn) => sha256(JSON.stringify(["for all", at, way, browser, who])).slice(0, 32);
  /** At a map that asks for a login everybody but the owner also signs in there. An invitation opens nothing anyway. */
  function notSignedIn(is: There, who: Who, headers: Headers): Says | null {
    if (!is.login || who.kind === "invitation" || is.ways.find((w) => w.way === who.belongs)?.kind === "owner") return null;
    const browser = browserOf(who, headers);
    if (is.signedIn?.some((s) => s.way === who.belongs && ["", browser].includes(s.browser) && s.hours > 0)) return null;
    const signIn = signInAt(is.login);
    return [401, { cannot: `This map asks for the login of a company. Open it in a browser, and sign in at ${signIn}.`, signIn }, { "Hub-Sign-In": signIn, ...(who.its?.waits && { "Hub-Waits": `${who.its.counts} ${who.its.waits}` }) }];
  }

  /** Somebody wants to sign in, or brings what the login has said about them. */
  function atTheLogin(method: string, { is, who, headers, body, at }: Comes): Says {
    if (!is || !who) return NOTHING;
    if (who.kind === "invitation") return cannot(who, "");
    if (!is.login) return no(404, "This map asks for no login.");
    if (is.ways.find((w) => w.way === who.belongs)?.kind === "owner") return no(409, "Whoever owns a map doesn't have to sign in there.");
    const isSomebodyElses = () => no(403, "Somebody else has signed in for this place on the list before, so it belongs to them. When that was you with another account, ask whoever looks after the list for a new invitation to your place.");
    const place = is.signedIn?.find((s) => s.way === who.belongs && !s.browser);
    if (method === "POST" && who.kind === "person") {
      const shown = (JSON.parse(body.toString()) as { forAll?: unknown }).forAll;
      if (typeof shown !== "string" || !/^[0-9a-f]{32}$/.test(shown)) return no(400, "This is nothing that the hub has said after a sign-in.");
      const one = is.signedIn?.find((s) => s.way === who.way && s.browser && s.hours > 0 && forAll(at, s) === shown);
      if (!one) return no(403, "That sign-in isn't one at your place, or it is over by now. Open the map from your computer once more, and sign in there.");
      if (place && place.who !== one.who) return isSomebodyElses();
      is.signedIn = [...is.signedIn!.filter((s) => s !== place), { ...one, browser: "", hours: Math.max(one.hours, place?.hours ?? 0) }];
      return yes({ until: new Date(Date.now() + one.hours * 3_600_000).toISOString() });
    }
    const [browser, login, its] = [browserOf(who, headers), hub.logins.get(is.login.issuer), is.login];
    if (!browser) return no(400, "A sign-in counts for one browser. So it has to show something there that it has made for this map.");
    if (!login || login.isSilent) return no(502, `${signInAt(its)} doesn't say right now how somebody signs in there.`);
    const nonce = sha256(JSON.stringify([at, who.belongs, browser, its]));
    if (method === "GET") return yes({ signIn: signInAt(its), issuer: its.issuer, ...login.where, client: its.client, scope: its.scope, type: its.type, mode: its.type === "id_token" ? "fragment" : login.mode, another: login.another, nonce });
    const said = login.said.get((JSON.parse(body.toString()) as { token: string }).token);
    if (said?.iss !== its.issuer || said.aud !== CLIENT || its.client !== CLIENT || said.nonce !== nonce) return no(403, "This isn't what the login of this map has said. Sign in once more.");
    const not = Object.entries(its.only).find(([claim, value]) => String(said[claim]) !== value);
    if (not) return no(403, `This map is only for people of whom the login says ${not.join(" = ")}, and it doesn't say that of you.`);
    if (place && place.who !== said.sub) return isSomebodyElses();
    const now: SignedIn = { way: who.belongs, browser, who: String(said.sub), hours: 12 };
    is.signedIn = [...(is.signedIn ?? []).filter((s) => s.way !== now.way || s.browser !== browser), now];
    if (place) place.hours = 12;
    return yes({ until: new Date(Date.now() + 12 * 3_600_000).toISOString(), ...(!place && who.kind === "window" && { forAll: forAll(at, now) }) });
  }

  function act(method: string, where: string, headers: Headers, body: Buffer): Says {
    const [, kind, address, more = ""] = PLACE.exec(where) ?? [];
    if (!kind || !address || (older && (kind === "questions" || !["", "/opened"].includes(more)))) return no(404, "There is no map here. The address of one has 22 letters, and behind it stands a # with 22 more.");
    const [at, proof, isTheirs] = [`${kind === "lists" ? "lists" : "maps"}/${address}`, proofIn(headers), fits(address, proofIn(headers) ?? "")];
    const is = hub.there.get(at);
    if (hub.isFull && (method === "PUT" || more === "/yes") && !(kind === "lists" && headers["hub-for"] === "lock-out")) return FULL;
    if (kind === "lists" && more) return olderAt(method, at, more, { proof, isTheirs });
    if (kind === "lists" || (older && !more)) return atAPacket(method, at, { proof, isTheirs, headers, body });
    if (is?.why) return no(410, is.why);
    const who = is ? whoComes(is, proof) : null;
    const its = { is, who, proof, isTheirs, headers, body, at };
    if (more === "/yes") return saysYes(method, its);
    if (more === "/keys") return changesKey(method, its);
    if (more === "/guard") return asksForAnother(method, its);
    if (!who && is?.ways.some((w) => w.was === sha256(proof ?? ""))) return USED;
    if (more === "/login") return atTheLogin(method, its);
    const not = is && who && notSignedIn(is, who, headers);
    if (not && !more.startsWith("/ways")) return method === "HEAD" ? [not[0], {}, not[2]!] : not;
    if (who?.kind === "invitation" && more !== "/ways") return cannot(who, "");
    if (kind === "questions") return askAt(method, more, its);
    if (more === "/opened") return is && who ? (is.opened++, yes()) : NOTHING;
    if (more === "/ways") return atTheList(method, its);
    if (more.startsWith("/ways/")) return atOneWay(method, more.slice(6), its);
    return more ? no(404, "There is nothing here.") : atAMap(method, its);
  }

  /** What stood on somebody's own list in the last thirty days. Nobody can take it away. */
  function olderAt(method: string, at: string, more: string, { proof, isTheirs }: { proof: string | undefined; isTheirs: boolean }): Says {
    const [, day] = /^\/older(?:\/(\d+))?$/.exec(more) ?? [null, null];
    if (day === null || older) return no(404, "Nobody opens a list.");
    if (method !== "GET") return NOBODY_HERE;
    if (!proof) return NO_PROOF;
    if (!isTheirs) return NOT_THEIRS;
    const all = (hub.older.get(at) ?? []).filter((one) => one.day >= today() - 30);
    return yes(day === undefined ? { days: [...new Set(all.map((one) => one.day))] } : { older: all.filter((one) => one.day === Number(day)).map(({ locked }) => locked.toString("base64")) });
  }
  /** It keeps what stands at such a list before something else takes its place, when somebody has said so once. */
  const keepIt = (at: string, is: There | undefined, keeps: boolean | undefined) => void (is && keeps && hub.older.set(at, [...(hub.older.get(at) ?? []), { day: today(), locked: is.locked }]));

  /** The locked list of somebody's own maps, and a map in a hub that knows no lists. */
  function atAPacket(method: string, at: string, { proof, isTheirs, headers, body }: { proof: string | undefined; isTheirs: boolean; headers: Headers; body: Buffer }): Says {
    const is = hub.there.get(at);
    if (is?.why) return no(410, is.why);
    if (method === "GET" || method === "HEAD") return is ? [200, is.locked, { ETag: etagOf(is.locked) }] : NOTHING;
    if (!proof) return NO_PROOF;
    if (!isTheirs) return NOT_THEIRS;
    if (method === "DELETE") return keepIt(at, is, is?.keeps), hub.there.delete(at) ? yes() : NOTHING;
    if (at.startsWith("maps/") && hasNoPass(headers)) return NO_PASS; // whoever was invited has a list of their own, too, and no pass
    if (body.length > MOST) return TOO_LARGE;
    if (is?.locked.equals(body)) return yes({}, { ETag: etagOf(body) });
    const [instead, onlyNew] = [headers["if-match"], headers["if-none-match"] === "*"];
    if ((instead && (!is || instead !== etagOf(is.locked))) || (onlyNew && is)) return NEWER;
    const keeps = is?.keeps || (headers["hub-older"] === "keep" && at.startsWith("lists/"));
    keepIt(at, is, keeps);
    hub.there.set(at, { ...asBefore(body), opened: is?.opened ?? 0, ...(keeps && { keeps }) });
    return yes({ room: 99 }, { ETag: etagOf(body) });
  }

  type Comes = { is: There | undefined; who: Who | null; proof: string | undefined; isTheirs: boolean; headers: Headers; body: Buffer; at: string };
  const hasNoPass = (headers: Headers) => pass !== "" && headers["hub-pass"] !== pass;

  function atAMap(method: string, { is, who, proof, isTheirs, headers, body, at }: Comes): Says {
    const isLook = method === "GET" || method === "HEAD";
    if (!isLook && !proof) return NO_PROOF;
    if (!is || !who) return NOTHING;
    const phone = is.ways.find((w) => w.way === who.way && w.kind === "browser");
    if (isLook && phone && phone.until! < today() + 23) phone.until = today() + 30; // it is over when it hasn't come for thirty days
    const its: Record<string, string> = {
      ETag: etagOf(is.locked), "Hub-Number": `${is.number}`, "Hub-Lock": `${is.lock}`, "Hub-May": `${who.may}`,
      ...(who.way && { "Hub-Way": who.way, "Hub-Box": who.box }),
      ...(who.its?.waits && { "Hub-Waits": `${who.its.counts} ${who.its.waits}` }), // a window and a phone of somebody hear it, too
      ...(is.login && { "Hub-Sign-In": signInAt(is.login) }),
      ...((who.may & MAY.manage || !is.changes) && { "Hub-Changes": `${is.changes}`, "Hub-Due": is.isDue ? "1" : "0" }),
      ...(method === "HEAD" && who.may & MAY.ask && { "Hub-Questions": `${is.said.filter((s) => !s.at.includes("/")).length}`, ...(who.kind !== "link" && { "Hub-New": `${is.said.filter((s) => s.nth > who.its!.seen).length}` }) }),
    };
    if (isLook) return [200, is.locked, its];
    if (method === "DELETE") {
      if (!is.changes && !isTheirs) return NOT_THEIRS;
      if (is.changes && !(who.may & MAY.delete)) return cannot(who, "take the map back");
      return hub.there.delete(at), hub.gone.set(at, is.ways.find((w) => w.kind === "owner")?.proof ?? sha256(proof!)), yes();
    }
    if (method !== "PUT") return NOBODY_HERE;
    if (!(who.may & MAY.change)) return cannot(who, "change the map");
    if (body.length > MOST) return TOO_LARGE;
    const [instead, number] = [headers["if-match"], Number(headers["hub-number"])];
    if (!instead || !number) return no(400, "This has to say which number it has, and which version it takes the place of.");
    if (is.locked.equals(body)) return yes();
    if (instead !== etagOf(is.locked)) return NEWER;
    if (number <= is.number) return no(400, `This is version ${number}, and version ${is.number} stands here already.`);
    return Object.assign(is, { locked: body, number, changes: is.changes + 1 }), yes({ room: 99 });
  }

  /** The lines of a list, as somebody reads them. */
  const linesOf = (is: There, whose: string | null) =>
    thatHold(is).filter((w) => whose === null || w.way === whose || w.by === whose).map(({ seen: _, was: __, waits: ___, counts: ____, ...w }) => {
      const name = is.names.find((n) => n.way === w.way);
      const questions = is.said.filter((s) => s.way === w.way && !s.at.includes("/")).length;
      return { ...w, place: w.place ?? null, guard: w.guard ?? null, takes: w.takes ? 1 : 0, name: name?.name ?? null, nameLock: name?.lock ?? null, questions };
    });
  const called = (is: There, { way, name }: Line, lock: number) => void (name && (is.names = [...is.names.filter((n) => n.way !== way), { way, lock, name }]));

  /** Who gets in: all of it at once, with the map. Whoever doesn't look after the list gets their own line, and the ones that they have made. */
  function atTheList(method: string, { is, who, proof, isTheirs, headers, body, at }: Comes): Says {
    const isOut = is && who ? notSignedIn(is, who, headers) : null;
    if (isOut && (method !== "GET" || who!.kind !== "person")) return isOut;
    if (method === "GET") {
      if (!is && proof && hub.gone.get(at) === sha256(proof)) return TAKEN_BACK;
      if (!is || !who) return NOTHING;
      if (!is.changes && !isTheirs) return proof ? NOT_THEIRS : NO_PROOF;
      const [isAll, it] = [!is.changes || (!isOut && (who.may & MAY.manage) !== 0), { version: sha256(is.locked), number: is.number, lock: is.lock }];
      const signIn = is.login && { signIn: signInAt(is.login) };
      if (who.kind === "invitation") return yes({ lock: is.lock, gets: who.gets, ways: linesOf(is, who.way), ...signIn });
      if (isOut) return yes({ ...it, way: who.way, may: who.may, ways: linesOf(is, who.way).filter((w) => w.way === who.way || w.kind === "window" || w.kind === "browser"), ...signIn });
      if (!isAll && who.kind !== "person") return cannot(who, "see who gets in");
      if (!isAll) return yes({ ...it, way: who.way, may: who.may, ways: linesOf(is, who.way) });
      const locks = [...new Set([...is.said, ...is.names].map((s) => s.lock))].sort((a, b) => a - b);
      return yes({ ...it, ...(is.changes && { way: who.way, may: who.may }), isDue: is.isDue, ways: linesOf(is, null), locks, login: is.login ?? null }, { ETag: `"${is.changes}"` });
    }
    if (method !== "PUT") return NOBODY_HERE;
    if (!proof) return NO_PROOF;
    if (is?.changes ? !who : !isTheirs) return NOT_THEIRS; // so nobody can find out with this whether a map is there
    if (is?.changes && !(who!.may & MAY.manage)) return cannot(who!, "change who gets in");
    if (!is && hasNoPass(headers)) return NO_PASS; // it is for new maps. Whoever is on a list was let in by somebody who had it
    const { number, lock, locked, ways, signed, login } = JSON.parse(body.toString()) as { number: number; lock: number; locked: string; ways: Line[]; signed?: Signed; login?: Login | null };
    const isOther = login !== undefined && JSON.stringify(login) !== JSON.stringify(is?.login ?? null);
    if (isOther && is?.login && who!.kind !== "owner") return no(403, "Only whoever owns this map can say for which login it asks.");
    if (isOther && login && (!hub.logins.has(login.issuer) || hub.logins.get(login.issuer)!.isSilent)) return no(400, `${signInAt(login)} doesn't say right now how somebody signs in there.`);
    const [bytes, instead] = [Buffer.from(locked, "base64"), headers["if-none-match"] === "*" ? null : headers["if-match"]];
    if (bytes.length > MOST) return TOO_LARGE;
    if (instead === undefined) return no(400, "This has to say what it takes the place of.");
    const changes = instead === null ? 1 : Number(instead.slice(1, -1)) + 1;
    if (is?.locked.equals(bytes) && is.lock === lock && is.changes === changes) return yes(); // the answer got lost on its way
    if (instead === null ? is : is?.changes !== changes - 1) return NEWER;
    if (!is && hub.gone.has(at)) return TAKEN_BACK;
    const comes = is?.changes ? who! : { kind: "owner", may: ALL, way: "" };
    if ((is && (number < is.number || lock <= is.lock)) || !isAList(ways, is?.ways ?? [], comes, sha256(proof), today())) return NO_LIST;
    const [owner, after] = [is?.ways, ways].map((all) => all?.find((w) => w.kind === "owner"));
    const not = owner && owner.way !== after!.way && notSigned(owner, signed, "another owner", [at.slice(5), owner.way, after!.way, is!.changes]);
    if (not) return not;
    const before = new Map(is?.ways.map((w) => [w.way, w]));
    const next: There = {
      ...(is ?? asBefore(bytes)), locked: bytes, number, lock, changes, isDue: false, ...(isOther && { login, signedIn: [] }),
      ways: ways.map(({ name: _, ...w }) => {
        const { came = changes, seen = 0, was, takes = false, guard = w.guard ?? null } = before.get(w.way) ?? {};
        const { waits = null, counts = null } = before.get(w.way) ?? w;
        return { ...w, guard, waits, counts, lock, came, seen, since: [], ...(was && { was }), takes: takes && w.kind === "person" && (w.may & MAY.own) !== 0 };
      }),
    };
    for (const w of ways) called(next, w, lock);
    hub.there.set(at, next);
    return yes({ room: 99 });
  }

  /** One way in more, or one less. */
  function atOneWay(method: string, way: string, { is, who, proof, headers, body }: Comes): Says {
    if (method !== "PUT" && method !== "DELETE") return NOBODY_HERE;
    if (!proof) return NO_PROOF;
    if (!is || !who) return NOTHING;
    const isOne = who.kind === "owner" || who.kind === "person";
    if (!isOne) return cannot(who, "change who gets in");
    const same = is.ways.find((w) => w.way === way);
    const manages = (who.may & MAY.manage) !== 0;
    const areTheirs = ["window", "browser"];
    const not = notSignedIn(is, who, headers);
    const isTheirOwn = method === "DELETE" ? way === who.way || (same?.by === who.way && areTheirs.includes(same.kind)) : areTheirs.includes((JSON.parse(body.toString()) as Line).kind);
    if (not && (!isTheirOwn || headers["hub-with-questions"] === "yes")) return not;
    if (method === "DELETE") {
      if (headers["hub-with-questions"] === "yes" && !(who.may & MAY.clear)) return cannot(who, "take away what others have asked");
      if (!same) return no(404, "There is no such way in any more.");
      if (same.kind === "owner") return no(403, "The owner of a map always gets in. To take the map away, take it back.");
      if (!manages && way !== who.way && (same.by !== who.way || same.kind === "person")) return no(403, "Only whoever looks after the list of this map can do that, or whoever has made this link or this invitation.");
      const theirs = is.said.filter((s) => s.way === way).map((s) => s.at);
      if (headers["hub-with-questions"] === "yes") is.said = is.said.filter((s) => !theirs.includes(s.at) && !theirs.includes(s.at.split("/")[0]!));
      is.ways = is.ways.filter((w) => w.way !== way && w.belongs !== way && w.place !== way); // what belongs to it goes with it: windows, browsers, invitations that nobody has used, and the one to its place
      return Object.assign(is, { changes: is.changes + 1, isDue: is.isDue || same.kind !== "window" }), yes();
    }
    const { lock, ...line } = JSON.parse(body.toString()) as Line & { lock: number };
    const why = line.way === way ? whyNotAdded(line, who, today()) : "no way in";
    if (why) return why === "no right" ? cannot(who, line.kind === "link" ? "make a link to it" : "invite anybody to it") : NO_WAY_IN;
    if (lock !== is.lock) return OTHER_KEY;
    is.ways = is.ways.filter((w) => holds(w, today()) || w.proof !== line.proof);
    const other = same ?? is.ways.find((w) => w.proof === line.proof);
    if (other) return other.way === way && other.proof === line.proof && other.box === line.box ? yes() : SAME_NAME;
    if (line.place && is.ways.find((w) => w.way === line.place)?.kind !== "person") return no(404, "Whoever this invitation is for isn't on the list any more.");
    if (is.ways.filter((w) => w.kind !== "window").length >= 200) return no(409, "There are two hundred ways in to this map. End one that nobody needs any more, and there is room again.");
    if (line.kind === "browser" && is.ways.filter((w) => w.kind === "browser" && w.belongs === who.way).length >= 5) return no(409, "Five browsers of yours are connected here already. End one of them, and there is room again.");
    const letIn = is.ways.filter((w) => w.by === who.way && w.way !== who.way && !areTheirs.includes(w.kind)).length;
    if (!areTheirs.includes(line.kind) && !manages && letIn >= 20) return no(409, "You have let in twenty already, with links and invitations. Whoever looks after the list of this map can let in more.");
    const { name: _, ...its } = line;
    is.ways.push({ ...its, lock, came: ++is.changes, seen: 0, since: [] });
    called(is, line, lock);
    const windows = is.ways.filter((w) => w.kind === "window" && w.belongs === line.belongs);
    is.ways = is.ways.filter((w) => !windows.slice(0, -10).includes(w));
    while (is.ways.length > 200) is.ways.splice(is.ways.findIndex((w) => w.kind === "window"), 1); // the oldest window goes, and nobody stands outside because of one
    return yes();
  }

  /** Somebody says yes to an invitation, or that they take the map that its owner wants to give to them. */
  function saysYes(method: string, { is, who, proof, headers, body }: Comes): Says {
    if (method !== "POST") return NOBODY_HERE;
    if (!proof) return NO_PROOF;
    const used = is?.ways.find((w) => w.was === sha256(proof));
    if (!is || (!who && !used)) return NOTHING;
    if (who?.kind === "owner") return IS_THEIRS;
    if (who?.kind === "person") {
      const not = notSignedIn(is, who, headers);
      if (not) return not;
      if (!(who.may & MAY.own)) return no(403, "Nobody wants to give this map to you.");
      return who.its!.takes || (Object.assign(who.its!, { takes: true }), is.changes++), yes();
    }
    if (who && who.kind !== "invitation") return cannot(who, "say yes to anything");
    const { shows, ...sent } = JSON.parse(body.toString()) as { shows?: string; box: string; answer: string; lock: number; guard?: string; waits?: string; counts?: number; may?: number };
    if (!shows) return no(400, "This is no yes that the hub could keep.");
    const its = { ...sent, proof: sha256(shows) };
    if (!who) return used!.proof === its.proof ? yes({ way: used!.way, may: used!.may }) : USED; // the answer got lost on its way, or somebody else was faster
    if (!who.gets) return no(403, "Whoever has sent this invitation can't let anybody in any more.");
    if (its.lock !== is.lock) return OTHER_KEY;
    const there = is.ways.find((w) => w.proof === its.proof);
    if (there?.kind === "owner") return IS_THEIRS;
    if (there && (there.kind !== "person" || (who.place && who.place !== there.way))) return no(409, "You are on the list of this map already, at another place. Take yourself off there first.");
    const gets = who.gets & (its.may ?? ALL);
    const [to, may] = who.place ? [who.place, gets] : there ? [there.way, there.may | gets] : [who.way, gets];
    const [line, { way, by, card }] = [is.ways.find((w) => w.way === to)!, is.ways.find((w) => w.way === who.way)!];
    if (way !== to && line.since.length >= 5) return no(409, "There is no more room for a yes at this place, until somebody has looked after the list of this map.");
    const since = way === to ? [{ yes: its.answer }] : [...line.since, { yes: its.answer, way, by, card }];
    const guard = line.proof === its.proof ? (line.guard ?? its.guard) : its.guard; // whoever comes with the same key can't put another guard there
    const { waits = null, counts = null } = line.proof === its.proof ? line : its;
    const goes = (w: OnTheList) => w !== line && ((w.way === way && way !== to) || (line.kind === "person" && line.proof !== its.proof && w.belongs === to)); // the invitation, and everything that belonged to the key from before
    is.ways = is.ways.filter((w) => !goes(w));
    Object.assign(line, { kind: "person", belongs: to, place: null, guard: guard ?? null, waits, counts, since, proof: its.proof, was: sha256(proof), box: its.box, lock: its.lock, may, until: line.kind === "invitation" ? null : line.until, takes: false });
    Object.assign(is, { changes: is.changes + 1, isDue: true });
    return yes({ way: to, may });
  }

  /** Somebody gives their own place another key. */
  function changesKey(method: string, { is, who, proof, body, at }: Comes): Says {
    if (method !== "POST") return NOBODY_HERE;
    if (!proof) return NO_PROOF;
    if (!is) return NOTHING;
    const next = JSON.parse(body.toString()) as { proof: string; box: string; answer: string; lock: number; guard?: string | null; signed?: Signed | null };
    const other = is.ways.find((w) => w.proof === next.proof);
    if (!who) return other && other.box === next.box ? yes() : NOTHING;
    if (who.kind !== "owner" && who.kind !== "person") return cannot(who, "change the key of a place");
    const its = who.its!;
    const not = notSigned(its, next.signed, "another key", [at.slice(5), its.proof, next.proof, next.guard ?? ""]);
    if (not) return not;
    if (next.lock !== is.lock) return OTHER_KEY;
    if (other) return no(409, "Something else has this key already.");
    if (its.since.filter((left) => "key" in left).length === 5) return no(409, "This place has got five new keys since anybody has looked after the list of this map. As soon as somebody has, there is room for the next.");
    Object.assign(its, { proof: next.proof, box: next.box, lock: next.lock, guard: next.guard ?? null, waits: null, counts: null, since: [...its.since, { key: next.answer }] });
    Object.assign(is, { ways: is.ways.filter((w) => w === its || w.belongs !== its.way), changes: is.changes + 1, isDue: true });
    return yes();
  }

  /** They have lost their spare key, and another one should count at their place. It does after thirty days. */
  function asksForAnother(method: string, { is, who, body }: Comes): Says {
    if (method !== "POST") return NOBODY_HERE;
    if (!is || !who) return NOTHING;
    if (who.kind !== "owner" && who.kind !== "person") return cannot(who, "change the key of a place");
    const [{ guard }, its] = [JSON.parse(body.toString()) as { guard: string | null }, who.its!];
    if (guard !== null && !/^[0-9a-f]{64}$/.test(guard)) return no(400, "This is no key that the hub could keep.");
    const isIn = Boolean(its.waits) && its.counts! <= today(); // from its day on nobody takes it away with the key of the place alone
    if (!its.guard) Object.assign(its, { guard }); // at a place without one it is the guard at once
    else if (guard && guard !== its.guard && guard !== its.waits) Object.assign(its, { ...(isIn && { guard: its.waits }), waits: guard, counts: today() + 30 });
    else if (guard !== its.waits && !isIn) Object.assign(its, { waits: null, counts: null });
    return yes({ counts: its.counts ?? null });
  }

  /** What people ask at a map, and what others answer. */
  function askAt(method: string, more: string, { is, who, proof, headers, body }: Comes): Says {
    const [, name, seen] = new RegExp(`^(?:/(?:(${NAME}(?:/${NAME})?)|seen/(\\d+)))?$`).exec(more) ?? [];
    if (!proof && (method === "PUT" || method === "DELETE")) return NO_PROOF;
    if (!is || !who) return NOTHING;
    if (method === "GET" && !more) {
      if (!(who.may & MAY.ask)) return cannot(who, "see what was asked at this map");
      const isOnTheList = (way: string) => is.names.some((n) => n.way === way) || is.ways.some((w) => w.way === way && (w.kind === "owner" || w.kind === "person"));
      const said = is.said.map(({ nth, at, lock, locked, way }) => ({ nth, at, lock, locked: locked.toString("base64"), way: who.may & MAY.manage || isOnTheList(way) ? way : null }));
      const names = is.names.filter((n) => n.way === who.belongs || is.said.some((s) => s.way === n.way));
      const its = { said, names, owner: is.ways.find((w) => w.kind === "owner")?.way ?? null, number: is.number, lock: is.lock, way: who.way, box: who.box, ...(who.kind !== "link" && { seen: who.its!.seen }) };
      const ETag = `"${sha256(JSON.stringify(its))}"`;
      return headers["if-none-match"] === ETag ? [304, {}, { ETag }] : [200, its, { ETag }];
    }
    if (!(who.may & MAY.ask)) return cannot(who, "ask at this map");
    if (seen && method === "POST") {
      if (who.kind === "link") return no(403, "A link belongs to many, so nobody can say that it has seen something.");
      return (who.its!.seen = Math.max(who.its!.seen, Math.min(Number(seen), is.last))), yes();
    }
    if (!name || (method !== "PUT" && method !== "DELETE")) return NOBODY_HERE;
    const [question, answer] = name.split("/");
    const answers = is.said.filter((s) => s.at.startsWith(`${question}/`)).length;
    const its = is.said.find((s) => s.at === question);
    if (method === "DELETE") {
      const mayClear = (who.may & MAY.clear) !== 0;
      if (!its) return GONE;
      if (!mayClear && (!its.ticket || its.ticket !== sha256(String(headers["hub-ticket"])))) return no(403, "Only whoever has sent this map, or has asked this question, can take it away.");
      if (!mayClear && answers) return no(412, "Somebody has answered, so this question stays.");
      if (headers["if-match"] && headers["if-match"] !== `"${answers}"`) return no(412, "Something was said there since you have read it.");
      is.said = is.said.filter((s) => s.at.split("/")[0] !== question);
      return yes();
    }
    if (body.length > 16 * 1024) return no(413, "This is too long for a question or an answer.");
    if (Number(headers["hub-lock"]) !== is.lock) return OTHER_KEY;
    const same = is.said.find((s) => s.at === name);
    if (same) return same.locked.equals(body) ? yes({ nth: same.nth }) : no(409, "Something else has this name already.");
    if (answer && !its) return GONE;
    if (!answer && is.said.filter((s) => !s.at.includes("/")).length >= 100) return no(409, "A hundred questions are open at this map. As soon as one of them is resolved, there is room for the next.");
    if (new Set(is.said.map((s) => s.lock).filter((lock) => lock !== is.lock)).size >= 30) return no(409, "There is no more room at this map. As soon as a question is resolved, it goes with its answers, and there is room again.");
    if (who.kind !== "link" && who.its!.seen === is.last) who.its!.seen++;
    const ticket = answer ? undefined : headers["hub-takes-back"];
    is.said.push({ nth: ++is.last, at: name, way: who.belongs, lock: is.lock, locked: body, ...(typeof ticket === "string" && { ticket }) });
    return yes({ nth: is.last });
  }

  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const copyOf = (its: There): There => ({ ...its, ways: its.ways.map((w) => ({ ...w })), said: its.said.map((s) => ({ ...s })), names: [...its.names], ...(its.signedIn && { signedIn: its.signedIn.map((s) => ({ ...s })) }) });
  const hub: Hub = {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    there: new Map(),
    gone: new Map(),
    older: new Map(),
    isFull: false,
    heard: [],
    break(how, times, which = () => true) {
      const its = { how, left: times, which };
      breaks.push(its);
      return () => void (its.left = 0);
    },
    before: null,
    answers: null,
    lies: null,
    logins: new Map(),
    listsAreOlder: (days) => [...hub.older].forEach(([at, all]) => hub.older.set(at, all.map((one) => ({ ...one, day: one.day - days })))),
    later: (hours) => void [...hub.there.values()].flatMap(({ signedIn = [] }) => signedIn).forEach((s) => void (s.hours -= hours)),
    asItIs() {
      const [there, gone] = [[...hub.there].map(([at, its]) => [at, copyOf(its)] as const), [...hub.gone]];
      return () => {
        hub.there.clear();
        for (const [at, its] of there) hub.there.set(at, copyOf(its));
        hub.gone = new Map(gone);
      };
    },
    close: () => new Promise((closed) => (server.close(() => closed()), server.closeAllConnections())),
  };
  return hub;
}
