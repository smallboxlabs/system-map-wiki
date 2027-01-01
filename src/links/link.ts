// A link to a map: where the hub is, the address there, and behind the # the secret of this one link. Each link to a map has another secret, and only the
// list at the map says what somebody may do there with it.

import type { Hub } from "./hub.ts";
import { isInvitation } from "./keys.ts";
import { inBytes, KEY, LETTERS } from "./letters.ts";
import type { No } from "./lock.ts";

/** Ours. Whoever runs one of their own writes its address beside their key. */
export const HUB = "https://systemmapwiki.me";

export type Link = {
  hub: string;
  address: string;
  /** With the longer one of an invitation somebody gets a place on the list, and no map yet. It is empty when somebody opens a map in a window of their own, and knows no link to it. */
  secret: string;
  /** Only when somebody opens a map that they have sent themselves: the secret of a way in that is theirs alone, and that ends after a week. */
  window?: string;
  /** Where the app waits on the computer that has opened this window, when somebody has to sign in there first. */
  back?: string;
  /** What this browser shows at a map that asks for the login of a company. It never stands in the link. */
  browser?: string | undefined;
};
/** Where somebody asks who has come with it. */
export const hubOf = ({ hub, browser }: Link): Hub => ({ address: hub, browser });

/** The page with all maps of somebody, for a browser that has a key. Ours stands at an address of its own: a browser keeps apart what two addresses have stored in it, and that key lies there. */
export const yourMapsAt = (hub: string): string => (hub === HUB ? "https://my.systemmapwiki.me/" : `${hub}/my`);
/** The hub to which such a page belongs, by where it stands. A page may ask only there, so that is its door. */
export const hubOfPage = (origin: string): { address: string; door?: string } => (`${origin}/` === yourMapsAt(HUB) ? { address: HUB, door: origin } : { address: origin });
/** With this link somebody connects a browser, once. Behind the # stands the open half of a pair that their computer has made for that. */
export const linkToConnect = (hub: string, open: string): string => `${yourMapsAt(hub)}#${open}`;

/** The one to give away. What only whoever has sent the map can do never stands in it. */
export const linkTo = ({ hub, address, secret }: Link): string => `${hub}/${address}#${secret}`;
/** An invitation opens on the page with all maps of whoever has got it, because the key that says yes lies there. All of it goes along, so whoever copies that address has it, too. */
export const linkToSayYes = (link: Link): string => `${yourMapsAt(link.hub)}#${linkTo(link)}`;
/** The one with which somebody opens their own map. It goes to nobody else, and the page takes the last part out of its address at once. */
export const linkForThem = (link: Link & { window: string }): string => `${linkTo(link)}~${link.window}`;
/** The same when they have to sign in first. "back" is the address on this computer at which the app waits for them after that. */
export const linkAndBack = (link: string, back: string): string => `${link}~${new URL(back).port}.${new URL(back).pathname.slice(1)}`;
/** So long it waits there, in thousandths of a second. */
export const WAITS = 20 * 60_000;

const ONE = `[${LETTERS}]{22}(?![0-9A-Za-z])`; // an address, or a secret
const LONGER = `[${LETTERS}]{44}(?![0-9A-Za-z])`; // the secret of an invitation
const ADDRESS = new RegExp(`^${ONE}$`);
export const isAddress = (letters: string): boolean => ADDRESS.test(letters);

const CONNECTS = new RegExp(`^(?:https?://[^/\\s]+/(?:my/?)?(?:\\?[^#\\s]*)?)?(?:#|%23)?(${LONGER})$`);
/** The letters with which a browser is connected, when that is what somebody has pasted: the link, or only what stands behind the #. */
export const toConnect = (pasted: string): string | null => CONNECTS.exec(pasted.trim())?.[1] ?? null;
const ONLY_CONNECTS = "This link opens no map. It connects a browser with the maps of whoever has made it, so open it only in a browser of your own, and only when your own computer shows it.";

const NO_LINK = `This is no link to a map. One looks like this: ${HUB}/ and 22 letters, then a # and 22 more.`;
export const NO_KEY = "This link isn't complete. The key is missing, which stands behind the #. Ask for the whole link again.";

/** Safe from others on its way. On one's own computer there is no way. */
const IS_SAFE = /^(?:https:\/\/[^/]+|http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)$/;
export const isHub = (address: string): boolean => IS_SAFE.test(address) && URL.canParse(address);

/**
 * A link, wherever it stands in what somebody has pasted. Mails and chats change one on its way: they put a slash or "?from=chat" in front of the #, or
 * write %23 in its place, and a full stop or a bracket behind the secret. Behind that there can also be a place on the map.
 */
const LINK = new RegExp(`(https?://[^/\\s<>"]+)/(${ONE})(?:/?(?:\\?[^#\\s]*?)?(?:#|%23)(${ONE}|${LONGER}|(?=~))(?:~(${ONE})(?:~(\\d{1,5})\\.([\\w-]{22})(?![\\w-]))?)?)?`);

export function readLink(pasted: string): Link | No {
  const [, hub, address, secret = "", window = "", port, letters] = LINK.exec(pasted) ?? [];
  if (!hub || !address || !IS_SAFE.test(hub)) return { cannot: toConnect(pasted) ? ONLY_CONNECTS : NO_LINK };
  const isWindow = inBytes(window, KEY) !== null;
  if (!inBytes(secret, KEY) && !isInvitation(secret) && !(secret === "" && isWindow)) return { cannot: NO_KEY };
  const back = letters && Number(port) < 65_536 ? `http://127.0.0.1:${port}/${letters}` : "";
  return { hub, address, secret, ...(isWindow && { window, ...(back && { back }) }) };
}

/**
 * The link that the address of a page is. Only the place where the page stands counts, and no other link somewhere in that address: with one behind a question
 * mark, whoever sends it could lead people anywhere under our name. Where the key of a browser lies, no map opens at all, also not when the page gets there by
 * another way.
 */
export function linkHere({ href, origin, pathname }: { href: string; origin: string; pathname: string }): Link | No {
  const read = readLink(href);
  const [at] = (pathname.split("/")[1] ?? "").split("%23");
  return "cannot" in read || (read.hub === origin && read.address === at && `${origin}/` !== yourMapsAt(HUB)) ? read : { cannot: NO_LINK };
}
