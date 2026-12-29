// What comes with the app itself: its own map, for whoever has none yet, and the folder that a project gets. Both stand beside the code, here and in
// the package.

import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { textsIn } from "./texts.ts";

const APP = fileURLToPath(new URL("../../", import.meta.url)); // the same from src/files and from dist/files
const FOR_A_PROJECT = ".claude/skills/update-map";

/** A project with a copy of the app's own map, for whoever has none yet. They can ask and answer there whatever they like. It goes when the app ends. */
export function copyOfOurs(): string {
  const folder = mkdtempSync(path.join(tmpdir(), "system-map-wiki-"));
  process.once("exit", () => {
    try {
      rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
    } catch {} // somebody has it open. The computer empties its temporary folder itself one day
  });
  for (const end of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(end, () => process.exit()); // otherwise Ctrl+C ends the app without an "exit"
  cpSync(path.join(APP, "system-map"), path.join(folder, "system-map"), { recursive: true });
  return folder;
}

/** A file that a project gets, and what stands at its place now. */
export type Brought = { place: string; stands: "nothing" | "the same" | "something else" };

/** What a project gets. "write" writes only where nothing stands. */
export function forAProject(project: string): { files: Brought[]; write: () => void } {
  const files = Object.entries(textsIn(path.join(APP, FOR_A_PROJECT))).map(([file, text]) => {
    const place = path.join(project, FOR_A_PROJECT, file);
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
