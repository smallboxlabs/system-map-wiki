// A hub that isn't on the internet, for the tests of whoever talks to one. It keeps to what the map promises under "Keep this, locked" and "What stands
// at this address?", and says what it was sent. The real one has a repository of its own, and is tried there with this app.

import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

const MOST = 128 * 1024;
const KINDS: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".txt": "text/plain" };
/** The page may ask its own hub, and nobody else. */
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** One way in to a map, as it was sent. */
export type Line = { way: string; kind: string; belongs: string; by: string; proof: string; may: number; until: number | null; box: string; card: string };
/** One question, or one answer: by which way it came, and with which key it is locked. "ticket" is the hash of the one with which whoever has asked it takes it back. */
type Said = { nth: number; at: string; way: string; lock: number; locked: Buffer; ticket?: string };
/** What stands at an address. "why" stands there when somebody has reported it, and it was taken away. A map without any "changes" was sent before there were lists. */
export type There = {
  locked: Buffer; opened: number; why?: string; number: number; lock: number; changes: number; isDue: boolean; last: number;
  ways: (Line & { lock: number; came: number; seen: number })[]; said: Said[];
};
/** Something that goes wrong on the way: before the hub has heard anything, or after it has done it and before anybody hears that. */
export type Breaks = "before" | "after";

export type Hub = {
  address: string;
  /** Everything that stands there now: "maps/7Fq..." */
  there: Map<string, There>;
  /** The maps that were taken back. Nothing can stand at their addresses any more. */
  gone: Set<string>;
  /** Every request, in the order in which it came. */
  heard: { method: string; path: string; /** As it came, with everything behind the path. */ url: string; headers: IncomingMessage["headers"]; body: Buffer }[];
  /** The next requests that "which" is true for break off like this. What comes back ends it before that. */
  break(how: Breaks, times: number, which?: (method: string, path: string) => boolean): () => void;
  /** Called before a request is done, so a test can do something in between. */
  before: ((method: string, path: string) => Promise<void> | void) | null;
  /** What it says to everybody, whatever they ask, as when something else answers in its place. Or only to those requests that "to" is true for. */
  answers: { status: number; body: string; type: string; to?: (method: string, path: string) => boolean } | null;
  /** Remembers how everything stands. What comes back sets the hub to that day again, as when somebody has brought back an older copy of it. */
  asItIs(): () => void;
  close(): Promise<void>;
};

const LETTERS = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export const sha256 = (what: string | Buffer) => createHash("sha256").update(what).digest("hex");
export const etagOf = (locked: Buffer) => `"${sha256(locked)}"`;
const today = () => Math.floor(Date.now() / 86_400_000);
/** Something that stands there as it did before there were lists of who gets in. */
export const asBefore = (locked: Buffer): There => ({ locked, opened: 0, number: 1, lock: 0, changes: 0, isDue: false, last: 0, ways: [], said: [] });

/** What a hub had on some day, as it is kept in tests/sent. Without "whoGetsIn" it is from before there were lists. */
export type KeptThere = { address: string; standsAt: Record<string, string>; whoGetsIn?: Omit<There, "locked" | "opened" | "said"> & { said: (Omit<There["said"][number], "locked"> & { locked: string })[] } };
/** Puts it into this hub. */
export function standsAgain(hub: Hub, { address, standsAt, whoGetsIn }: KeptThere): void {
  for (const [at, locked] of Object.entries(standsAt)) hub.there.set(at, asBefore(Buffer.from(locked, "base64")));
  if (whoGetsIn) Object.assign(hub.there.get(`maps/${address}`)!, structuredClone(whoGetsIn), { said: whoGetsIn.said.map((s) => ({ ...s, locked: Buffer.from(s.locked, "base64") })) });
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

/** What somebody may do at a map: docs/links.md, "Who gets in". */
const MAY = { read: 1, ask: 2, change: 4, delete: 32, manage: 64, clear: 256 };
const ALL = 511;

type Headers = IncomingMessage["headers"];
type Says = [status: number, what: object | Buffer, headers?: Record<string, string>];
const no = (status: number, cannot: string): Says => [status, { cannot }];
const yes = (what: object = {}, headers: Record<string, string> = {}): Says => [200, what, headers];
const NOTHING = no(404, "Nothing stands here.");
const NO_PROOF = no(401, "Whoever changes something here has to show that it is theirs.");
const NOT_THEIRS = no(403, "This belongs to somebody else, so only they can change it.");
const NO_PASS = no(401, "This hub takes maps only from people who have its pass.");
const TOO_LARGE = no(413, "This is too large. The hub takes up to 128 kB.");
const NEWER = no(412, "Something newer stands here.");
const TAKEN_BACK = no(410, "The map that stood here was taken back, so nothing can stand here any more.");
const OTHER_KEY = no(412, "The map has another key by now. Read it again.");
const NO_LIST = no(400, "This is no list that the hub could keep.");
const GONE = no(404, "This question isn't there any more.");
const NOBODY_HERE = no(405, "Nobody can do that here.");
const NAME = `[${LETTERS}]{22}`;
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
      hub.heard.push({ method, path: at, url: request.url!, headers: request.headers, body });
      const broken = breaks.find((b) => b.left > 0 && b.which(method, at));
      if (broken) broken.left--;
      if (broken?.how === "before") return void request.socket.destroy();
      if (hub.answers && (hub.answers.to?.(method, at) ?? true)) return void answer.writeHead(hub.answers.status, { "Content-Type": hub.answers.type }).end(hub.answers.body);
      if (page && !at.startsWith("/api/")) return void give(at, answer);
      await hub.before?.(method, at);
      const [status, says, more] = act(method, at, request.headers, body);
      if (broken) return void request.socket.destroy();
      const isBytes = Buffer.isBuffer(says);
      answer.writeHead(status, { "Content-Type": isBytes ? "application/octet-stream" : "application/json", ...more });
      answer.end(method === "HEAD" ? undefined : isBytes ? says : JSON.stringify(says));
    };
  });

  /** A file of the page, and for every other address the page itself, which reads the rest of its address in the browser. */
  function give(at: string, answer: ServerResponse) {
    const file = path.join(page, at);
    const its = existsSync(file) && statSync(file).isFile() ? file : path.join(page, "index.html");
    answer.writeHead(200, { "Content-Type": KINDS[path.extname(its)] ?? "text/plain", "Content-Security-Policy": POLICY, "Referrer-Policy": "no-referrer" }).end(readFileSync(its));
  }

  /** Nobody comes in any more by a way whose last day is over. */
  const thatHold = ({ ways }: There) => ways.filter(({ until }) => until === null || until >= today());

  /** Who comes to a map, and what they may do there: docs/links.md, "What the hub is asked". Whoever isn't let in hears the same as where nothing stands. */
  type Who = { way: string; belongs: string; kind: string; may: number; box: string; its: There["ways"][number] | null };
  function whoComes(is: There, proof: string | undefined): Who | null {
    if (!is.changes) return { way: "", belongs: "", kind: "link", may: MAY.read, box: "", its: null };
    const holds = thatHold(is);
    const way = holds.find((w) => w.proof === sha256(proof ?? ""));
    const whose = holds.find((w) => w.way === way?.belongs);
    return way && whose ? { way: way.way, belongs: way.belongs, kind: way.kind, may: way.may & whose.may, box: way.box, its: whose } : null;
  }

  function act(method: string, where: string, headers: Headers, body: Buffer): Says {
    const [, kind, address, more = ""] = PLACE.exec(where) ?? [];
    if (!kind || !address || (older && (kind === "questions" || !["", "/opened"].includes(more)))) return no(404, "There is no map here. The address of one has 22 letters, and behind it stands a # with 22 more.");
    const [at, proof, isTheirs] = [`${kind === "lists" ? "lists" : "maps"}/${address}`, proofIn(headers), fits(address, proofIn(headers) ?? "")];
    const is = hub.there.get(at);
    if (kind === "lists" || (older && !more)) return atAPacket(method, at, { proof, isTheirs, headers, body });
    if (is?.why) return no(410, is.why);
    const who = is ? whoComes(is, proof) : null;
    const its = { is, who, proof, isTheirs, headers, body, address, at };
    if (kind === "questions") return askAt(method, more, its);
    if (more === "/opened") return is && who ? (is.opened++, yes()) : NOTHING;
    if (more === "/ways") return atTheList(method, its);
    if (more.startsWith("/ways/")) return atOneWay(method, more.slice(6), its);
    return more ? no(404, "There is nothing here.") : atAMap(method, its);
  }

  /** The locked list of somebody's own maps, and a map in a hub that knows no lists. */
  function atAPacket(method: string, at: string, { proof, isTheirs, headers, body }: { proof: string | undefined; isTheirs: boolean; headers: Headers; body: Buffer }): Says {
    const is = hub.there.get(at);
    if (is?.why) return no(410, is.why);
    if (method === "GET" || method === "HEAD") return is ? [200, is.locked, { ETag: etagOf(is.locked) }] : NOTHING;
    if (!proof) return NO_PROOF;
    if (!isTheirs) return NOT_THEIRS;
    if (method === "DELETE") return hub.there.delete(at) ? yes() : NOTHING;
    if (pass && headers["hub-pass"] !== pass) return NO_PASS;
    if (body.length > MOST) return TOO_LARGE;
    if (is?.locked.equals(body)) return yes({}, { ETag: etagOf(body) });
    const [instead, onlyNew] = [headers["if-match"], headers["if-none-match"] === "*"];
    if ((instead && (!is || instead !== etagOf(is.locked))) || (onlyNew && is)) return NEWER;
    hub.there.set(at, { ...asBefore(body), opened: is?.opened ?? 0 });
    return yes({ room: 99 }, { ETag: etagOf(body) });
  }

  type Comes = { is: There | undefined; who: Who | null; proof: string | undefined; isTheirs: boolean; headers: Headers; body: Buffer; address: string; at: string };
  const cannot = (what: string) => no(403, `With this link nobody can ${what}.`);
  const hasNoPass = (headers: Headers) => pass !== "" && headers["hub-pass"] !== pass;

  function atAMap(method: string, { is, who, proof, isTheirs, headers, body, at }: Comes): Says {
    const isLook = method === "GET" || method === "HEAD";
    if (!isLook && !proof) return NO_PROOF;
    if (!is || !who) return NOTHING;
    const its: Record<string, string> = {
      ETag: etagOf(is.locked), "Hub-Number": `${is.number}`, "Hub-Lock": `${is.lock}`, "Hub-May": `${who.may}`,
      ...(who.way && { "Hub-Way": who.way, "Hub-Box": who.box }),
      ...((who.may & MAY.manage || !is.changes) && { "Hub-Changes": `${is.changes}`, "Hub-Due": is.isDue ? "1" : "0" }),
      ...(method === "HEAD" && who.may & MAY.ask && { "Hub-Questions": `${is.said.filter((s) => !s.at.includes("/")).length}`, ...(who.kind !== "link" && { "Hub-New": `${is.said.filter((s) => s.nth > who.its!.seen).length}` }) }),
    };
    if (isLook) return [200, is.locked, its];
    if (method === "DELETE") {
      if (!is.changes && !isTheirs) return NOT_THEIRS;
      if (is.changes && !(who.may & MAY.delete)) return cannot("take the map back");
      return hub.there.delete(at), hub.gone.add(at), yes();
    }
    if (method !== "PUT") return NOBODY_HERE;
    if (!(who.may & MAY.change)) return cannot("change the map");
    if (hasNoPass(headers)) return NO_PASS;
    if (body.length > MOST) return TOO_LARGE;
    const [instead, number] = [headers["if-match"], Number(headers["hub-number"])];
    if (!instead || !number) return no(400, "This has to say which number it has, and which version it takes the place of.");
    if (is.locked.equals(body)) return yes();
    if (instead !== etagOf(is.locked)) return NEWER;
    if (number <= is.number) return no(400, `This is version ${number}, and version ${is.number} stands here already.`);
    return Object.assign(is, { locked: body, number, changes: is.changes + 1 }), yes({ room: 99 });
  }

  /** Who gets in: all of it at once, with the map. */
  function atTheList(method: string, { is, who, proof, isTheirs, headers, body, at }: Comes): Says {
    if (method === "GET") {
      if (!is && isTheirs && hub.gone.has(at)) return TAKEN_BACK;
      if (!is || !who) return NOTHING;
      if (!is.changes && !isTheirs) return proof ? NOT_THEIRS : NO_PROOF;
      if (is.changes && !(who.may & MAY.manage)) return cannot("see who gets in");
      const ways = thatHold(is).map(({ seen: _, ...way }) => ({ ...way, questions: is.said.filter((s) => s.way === way.way && !s.at.includes("/")).length }));
      return yes({ version: sha256(is.locked), number: is.number, lock: is.lock, isDue: is.isDue, ways, locks: [...new Set(is.said.map((s) => s.lock))].sort((a, b) => a - b) }, { ETag: `"${is.changes}"` });
    }
    if (method !== "PUT") return NOBODY_HERE;
    if (!proof) return NO_PROOF;
    if (is?.changes ? !who : !isTheirs) return is?.changes ? NOTHING : NOT_THEIRS;
    if (is?.changes && !(who!.may & MAY.manage)) return cannot("change who gets in");
    if (hasNoPass(headers)) return NO_PASS;
    const { number, lock, locked, ways } = JSON.parse(body.toString()) as { number: number; lock: number; locked: string; ways: Line[] };
    const [bytes, instead] = [Buffer.from(locked, "base64"), headers["if-none-match"] === "*" ? null : headers["if-match"]];
    if (bytes.length > MOST) return TOO_LARGE;
    if (instead === undefined) return no(400, "This has to say what it takes the place of.");
    const changes = instead === null ? 1 : Number(instead.slice(1, -1)) + 1;
    if (is?.locked.equals(bytes) && is.lock === lock && is.changes === changes) return yes(); // the answer got lost on its way
    if (instead === null ? is : is?.changes !== changes - 1) return NEWER;
    if (!is && hub.gone.has(at)) return TAKEN_BACK;
    if ((is && (number < is.number || lock <= is.lock)) || !isAList(ways, is?.ways ?? [], sha256(proof))) return NO_LIST;
    const before = new Map(is?.ways.map((w) => [w.way, w]));
    hub.there.set(at, {
      ...(is ?? asBefore(bytes)), locked: bytes, number, lock, changes, isDue: false,
      ways: ways.map((w) => ({ ...w, lock, came: before.get(w.way)?.came ?? changes, seen: before.get(w.way)?.seen ?? 0 })),
    });
    return yes({ room: 99 });
  }

  /** What a way in is never changes. One that has sent the map is there, and no window: those end with a new key. */
  function isAList(next: Line[], now: Line[], proof: string): boolean {
    const [owner, ...others] = next.filter((w) => w.kind === "owner");
    const isWhole = (w: Line) => [w.way, w.belongs, w.by].every((name) => new RegExp(`^${NAME}$`).test(name)) && /^[0-9a-f]{64}$/.test(w.proof) && w.box !== "" && w.box.length <= 4000 && w.card !== "" && w.card.length <= 2000;
    if (!owner || others.length || next.length > 200 || new Set(next.map((w) => w.way)).size < next.length || !next.every(isWhole)) return false;
    if (now.length ? now.find((w) => w.kind === "owner")!.way !== owner.way : owner.proof !== proof) return false;
    return next.every((w) => {
      const before = now.find((b) => b.way === w.way);
      const isTheSame = !before || (["kind", "belongs", "by", "proof"] as const).every((what) => before[what] === w[what]);
      return isTheSame && w.belongs === w.way && (w.kind === "owner" ? w.may === ALL && w.until === null : w.kind === "link" && [1, 3].includes(w.may) && w.by === owner.way);
    });
  }

  /** One way in more, or one less. */
  function atOneWay(method: string, way: string, { is, who, proof, headers, body }: Comes): Says {
    if (method !== "PUT" && method !== "DELETE") return NOBODY_HERE;
    if (!proof) return NO_PROOF;
    if (!is || !who) return NOTHING;
    if (!(who.may & MAY.manage)) return cannot("change who gets in");
    const same = is.ways.find((w) => w.way === way);
    if (method === "DELETE") {
      if (same?.kind === "owner") return no(403, "Whoever has sent the map always gets in. To take the map away, take it back.");
      if (!same) return no(404, "There is no such way in any more.");
      const theirs = is.said.filter((s) => s.way === way).map((s) => s.at);
      if (headers["hub-with-questions"] === "yes") is.said = is.said.filter((s) => !theirs.includes(s.at) && !theirs.includes(s.at.split("/")[0]!));
      return Object.assign(is, { ways: is.ways.filter((w) => w.way !== way), changes: is.changes + 1, isDue: is.isDue || same.kind !== "window" }), yes();
    }
    if (hasNoPass(headers)) return NO_PASS;
    const { lock, ...line } = JSON.parse(body.toString()) as Line & { lock: number };
    const isALink = line.kind === "link" && line.belongs === way && [1, 3].includes(line.may);
    const isAWindow = line.kind === "window" && line.belongs === who.way && (line.may & ~259) === 0 && line.until !== null && line.until <= today() + 8;
    if (line.way !== way || line.by !== who.way || !(isALink || isAWindow) || !(line.may & MAY.read)) return no(400, "This is no way in that the hub could keep.");
    if (lock !== is.lock) return OTHER_KEY;
    if (same) return same.proof === line.proof && same.box === line.box ? yes() : no(409, "Something else has this name already.");
    if (is.ways.length >= 200) return no(409, "There are two hundred ways in to this map. End one that nobody needs any more, and there is room again.");
    is.ways.push({ ...line, lock, came: ++is.changes, seen: 0 });
    const windows = is.ways.filter((w) => w.kind === "window" && w.belongs === line.belongs);
    is.ways = is.ways.filter((w) => !windows.slice(0, -10).includes(w));
    return yes();
  }

  /** What people ask at a map, and what others answer. */
  function askAt(method: string, more: string, { is, who, proof, headers, body }: Comes): Says {
    const [, name, seen] = new RegExp(`^(?:/(?:(${NAME}(?:/${NAME})?)|seen/(\\d+)))?$`).exec(more) ?? [];
    if (!proof && (method === "PUT" || method === "DELETE")) return NO_PROOF;
    if (!is || !who) return NOTHING;
    if (method === "GET" && !more) {
      if (!(who.may & MAY.ask)) return cannot("see what was asked at this map");
      const said = is.said.map(({ nth, at, lock, locked, way }) => ({ nth, at, lock, locked: locked.toString("base64"), ...(who.may & MAY.manage && { way }) }));
      return yes({ said, number: is.number, lock: is.lock, way: who.way, box: who.box, ...(who.kind !== "link" && { seen: who.its!.seen }) });
    }
    if (!(who.may & MAY.ask)) return cannot("ask at this map");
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
    if (who.kind !== "link" && who.its!.seen === is.last) who.its!.seen++;
    const ticket = answer ? undefined : headers["hub-takes-back"];
    is.said.push({ nth: ++is.last, at: name, way: who.belongs, lock: is.lock, locked: body, ...(typeof ticket === "string" && { ticket }) });
    return yes({ nth: is.last });
  }

  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const copyOf = (its: There): There => ({ ...its, ways: its.ways.map((w) => ({ ...w })), said: its.said.map((s) => ({ ...s })) });
  const hub: Hub = {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    there: new Map(),
    gone: new Set(),
    heard: [],
    break(how, times, which = () => true) {
      const its = { how, left: times, which };
      breaks.push(its);
      return () => void (its.left = 0);
    },
    before: null,
    answers: null,
    asItIs() {
      const [there, gone] = [[...hub.there].map(([at, its]) => [at, copyOf(its)] as const), [...hub.gone]];
      return () => {
        hub.there.clear();
        for (const [at, its] of there) hub.there.set(at, copyOf(its));
        hub.gone = new Set(gone);
      };
    },
    close: () => new Promise((closed) => (server.close(() => closed()), server.closeAllConnections())),
  };
  return hub;
}
