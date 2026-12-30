// How somebody talks to the hub. It keeps locked packets at addresses, and knows nothing about them. What it says no with is said on.

export type Hub = {
  /** "https://systemmapwiki.me" */
  address: string;
  /** Some hubs take maps only from people who have a pass. */
  pass?: string | undefined;
};

/** A map stands in the hub for two years after somebody has opened it last. The list of what somebody has sent stays longer. */
type Kind = "maps" | "lists";
export type Place = { hub: Hub; kind: Kind; address: string };

/** The version is another one whenever something else stands there. */
export type There = { locked: Uint8Array<ArrayBuffer>; version: string };

const LOCKED = "application/octet-stream";
const PATIENCE = 10_000;
const TRIES = 3;
const SILENT = "The hub doesn't answer. Look whether you are online, and try it again in a moment.";
const TOO_MUCH = "That was a lot in a short time. Try it again in a minute."; // what stands in front of the hub can say it too, and then without words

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
    redirect: proof ? "error" : "follow", // a proof and a pass go to the hub, and nowhere else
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

/** Why the hub says no, in its own words. Something else can answer in its place, such as a page that wants somebody to sign in to a network. */
async function whyNot(answer: Response): Promise<Error> {
  const said: unknown = await answer.json().catch(() => null);
  const why = typeof said === "object" && said !== null && "cannot" in said ? said.cannot : null;
  return new Error(typeof why === "string" ? why : answer.status === 429 ? TOO_MUCH : `${SILENT} Something else has answered (${answer.status}).`);
}

/** Null, when nothing stands there. When there was something, and we have taken it away, it says why. */
export async function whatStandsAt(place: Place): Promise<There | null> {
  const answer = await ask("GET", place);
  if (answer.status === 404) return null;
  if (!answer.ok || answer.headers.get("content-type") !== LOCKED) throw await whyNot(answer);
  return { locked: new Uint8Array(await answer.arrayBuffer()), version: answer.headers.get("etag") ?? "" };
}

export async function isThere(place: Place): Promise<boolean> {
  const answer = await ask("HEAD", place);
  if (answer.ok) return true;
  if (answer.status === 404 || answer.status === 410) return false;
  throw new Error(answer.status === 429 ? TOO_MUCH : SILENT);
}

/** "instead" is the version that somebody has read. When another one stands there by now, nothing is written, and the answer is no. Null: nothing may stand there yet. */
export async function keep(place: Place, proof: string, locked: Uint8Array<ArrayBuffer>, instead?: string | null): Promise<boolean> {
  const headers: Record<string, string> = instead ? { "If-Match": instead } : instead === null ? { "If-None-Match": "*" } : {};
  const answer = await ask("PUT", place, { proof, locked, headers });
  if (answer.status === 412) return false;
  if (!answer.ok) throw await whyNot(answer);
  return true;
}

/** It is gone afterwards, also when it was gone before. */
export async function takeAway(place: Place, proof: string): Promise<void> {
  const answer = await ask("DELETE", place, { proof });
  if (!answer.ok && answer.status !== 404 && answer.status !== 410) throw await whyNot(answer);
}

/** Somebody has the map on their screen. When the hub doesn't hear it, that is no trouble for them. */
export async function sayOpened(place: Place): Promise<void> {
  await ask("POST", place, {}, "/opened").catch(() => {});
}
