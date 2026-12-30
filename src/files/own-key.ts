// Somebody's own key: one file in their home folder, for everything that they send from this computer. It stands in no project, so it can't get into git
// with one. What the text in it means, this part doesn't know.

import path from "node:path";
import { codeOf, pause, textOf, writeDown } from "./keep.ts";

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
