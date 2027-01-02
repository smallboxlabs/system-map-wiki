// What the app brings along: its own map, for whoever has none yet, and the folder that a project gets. Both stand beside the code, here and in the
// package. And a map that somebody has sent, when they want its files again.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeReady, QUESTION, takeAwayAll } from "./keep.ts";
import { type Texts, textsIn } from "./texts.ts";

const APP = fileURLToPath(new URL("../../", import.meta.url)); // the same from src/files and from dist/files
const FOR_A_PROJECT = ".claude/skills/update-map"; // where it stands in the app

/** Which version of the app this is: "0.2.0". */
export const whichVersion = (): string => (JSON.parse(readFileSync(path.join(APP, "package.json"), "utf8")) as { version: string }).version;

/** A project with a copy of the app's own map, for whoever has none yet. They can ask and answer there whatever they like. It goes when the app ends. */
export function copyOfOurs(): string {
  const folder = mkdtempSync(path.join(tmpdir(), "system-map-wiki-"));
  process.once("exit", () => {
    for (let left = 4; left > 0; left--)
      try {
        return takeAwayAll(folder);
      } catch {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100); // somebody has it open. Nothing else can wait here any more, and one day the computer empties its temporary folder itself
      }
  });
  for (const end of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(end, () => process.exit()); // otherwise Ctrl+C ends the app without an "exit"
  bringMap(folder, { "system-map": textsIn(path.join(APP, "system-map")) }); // Node's own way to copy a folder writes it somewhere else on Windows, when its name has a letter such as "ü"
  return folder;
}

type Folders = { "system-map": Texts; ".system-map-wiki"?: Texts };

/** The only names that the files of a map have, and those of its questions. What comes from elsewhere is written under no other. */
const NAMES: Record<keyof Folders, RegExp> = {
  "system-map": /^(?:map\.json|places\.json|words\.md|instructions\.md|(?:parts|arrows|events)\/[a-z0-9]+(?:-[a-z0-9]+)*\.md)$/,
  ".system-map-wiki": QUESTION,
};
/** An AI takes these for its own instructions, wherever they stand. No page of a map can have such a name. */
const FOR_AN_AI = /(?:^|\/)(?:claude|agents|gemini)\.md$/;

/** Writes a whole map, by the names of its folders. Only where none of those folders stands yet. */
export function bringMap(to: string, folders: Folders): void {
  for (const folder of Object.keys(folders)) if (existsSync(path.join(to, folder))) throw new Error(`There is a folder ${folder} here already, and nothing is written over it. Do this in an empty folder.`);
  for (const [folder, texts] of Object.entries(folders) as [keyof Folders, Texts][]) {
    const its = Object.entries(texts).filter(([name]) => NAMES[folder].test(name) && !FOR_AN_AI.test(name));
    if (folder === ".system-map-wiki" && its.length) makeReady(path.join(to, folder));
    for (const [name, text] of its) {
      const place = path.join(to, folder, name);
      mkdirSync(path.dirname(place), { recursive: true });
      writeFileSync(place, text, { flag: "wx" });
    }
  }
}

/** A file that a project gets, and what stands at its place now. */
export type Brought = { place: string; stands: "nothing" | "the same" | "something else" };

/** What a project gets, and into which of its folders. "write" writes only where nothing stands. */
export function forAProject(project: string, folder: string): { files: Brought[]; write: () => void } {
  const files = Object.entries(textsIn(path.join(APP, FOR_A_PROJECT))).map(([file, text]) => {
    const place = path.join(project, folder, file);
    return { place, text, stands: whatStands(place, text) };
  });
  const write = () => {
    for (const { place, text } of files.filter((f) => f.stands === "nothing")) {
      mkdirSync(path.dirname(place), { recursive: true });
      writeFileSync(place, text, { flag: "wx" }); // never over a file, also when somebody has made it a moment ago
    }
  };
  return { files, write };
}

function whatStands(place: string, ours: string): Brought["stands"] {
  let its: string;
  try {
    its = readFileSync(place, "utf8");
  } catch (e) {
    if (e instanceof Error && "code" in e && (e.code === "ENOENT" || e.code === "ENOTDIR")) return "nothing";
    throw e;
  }
  return lines(its) === lines(ours) ? "the same" : "something else";
}

/** Git gives them other ends on Windows. */
const lines = (text: string) => text.replace(/\r\n/g, "\n");
