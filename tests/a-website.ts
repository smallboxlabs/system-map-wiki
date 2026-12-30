// A website that has nothing but files, as the one on which everybody can try an example. It finds a page as ours does (nginx: try_files $uri $uri.html
// $uri/index.html), so an address without a file behind it gets a 404.

import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

export const KINDS: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".txt": "text/plain" };

/** "folder" holds all of the website. */
export async function websiteWith(folder: string): Promise<{ address: string; /** Everything that was asked of it, such as "GET /page". */ asked: string[]; close: () => Promise<void> }> {
  const asked: string[] = [];
  const server = createServer((request, answer) => {
    asked.push(`${request.method} ${request.url}`);
    const { pathname } = new URL(request.url!, "http://website");
    const file = [pathname, `${pathname}.html`, `${pathname}/index.html`].map((p) => path.join(folder, p)).find((p) => existsSync(p) && statSync(p).isFile());
    if (!file || request.method !== "GET") return answer.writeHead(file ? 405 : 404).end();
    answer.writeHead(200, { "Content-Type": KINDS[path.extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const close = () => new Promise<void>((done) => (server.close(() => done()), server.closeAllConnections()));
  return { address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, asked, close };
}
