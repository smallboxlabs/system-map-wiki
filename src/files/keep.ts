// Writes down what people ask and answer, all of it or nothing, and nobody ever sees half a file. It writes into this one folder only, but for
// somebody's own key.

import { randomUUID } from "node:crypto";
import { closeSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";

/** The file of one question, and what it will say. Null: it goes. */
export type Change = { file: string; becomes: string | null };

export const QUESTION = /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/;
const LEFT_BEHIND = 10_000; // whoever began to write so long ago has crashed

export const pause = (most: number) => new Promise((done) => setTimeout(done, 1 + Math.random() * most));

const HOLD = ".writing"; // while a file with this name is there, nobody else writes

/** The folder is there, and git passes it over, so nobody has to tell it to. */
export function makeReady(folder: string): void {
  mkdirSync(folder, { recursive: true });
  if (!lstatSync(folder).isDirectory()) throw new Error(`${path.basename(folder)} leads to another folder. Nothing is written there.`);
  const ignored = path.join(folder, ".gitignore");
  if (!existsSync(ignored)) writeFileSync(ignored, "*\n");
}

/** Lets "make" say what to change, and writes it. Nobody else writes here until that is done, so what "make" has read still holds. */
export async function keep<Made extends { change: Change } | { cannot: string }>(folder: string, make: () => Promise<Made>): Promise<Made> {
  makeReady(folder);
  const hold = path.join(folder, HOLD);
  const me = randomUUID();
  const mine = `${hold}-${me}`;
  await take(hold, me);
  try {
    const made = await make();
    if (!("change" in made)) return made;
    const { file, becomes } = made.change;
    if (!QUESTION.test(file)) throw new Error(`${JSON.stringify(file)} is no name for a question, so nothing is written.`);
    if (becomes !== null) writeDown(mine, becomes);
    if ((await textOf(hold)) !== me) return await keep(folder, make); // it took so long that somebody else has taken over
    await whileBusy(() => (becomes === null ? takeAway(path.join(folder, file)) : renameSync(mine, path.join(folder, file))));
    return made;
  } finally {
    await whileBusy(() => takeAway(mine));
    if ((await textOf(hold)) === me) await whileBusy(() => takeAway(hold));
  }
}

/** What stands beside the questions and is none, in a file of its own that begins with a dot. Null: it goes. "mode" says who may read it. */
export async function keepBeside(folder: string, name: string, text: string | null, mode?: number): Promise<void> {
  const place = path.join(folder, name);
  if (text === null) return whileBusy(() => takeAway(place));
  makeReady(folder);
  const mine = path.join(folder, `${HOLD}-${randomUUID()}`);
  writeDown(mine, text, mode);
  await whileBusy(() => renameSync(mine, place));
}

/** A file that another program has written for this one. "leave" says what still stands in it afterwards. When that is nothing, the file goes. Null, when there is none. */
export async function handedOver(place: string): Promise<{ text: string; leave: (rest: string | null) => Promise<void> } | null> {
  const text = await textOf(place);
  return text === null ? null : { text, leave: (rest) => whileBusy(() => (rest === null ? takeAway(place) : writeFileSync(place, rest))) };
}

/** One file that somebody has named. There is none where a folder stands, either. "make" writes it only where nothing is yet, and says whether it did. */
export const oneFile = (place: string) => ({
  read: () => textOf(place).catch((e: unknown) => (codeOf(e) === "EISDIR" ? null : Promise.reject(e as Error))),
  make(text: string): boolean {
    try {
      writeDown(place, text);
      return true;
    } catch (e) {
      if (codeOf(e) === "EEXIST" || codeOf(e) === "EISDIR") return false;
      throw e;
    }
  },
});

/** Writes a file where nothing stands yet. "mode" says who may read it, where a computer has such a thing. */
export function writeDown(file: string, text: string, mode?: number): void {
  const to = openSync(file, "wx", mode);
  try {
    writeFileSync(to, text); // all of it, also when it takes several goes
    fsyncSync(to);
  } finally {
    closeSync(to);
  }
}

/**
 * Takes a file away, when there is one. Node's own rmSync isn't good enough for that: on Windows it ends the whole program without a word, when somebody else has the
 * file open and there are letters in its name that this Windows can't write in its old alphabet.
 */
export function takeAway(file: string): void {
  try {
    unlinkSync(file);
  } catch (e) {
    if (codeOf(e) !== "ENOENT") throw e;
  }
}
/** The same with a folder, and everything in it. */
export function takeAwayAll(folder: string): void {
  for (const its of readdirSync(folder, { withFileTypes: true })) (its.isDirectory() ? takeAwayAll : takeAway)(path.join(folder, its.name));
  rmdirSync(folder);
}

export const codeOf = (e: unknown) => (e instanceof Error && "code" in e ? e.code : undefined);

/** What stands in a file, or null when there is none. */
export const textOf = (file: string): Promise<string | null> =>
  whileBusy(() => {
    try {
      return readFileSync(file, "utf8");
    } catch (e) {
      if (codeOf(e) === "ENOENT") return null;
      throw e;
    }
  });

/**
 * On Windows a file can't always be read, moved or taken away in the moment in which somebody else has it open. It is over when the time is up and
 * it was tried often enough, because the whole computer can stand still for a while, and then the clock alone says too much.
 */
export async function whileBusy<T>(act: () => T, most = 5000): Promise<T> {
  const until = Date.now() + most;
  for (let left = 20; ; await pause(8))
    try {
      return act();
    } catch (e) {
      if (process.platform !== "win32" || !["EPERM", "EACCES", "EBUSY"].includes(String(codeOf(e))) || (--left < 0 && Date.now() > until)) throw e;
    }
}

/** Makes the file, with our name in it, as soon as there is none. */
async function take(hold: string, me: string): Promise<void> {
  for (; ; await pause(10)) {
    try {
      const to = await whileBusy(() => openSync(hold, "wx"));
      writeFileSync(to, me);
      closeSync(to);
      return;
    } catch (e) {
      if (codeOf(e) !== "EEXIST") throw e;
    }
    const since = statSync(hold, { throwIfNoEntry: false })?.mtimeMs ?? Infinity;
    if (Date.now() - since > LEFT_BEHIND) tidyUp(hold);
  }
}

/** Throws away what a crash has left behind. The file is moved first, so only one of several programs can take it. */
function tidyUp(hold: string): void {
  const away = `${hold}-${randomUUID()}`;
  try {
    renameSync(hold, away);
  } catch {
    return; // somebody else was faster
  }
  const folder = path.dirname(hold);
  for (const name of readdirSync(folder).filter((n) => n.startsWith(`${HOLD}-`))) {
    const file = path.join(folder, name);
    const since = statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? Infinity;
    if (file === away || Date.now() - since > LEFT_BEHIND) takeAway(file);
  }
}
