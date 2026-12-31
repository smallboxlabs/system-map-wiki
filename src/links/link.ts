// A link to a map: where the hub is, the address there, and behind the # the key that opens it. With one more part behind that, people can also ask.

import { inBytes, KEY, LETTERS, OWN } from "./letters.ts";
import type { No } from "./lock.ts";

/** Ours. Whoever runs one of their own writes its address beside their key. */
export const HUB = "https://systemmapwiki.me";

export type Link = {
  hub: string;
  address: string;
  key: string;
  /** With this one people can ask at the map, too. */
  asks?: string;
  /** Only in the link with which somebody opens a map that they have sent themselves: the proof with which they delete what was asked. */
  deletes?: string;
};

/** The one to give away. What only whoever has sent the map can do never stands in it. */
export const linkTo = ({ hub, address, key, asks }: Link): string => `${hub}/${address}#${key}${asks ? `-${asks}` : ""}`;
/** The one with which somebody opens their own map. It goes to nobody else, and the page takes the last part out of its address at once. */
export const linkForThem = (link: Link & { deletes: string }): string => `${linkTo(link)}~${link.deletes}`;

const ONE = `[${LETTERS}]{22}(?![0-9A-Za-z])`; // an address, or a key
const ADDRESS = new RegExp(`^${ONE}$`);
export const isAddress = (letters: string): boolean => ADDRESS.test(letters);

const NO_LINK = `This is no link to a map. One looks like this: ${HUB}/ and 22 letters, then a # and 22 more.`;
export const NO_KEY = "This link isn't complete. The key is missing, which stands behind the #. Ask for the whole link again.";
export const HALF = "This link isn't complete. A part of what stands behind the - is missing. Ask for the whole link again.";

/** Safe from others on its way. On one's own computer there is no way. */
const IS_SAFE = /^(?:https:\/\/[^/]+|http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)$/;

/**
 * A link, wherever it stands in what somebody has pasted. Mails and chats change one on its way: they put a slash or "?from=chat" in front of the #, or
 * write %23 in its place, and a full stop or a bracket behind the key. Behind the key there can also be a place on the map.
 */
const LINK = new RegExp(`(https?://[^/\\s<>"]+)/(${ONE})(?:/?(?:\\?[^#\\s]*?)?(?:#|%23)(${ONE})(?:-([0-9A-Za-z]+)(?:~([${LETTERS}]{44})(?![0-9A-Za-z]))?)?)?`);

export function readLink(pasted: string): Link | No {
  const [, hub, address, key, asks, deletes] = LINK.exec(pasted) ?? [];
  if (!hub || !address || !IS_SAFE.test(hub)) return { cannot: NO_LINK };
  if (!key || !inBytes(key, KEY)) return { cannot: NO_KEY };
  if (!asks) return { hub, address, key };
  if (!inBytes(asks, KEY)) return { cannot: HALF };
  return { hub, address, key, asks, ...(deletes && inBytes(deletes, OWN) && { deletes }) };
}
