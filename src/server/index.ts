// The door between the browser, Claude's calls and the files. It keeps nothing in mind that isn't on the disk: what it remembers of the last
// reading only saves it from reading twice.

import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces } from "node:os";
import { createAdaptorServer } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { type Deed, forOthers, forPrograms, inOneFile, nameIn, nameOfOneFile, type Question, read, readQuestions, type Remark, type SystemMap, whatComesOf, whoWrites } from "../core/index.ts";
import { type Files, isSomebodyElse as isNotTheirs } from "../files/index.ts";
import { HERE, keepsToItself, NOT_BUILT, PAGE, THIS_COMPUTER } from "./this-computer.ts";

export { type AtOneMap, type Deeds, type ForOne, type HowItWent, openForOne, type Sentence, type Sharing, type You } from "./for-one.ts";
export { THIS_COMPUTER } from "./this-computer.ts";

/** The moment it is now, in eight letters. Two never get the same, also when a program asks many things at once. */
export function moments(): () => string {
  let last = 0;
  return () => (last = Math.max(last + 1, Date.now())).toString(36);
}

/**
 * What the page gets: the whole map, what is wrong with it, everything that people have asked, and whether others can open this wiki too. "you" is
 * the name that the team's login gives whoever asks. It is empty when names are typed. "canShare": a window opens here in which somebody sends the map.
 */
export type Everything = { map: SystemMap; wrong: Remark[]; questions: Question[]; shared: boolean; you: string; canShare: boolean };

type Behind = {
  files: Files;
  today: () => string;
  /** A few letters for the name of a question: the later it is, the later they come. */
  moment?: () => string;
  /** The folder in which the page was built. */
  page?: string;
  /** Can everybody open it who can reach this computer, and not only somebody who sits at it? */
  shared?: boolean;
  /** The header in which the team's login says who has signed in. Names come from there then, and nothing gets in without one. Otherwise they are typed. */
  namesFrom?: string;
  /**
   * The day on which somebody has sent this map, which version of it that was, and whether it is there to try. Nothing can be changed here then: what
   * somebody tries stays on their page. The page gets the texts, and reads them itself.
   */
  sent?: { day: string; number?: number; toTry?: true; /** It came in a file, and not with a link. */ isFile?: true; /** And this is the last thing in that file, when its end is missing. */ cutIn?: string };
  /** Which address opens the map inside a box, or why it opens nowhere. Whoever opens this door knows the way there, and the server doesn't. */
  inside?: (box: string) => Promise<{ to: string } | { cannot: string }>;
  /** Opens a window for whoever sits at this computer, in which they send the map and get its links. "looks" is how they see it now, as an address says it, or nothing. The server hears only whether a window has opened. */
  share?: (looks: string) => Promise<{ isOpen: true } | { cannot: string }>;
};

const FIRST_PORT = 4747;
const MOST_BYTES = 256 * 1024;
const IN_NUMBERS = /^\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?$/;

export function door({ files, today, moment = moments(), page = PAGE, shared = false, namesFrom = "", sent, inside, share }: Behind): Hono {
  const app = new Hono();
  const now = readingWhenNew(files, { shared, canShare: share !== undefined });
  const you = (c: Context) => (namesFrom ? nameFrom(c, namesFrom) : "");

  keepsToItself(app);

  // Another name can be made to lead to this computer, and a strange page can send something here. A browser gives both away: the name that was
  // asked for, and the page that asks. A program such as curl says nothing about a page, and may ask, answer and delete like everybody.
  // A shared wiki has the name that stands in the map. In numbers its address needs no name, because numbers can't be made to lead elsewhere.
  app.use(async (c, next) => {
    const host = (c.req.header("host") ?? "").toLowerCase().replace(/:(?:80|443)$/, ""); // a browser leaves these two out, and some logins don't
    const team = shared ? (await now()).all.map.wiki : "";
    const isTheTeams = team.endsWith(`//${host}`);
    if (!HERE.test(host) && !(shared && IN_NUMBERS.test(host)) && !isTheTeams) {
      return no(c, shared ? UNKNOWN : "This wiki is only open on its own computer. For others, somebody has to share it: npx system-map-wiki share");
    }
    const from = c.req.header("origin");
    const ours = isTheTeams ? [team] : [`http://${host}`, team]; // what stands in front can ask under this computer's name, for a page of the team's
    const isStrange = (from !== undefined && !(from && ours.includes(from))) || ["cross-site", "same-site"].includes(c.req.header("sec-fetch-site") ?? "");
    if (isStrange && c.req.path.startsWith("/api/")) return no(c, shared ? `${STRANGE} If this is your team's wiki, the address that you have opened has to stand in ${IN_THE_MAP}` : STRANGE);
    if (namesFrom && !you(c)) return no(c, NAMELESS);
    if (sent && c.req.path.startsWith("/api/") && c.req.path !== "/api/inside") return given(c);
    if (c.req.method === "POST" && !/^application\/json\b/i.test(c.req.header("content-type") ?? "")) return c.json({ cannot: `Send it as JSON, and say so: "Content-Type: application/json".` }, 415);
    await next();
  });
  /** A stranger can have made this map, also so that reading it never ends. So it isn't read here: the page does that, and can stop. */
  const given = async (c: Context) => {
    if (c.req.method !== "GET" || c.req.path !== "/api/map") return no(c, "Somebody has sent this map to look at. Nothing can be changed here.");
    return c.json({ theirs: { ...sent, ...(await files.read()) } });
  };
  app.use(bodyLimit({ maxSize: MOST_BYTES, onError: (c) => c.json({ cannot: "That is more than fits through this door." }, 413) }));

  app.get("/api/map", async (c) => {
    const [{ tag: its, everything, all }, name] = [await now(), you(c)];
    const tag = name ? tagOf(its + name) : its; // somebody else can sign in in the same browser, and for them everything is new
    if (c.req.header("if-none-match")?.replace(/^W\//, "") === tag) return c.body(null, 304, { ETag: tag }); // whatever packs an answer on its way writes W/ before it
    return c.body(name ? JSON.stringify({ ...all, you: name } satisfies Everything) : everything, 200, { ETag: tag, "Content-Type": "application/json; charset=utf-8" });
  });

  /** The whole map in one file. The page hasn't got the texts, only what they mean. */
  app.get("/api/file", async (c) => {
    const texts = await files.read();
    const { map, wrong } = read(texts.map);
    if (wrong.length) return c.json({ cannot: `${wrong.length} ${wrong.length === 1 ? "thing" : "things"} on this map ${wrong.length === 1 ? "is" : "are"} wrong, so it can't be put into one file. Above the map stands what it is.` }, 422);
    const day = today();
    return c.json({ name: nameOfOneFile({ name: map.name, day }), text: inOneFile({ day, ...forOthers(texts, { withAnswers: true, withNames: false }) }, { meaning: map }) });
  });

  app.get("/api/questions", async (c) => c.body((await now()).asked, 200, { "Content-Type": "application/json; charset=utf-8" }));

  /** What somebody sent. What isn't an object says nothing. */
  const objectIn = async (c: Context): Promise<Record<string, unknown>> => {
    const sent: unknown = await c.req.json().catch(() => null);
    return typeof sent === "object" && sent !== null ? (sent as Record<string, unknown>) : {};
  };
  /** The same for a question. When the login says who they are, that is the name, and none has to be sent. */
  const saidIn = async (c: Context): Promise<Record<string, unknown>> => {
    const said = await objectIn(c);
    const name = you(c);
    return name ? { ...said, who: whoWrites((await now()).all.map, name, typeof said.who === "string" ? said.who : "") } : said;
  };

  const done = async (c: Context, deed: Deed) => {
    const made = await files.keep((is) => whatComesOf(read(is.map).map, is.questions, deed, { day: today(), moment: moment() }));
    if ("cannot" in made) return c.json({ cannot: made.cannot, question: made.question }, made.because === "gone" ? 404 : made.because === "newer" ? 409 : 422);
    return c.json({ question: made.question }, "delete" in deed ? 200 : 201);
  };

  app.post("/api/questions", async (c) => {
    const { at, who, words } = await saidIn(c);
    if (typeof at !== "string" || typeof who !== "string" || typeof words !== "string") return c.json({ cannot: `A question says "at", "who" and "words". "at" is the place on the map, such as "arrows/save-this".` }, 400);
    return done(c, { at, who, words });
  });

  app.post("/api/questions/:id{[a-z0-9-]+}/answers", async (c) => {
    const { who, words } = await saidIn(c);
    if (typeof who !== "string" || typeof words !== "string") return c.json({ cannot: `An answer says "who" and "words".` }, 400);
    return done(c, { to: c.req.param("id"), who, words });
  });

  app.delete("/api/questions/:id{[a-z0-9-]+}", async (c) => {
    const answers = c.req.query("answers");
    if (!/^\d+$/.test(answers ?? "")) return c.json({ cannot: `Say how many answers you have read, such as "?answers=2".` }, 400);
    return done(c, { delete: c.req.param("id"), answers: Number(answers) });
  });

  /** Nobody keeps this answer, because a key stands in it. */
  app.post("/api/inside", async (c) => {
    const { box } = await objectIn(c);
    if (typeof box !== "string") return c.json({ cannot: `Say which box, such as {"box": "parts/payments"}.` }, 400);
    const its = inside ? await inside(box) : { cannot: "Nobody here knows what is inside." };
    return c.json(its, "to" in its ? 200 : 404, { "Cache-Control": "no-store" });
  });

  /** Nothing goes by this. Whoever asks for it here gets a window on this computer, and only a click in that one sends anything. */
  app.post("/api/share", async (c) => {
    if (!share) return c.json({ cannot: "This map can't be sent from here." }, 404);
    const { looks } = await objectIn(c);
    const its = await share(typeof looks === "string" ? looks : "");
    return c.json(its, "isOpen" in its ? 200 : 503);
  });

  const index = serveStatic({ root: page, path: "index.html" });
  const notBuilt = (c: Context) => c.text(NOT_BUILT, 500);
  for (const address of ["/", "/questions", "/about", "/instructions", "/looks", "/sm", "/smv", "/open"]) app.get(address, index, notBuilt); // at the last one the page opens a map that stands in a file
  app.get("/:kind{parts|arrows|events|questions}/:name{[a-z0-9-]+}", index, notBuilt);
  app.get("/assets/*", async (c, next) => {
    await next();
    if (c.res.ok) c.header("Cache-Control", "public, max-age=31536000, immutable"); // their names change with what is in them
  });
  app.get("/assets/*", serveStatic({ root: page }));
  app.get("/make.txt", serveStatic({ root: page }));

  app.notFound((c) => c.json({ cannot: "There is nothing here." }, 404));
  app.onError((e, c) => c.json({ cannot: e.message }, 500));
  return app;
}

const NAMELESS = "This wiki gets the names from your team's login, and you have come without one. Open it through the login. If you have done that, the login doesn't pass your name on.";
const STRANGE = "Another web page gets nothing here.";
const IN_THE_MAP = `system-map/map.json, such as "wiki": "https://map.our-team.example".`;
const UNKNOWN = `This wiki doesn't know the name that you have opened it with. Its name stands in ${IN_THE_MAP}`;

/** Nobody gets in with this. A person reads it on the page, and a program under "cannot". */
const no = (c: Context, cannot: string) => (c.req.path.startsWith("/api/") ? c.json({ cannot }, 403) : c.text(cannot, 403));

/**
 * Who has signed in, as the team's login says. Nobody, when there are two names: then one of them is what a browser has sent, and the login has let
 * it through beside its own.
 */
function nameFrom(c: Context, header: string): string {
  const incoming = (c.env as { incoming?: IncomingMessage } | undefined)?.incoming;
  const names = incoming ? (incoming.headersDistinct[header.toLowerCase()] ?? []) : [c.req.header(header) ?? ""];
  return names.length === 1 ? nameIn(inLetters(names[0]!)) : "";
}

/** A header comes as bytes, one sign for each. Most logins mean UTF-8 with them, and some the older letters, in which every byte is one. */
function inLetters(bytes: string): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.from(bytes, "latin1"));
  } catch {
    return bytes;
  }
}

const tagOf = (text: string) => `"${createHash("sha256").update(text).digest("base64url").slice(0, 22)}"`;

type Now = { stamp: string; tag: string; everything: string; all: Everything; asked: string };

/** The map and the questions as they stand now. They are read only when a look says that something is different, and once for all who ask in that moment. */
function readingWhenNew(files: Files, how: Pick<Everything, "shared" | "canShare">): () => Promise<Now> {
  const start = randomBytes(9).toString("base64url"); // so a page that stands open gets everything once more after each start, and looks whether there is a newer page, too
  let last: Now | null = null;
  let reading: Promise<Now> | null = null;

  const readNow = async (): Promise<Now> => {
    const stamp = files.look(); // from before the reading, so whatever changes while it reads is noticed the next time
    const texts = await files.read();
    const [onMap, asked] = [read(texts.map), readQuestions(texts.questions)];
    const wrong = [...inFolder("system-map", onMap.wrong), ...inFolder(".system-map-wiki", asked.wrong)];
    const all: Everything = { map: onMap.map, wrong, questions: asked.questions, ...how, you: "" };
    const everything = JSON.stringify(all);
    return (last = { stamp, tag: tagOf(start + everything), everything, all, asked: `${forPrograms(all.map.name, all.questions)}\n` });
  };

  return async () => {
    for (let round = 0; !last || (round < 5 && files.look() !== last.stamp); round++) await (reading ??= readNow().finally(() => (reading = null)));
    return last;
  };
}

const inFolder = (folder: string, wrong: Remark[]): Remark[] => wrong.map((w) => ({ ...w, file: `${folder}/${w.file}` }));

export const EVERY_WAY_IN = "0.0.0.0";

export type Opened = { /** Where it can be opened, as far as this computer knows. */ addresses: string[]; port: number; close: () => Promise<void> };

/**
 * Opens the door. On somebody's own computer that is at "port", or at the next one that is free and doesn't belong to one of the "others". A shared wiki stands where
 * everybody looks for it, or it says that it can't.
 */
export async function openDoor({ port = FIRST_PORT, others = [], host = THIS_COMPUTER, ...behind }: Behind & { port?: number; others?: readonly number[]; host?: string }): Promise<Opened> {
  const server = createAdaptorServer(door(behind));
  for (let at = port, left = 50; ; at++) {
    if (others.includes(at)) continue;
    try {
      server.listen(at, host);
      await once(server, "listening");
      const is = server.address();
      const taken = typeof is === "object" && is ? is.port : at;
      return {
        addresses: (host === EVERY_WAY_IN ? inTheNetwork() : [host]).map((name) => `http://${name}:${taken}`),
        port: taken,
        close: () => new Promise((done) => {
          server.close(() => done());
          if ("closeAllConnections" in server) server.closeAllConnections();
        }),
      };
    } catch (e) {
      const isTaken = e instanceof Error && "code" in e && ["EADDRINUSE", "EACCES"].includes(String(e.code));
      if (isTaken && behind.shared) throw new Error(`Port ${at} isn't free on this computer. Close what stands there, or take another one.`, { cause: e });
      if (!isTaken || left-- === 0) throw e;
    }
  }
}

/** How a browser comes back from where it was led: "waits" is for how long it can, in thousandths of a second, and "brings" gets what it has with it. When that is good for nothing, somebody reads why. */
type Back = { waits: number; brings: (what: string) => Promise<void> };
const ONCE = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", Connection: "close" };

/**
 * Leads one browser to an address with a key in it, such as the link to a map. Other programs on this computer can read what stands behind a command. So the
 * browser is started with an address of this computer, made by chance and good for one visit, and the key goes to it from here. "came" says whether one came.
 * With "back" it can also come back once, to an address that only the page there hears, as a part of "to". Then it is led to the same page again. "over" is
 * when nobody can come any more. Somebody else with an account on this computer may see that address, too, and be faster. To them it is as any wrong one.
 */
export async function leadOnce(to: string | ((back: string) => string), { patience = 20_000, back, isSomebodyElse = isNotTheirs }: { patience?: number; back?: Back; isSomebodyElse?: typeof isNotTheirs } = {}): Promise<{ address: string; came: Promise<boolean>; over: Promise<void>; close: () => void }> {
  const [there, home] = [aWay(), aWay()];
  let next: "there" | "home" | "nowhere" = "there";
  const leads = (answer: ServerResponse, where: string) => void answer.writeHead(302, { Location: where, ...ONCE }).end();
  const leading = createServer((asked, answer) => {
    const { remotePort: from, localPort: to } = asked.socket;
    const isForThem = from !== undefined && to !== undefined && !isSomebodyElse({ from, to });
    const url = asked.method === "GET" && isForThem ? asked.url! : "";
    if (next === "there" && url === there) {
      next = back ? "home" : "nowhere"; // whoever comes now is too late
      answer.once("close", () => hasCome(true)); // the browser has it, or it has gone away
      return leads(answer, first);
    }
    if (back && next === "home" && url.startsWith(`${home}?`)) {
      next = "nowhere";
      clearTimeout(waiting);
      answer.once("close", end);
      const why = (e: unknown) => void answer.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", ...ONCE }).end(`${e instanceof Error ? e.message : String(e)}\n\nYou come to the map again with the way back of your browser.`);
      return void back.brings(url.slice(home.length + 1)).then(() => leads(answer, whereTo("")), why);
    }
    answer.writeHead(404, { Connection: "close" }).end();
  });
  let hasCome!: (is: boolean) => void;
  let isOver!: () => void;
  const over = new Promise<void>((done) => (isOver = done));
  const end = () => {
    clearTimeout(waiting);
    leading.close();
    leading.closeAllConnections(); // a browser can hold one more open, just in case
    isOver();
  };
  const came = new Promise<boolean>((done) => (hasCome = done)).then((is) => {
    if (!is || !back) end();
    else waiting = (clearTimeout(waiting), setTimeout(end, back.waits));
    return is;
  });
  let waiting = setTimeout(() => hasCome(false), patience);
  leading.listen(0, THIS_COMPUTER);
  await once(leading, "listening");
  const here = `http://${THIS_COMPUTER}:${(leading.address() as AddressInfo).port}`;
  const whereTo = (waits: string) => (typeof to === "string" ? to : to(waits));
  const first = whereTo(back ? here + home : "");
  return { address: here + there, came, over, close: () => (hasCome(false), end()) };
}
const aWay = () => `/${randomBytes(16).toString("base64url")}`;

/** Under which numbers others find this computer. There can be several, one for each network. */
function inTheNetwork(): string[] {
  const all = Object.values(networkInterfaces()).flatMap((of) => of ?? []);
  const others = all.filter((a) => a.family === "IPv4" && !a.internal).map((a) => a.address);
  return others.length ? others : [THIS_COMPUTER];
}
