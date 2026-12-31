// Who gets in at a map, as the app of whoever has sent it keeps it. Each way in has a line in the hub: in its box lie the keys for whoever comes that way,
// and on its card stands what it is. The hub can open neither. So what a line may do, and until when, the app takes from the card, and never from what the hub
// says beside it.

import type { Line, Listed } from "./hub.ts";
import { madeOf, opensCards, type Shows } from "./keys.ts";
import { byChance, fromBase64, inBase64, KEY } from "./letters.ts";
import { A_PIECE, lock, unlock, utf8, versionOf } from "./lock.ts";
import { ALL, type Box, type Card, type Keys, readBox, readCard, textOfBox, textOfCard } from "./packets.ts";

/** "way" is its name, by chance. "by" is the way in of whoever has made it, and "questions" says how many came by it and are still there. */
export type WayIn = Card & { way: string; by: string; questions: number };

/** An older box never passes for a newer one, because the number of the key belongs to its place. */
const placeOfBox = (address: string, way: string, nth: number) => `${address}/${way}/${nth}`;
const placeOfCard = (address: string, way: string) => `${address}/${way}`;

/** The keys that lie in somebody's box. "nth" is the number of the key that the map is locked with. Null: it doesn't open, or it is none. */
export async function openBox(address: string, way: string, nth: number, box: Uint8Array<ArrayBuffer>, opens: string): Promise<Box | null> {
  const its = await unlock(box, opens, placeOfBox(address, way, nth), A_PIECE);
  return "text" in its ? readBox(its.text) : null;
}

/** Writes one line, for the key with this number. "shows" is what whoever comes that way comes with. */
export async function lineOf(address: string, its: WayIn, shows: Shows, keys: Keys, nth: number): Promise<Line> {
  const { way, kind, by, may, until } = its;
  const [box, card, proof] = await Promise.all([
    lock(textOfBox(keys, may), shows.opens, placeOfBox(address, way, nth), A_PIECE),
    lock(textOfCard(its), await opensCards(keys.list, by), placeOfCard(address, way), A_PIECE),
    versionOf(utf8(shows.proof)),
  ]);
  return { way, kind, belongs: kind === "window" ? by : way, by, proof, may, until, box: inBase64(box), card: inBase64(card) };
}

/** Whoever has sent the map comes with their own key, and everybody else with the secret on their card. */
export const linesOf = (address: string, ways: readonly WayIn[], own: Shows, keys: Keys, nth: number): Promise<Line[]> =>
  Promise.all(ways.map(async (its) => lineOf(address, its, its.kind === "owner" ? own : await madeOf(its.secret), keys, nth)));

/** The first list of a map: whoever sends it, and the usual link to read, with this secret. */
export function firstWays(day: string, secret: string): WayIn[] {
  const way = byChance(KEY);
  return [{ kind: "owner", may: ALL, until: null, name: "", day, secret: "", way, by: way, questions: 0 }, aLink(way, { may: 1, until: null, name: "", day, secret })];
}
export const aLink = (by: string, its: Omit<Card, "kind">): WayIn => ({ ...its, kind: "link", way: byChance(KEY), by, questions: 0 });
/** The hub says of its own list what still holds. Of what a computer remembers, only this does. */
export const stillHolds = ({ until, kind }: WayIn, today: number): boolean => kind !== "window" && (until === null || until >= today);

/** Three keys by chance, with one number: every new key of a map brings them all. "older" are the ones for asking that something is still locked with. */
export const newKeys = (nth: number, older: Record<string, string>): Keys => ({ map: byChance(KEY), ask: { ...older, [nth]: byChance(KEY) }, list: byChance(KEY) });

/**
 * Opens a whole list for whoever has sent the map. A line whose card doesn't open is none that their app has written, so nobody comes in there with a new key.
 * Null: their own box doesn't open.
 */
export async function openList(address: string, { lock: nth, ways }: { lock: number; ways: readonly Listed[] }, own: Shows): Promise<{ keys: Keys; ways: WayIn[] } | null> {
  const proof = await versionOf(utf8(own.proof));
  const mine = ways.find((line) => line.proof === proof);
  const { list, ...keys } = (mine && (await openBox(address, mine.way, nth, fromBase64(mine.box), own.opens))) ?? { list: null };
  if (list === null || !("map" in keys)) return null;
  const all = await Promise.all(ways.map(async ({ way, by, card, questions }): Promise<WayIn[]> => {
    const its = await unlock(fromBase64(card), await opensCards(list, by), placeOfCard(address, way), A_PIECE);
    const says = "text" in its ? readCard(its.text) : null;
    return says && (says.kind === "owner") === (way === mine!.way) ? [{ ...says, way, by, questions }] : [];
  }));
  return { keys: { ...keys, list }, ways: all.flat() };
}
