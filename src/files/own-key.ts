// Somebody's own key: one file in their home folder, for everything that they send from this computer. Beside it stand what this computer remembers of each
// map that has gone out, and the links to ask that others have sent them, with the key for the tickets of what they have asked there. None of it stands in a
// project, so it can't get into git with one. What the texts mean, this part doesn't know.

import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, renameSync } from "node:fs";
import path from "node:path";
import { codeOf, keepBeside, pause, takeAway, textOf, whileBusy, writeDown } from "./keep.ts";

export type KeyFile = {
  /** Where it stands, so somebody can copy it. */
  place: string;
  read(): Promise<string | null>;
  /** Writes it where nothing stands yet, and says what stands there afterwards. That can be what another program has written in the same moment. */
  make(text: string): Promise<string>;
  /** Writes something else there, when this still stands there: all of it or nothing. Says whether it did. */
  replace(before: string, text: string): Promise<boolean>;
};

const ONLY_FOR_ME = 0o600;
const linksIn = (home: string) => path.join(home, ".system-map-wiki-links");

export const keyFileIn = (home: string): KeyFile => keyFile(path.join(home, ".system-map-wiki-key.json"));
/** The key from which the tickets for their questions are made, for what they ask at the links of others. It stands beside those links, and has nothing to do with their own one. */
export const ticketsFileIn = (home: string): KeyFile => keyFile(path.join(linksIn(home), "tickets"));

function keyFile(place: string): KeyFile {
  const read = () => textOf(place);
  const make = async (text: string) => {
    try {
      writeDown(place, text, ONLY_FOR_ME);
    } catch (e) {
      if (codeOf(e) !== "EEXIST") throw e;
    }
    for (let left = 50; left > 0 && !(await read()); left--) await pause(20); // whoever was faster may still be writing
    return (await read()) ?? "";
  };
  const replace = async (before: string, text: string) => {
    if ((await read()) !== before) return false;
    const mine = `${place}.${randomUUID()}`;
    try {
      writeDown(mine, text, ONLY_FOR_ME);
      await whileBusy(() => renameSync(mine, place));
      return true;
    } finally {
      await whileBusy(() => takeAway(mine));
    }
  };
  return { place, read, make, replace };
}

/** A link to ask that somebody else has sent, by the address of its map. */
export type LinkFile = { read(): Promise<string | null>; keep(link: string): Promise<void> };

export function linkFileIn(home: string, address: string): LinkFile {
  const folder = linksIn(home);
  return { read: () => textOf(path.join(folder, address)), keep: (link) => keepBeside(folder, address, link, ONLY_FOR_ME) };
}

/** What this computer remembers of each map that was sent, by its address, in case the hub loses it. "all" says of which ones, and "keep" with nothing takes it away. */
export type Remembered = { all(): Promise<string[]>; read(address: string): Promise<string | null>; keep(address: string, text: string | null): Promise<void> };

export function rememberedIn(home: string): Remembered {
  const folder = path.join(home, ".system-map-wiki-sent");
  const all = async () => (existsSync(folder) ? readdirSync(folder) : []).flatMap((file) => (path.extname(file) === ".json" ? [path.basename(file, ".json")] : []));
  return { all, read: (address) => textOf(path.join(folder, `${address}.json`)), keep: (address, text) => keepBeside(folder, `${address}.json`, text, ONLY_FOR_ME) };
}
