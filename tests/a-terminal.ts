// Somebody in a terminal, for the tests of what they type there: what it says to them, what it complains about, and how it ends.

import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, expect } from "vitest";
import { run } from "../src/commands/run.ts";
import { copyOf } from "./a-copy.ts";

const made: string[] = [];
afterAll(() => made.forEach((folder) => rmSync(folder, { recursive: true, force: true, maxRetries: 5 })));

/** A new folder in which nothing stands. */
export function empty(what: string): string {
  const folder = realpathSync.native(mkdtempSync(path.join(tmpdir(), `${what} ü `)));
  made.push(folder);
  return folder;
}
/** A project of somebody's own, with the map of an example. */
export function aProject(from = "examples/room-booking"): string {
  const { folder } = copyOf(from);
  made.push(folder);
  return folder;
}

/** Who types it, by their home folder. "answers" is what they say when they are asked, or what they do first, with everything that stands there. Without it nobody is there. "pastes" is what they paste. */
export type By = { home: string; answers?: boolean | ((says: string) => Promise<boolean>); pastes?: string; today?: string; copy?: (text: string) => Promise<void>; browse?: (address: string) => Promise<void>; beside?: (args: readonly string[]) => Promise<{ says: string } | { complains: string }>; window?: { grace?: number; signsIn?: number } };

export async function type(folder: string, args: readonly string[], { home, answers, pastes = "", today = "2026-12-31", ...programs }: By) {
  const [says, complains]: [string[], string[]] = [[], []];
  const ask = answers === undefined ? {} : { ask: async (question: string) => (says.push(question), typeof answers === "function" ? answers(says.join("\n")) : answers) };
  const status = await run([...args], { folder, home, today: () => today, say: (t) => says.push(t), complain: (t) => complains.push(t), paste: async () => pastes, ...ask, ...programs });
  return { status, says: says.join("\n"), complains: complains.join("\n") };
}
/** The same, when nothing goes wrong. */
export async function works(folder: string, args: readonly string[], by: By): Promise<string> {
  const { status, says, complains } = await type(folder, args, by);
  expect([args, status, complains]).toEqual([args, 0, ""]);
  return says;
}
/** The first link in what it says. */
export const linkIn = (says: string): string => {
  const link = /^ {2}(http\S+#\S+)$/m.exec(says)?.[1];
  if (!link) throw new Error(`There is no link in this:\n${says}`);
  return link;
};
/** The line that somebody can type after the yes, word by word. */
export const lineIn = (complains: string): string[] | undefined => /After somebody has read this and said yes: npx system-map-wiki (.+)$/.exec(complains)?.[1]?.split(" ");
