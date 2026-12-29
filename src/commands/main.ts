#!/usr/bin/env node
import { run } from "./run.ts";

// "system-map-wiki check | head" stops listening before everything is said
process.stdout.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code !== "EPIPE") throw e;
});

/** The day where this computer stands. */
function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

process.exitCode = await run(process.argv.slice(2), { folder: process.cwd(), today, say: (text) => console.log(text), complain: (text) => console.error(text) });
