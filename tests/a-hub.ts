// A hub that isn't on the internet, for the tests of whoever talks to one. It keeps to what the map promises under "Keep this locked map" and "What
// stands at this address?", and says what it was sent. The real one has a repository of its own, and is tried there with this app.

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
/** Something that goes wrong on the way: before the hub has heard anything, or after it has done it and before anybody hears that. */
export type Breaks = "before" | "after";

export type Hub = {
  address: string;
  /** Everything that stands there now: "maps/7Fq..." */
  there: Map<string, There>;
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

/** "page" is the folder of the built page, for a hub that somebody opens in a browser. */
export async function aHub({ pass = "", page = "" } = {}): Promise<Hub> {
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

  type Said = [number, object | Buffer, Record<string, string>?];
  function act(method: string, where: string, headers: IncomingMessage["headers"], body: Buffer): Said {
    const [, at, opened] = /^\/api\/((?:maps|lists)\/[1-9A-HJ-NP-Za-km-z]{22})(\/opened)?$/.exec(where) ?? [];
    if (!at) return [404, { cannot: "There is nothing here." }];
    const is = hub.there.get(at);
    if (is?.why) return [410, { cannot: is.why }];
    const proof = /^Bearer ([1-9A-HJ-NP-Za-km-z]{44})$/.exec(headers.authorization ?? "")?.[1];
    if (opened && method === "POST") return is ? (is.opened++, [200, {}]) : [404, { cannot: "There is no map here." }];
    if (method === "GET" || method === "HEAD") return is ? [200, is.locked, { ETag: etagOf(is.locked) }] : [404, { cannot: "There is no map here." }];
    if (!proof) return [401, { cannot: "Whoever changes something here has to show that it is theirs." }];
    if (method === "PUT" && pass && headers["hub-pass"] !== pass) return [401, { cannot: "This hub takes maps only from people who have its pass." }];
    if (!fits(at.split("/")[1]!, proof)) return [403, { cannot: "This address belongs to somebody else." }];
    if (method === "DELETE") return is ? (hub.there.delete(at), [200, {}]) : [404, { cannot: "There is no map here." }];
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
    heard: [],
    break: (how, times, which = () => true) => void breaks.push({ how, left: times, which }),
    before: null,
    answers: null,
    close: () => new Promise((closed) => (server.close(() => closed()), server.closeAllConnections())),
  };
  return hub;
}
