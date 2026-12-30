// Opens a link that somebody has got: on the hub's page in their browser, or on their own computer without it.

import { sayOpened, whatStandsAt } from "./hub.ts";
import type { Link } from "./link.ts";
import { NO_MAP, type No, unlock } from "./lock.ts";
import { readMap, type Sent } from "./packets.ts";

const GONE = "There is no map here any more. Whoever sent it has taken it back, or nobody has opened it for two years. Ask them for a new link.";

/** The map as it was sent, or a sentence that says why there is none. */
export async function openLink({ hub, address, key }: Link): Promise<Sent | No> {
  try {
    const there = await whatStandsAt({ hub: { address: hub }, kind: "maps", address });
    if (!there) return { cannot: GONE };
    const opened = await unlock(there.locked, key);
    if ("cannot" in opened) return opened;
    return readMap(opened.text) ?? { cannot: NO_MAP };
  } catch (e) {
    return { cannot: e instanceof Error ? e.message : String(e) };
  }
}

/** Somebody has the map on their screen now, so it stays for two more years. Looking whether a link still works says nothing. */
export const wasOpened = ({ hub, address }: Link): Promise<void> => sayOpened({ hub: { address: hub }, kind: "maps", address });
