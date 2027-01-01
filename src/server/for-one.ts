// A window for whoever sits at this computer, and for nobody else. It is for what no terminal may show, because an AI reads there too: somebody's spare key.
// The page comes from the app itself, and what stands in it comes only to whoever has the key of this one visit.

import { randomBytes, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import type { ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { createAdaptorServer } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HERE, keepsToItself, NOT_BUILT, PAGE, THIS_COMPUTER } from "./this-computer.ts";

/** What stands in that window when it opens. "is" says how it is with their spare key, and with this computer. */
export type You = {
  /**
   * "here": the spare key can still be shown. "paper": somebody has written it down, and it isn't on this computer any more. "none": their own key is older than
   * any spare one. "new": this computer has no key at all. "out": it was locked out, on that day.
   */
  is: "here" | "paper" | "none" | "new" | "out";
  day?: string;
  /** The names of the maps at which the computer that they have locked out still gets in, because these couldn't be reached. */
  waits: string[];
  /** The browsers that they have connected, such as the one on their phone. "isLeaving": it is out, but at some map that couldn't be reached. Null: the hub doesn't say. Whoever has no key here has none. */
  browsers?: { id: string; name: string; since: string; isLeaving: boolean }[] | null;
  /** They have another spare key, because they couldn't find the one from before. It counts from this day on, or since then when it "counts" already. "isHere": it still lies on this computer. */
  next?: { from: string; counts: boolean; isHere: boolean };
  /** Something that needs the spare key once, and for which this window was opened. Then nothing else stands in it. */
  only?: { title: string; says: string; does: string };
};
/** Something that they have to know, and what they can type then. */
export type Sentence = { says: string; /** It stands behind "npx system-map-wiki". */ type?: string };
/**
 * How it has gone at one map, when all of their places got another key. "says" is what has come there since this computer has looked last, and what isn't right there.
 * "people" are all others who get in there, and whoever has the lost computer "knows" so many links to it.
 */
export type AtOneMap = { name: string; /** Its short name, for a command. */ short: string; is: "moved" | "no way in" | "not yet" | "given up"; says: Sentence[]; people: string[]; knows: number };
/** "says" is about all of it: which maps aren't on their list any more, and why one still waits. "tookOver": until now they had only a browser, and that one is out. */
export type HowItWent = { you: You; maps: AtOneMap[]; says: string[]; tookOver?: true };

/** What the page can ask for, by its name. What comes back goes to the page as it is, and an error as a sentence. When "isOver" stands in it, nothing is left to do there, and the window ends with that answer. */
export type Deeds = Record<string, (said: Record<string, unknown>) => Promise<object>>;

export type ForOne = { /** Where it can be opened, with the key of this visit in it. It stands behind no command: the browser is led there. */ address: string; /** It is closed again, and nothing is being done any more. */ over: Promise<void>; close: () => void };

const MOST_BYTES = 4 * 1024;

/** "patience" is how long it waits for the page, and "grace" how long after it has gone. Somebody can load it anew. */
export async function openForOne(does: Deeds, { page = PAGE, patience = 30_000, grace = 3_000 }: { page?: string; patience?: number; grace?: number } = {}): Promise<ForOne> {
  const key = randomBytes(16).toString("base64url");
  const pages = new Set<ReadableStreamDefaultController>(); // the open ones, and there can be a second one while somebody loads it anew
  let [busy, waiting] = [0, undefined as NodeJS.Timeout | undefined];
  let end!: () => void;
  const over = new Promise<void>((done) => (end = done)).then(async () => {
    clearTimeout(waiting);
    const isClosed = new Promise((done) => server.close(done));
    for (const to of pages) to.close();
    const hangs = setTimeout(() => "closeAllConnections" in server && server.closeAllConnections(), 500); // whoever hasn't read to the end by then
    await isClosed;
    clearTimeout(hangs);
  });
  const lookAgain = (after: number) => {
    clearTimeout(waiting);
    if (!pages.size && !busy) waiting = setTimeout(end, after);
  };

  const app = new Hono();
  keepsToItself(app);
  app.use(async (c, next) => (HERE.test((c.req.header("host") ?? "").toLowerCase()) ? next() : c.text("This window is only open on its own computer.", 403)));
  app.use("/you/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    return isIt(c.req.header("authorization") ?? "", `Bearer ${key}`) ? next() : c.json({ cannot: "This window is only for whoever has opened it." }, 403);
  });
  app.use(bodyLimit({ maxSize: MOST_BYTES, onError: (c) => c.json({ cannot: "That is more than fits through this door." }, 413) }));

  /** It goes on for as long as the page is open. So both hear when the other one has gone. */
  app.get("/you/here", (c) => {
    clearTimeout(waiting);
    const start = (to: ReadableStreamDefaultController) => {
      pages.add(to);
      (c.env as { outgoing: ServerResponse }).outgoing.once("close", () => (pages.delete(to), lookAgain(grace)));
      to.enqueue(new TextEncoder().encode("here\n"));
    };
    return c.body(new ReadableStream({ start }), 200, { "Content-Type": "text/plain", Connection: "close" });
  });
  app.post("/you/:deed", async (c) => {
    const deed = Object.hasOwn(does, c.req.param("deed")) ? does[c.req.param("deed")]! : null;
    if (!deed) return c.json({ cannot: "There is nothing here." }, 404);
    const said: unknown = await c.req.json().catch(() => null);
    busy++;
    clearTimeout(waiting);
    try {
      const its = await deed(typeof said === "object" && said !== null ? (said as Record<string, unknown>) : {});
      if ("isOver" in its) (c.env as { outgoing: ServerResponse }).outgoing.once("finish", end);
      return c.json(its);
    } catch (e) {
      return c.json({ cannot: e instanceof Error ? e.message : String(e) }, 422);
    } finally {
      busy--;
      lookAgain(grace);
    }
  });
  app.get("/", serveStatic({ root: page, path: "you.html" }), (c: Context) => c.text(NOT_BUILT, 500));
  app.get("/assets/*", serveStatic({ root: page }));
  app.notFound((c) => c.json({ cannot: "There is nothing here." }, 404));

  const server = createAdaptorServer(app);
  server.listen(0, THIS_COMPUTER);
  await once(server, "listening");
  lookAgain(patience);
  return { address: `http://${THIS_COMPUTER}:${(server.address() as AddressInfo).port}/#${key}`, over, close: end };
}

const isIt = (said: string, key: string) => said.length === key.length && timingSafeEqual(Buffer.from(said), Buffer.from(key));
