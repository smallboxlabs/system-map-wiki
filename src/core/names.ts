// Finding what somebody meant, also when they didn't write it exactly.

import { allPages, type AnyPage, type SystemMap } from "./map.ts";

/** The name that is nearest to a slip of the pen, when there is one: " Did you mean payment-company?" */
export function didYouMean(name: string, names: readonly string[]): string {
  let best = "";
  let least = Math.max(1, Math.floor(name.length / 4)) + 1;
  for (const other of names) {
    const d = distance(name.toLowerCase(), other, least);
    if (d < least) [best, least] = [other, d];
  }
  return best ? ` Did you mean ${best}?` : "";
}

/** How many letters have to be changed to get from one word to the other. */
function distance(a: string, b: string, enough: number): number {
  if (Math.abs(a.length - b.length) >= enough) return enough;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length]!;
}

/** A page by its address, its file, or its name alone. When there is none, or more than one, a sentence says so. */
export function findPage(map: SystemMap, said: string): { page: AnyPage } | { cannot: string } {
  const among = allPages(map);
  const name = said.trim().replaceAll("\\", "/").replace(/^.*?(?=(?:parts|arrows|events)\/)/, "").replace(/\.md$/, "").replace(/^\/+/, "");
  const found = among.filter((p) => p.page === name);
  if (!found.length) found.push(...among.filter((p) => p.name === name));
  if (found.length === 1) return { page: found[0]! };
  if (found.length > 1) return { cannot: `There is more than one ${name} on this map: ${found.map((p) => p.page).join(", ")}.` };
  return { cannot: `There is no ${name || "such page"} on this map.${didYouMean(name, among.map((p) => p.page)) || didYouMean(name, among.map((p) => p.name))}` };
}
