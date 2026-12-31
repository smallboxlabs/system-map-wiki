// Somebody's own key: one file in their home folder, for everything that they send from this computer. And the links to ask that others have sent them,
// because a key stands in each of those too. None of it stands in a project, so it can't get into git with one. What the texts mean, this part doesn't know.

import path from "node:path";
import { codeOf, keepBeside, pause, textOf, writeDown } from "./keep.ts";

export type KeyFile = {
  /** Where it stands, so somebody can copy it. */
  place: string;
  read(): Promise<string | null>;
  /** Writes it where nothing stands yet, and says what stands there afterwards. That can be what another program has written in the same moment. */
  make(text: string): Promise<string>;
};

const ONLY_FOR_ME = 0o600;

export function keyFileIn(home: string): KeyFile {
  const place = path.join(home, ".system-map-wiki-key.json");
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
  return { place, read, make };
}

/** A link to ask that somebody else has sent, by the address of its map. */
export type LinkFile = { read(): Promise<string | null>; keep(link: string): Promise<void> };

export function linkFileIn(home: string, address: string): LinkFile {
  const folder = path.join(home, ".system-map-wiki-links");
  return { read: () => textOf(path.join(folder, address)), keep: (link) => keepBeside(folder, address, link, ONLY_FOR_ME) };
}
