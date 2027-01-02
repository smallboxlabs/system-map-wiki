// The only part that opens a file. It reads the map, and keeps the questions, and doesn't know what the words in either of them mean.

import { realpathSync, type Stats, statSync } from "node:fs";
import path from "node:path";
import { type Change, handedOver, keep, keepBeside, oneFile, pause, textOf } from "./keep.ts";
import { onDisk, type Texts, textsIn } from "./texts.ts";

export type { Change } from "./keep.ts";
export { handedOver, oneFile };
export { type KeyFile, keyFileIn, type LinkFile, linkFileIn, type Remembered, rememberedIn, ticketsFileIn } from "./own-key.ts";
export { type Brought, bringMap, copyOfOurs, forAProject, whichVersion } from "./ours.ts";
export type { Texts } from "./texts.ts";
export { isSomebodyElse } from "./whose-program.ts";

/** What stands on the disk at one moment: "arrows/save-this.md" on the map, and "why-7f3a.json" with the questions. */
export type OnTheDisk = { map: Texts; questions: Texts };

export type Files = {
  /** The project's folder. */
  folder: string;
  /** Another answer than last time says that something has changed. */
  look(): string;
  read(): Promise<OnTheDisk>;
  /** Reads, lets "make" say what to change about one question, and writes it. One comes after the other, so nobody's words are lost. */
  keep<Made extends { change: Change } | { cannot: string }>(make: (now: OnTheDisk) => Made): Promise<Made>;
  /** The address that this project's map has in the hub, when it was sent there. It stands beside the questions, so git passes it over. */
  address(): Promise<string | null>;
  /** Which version of it was sent from here last, or brought here: its number, or for one from before there were numbers a longer name. Null, when nobody knows. */
  version(): Promise<string | null>;
  /** A few letters that stand for what was sent from here last, when the line broke before anybody here heard whether it has arrived. */
  onItsWay(): Promise<string | null>;
  /** The file in which it stands. */
  addressStands: string;
  keepAddress(address: string | null, version?: string | null, onItsWay?: string): Promise<void>;
  /** The address of somebody else's map, when its files were brought here with a link to ask. The link itself stands only in the home folder. */
  askAt(): Promise<string | null>;
  keepAskAt(address: string): Promise<void>;
};

const MAP = "system-map";
const QUESTIONS = ".system-map-wiki";
const [ADDRESS, ASK] = [".link", ".ask"]; // they begin with a dot, so they are never read as a question
const MOST_TRIES = 50;

/** The folder of the project whose map is here, or the nearest one above. */
export function findProject(from: string): string | null {
  for (let folder = realpathSync.native(from); ; folder = path.dirname(folder)) {
    if (isThere(path.join(folder, MAP, "map.json"), (s) => s.isFile()) || isThere(path.join(folder, MAP, "parts"), (s) => s.isDirectory())) return folder;
    if (path.dirname(folder) === folder) return null;
  }
}

const isThere = (place: string, is: (s: Stats) => boolean) => {
  const s = statSync(place, { throwIfNoEntry: false });
  return s !== undefined && is(s);
};

export function openProject(folder: string): Files {
  const [map, questions] = [path.join(folder, MAP), path.join(folder, QUESTIONS)];

  const look: Files["look"] = () =>
    [map, questions].flatMap((of) => onDisk(of).map((f) => {
      const s = statSync(path.join(of, f), { throwIfNoEntry: false });
      return `${f} ${s?.size} ${s?.mtimeMs} ${s?.ino}`;
    })).join("\n");

  const read: Files["read"] = async () => {
    for (let round = 0; ; round++) {
      const before = look();
      try {
        const now = { map: textsIn(map), questions: textsIn(questions) };
        if (look() === before || round >= MOST_TRIES) return now;
      } catch (e) {
        if (round >= MOST_TRIES) throw e; // somebody has taken a file away, or is writing it
      }
      await pause(3);
    }
  };

  const line = async (n: number, of = ADDRESS) => (await textOf(path.join(questions, of)))?.split("\n")[n]?.trim() || null;

  return {
    folder, look, read, addressStands: path.join(questions, ADDRESS),
    keep: (make) => keep(questions, async () => make(await read())),
    address: () => line(0),
    version: () => line(1),
    onItsWay: () => line(2),
    keepAddress: (address, version, onItsWay) => keepBeside(questions, ADDRESS, address && [address, ...(version || onItsWay ? [version ?? ""] : []), ...(onItsWay ? [onItsWay] : []), ""].join("\n")),
    askAt: () => line(0, ASK),
    keepAskAt: (address) => keepBeside(questions, ASK, `${address}\n`),
  };
}
