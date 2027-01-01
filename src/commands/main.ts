#!/usr/bin/env node
import { homedir } from "node:os";
import { createInterface } from "node:readline";
import { startBeside, toTheFirst } from "./beside.ts";
import { inTheirBrowser } from "./browser.ts";
import { toTheClipboard } from "./clipboard.ts";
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

/** Whatever isn't a yes is a no, and so is Ctrl+C. */
const ask = (question: string) =>
  new Promise<boolean>((done) => {
    const line = createInterface({ input: process.stdin, output: process.stdout });
    line.on("close", () => done(false));
    line.question(`${question} (y/n) `, (said) => {
      done(/^\s*y(?:es)?\s*$/i.test(said));
      line.close();
    });
  });

const isSomebodyThere = process.stdin.isTTY && process.stdout.isTTY;

/** The first line that comes. Another program can hand it over, and is asked nothing. */
const paste = (question: string) =>
  new Promise<string>((done) => {
    const line = createInterface({ input: process.stdin, ...(isSomebodyThere && { output: process.stdout }) });
    line.on("close", () => done(""));
    line.question(question, (said) => {
      done(said);
      line.close();
    });
  });

const tellsTheFirst = toTheFirst();

process.exitCode = await run(process.argv.slice(2), {
  folder: process.cwd(), home: homedir(), today, paste, browse: inTheirBrowser, copy: toTheClipboard, ...(!tellsTheFirst && { beside: startBeside }),
  say: (says) => (tellsTheFirst ? tellsTheFirst({ says }) : console.log(says)), complain: (complains) => (tellsTheFirst ? tellsTheFirst({ complains }) : console.error(complains)), ...(isSomebodyThere && { ask }),
});
