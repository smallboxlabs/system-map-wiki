// The login of a company that isn't on the internet, for the tests. It is as strict as the real ones: it knows which addresses are registered with it, letter by
// letter, gives a code only once, and the answer for it only to a page that shows what it has begun with. Whoever it has said something about, the pretended hub
// asks here. What the real hub believes of a real login is tried in its own repository.

import { createHash, randomUUID } from "node:crypto";

export type Person = { sub: string } & Record<string, unknown>;
type Answer = { status: number; headers: Record<string, string>; body: string };
export type ALogin = ReturnType<typeof aLogin>;

export const CLIENT = "the-page-of-the-hub";
export const ISSUER = "https://login.example.com/the-company";

export function aLogin({ issuer = ISSUER, pages = [] as string[] } = {}) {
  const [codes, said] = [new Map<string, { page: string; challenge: string; token: string }>(), new Map<string, Record<string, unknown>>()];
  const people = new Map<string, Person>([["Maria", { sub: "maria-7f3a" }], ["Ben", { sub: "ben-19c0" }]]);
  const its = {
    issuer, people, pages, said,
    /** Everything that came, in the order in which it came. */
    heard: [] as { method: string; url: URL; body: string }[],
    isSilent: false, mode: "fragment" as "fragment" | "query",
    /** With which word it lets somebody sign in with another account. Some know only "login". */
    another: "select_account",
    /** What the hub says of it to whoever wants to sign in there. */
    where: { authorize: `${issuer}/authorize`, token: `${issuer}/token` },
    /** A token that says this of somebody. */
    says(person: Person, more: Record<string, unknown>): string {
      const token = randomUUID();
      said.set(token, { iss: issuer, aud: CLIENT, ...person, ...more });
      return token;
    },
    /** What it answers to a browser. */
    answers(method: string, address: string, body = ""): Answer {
      const url = new URL(address);
      its.heard.push({ method, url, body });
      const say = (status: number, what: object | string): Answer => ({ status, headers: { "Content-Type": typeof what === "string" ? "text/html; charset=utf-8" : "application/json", "Access-Control-Allow-Origin": "*" }, body: typeof what === "string" ? what : JSON.stringify(what) });
      if (its.isSilent) return say(503, "Nobody is here right now.");
      if (address.startsWith(its.where.authorize)) return say(...authorize(url.searchParams));
      if (address === its.where.token && method === "POST") return say(...redeem(new URLSearchParams(body)));
      return say(404, "There is nothing here.");
    },
    /** Where somebody comes back who goes to this address and signs in under this name there. Without a name they don't want to. */
    signsIn(address: string, name?: string): string {
      const { body, status } = its.answers("GET", address);
      const back = [...body.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].find(([, , who]) => who === (name ?? "I don't want to"))?.[1];
      if (status !== 200 || !back) throw new Error(`The login says ${status}: ${body}`);
      return back.replaceAll("&amp;", "&");
    },
  };

  /** Somebody signs in with a click on their name. */
  function authorize(asks: URLSearchParams): [number, string] {
    const [client, page, type, scope, state, nonce, challenge] = ["client_id", "redirect_uri", "response_type", "scope", "state", "nonce", "code_challenge"].map((name) => asks.get(name) ?? "") as [string, string, string, string, string, string, string];
    if (client !== CLIENT || !pages.includes(page)) return [400, "<h1>This page isn't registered here.</h1>"];
    const isCode = type === "code" && /^[\w-]{43}$/.test(challenge) && asks.get("code_challenge_method") === "S256";
    if (!scope.split(" ").includes("openid") || !state || !nonce || (!isCode && type !== "id_token")) return [400, "<h1>Something is missing.</h1>"];
    const isBehind = type === "id_token" || asks.get("response_mode") === "fragment";
    const back = (says: Record<string, string>) => `${page}${isBehind ? "#" : "?"}${new URLSearchParams({ ...says, state })}`.replaceAll("&", "&amp;");
    const ways = [...people].map(([name, person]) => {
      const [token, code] = [its.says(person, { nonce }), randomUUID()];
      if (isCode) codes.set(code, { page, challenge, token });
      return `<p><a href="${back(isCode ? { code } : { id_token: token })}">${name}</a></p>`;
    });
    return [200, `<title>The company</title><h1>Sign in at the company</h1><p id="asks">${asks.get("prompt") ?? ""}</p>${ways.join("")}<p><a href="${back({ error: "access_denied", error_description: "They didn't want to." })}">I don't want to</a></p>`];
  }
  function redeem(asks: URLSearchParams): [number, object] {
    const one = codes.get(asks.get("code") ?? "");
    codes.delete(asks.get("code") ?? "");
    const fits = one && asks.get("grant_type") === "authorization_code" && asks.get("client_id") === CLIENT && asks.get("redirect_uri") === one.page && createHash("sha256").update(asks.get("code_verifier") ?? "").digest("base64url") === one.challenge;
    return fits ? [200, { token_type: "Bearer", expires_in: 3600, access_token: randomUUID(), id_token: one.token }] : [400, { error: "invalid_grant", error_description: "This code isn't good any more." }];
  }
  return its;
}

/** From now on whoever asks this login in this process gets its answer. What comes back ends that. */
export function isOnline(login: ALogin): () => void {
  const before = globalThis.fetch;
  globalThis.fetch = async (where, init) => {
    if (!String(where).startsWith(new URL(login.issuer).origin)) return before(where, init);
    const { status, headers, body } = login.answers(init?.method ?? "GET", String(where), String(init?.body ?? ""));
    return new Response(body, { status, headers });
  };
  return () => void (globalThis.fetch = before);
}
