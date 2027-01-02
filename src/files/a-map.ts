// Where a project's map stands, and whether a folder has one.

import { type Stats, statSync } from "node:fs";
import path from "node:path";

export const MAP = "system-map";

export const hasAMap = (folder: string) => isThere(path.join(folder, MAP, "map.json"), (s) => s.isFile()) || isThere(path.join(folder, MAP, "parts"), (s) => s.isDirectory());

const isThere = (place: string, is: (s: Stats) => boolean) => {
  const s = statSync(place, { throwIfNoEntry: false });
  return s !== undefined && is(s);
};
