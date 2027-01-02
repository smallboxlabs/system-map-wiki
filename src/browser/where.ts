// Which page an address opens, and in which picture:
//
//   /arrows/save-this                    an arrow, in the outermost picture that shows it
//   /arrows/save-this?inside=warehouse   the same one, for somebody who has looked inside a part
//   /questions/why-7f3a                  a question, at the place where somebody asked it
//   /questions                           all of them
//   /about                               how to read the map, and how it stays up to date
//   /instructions                        what belongs on it, and how it changes
//   /looks                               how somebody wants to see it
//   /sm                                  the whole map as plain text, and nothing else
//   /smv                                 how somebody sees it now, as a small file, and nothing else
//
// Behind all of that an address can say how somebody should see the map, as in /arrows/save-this?junctions=1&green=desired-outcomes. That opens the same page, and looks.ts reads it.

import { openFor, opensAt, pageAt, partNamed, type Question, type SystemMap } from "../core/index.ts";

/** These have an address, and no place on the map. They open beside the picture, and it stays as it was. */
export const BESIDE = ["about", "instructions", "looks"];
/** These take the place of everything: the whole map as text, and how somebody sees it. */
export const AS_TEXT = "sm";
export const AS_SEEN = "smv";

/** The map, and as much of a question as leads to its place. It can be one that is gone. */
export type Known = { map: SystemMap; questions: readonly Pick<Question, "id" | "at" | "words">[] };
type Where = {
  /** The page of the map, nothing for the first one, and what the address says when there is no such page. */
  page: string;
  /** The question that the address names. */
  question: string;
  /** The part whose inside the picture shows. */
  part: string | null;
};

/** "open" is the part that stands open already. */
export function whereIs({ map, questions }: Known, address: string, open: string | null = null): Where {
  const { pathname, searchParams } = new URL(`http://map${address}`);
  const said = pathname.replace(/^\/|\/$/g, "");
  const question = /^questions\/(.+)$/.exec(said)?.[1] ?? "";
  const page = questions.find((q) => q.id === question)?.at ?? said;
  const known = pageAt(map, page);
  const inside = searchParams.get("inside") ?? open;
  if (known) return { page, question, part: openFor(map, known, inside) };
  return { page: said, question, part: (said && partNamed(map, inside)?.name) || opensAt(map) };
}

/** An address without everything that it says besides its page and its picture. */
export function pageOnly(address: string): string {
  const { pathname, searchParams } = new URL(`http://map${address}`);
  const inside = searchParams.get("inside");
  return pathname + (inside === null ? "" : `?inside=${encodeURIComponent(inside)}`);
}

/** The address of a page, or of a question. It says which part is open only when it wouldn't open there by itself. */
export const addressOf = (known: Known, page: string, part: string | null): string => `/${page}${part === whereIs(known, `/${page}`).part ? "" : `?inside=${part}`}`;

/** What stands in a link to an address. "folder" is what comes before it: nothing, when the wiki has an address to itself, as every team's has. */
export const linkTo = (folder: string, address: string): string => (folder ? folder + address.replace(/^\/(?=$|\?)/, "") : address);

/** The address that a link leads to, or null when it leads out of the wiki. */
export function addressIn(folder: string, link: string): string | null {
  if (!link.startsWith(folder)) return null;
  const rest = link.slice(folder.length);
  if (rest.startsWith("/")) return rest;
  return folder && /^(?:$|\?)/.test(rest) ? `/${rest}` : null;
}

/** Where somebody comes who looks inside a part: the first page, or the page of that part. */
export const insideOf = (map: SystemMap, part: string | null): string => (part === opensAt(map) ? "/" : addressOf({ map, questions: [] }, `parts/${part}`, part));
