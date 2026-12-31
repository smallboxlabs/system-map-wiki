// How somebody talks to the hub. It keeps locked packets at addresses, and knows nothing about them. What it says no with is said on.

import type { Kind } from "./keys.ts";
import { LETTERS } from "./letters.ts";
import { LARGER, MOST_BYTES, utf8, versionOf } from "./lock.ts";

export type Hub = {
  /** "https://systemmapwiki.me" */
  address: string;
  /** Some hubs take maps only from people who have a pass. */
  pass?: string | undefined;
};

/** A map stands in the hub for two years after somebody has opened it last. The list of what somebody has sent stays longer. What people ask at a map stands at its address, too. */
export type Place = { hub: Hub; kind: Kind | "questions"; address: string };

export type There = { locked: Uint8Array<ArrayBuffer>; version: string };

const LOCKED = "application/octet-stream";
const PATIENCE = 10_000;
const TRIES = 3;
const SILENT = "The hub doesn't answer. Look whether you are online, and try it again in a moment.";
const TOO_MUCH = "That was a lot in a short time. Try it again in a minute."; // what stands in front of the hub can say it too, and then without words
const LONGEST_NO = 300;
const SOMETHING_ELSE = (status: number) => `${SILENT} Something else has answered (${status}).`;

/** It can be over in a moment. When the hub is full or closed (507 and 503), it says so, and asking again doesn't help. */
const isAHiccup = (status: number) => status >= 500 && ![503, 507].includes(status);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Asks = { proof?: string; locked?: Uint8Array<ArrayBuffer>; headers?: Record<string, string> };

/** Everything that is asked here can be asked twice, and the hub is the same afterwards. So a line that breaks is tried again. */
async function ask(method: "GET" | "HEAD" | "PUT" | "DELETE" | "POST", { hub, kind, address }: Place, { proof, locked, headers }: Asks = {}, more = ""): Promise<Response> {
  const init: RequestInit = {
    method,
    headers: { ...headers, ...(proof && { Authorization: `Bearer ${proof}` }), ...(proof && hub.pass && { "Hub-Pass": hub.pass }), ...(locked && { "Content-Type": LOCKED }) },
    ...(locked && { body: locked }),
    cache: "no-store",
    credentials: "omit",
    redirect: "manual", // a hub answers itself. One of a stranger could send this computer on to something that only this computer can reach
  };
  for (let round = 1; ; round++) {
    try {
      const answer = await fetch(`${hub.address}/api/${kind}/${address}${more}`, { ...init, signal: AbortSignal.timeout(PATIENCE) });
      if (!isAHiccup(answer.status) || round === TRIES) return answer;
    } catch (cause) {
      if (round === TRIES) throw new Error(SILENT, { cause });
    }
    await pause(300 * round);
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

/** Why the hub says no: in its own words, on one line, and behind its name. Something else can answer in its place, such as a page that wants somebody to sign in to a network. */
async function whyNot(answer: Response, { hub }: Place): Promise<Error> {
  const why = await wordsIn(answer).catch(() => null);
  if (!why) return new Error(answer.status === 429 ? TOO_MUCH : SOMETHING_ELSE(answer.status));
  const letters = [...why.replace(/[\s\p{C}]+/gu, " ").trim()];
  return new Error(`${new URL(hub.address).host} says: ${letters.length > LONGEST_NO ? `${letters.slice(0, LONGEST_NO).join("")} …` : letters.join("")}`);
}

async function wordsIn(answer: Response): Promise<string | null> {
  const said: unknown = JSON.parse(new TextDecoder().decode((await upTo(10_000, answer)) ?? new Uint8Array()));
  return typeof said === "object" && said !== null && "cannot" in said && typeof said.cannot === "string" ? said.cannot : null;
}

/** Null, when nothing stands there. When there was something, and we have taken it away, it says why. */
export async function whatStandsAt(place: Place): Promise<There | null> {
  const answer = await ask("GET", place);
  if (answer.status === 404) return null;
  if (!answer.ok || answer.headers.get("content-type") !== LOCKED) throw await whyNot(answer, place);
  const locked = await upTo(MOST_BYTES, answer).catch((cause) => Promise.reject(new Error(SILENT, { cause })));
  if (!locked) throw new Error(LARGER);
  return { locked, version: await versionOf(locked) };
}

/** How many questions are open at a map, and how much has come since whoever has sent it has looked. */
export type Asked = { questions: number; fresh: number };

/**
 * Which version stands there, without getting it. Null, when nothing does, or when we have taken it away. Empty, when the hub doesn't say. With the proof to
 * delete what people ask at this map, it also says how many questions there are. "asked" is null when nobody can ask there.
 */
export async function versionAt(place: Place, deletes?: string): Promise<{ version: string; asked: Asked | null } | { version: null; isTaken: boolean }> {
  const answer = await ask("HEAD", place, { ...(deletes && { proof: deletes }) });
  const [questions, fresh] = ["hub-questions", "hub-new"].map((name) => /^\d{1,9}$/.exec(answer.headers.get(name) ?? "")?.[0]);
  if (answer.ok) return { version: /^(?:W\/)?"([0-9a-f]{64})"$/.exec(answer.headers.get("etag") ?? "")?.[1] ?? "", asked: questions && fresh ? { questions: Number(questions), fresh: Number(fresh) } : null };
  if (answer.status === 404 || answer.status === 410) return { version: null, isTaken: answer.status === 410 };
  throw new Error(answer.status === 429 ? TOO_MUCH : SILENT);
}

/** "instead" is the version that somebody has read. When another one stands there by now, nothing is written, and the answer is no. Null: nothing may stand there yet. */
export async function keep(place: Place, proof: string, locked: Uint8Array<ArrayBuffer>, instead?: string | null): Promise<boolean> {
  const headers: Record<string, string> = instead ? { "If-Match": `"${instead}"` } : instead === null ? { "If-None-Match": "*" } : {};
  const answer = await ask("PUT", place, { proof, locked, headers });
  if (answer.status === 412) return (await versionAt(place)).version === (await versionOf(locked)); // an earlier try got there, and only its answer was lost
  if (!answer.ok) throw await whyNot(answer, place);
  return true;
}

/** It is gone afterwards, also when it was gone before. */
export async function takeAway(place: Place, proof: string): Promise<void> {
  const answer = await ask("DELETE", place, { proof });
  if (!answer.ok && answer.status !== 404 && answer.status !== 410) throw await whyNot(answer, place);
}

/* ---------- what people ask at a map ---------- */

/** From now on people can ask at this map with this link, and with no other. "asks" and "deletes" are hashes of the two proofs. False: this hub has no such map, or it can't keep questions. */
export async function letAsk(place: Place, proof: string, { asks, deletes }: { asks: string; deletes: string }): Promise<boolean> {
  const answer = await ask("PUT", place, { proof, headers: { "Hub-Asks": asks, "Hub-Deletes": deletes } });
  if (answer.status === 404) return false;
  if (!answer.ok) throw await whyNot(answer, place);
  return true;
}

/** One piece of what was said there, as it is locked. An answer stands at "<question>/<answer>". */
export type Said = { nth: number; at: string; locked: Uint8Array<ArrayBuffer> };

const A_NAME = `[${LETTERS}]{22}`;
const AT = new RegExp(`^${A_NAME}(?:/${A_NAME})?$`);
const MOST_SAID = 1_000_000;

/** All of it, in the order in which it came. "seen" is there only for whoever has sent the map: up to this number they have seen it. Null: nobody can ask there with this link. */
export async function whatWasSaid(place: Place, proof: string): Promise<{ said: Said[]; seen?: number } | null> {
  const answer = await ask("GET", place, { proof });
  if (answer.status === 404) return null;
  if (!answer.ok) throw await whyNot(answer, place);
  const its = await upTo(MOST_SAID, answer).then((bytes) => JSON.parse(new TextDecoder().decode(bytes ?? new Uint8Array())) as { said?: unknown; seen?: unknown }).catch(() => ({}) as { said?: unknown; seen?: unknown });
  if (!Array.isArray(its.said)) throw new Error(SOMETHING_ELSE(answer.status));
  return { said: (its.said as unknown[]).flatMap(aPiece), ...(typeof its.seen === "number" && { seen: its.seen }) };
}

/** The hub can be one of a stranger, so nothing is taken for granted. What has no name of a piece is none. */
function aPiece(x: unknown): Said[] {
  const { nth, at, locked } = (x ?? {}) as Record<string, unknown>;
  if (typeof nth !== "number" || typeof at !== "string" || !AT.test(at) || typeof locked !== "string") return [];
  try {
    return [{ nth, at, locked: Uint8Array.from(atob(locked), (letter) => letter.charCodeAt(0)) }];
  } catch {
    return [{ nth, at, locked: new Uint8Array() }];
  }
}

/** Puts one piece there, under a name that nothing else has, and gives its number. With "ticket" somebody can take this question back later. The hub gets only a hash of it. */
export async function say(place: Place, proof: string, at: string, locked: Uint8Array<ArrayBuffer>, ticket?: string): Promise<number> {
  const answer = await ask("PUT", place, { proof, locked, ...(ticket && { headers: { "Hub-Takes-Back": await versionOf(utf8(ticket)) } }) }, `/${at}`);
  if (!answer.ok) throw await whyNot(answer, place);
  const { nth } = (await answer.json().catch(() => ({}))) as { nth?: unknown };
  return typeof nth === "number" ? nth : Infinity; // it is the last one, whatever its number is
}

/** Deletes a question with its answers, as long as it has so many. Says whether it is gone: not when somebody has answered since. Whoever hasn't sent the map needs the ticket for it. */
export async function removeSaid(place: Place, proof: string, question: string, answers: number, ticket?: string): Promise<boolean> {
  const answer = await ask("DELETE", place, { proof, headers: { "If-Match": `"${answers}"`, ...(ticket && { "Hub-Ticket": ticket }) } }, `/${question}`);
  if (answer.status === 412) return false;
  if (!answer.ok && answer.status !== 404) throw await whyNot(answer, place);
  return true;
}

/** Whoever has sent the map has seen everything up to this number. When the hub doesn't hear it, that is no trouble. */
export async function saySeen(place: Place, proof: string, nth: number): Promise<void> {
  await ask("POST", place, { proof }, `/seen/${nth}`).catch(() => {});
}

/** Somebody has the map on their screen. When the hub doesn't hear it, that is no trouble for them. */
export async function sayOpened(place: Place): Promise<void> {
  await ask("POST", place, {}, "/opened").catch(() => {});
}
