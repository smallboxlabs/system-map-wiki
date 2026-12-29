// The texts of a folder, by the names of their files.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** The files of a folder by their names, and their texts. */
export type Texts = Record<string, string>;

export const textsIn = (folder: string): Texts => Object.fromEntries(onDisk(folder).map((f) => [f, readFileSync(path.join(folder, f), "utf8")]));

/** Every file in a folder and the folders in it, but what begins with a dot. Links are passed over, because they can lead anywhere. */
export function onDisk(folder: string, inside = ""): string[] {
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
