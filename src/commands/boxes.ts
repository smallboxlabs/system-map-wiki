// The boxes of a map that have a map of their own, and the links that lie in them. Whoever can open the map can look inside with such a link, so several commands
// say it: when somebody gets in at the map, when somebody goes, and when a link lies in its box no more.

import { inARow, nameIn, type Part, read, type SystemMap } from "../core/index.ts";
import { type Found, type Leads, type Link, linkInside, linkTo, LONGEST_NAME, type Sent } from "../links/index.ts";
import { calledOf } from "./its-links.ts";
import { short } from "./around.ts";
import type { Them } from "./links.ts";

export type Box = Part & { itsMap: NonNullable<Part["itsMap"]> };
export const boxesOf = (map: SystemMap): Box[] => map.parts.filter((part): part is Box => part.itsMap !== null);
export const leadsOf = (boxes: readonly Box[]): Leads[] => boxes.map(({ page, itsMap }) => ({ box: page, at: itsMap.at }));
/** Their names, as somebody reads them in a sentence. */
export const namesOf = (boxes: readonly Box[]): string => inARow(boxes.map(({ title }) => `"${title}"`));

const BEGINNING = 10_000; // there stands what a box says about itself
/** Boxes of a map that was sent, by their pages. A stranger can have made that map so that reading it never ends, so nothing else of it is read here. */
export function boxesThere({ map: texts }: Pick<Sent, "map">, pages: readonly string[]): Box[] {
  const files = ["map.json", ...pages.map((page) => `${page}.md`)].filter((file) => Object.hasOwn(texts, file));
  const { map } = read(Object.fromEntries(files.map((file) => [file, texts[file]!.slice(0, BEGINNING)])));
  return boxesOf(map).map((box) => ({ ...box, title: [...nameIn(box.title)].slice(0, LONGEST_NAME).join("") }));
}

export type Open = { box: Box; link: Link };
/** Those in which a link lies that counts. */
export const openBoxes = (sent: Pick<Sent, "map" | "inside">, hub: string): Open[] =>
  boxesThere(sent, Object.keys(sent.inside ?? {})).flatMap((box) => {
    const link = linkInside(sent.inside, { box: box.page, at: box.itsMap.at }, hub);
    return link ? [{ box, link }] : [];
  });
/** The same of one of their maps, as it stands there now. */
export async function openBoxesAt({ me, one }: { me: Them; one: Found }): Promise<Open[]> {
  const sent = await me.asItStands(one.address);
  return sent ? openBoxes(sent, one.hub || me.hub.address) : [];
}

/** For whoever lets somebody in at a map: where else they get in with that. */
export const alsoInside = (open: readonly Open[]): string => (open.length ? ` They can also look inside ${namesOf(open.map(({ box }) => box))}, because a link lies there.` : "");
/** And for whoever lets somebody in no more. */
export const stillInside = (open: readonly Open[]): string =>
  open.map(({ box }) => `\n\nWhoever has kept the link in "${box.title}" can still look inside there. In the folder of this map, this puts another one in: npx system-map-wiki inside ${box.page} --to-read`).join("");

/** The beginning of the name that a link has on the list of the other map, when it was made for a box. */
export const FOR_A_BOX = 'Inside "';
/** What becomes of a link that lies in its box no more. One that was made for the box ends, and every other one goes on, because it can be in other hands, too. */
export async function itLeaves(me: Them, link: Link): Promise<string> {
  const its = (await me.links(link.address).catch(() => [])).find((one) => one.link === linkTo(link)); // it can be a map at which they have no place
  if (!its) return "still opens that map for whoever has kept it, and only whoever keeps that map can end it.";
  const toEnd = `To end it: npx system-map-wiki links ${short(link)} --end ${its.name ? its.way : `"${calledOf(its)}"`}`;
  if (!its.name.startsWith(FOR_A_BOX)) return `goes on, because it wasn't made for the box, and others can have it, too. ${toEnd}`;
  return me.endLink(link.address, its.way, { withQuestions: false }).then(({ but }) => `opens nothing any more.${but ? ` ${but}` : ""}`, (e: Error) => `still opens that map. ${e.message} ${toEnd}`);
}
/** The same for all that have lain in the boxes of a map, when nothing else says which ones are meant. */
export async function theyLeave(me: Them, open: readonly Open[]): Promise<string[]> {
  const says: string[] = [];
  for (const { box, link } of open) says.push(`The link that lay in "${box.title}" ${await itLeaves(me, link)}`);
  return says;
}
