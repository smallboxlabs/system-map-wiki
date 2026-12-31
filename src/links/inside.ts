// A box of a map can have a map of its own, which somebody else keeps. A link to that one can lie in the box, so that everybody who can read the outer map can look
// inside. It stands in the locked map, beside its files, and nowhere else. Which box leads where, the files say, and what they mean this part doesn't know.

import { isInvitation } from "./keys.ts";
import { isAddress, type Link, linkTo, readLink, yourMapsAt } from "./link.ts";

/** The links by the pages of their boxes: "parts/payments". */
export type Inside = Record<string, string>;
/** Where a box leads, as the files of the map say it: its page, and the address of the other map, without anything that opens it. */
export type Leads = { box: string; at: string };
/** Its two halves: the hub, and the address there. */
export const whereItStands = (at: string): { hub: string; address: string } => ({ hub: at.slice(0, at.lastIndexOf("/")), address: at.slice(at.lastIndexOf("/") + 1) });
/** Without a link somebody opens it from their own maps, and that page gets only the address. */
export const amongYourMaps = (at: string): string => `${yourMapsAt(whereItStands(at).hub)}#${whereItStands(at).address}`;
/** The address behind the # there, when it stands alone. */
export const addressAlone = (hash: string): string | null => (isAddress(hash.slice(1)) ? hash.slice(1) : null);

/**
 * The link in this box, when it leads where the box says. Anybody can have sent the map, so everything else that lies there is passed over: a link to another hub
 * than the one of this map, too, and one that is for a single person.
 */
export function linkInside(inside: Inside | undefined, { box, at }: Leads, hub: string): Link | null {
  const link = readLink((inside && Object.hasOwn(inside, box) && inside[box]) || "");
  if ("cannot" in link || link.window !== undefined || isInvitation(link.secret)) return null;
  return link.hub === hub && at === `${hub}/${link.address}` ? link : null;
}

/** What goes along with the next version of the map. When a box leads somewhere else by now, or isn't there any more, its link goes nowhere. */
export const goAlong = (inside: Inside | undefined, boxes: readonly Leads[], hub: string): Inside =>
  Object.fromEntries(boxes.flatMap((its) => {
    const link = linkInside(inside, its, hub);
    return link ? [[its.box, linkTo(link)]] : [];
  }));
