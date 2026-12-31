// What stands in the packets, before they are locked and after they are opened. Anybody can send one, so nothing is taken for granted.

/** The files of a folder, by their names: "arrows/save-this.md". */
export type Texts = Record<string, string>;

/** A map as it was sent, with what people had asked about it, and the day. "toTry": whoever opens it can ask and answer there, on their own page. */
export type Sent = { day: string; map: Texts; questions: Texts; toTry?: true };

/** What somebody knows of a map that they have sent: where it stands, what it is called, the day on which it last went, which version that was, and how many links to ask at it they have thrown away. */
export type Kept = { address: string; name: string; day: string; version?: string; thrownAway?: number };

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
const isKept = (x: unknown): x is Kept => isObject(x) && typeof x.address === "string" && typeof x.name === "string" && typeof x.day === "string" && ["string", "undefined"].includes(typeof x.version) && Number.isSafeInteger(x.thrownAway ?? 0);

function parsed(text: string): Record<string, unknown> {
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

/** Only what somebody can look at. It can also come from elsewhere than the hub, such as a file. */
export const asSent = ({ day, map, questions, toTry }: Record<string, unknown>): Sent | null =>
  typeof day === "string" && DAY.test(day) && areTexts(map) && areTexts(questions) ? { day, map, questions, ...(toTry === true && { toTry }) } : null;

export function readList(text: string): List | null {
  const { is, maps, ...more } = parsed(text);
  return is === "list" && Array.isArray(maps) ? { maps: maps.filter(isKept), others: maps.filter((one) => !isKept(one)), more } : null;
}
