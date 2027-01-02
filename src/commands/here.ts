// The page of a map that was sent, on this computer: as somebody gets it who has the link, and without the page of the hub. When a box of it has a map of its own,
// that one opens here, too.

import { type Files, portsIn } from "../files/index.ts";
import type { Sent } from "../links/index.ts";
import { openDoor } from "../server/index.ts";
import type { Around } from "./around.ts";
import { boxesThere } from "./boxes.ts";
import { NO_BOX, wayInto } from "./inside.ts";
import { whoSends, withTheTalk } from "./links.ts";

export type Where = {
  /** The hub that it has come from, or goes to. Null, when it came in a file, or when nothing in it needs one. */
  hub: string | null;
  /** Whoever wants to see a map as others will see it doesn't look inside with their own place at another one. */
  withOwn: boolean;
  /** It came in a file. "cutIn" is the last thing in one whose end is missing. */
  file?: { cutIn: string | undefined };
};
export type Page = { address: string; close: () => Promise<void> };

export async function openHere(sent: Sent, around: Around, { hub, withOwn, file }: Where): Promise<Page> {
  const { map: _, questions: __, inside, ...its } = sent; // the page gets no link, because it asks here
  const beside = new Map<string, Page>(); // the maps inside its boxes
  const looksInside = async (page: string) => {
    const [box] = boxesThere(sent, [page]);
    if (!box) return NO_BOX;
    const way = await wayInto(box, await whoSends(around, { remembers: false }), async () => (hub === null ? null : { inside, hub }), { withOwn });
    if ("cannot" in way) return way;
    const next = await openHere(await withTheTalk(await way.sent(), await way.asked()), around, { hub: way.hub, withOwn });
    await beside.get(page)?.close(); // each time it is the map as it stands there now
    beside.set(page, next);
    return { to: next.address };
  };
  const { others } = await portsIn(around.home).of("");
  const { addresses, close } = await openDoor({ files: onlyToLookAt(sent), today: around.today, others, sent: { ...its, ...(file && { isFile: true }), ...(file?.cutIn && { cutIn: file.cutIn }) }, inside: looksInside });
  return { address: addresses[0]!, close: async () => void (await Promise.all([close(), ...[...beside.values()].map((one) => one.close())])) };
}

/** A map that stands in no folder. */
const onlyToLookAt = ({ map, questions }: Sent): Files => ({
  folder: "", addressStands: "", look: () => "", read: async () => ({ map, questions }),
  keep: () => Promise.reject(new Error("This map was sent to look at, and nothing here can be changed.")),
  address: async () => null, version: async () => null, onItsWay: async () => null, keepAddress: async () => {}, askAt: async () => null, keepAskAt: async () => {},
});
