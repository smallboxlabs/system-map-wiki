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

/** "why" stands there when somebody has reported it, and it was taken away. */
type There = { locked: Buffer; opened: number; why?: string };
/** What people ask at a map: who may ask and who may delete (the hashes of their proofs), and every piece in the order in which it came. */
type Asking = { asks: string; deletes: string; last: number; seen: number; said: { nth: number; at: string; locked: Buffer; /** The hash of the ticket with which whoever has asked it takes it back. */ ticket?: string }[] };
/** Something that goes wrong on the way: before the hub has heard anything, or after it has done it and before anybody hears that. */
export type Breaks = "before" | "after";

export type Hub = {
  address: string;
  /** Everything that stands there now: "maps/7Fq..." */
  there: Map<string, There>;
  /** And what people ask at a map, by the same name. */
  asking: Map<string, Asking>;
  /** Every request, in the order in which it came. */
  heard: { method: string; path: string; /** As it came, with everything behind the path. */ url: string; headers: IncomingMessage["headers"]; body: Buffer }[];
  /** The next requests that "which" is true for break off like this. */
  break(how: Breaks, times: number, which?: (method: string, path: string) => boolean): void;
  /** Called before a request is done, so a test can do something in between. */
  before: ((method: string, path: string) => Promise<void> | void) | null;
  /** What it says to everybody, whatever they ask, as when something else answers in its place. Or only to those requests that "to" is true for. */
  answers: { status: number; body: string; type: string; to?: (method: string, path: string) => boolean } | null;
  close(): Promise<void>;
};

const LETTERS = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const sha256 = (what: string | Buffer) => createHash("sha256").update(what).digest("hex");
export const etagOf = (locked: Buffer) => `"${sha256(locked)}"`;

/** An address says itself whose it is: docs/links.md, "The keys". It is worked out here once more, so a mistake in the app doesn't fit itself. */
export function fits(address: string, proof: string): boolean {
  let left = BigInt(`0x${sha256(address.slice(0, 7) + proof)}`);
  for (const letter of [...address.slice(7)].reverse()) {
    if (letter !== LETTERS[Number(left % 58n)]) return false;
    left /= 58n;
  }
  return address.length === 22;
}

/** "page" is the folder of the built page, for a hub that somebody opens in a browser. One that is "older" doesn't know that people can ask at a map. */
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

  type Says = [number, object | Buffer, Record<string, string>?];
  const proofIn = (headers: IncomingMessage["headers"]) => /^Bearer ([1-9A-HJ-NP-Za-km-z]{44})$/.exec(headers.authorization ?? "")?.[1];

  /** What people ask at a map: docs/links.md, "What the hub is asked". Null: it is about something else. */
  function askAt(method: string, where: string, headers: IncomingMessage["headers"], body: Buffer): Says | null {
    const NAME = "[1-9A-HJ-NP-Za-km-z]{22}";
    const [, address, name, seen] = new RegExp(`^/api/questions/(${NAME})(?:/(?:(${NAME}(?:/${NAME})?)|seen/(\\d+)))?$`).exec(where) ?? [];
    if (!address || older) return null;
    const [at, proof] = [`maps/${address}`, proofIn(headers)];
    const [map, its] = [hub.there.get(at), hub.asking.get(at)];
    if (map?.why) return [410, { cannot: map.why }];
    if (!proof) return [401, { cannot: "Whoever asks here has to come with a link to ask." }];
    if (!name && !seen && method !== "GET") {
      if (method === "PUT" && pass && headers["hub-pass"] !== pass) return [401, { cannot: "This hub takes maps only from people who have its pass." }];
      if (!fits(address, proof)) return [403, { cannot: "This belongs to somebody else, so only they can change it." }];
      if (!map || (method === "DELETE" && !its)) return [404, { cannot: "Nothing stands here." }];
      const [asks, deletes] = [String(headers["hub-asks"]), String(headers["hub-deletes"])];
      if (method === "DELETE" || its?.asks !== asks) hub.asking.delete(at);
      if (method === "PUT" && its?.asks !== asks) hub.asking.set(at, { asks, deletes, last: 0, seen: 0, said: [] });
      return [200, {}];
    }
    const [hash, gone] = [sha256(proof), { cannot: "This question isn't there any more." }];
    if (!its || ![its.asks, its.deletes].includes(hash)) return [404, { cannot: "Nobody can ask at this map with this link." }];
    const isSender = hash === its.deletes;
    if (method === "GET") return [200, { said: its.said.map(({ nth, at, locked }) => ({ nth, at, locked: locked.toString("base64") })), ...(isSender && { seen: its.seen }) }];
    if (seen && !isSender) return [403, { cannot: "Only whoever has sent this map can do that." }];
    if (seen) return (its.seen = Math.max(its.seen, Math.min(Number(seen), its.last))), [200, {}];
    const [question, answer] = name!.split("/");
    const answers = its.said.filter((s) => s.at.startsWith(`${question}/`)).length;
    const isThere = its.said.some((s) => s.at === question);
    if (method === "DELETE") {
      if (!isThere) return [404, gone];
      const ticket = its.said.find((s) => s.at === question)!.ticket;
      if (!isSender && (!ticket || ticket !== sha256(String(headers["hub-ticket"])))) return [403, { cannot: "Only whoever has sent this map, or has asked this question, can take it away." }];
      if (!isSender && answers) return [412, { cannot: "Somebody has answered, so this question stays." }];
      if (headers["if-match"] && headers["if-match"] !== `"${answers}"`) return [412, { cannot: "Something was said there since you have read it." }];
      its.said = its.said.filter((s) => s.at.split("/")[0] !== question);
      return [200, {}];
    }
    const same = its.said.find((s) => s.at === name);
    if (same) return same.locked.equals(body) ? [200, { nth: same.nth }] : [409, { cannot: "Something else has this name already." }];
    if (answer && !isThere) return [404, gone];
    if (body.length > 16 * 1024) return [413, { cannot: "This is too long for a question or an answer." }];
    if (!answer && its.said.filter((s) => !s.at.includes("/")).length >= 100) return [409, { cannot: "A hundred questions are open at this map. As soon as one of them is resolved, there is room for the next." }];
    if (isSender && its.seen === its.last) its.seen++;
    const ticket = answer ? undefined : headers["hub-takes-back"];
    its.said.push({ nth: ++its.last, at: name!, locked: body, ...(typeof ticket === "string" && { ticket }) });
    return [200, { nth: its.last }];
  }

  function act(method: string, where: string, headers: IncomingMessage["headers"], body: Buffer): Says {
    const about = askAt(method, where, headers, body);
    if (about) return about;
    const [, at, opened] = /^\/api\/((?:maps|lists)\/[1-9A-HJ-NP-Za-km-z]{22})(\/opened)?$/.exec(where) ?? [];
    if (!at) return [404, { cannot: "There is nothing here." }];
    const is = hub.there.get(at);
    if (is?.why) return [410, { cannot: is.why }];
    const [proof, asked] = [proofIn(headers), hub.asking.get(at)];
    if (opened && method === "POST") return is ? (is.opened++, [200, {}]) : [404, { cannot: "There is no map here." }];
    if (method === "GET" || method === "HEAD") {
      const isSender = asked?.deletes === sha256(proof ?? "");
      const counts = method === "HEAD" && asked && (isSender || asked.asks === sha256(proof ?? "")) && { "Hub-Questions": `${asked.said.filter((s) => !s.at.includes("/")).length}`, ...(isSender && { "Hub-New": `${asked.said.filter((s) => s.nth > asked.seen).length}` }) };
      return is ? [200, is.locked, { ETag: etagOf(is.locked), ...counts }] : [404, { cannot: "There is no map here." }];
    }
    if (!proof) return [401, { cannot: "Whoever changes something here has to show that it is theirs." }];
    if (method === "PUT" && pass && headers["hub-pass"] !== pass) return [401, { cannot: "This hub takes maps only from people who have its pass." }];
    if (!fits(at.split("/")[1]!, proof)) return [403, { cannot: "This address belongs to somebody else." }];
    if (method === "DELETE") return is ? (hub.there.delete(at), hub.asking.delete(at), [200, {}]) : [404, { cannot: "There is no map here." }];
    if (method !== "PUT") return [405, { cannot: "Nobody can do that here." }];
    if (body.length > MOST) return [413, { cannot: "That is larger than this hub takes." }];
    const [instead, onlyNew] = [headers["if-match"], headers["if-none-match"] === "*"];
    if ((instead && (!is || instead !== etagOf(is.locked))) || (onlyNew && is)) return [412, { cannot: "Something newer stands here." }];
    hub.there.set(at, { locked: body, opened: is?.opened ?? 0 });
    return [200, { room: 99 }];
  }

  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const hub: Hub = {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    there: new Map(),
    asking: new Map(),
    heard: [],
    break: (how, times, which = () => true) => void breaks.push({ how, left: times, which }),
    before: null,
    answers: null,
    close: () => new Promise((closed) => (server.close(() => closed()), server.closeAllConnections())),
  };
  return hub;
}
