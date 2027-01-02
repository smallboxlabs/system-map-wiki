// At which port of this computer the wiki of each map stands. A browser keeps apart what two addresses have stored in it, so every map keeps its own. In the home
// folder there is one file for each port, and in it the folder of the project. When a map isn't there any more, its port is free for another one.

import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { hasAMap } from "./a-map.ts";
import { keepBeside, oneFile } from "./keep.ts";

export type Ports = {
  /** The port of the map in this folder, if it has one yet, and those of all the others. For what stands in no folder, "" gives all. */
  of(folder: string): Promise<{ its: number | null; others: number[] }>;
  /** From now on it has this one, when it has none yet. */
  keep(folder: string, port: number): Promise<void>;
  /** The folders of all maps that have one, as long as they are there. */
  folders(): Promise<string[]>;
};

const ONLY_FOR_ME = 0o600;
const isAPort = (name: string) => /^[1-9]\d{3,4}$/.test(name) && Number(name) >= 1024 && Number(name) <= 65_535;

export function portsIn(home: string): Ports {
  const stand = path.join(home, ".system-map-wiki-ports");
  const all = async () => {
    const files = (existsSync(stand) ? readdirSync(stand) : []).filter(isAPort);
    const each = await Promise.all(files.map(async (name) => ({ port: Number(name), of: (await oneFile(path.join(stand, name)).read())?.trim() ?? "" })));
    return each.filter(({ of: its }) => path.isAbsolute(its) && hasAMap(its)).sort((a, b) => a.port - b.port);
  };
  const of: Ports["of"] = async (folder) => {
    const now = await all();
    return { its: now.find((one) => one.of === folder)?.port ?? null, others: now.flatMap((one) => (one.of === folder ? [] : [one.port])) };
  };
  const keep: Ports["keep"] = async (folder, port) => {
    if ((await of(folder)).its === null) await keepBeside(stand, String(port), `${folder}\n`, ONLY_FOR_ME);
  };
  return { of, keep, folders: async () => (await all()).map((one) => one.of) };
}
