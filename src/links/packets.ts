// What stands in the packets, before they are locked and after they are opened. Anybody can send one, so nothing is taken for granted.

import { inBytes, KEY } from "./letters.ts";

/** The files of a folder, by their names: "arrows/save-this.md". */
export type Texts = Record<string, string>;

/**
 * A map as it was sent, with what people had asked about it, and the day. "toTry": whoever opens it can ask and answer there, on their own page. "number":
 * which version of the map this is. One that was sent before there were numbers has none.
 */
export type Sent = { day: string; map: Texts; questions: Texts; toTry?: true; number?: number };

/**
 * What somebody knows of a map that they have sent: where it stands, what it is called, the day on which it last went, which version that was, and the number
 * of the key that it was locked with. "version" stands only at one that was sent before there were numbers: the SHA-256 of what was locked.
 */
export type Kept = { address: string; name: string; day: string; number?: number; lock?: number; version?: string };

/** The list, and everything that a newer version of this app has written into it. That one needs it again, so whoever changes the list keeps all of it. */
export type List = { maps: Kept[]; others: unknown[]; more: Record<string, unknown> };
export const EMPTY: List = { maps: [], others: [], more: {} };

export const textOfMap = (sent: Sent): string => JSON.stringify({ is: "map", ...sent });
export const textOfList = ({ maps, others, more }: List): string => JSON.stringify({ ...more, is: "list", maps: [...others, ...maps] });

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MOST_FILES = 500; // with many more, a browser would stand still for whoever opens it
const LONGEST = 40_000; // and with a page that is much longer than this. Our longest one has 12,000 letters

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const areTexts = (x: unknown): x is Texts => isObject(x) && Object.keys(x).length <= MOST_FILES && Object.values(x).every((text) => typeof text === "string" && text.length <= LONGEST);
export const isNumber = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 1;
const isKept = (x: unknown): x is Kept =>
  isObject(x) && typeof x.address === "string" && typeof x.name === "string" && typeof x.day === "string" && ["string", "undefined"].includes(typeof x.version) && [x.number, x.lock].every((n) => n === undefined || isNumber(n));

export function parsed(text: string): Record<string, unknown> {
  try {
    const said: unknown = JSON.parse(text);
    return isObject(said) ? said : {};
  } catch {
    return {};
  }
}

/** Why nobody could open this when it is sent, or nothing. */
export function tooLong({ map, questions }: Sent): string {
  const [file] = [map, questions].flatMap((of) => Object.keys(of).filter((name) => of[name]!.length > LONGEST));
  return file ? `${file} is too long for a link. A page can have ${LONGEST.toLocaleString("en")} letters, and more than that nobody reads.` : "";
}

export function readMap(text: string): Sent | null {
  const { is, ...its } = parsed(text);
  return is === "map" ? asSent(its) : null;
}

/** Whoever has sent a map has written its number into it, and the hub can't change that one. For a map from before there were numbers, the hub's own is all there is. */
export const withItsNumber = (sent: Sent, number: number | null): Sent => (sent.number === undefined && number !== null ? { ...sent, number } : sent);

/** Only what somebody can look at. It can also come from elsewhere than the hub, such as a file. */
export const asSent = ({ day, map, questions, toTry, number }: Record<string, unknown>): Sent | null =>
  typeof day === "string" && DAY.test(day) && areTexts(map) && areTexts(questions) ? { day, map, questions, ...(toTry === true && { toTry }), ...(isNumber(number) && { number }) } : null;

export function readList(text: string): List | null {
  const { is, maps, ...more } = parsed(text);
  return is === "list" && Array.isArray(maps) ? { maps: maps.filter(isKept), others: maps.filter((one) => !isKept(one)), more } : null;
}

/* ---------- who gets in at a map ---------- */

/** What somebody may do at a map. All of it together is one number, the sum. The hub checks it, and docs/links.md says all of them. */
export const MAY = { read: 1, ask: 2, manage: 64, clear: 256 } as const;
export const ALL = 511;

/** The keys of a map. "ask" has the ones for what people ask, by the number of the key that they came with: something can still be locked with an older one. */
export type Keys = { map: string; ask: Record<string, string>; list: string };
/** So much of it lies in the box of somebody: the keys for asking only when they may ask, and the one of the list only when they look after it. */
export type Box = { map: string; ask: Record<string, string>; list: string | null };

/** What a way in is, as whoever has made it wrote it down. The usual links have no name. "until" is the last day, in days since 1970. The secret of a window stands nowhere. */
export type Card = { kind: "owner" | "link" | "window"; may: number; until: number | null; name: string; day: string; secret: string };

const isKey = (x: unknown): x is string => typeof x === "string" && inBytes(x, KEY) !== null;

export const textOfBox = ({ map, ask, list }: Keys, may: number): string => JSON.stringify({ map, ...(may & MAY.ask && { ask }), ...(may & MAY.manage && { list }) });
export function readBox(text: string): Box | null {
  const { map, ask, list } = parsed(text);
  return isKey(map) ? { map, ask: Object.fromEntries(Object.entries(isObject(ask) ? ask : {}).filter((one): one is [string, string] => isKey(one[1]))), list: isKey(list) ? list : null } : null;
}

export const textOfCard = ({ kind, may, until, name, day, secret }: Card): string => JSON.stringify({ kind, may, until, ...(name && { name }), day, ...(secret && { secret }) });
export function readCard(text: string): Card | null {
  const { kind, may, until, name = "", day, secret = "" } = parsed(text);
  const isOne = ["owner", "link", "window"].includes(kind as string) && isNumber(may) && (until === null || isNumber(until)) && typeof name === "string" && typeof day === "string" && (secret === "" || isKey(secret));
  return isOne ? ({ kind, may, until, name, day, secret } as Card) : null;
}
