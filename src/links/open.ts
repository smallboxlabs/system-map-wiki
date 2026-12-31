// Opens a link that somebody has got: on the hub's page in their browser, or on their own computer without it.

import { NOTHING_HERE, sayOpened, whatStandsAt } from "./hub.ts";
import { madeOf } from "./keys.ts";
import type { Link } from "./link.ts";
import { DOESNT_FIT, NO_MAP, type No, unlock } from "./lock.ts";
import { MAY, readMap, type Sent, withItsNumber } from "./packets.ts";
import { openBox } from "./ways.ts";

/** The map as it was sent, and what somebody can do there with this link. "isOver": the window has ended in which somebody opens a map of their own, and what opens it now is their usual link. */
export type Opened = { sent: Sent; canAsk: boolean; canDelete: boolean; isOver?: true };

/** Or a sentence that says why there is none. */
export async function openLink({ hub, address, secret, window }: Link): Promise<Opened | No> {
  try {
    const place = { hub: { address: hub }, kind: "maps", address } as const;
    for (const its of window ? [window, secret] : [secret]) {
      const { proof, opens } = await madeOf(its);
      const there = await whatStandsAt(place, proof);
      if (!there) continue;
      const { way, lock, may, number } = there.door;
      const box = way && (await openBox(address, way.name, lock, way.box, opens));
      if (way && !box) return { cannot: NO_MAP };
      const opened = await unlock(there.locked, box ? box.map : secret); // when there is no list yet, what stands in the link opens the map itself
      if ("cannot" in opened) return box && opened.cannot === DOESNT_FIT ? { cannot: NO_MAP } : opened; // the hub has let them in, so no letter of the link got lost
      const sent = readMap(opened.text);
      return sent ? { sent: withItsNumber(sent, number), canAsk: box !== null && (may & MAY.ask) !== 0, canDelete: box !== null && (may & MAY.clear) !== 0, ...(window && its !== window && { isOver: true }) } : { cannot: NO_MAP };
    }
    return { cannot: NOTHING_HERE };
  } catch (e) {
    return { cannot: e instanceof Error ? e.message : String(e) };
  }
}

/** Somebody has the map on their screen now, so it stays for two more years. Looking whether a link still works says nothing. */
export const wasOpened = async ({ hub, address, secret, window }: Link): Promise<void> => sayOpened({ hub: { address: hub }, kind: "maps", address }, (await madeOf(window ?? secret)).proof);
