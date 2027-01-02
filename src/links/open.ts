// Opens a link that somebody has got: on the hub's page in their browser, or on their own computer without it.

import { AsksForLogin, NOTHING_HERE, sayOpened, whatStandsAt } from "./hub.ts";
import { isInvitation, itsOwn, madeOf, shownBy } from "./keys.ts";
import { hubOf, type Link } from "./link.ts";
import { DOESNT_FIT, NO_MAP, type No, unlock } from "./lock.ts";
import { MAY, readMap, type Sent, withItsNumber } from "./packets.ts";
import { openBox } from "./ways.ts";

/**
 * The map as it was sent, and what somebody can do there with this link. "isOver": the window has ended in which somebody opens a map of their own, and what
 * opens it now is their usual link. "name" is the one under which they stand on the list. "login" is the server at which everybody has to sign in who gets this link.
 */
export type Opened = { sent: Sent; canAsk: boolean; canDelete: boolean; isOver?: true; name?: string; login?: string };
const WINDOW_IS_OVER = "This window has ended. It was good for a week, or until something changed about your place at this map. Open it from your own list again.";
const ASKS_FOR_LOGIN = (signIn: string) => `This map asks for the login of a company. Open its link in a browser, and sign in at ${signIn} there.`;
const AN_INVITATION = "This is an invitation. It opens the map as soon as you have said yes to it, and that goes with the app: npx system-map-wiki open, and then the link.";

/** Or a sentence that says why there is none. "signIn": this map asks for the login of a company, and this is the server where somebody signs in. Only a browser can. */
export async function openLink(link: Link): Promise<Opened | (No & { signIn?: string; isOver?: true })> {
  const { address, secret, window } = link;
  let isOver = false;
  if (isInvitation(secret)) return { cannot: AN_INVITATION };
  try {
    const place = { hub: hubOf(link), kind: "maps", address } as const;
    for (const its of [window, secret]) {
      if (!its) continue;
      const { proof, opens } = await (its === window ? itsOwn(its) : madeOf(its));
      isOver = window !== undefined && its !== window;
      const there = await whatStandsAt(place, proof);
      if (!there) continue;
      const { way, lock, may, number, login } = there.door;
      const box = way && (await openBox(address, way.name, lock, way.box, opens));
      if (way && !box) return { cannot: NO_MAP };
      const opened = await unlock(there.locked, box ? box.map : secret); // when there is no list yet, what stands in the link opens the map itself
      if ("cannot" in opened) return box && opened.cannot === DOESNT_FIT ? { cannot: NO_MAP } : opened; // the hub has let them in, so no letter of the link got lost
      const sent = readMap(opened.text);
      return sent ? { sent: withItsNumber(sent, number), canAsk: box !== null && (may & MAY.ask) !== 0, canDelete: box !== null && (may & MAY.clear) !== 0, ...(isOver && { isOver }), ...(box?.name && { name: box.name }), ...(login && { login }) } : { cannot: NO_MAP };
    }
    return { cannot: secret ? NOTHING_HERE : WINDOW_IS_OVER };
  } catch (e) {
    if (e instanceof AsksForLogin) return { cannot: ASKS_FOR_LOGIN(e.signIn), signIn: e.signIn, ...(isOver && { isOver }) };
    return { cannot: e instanceof Error ? e.message : String(e) };
  }
}

/** Somebody has the map on their screen now, so it stays for two more years. Looking whether a link still works says nothing. */
export const wasOpened = async (link: Link): Promise<void> => sayOpened({ hub: hubOf(link), kind: "maps", address: link.address }, (await shownBy(link)).proof);
