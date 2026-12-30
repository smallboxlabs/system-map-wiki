// A link to a map: where the hub is, the address there, and behind the # the key that opens it.

import { inBytes, KEY, LETTERS } from "./letters.ts";
import type { No } from "./lock.ts";

/** Ours. Whoever runs one of their own writes its address beside their key. */
export const HUB = "https://systemmapwiki.me";

export type Link = { hub: string; address: string; key: string };

export const linkTo = ({ hub, address, key }: Link): string => `${hub}/${address}#${key}`;

const ONE = `[${LETTERS}]{22}(?![0-9A-Za-z])`; // an address, or a key
const ADDRESS = new RegExp(`^${ONE}$`);
export const isAddress = (letters: string): boolean => ADDRESS.test(letters);

const NO_LINK = `This is no link to a map. One looks like this: ${HUB}/ and 22 letters, then a # and 22 more.`;
export const NO_KEY = "This link isn't complete. The key is missing, which stands behind the #. Ask for the whole link again.";

/** Safe from others on its way. On one's own computer there is no way. */
const IS_SAFE = /^(?:https:\/\/[^/]+|http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)$/;

/**
 * A link, wherever it stands in what somebody has pasted. Mails and chats change one on its way: they put a slash or "?from=chat" in front of the #, or
 * write %23 in its place, and a full stop or a bracket behind the key. Behind the key there can also be a place on the map.
 */
const LINK = new RegExp(`(https?://[^/\\s<>"]+)/(${ONE})(?:/?(?:\\?[^#\\s]*?)?(?:#|%23)(${ONE}))?`);

export function readLink(pasted: string): Link | No {
  const [, hub, address, key] = LINK.exec(pasted) ?? [];
  if (!hub || !address || !IS_SAFE.test(hub)) return { cannot: NO_LINK };
  return key && inBytes(key, KEY) ? { hub, address, key } : { cannot: NO_KEY };
}
