// Something that stands in front of a shared wiki and lets nobody through who hasn't signed in, as a team's own login does. It belongs to the
// tests: it has no passwords, and anybody can pick a name. It passes that name on, as many logins do, and what a wiki makes of it is the wiki's affair.

import { once } from "node:events";
import { createServer, request } from "node:http";

const NAMES = ["Anna", "Ben"];
/** Where it says who has signed in. */
export const NAME_IN = "X-Forwarded-User";

export type Login = { port: number; /** The address of the wiki behind it. */ leadsTo: (wiki: string) => void; /** What every login does after a while: they all have to sign in again. */ runOut: () => void; close: () => Promise<void> };

export async function loginInFront(): Promise<Login> {
  let [wiki, round] = ["", 1];
  const server = createServer((asked, answer) => {
    const signedIn = new RegExp(`round=${round}\\.(\\w+)`).exec(asked.headers.cookie ?? "")?.[1];
    const wantsIn = /^\/sign-in\/(\w+)$/.exec(asked.url ?? "")?.[1];
    if (wantsIn) return void answer.writeHead(303, { "Set-Cookie": `round=${round}.${wantsIn}; Path=/; HttpOnly; SameSite=Lax`, Location: "/" }).end();
    if (asked.url === "/sign-in") return void answer.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(`<!doctype html><title>Sign in</title><h1>Who are you?</h1>${NAMES.map((n) => `<p><a href="/sign-in/${n}">${n}</a></p>`).join("")}`);
    // some lead every request to their own page, and some only say no. This one does both, and neither is an answer of the wiki
    if (!signedIn && asked.method !== "GET") return void answer.writeHead(401, { "Content-Type": "application/json" }).end(`{"error":"Sign in again."}`);
    if (!signedIn) return void answer.writeHead(302, { Location: "/sign-in" }).end();
    const { hostname: host, port } = new URL(wiki);
    const passed = request({ host, port, path: asked.url, method: asked.method, headers: { ...asked.headers, [NAME_IN.toLowerCase()]: signedIn } }, (says) => says.pipe(answer.writeHead(says.statusCode!, says.headers)));
    passed.on("error", () => answer.destroy());
    asked.pipe(passed);
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const at = server.address();
  return {
    port: typeof at === "object" && at ? at.port : 0,
    leadsTo: (address) => (wiki = address),
    runOut: () => round++,
    close: () => new Promise((done) => (server.close(() => done()), server.closeAllConnections())),
  };
}
