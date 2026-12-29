// The only part that opens a file. It reads the map, and keeps the questions, and doesn't know what the words in either of them mean.

import { readdirSync, readFileSync, realpathSync, type Stats, statSync } from "node:fs";
import path from "node:path";
import { type Change, keep, pause } from "./keep.ts";

export type { Change } from "./keep.ts";

/** The files of a folder by their names, and their texts. */
export type Texts = Record<string, string>;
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
};

const MAP = "system-map";
const QUESTIONS = ".system-map-wiki";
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

  return { folder, look, read, keep: (make) => keep(questions, async () => make(await read())) };
}

const textsIn = (folder: string): Texts => Object.fromEntries(onDisk(folder).map((f) => [f, readFileSync(path.join(folder, f), "utf8")]));

/** Every file in a folder and the folders in it, but what begins with a dot. Links are passed over, because they can lead anywhere. */
function onDisk(folder: string, inside = ""): string[] {
  let entries;
  try {
    entries = readdirSync(path.join(folder, inside), { withFileTypes: true });
  } catch {
    return []; // it isn't there, or not for us
  }
  return entries.filter((e) => !e.name.startsWith(".")).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => {
    const name = inside ? `${inside}/${e.name}` : e.name;
    return e.isFile() ? [name] : e.isDirectory() ? onDisk(folder, name) : [];
  });
}
