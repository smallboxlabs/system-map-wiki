// A link to a map: where the hub is, the address there, and behind the # the key that opens it.

import { ADDRESS, inBytes, KEY } from "./letters.ts";
import type { No } from "./lock.ts";

/** Ours. Whoever runs one of their own writes its address beside their key. */
export const HUB = "https://systemmapwiki.me";

export type Link = { hub: string; address: string; key: string };

export const linkTo = ({ hub, address, key }: Link): string => `${hub}/${address}#${key}`;

export const isAddress = (letters: string): boolean => inBytes(letters, ADDRESS) !== null;

const NO_LINK = `This is no link to a map. One looks like this: ${HUB}/ and 22 letters, then a # and 22 more.`;
export const NO_KEY = "This link isn't complete. The key is missing, which stands behind the #. Ask for the whole link again.";

/** Safe from others on its way. On one's own computer there is no way. */
const IS_SAFE = /^(?:https:\/\/[^/]+|http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)$/;

/** What somebody has pasted. Behind the key it can say a place on the map, and some programs write the # as %23. */
export function readLink(pasted: string): Link | No {
  const m = /^<?(https?:\/\/[^/\s]+)\/([^/#%?\s]+)(?:(?:#|%23)([^/?\s>]*)\S*)?$/.exec(pasted.trim());
  if (!m || !IS_SAFE.test(m[1]!) || !isAddress(m[2]!)) return { cannot: NO_LINK };
  const [, hub, address, key] = m as unknown as [string, string, string, string | undefined];
  return key && inBytes(key, KEY) ? { hub, address, key } : { cannot: NO_KEY };
}
