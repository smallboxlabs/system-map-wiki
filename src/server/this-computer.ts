// What everything has in common that the app opens on somebody's own computer.

import { fileURLToPath } from "node:url";
import type { Hono } from "hono";

/** The folder in which the page was built. It is the same from src/server and from dist/server. */
export const PAGE = fileURLToPath(new URL("../../dist/page/", import.meta.url));
export const NOT_BUILT = "The page isn't built yet. In the app's own folder: npm run build";

export const THIS_COMPUTER = "127.0.0.1";
/** The names under which a browser finds this computer. Another name can be made to lead here, too, and gets nothing. */
export const HERE = /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/;

const POLICY = ["default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "img-src 'self'", "connect-src 'self'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"].join("; ");

/** Nothing from elsewhere runs in a page that comes from here, and no other page gets anything of it. */
export function keepsToItself(app: Hono): void {
  app.use(async (c, next) => {
    await next();
    c.header("Content-Security-Policy", POLICY);
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "no-referrer");
    c.header("Cross-Origin-Resource-Policy", "same-origin");
    c.header("Cross-Origin-Opener-Policy", "same-origin");
    if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-cache");
  });
}
