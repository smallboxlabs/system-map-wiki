// The maps that the tests use, read without the app's own files part, so that core can be tested without it.

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { Texts } from "../src/core/map.ts";

export const root = path.join(import.meta.dirname, "..");

/** "project" is a folder in this repository, or one that stands anywhere else. */
export function textsOf(project: string): Texts {
  const folder = path.resolve(root, project, "system-map");
  const files = readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((f) => statSync(path.join(folder, f)).isFile());
  return Object.fromEntries(files.map((f) => [f.split(path.sep).join("/"), readFileSync(path.join(folder, f), "utf8").replace(/\r\n/g, "\n")]));
}

/** What has been asked in an example, one file for each question. */
export function askedIn(project: string): Texts {
  const folder = path.resolve(root, project, ".system-map-wiki");
  return Object.fromEntries(readdirSync(folder).filter((f) => !f.startsWith(".")).map((f) => [f, readFileSync(path.join(folder, f), "utf8").replace(/\r\n/g, "\n")]));
}

export const newspaper = textsOf("examples/newspaper");
export const roomBooking = textsOf("examples/room-booking");
export const oldAndNew = textsOf("examples/old-and-new");
export const webShop = textsOf("tests/maps/web-shop");
/** Here one thing changes another: it has groups, signs and delays. */
export const canteen = textsOf("tests/maps/canteen");
export const ownMap = textsOf(".");

/** One of everything, in few words, for the tests that read a map hundreds of times. */
export const tiny: Texts = {
  "map.json": `{ "format": 1, "name": "Tiny", "opens": "system", "responsible": "the architect", "keptBy": "Claude" }`,
  "parts/system.md": "---\nresponsible for: rooms\n---\n# System\n",
  "parts/page.md": "---\ninside: system\nresponsible for: what people see\ntalk to: Anna\n---\n# Page\n",
  "parts/desk.md": "---\ninside: system\nresponsible for: yes or no\ntalk to: Ben\n---\n# Desk\n\n## Rules\n\n- One yes.\n  - Why: one has to be the first.\n",
  "arrows/a-room.md": "---\nfrom: page\nto: desk\ngets: yes or no\n---\n# Can they have this room?\n\n## What the page can count on\n\n- A yes is said once.\n",
  "events/two-ask.md": "1. One [asks](../arrows/a-room.md).\n2. [The desk](../parts/desk.md) says no to the other.\n\n# Two ask\n",
};

/** Somebody can write one so that reading it takes minutes, and no page of it is longer than a page may be. */
export const neverEnds: Texts = { ...tiny, ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`parts/p${i}.md`, `${tiny["parts/desk.md"]}\n${"*a_ ".repeat(9_900)}\n`])) };

/** The same texts, with something else in one of them. It has to be there, or the test tests nothing. */
export function but(texts: Texts, file: string, old: string | RegExp, now: string): Texts {
  const text = texts[file];
  if (text === undefined) throw new Error(`There is no ${file}`);
  const changed = text.replace(old, () => now);
  if (changed === text) throw new Error(`Nothing has changed in ${file}`);
  return { ...texts, [file]: changed };
}

/** The same texts, with one more, or with more at the end of one. */
export const and = (texts: Texts, file: string, more: string): Texts => ({ ...texts, [file]: (texts[file] ?? "") + more });

export const withWindowsLineEnds = (texts: Texts): Texts => Object.fromEntries(Object.entries(texts).map(([f, t]) => [f, t.replace(/\r?\n/g, "\r\n")]));

/** Which line of a text something stands in, counted from 1. */
export function lineOf(texts: Texts, file: string, words: string): number {
  const lines = (texts[file] ?? "").split("\n");
  const at = lines.findIndex((l) => l.includes(words));
  if (at < 0) throw new Error(`"${words}" doesn't stand in ${file}`);
  return at + 1;
}
