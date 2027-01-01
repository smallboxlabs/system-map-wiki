// What a map is, as plain data. It goes through the server's door as it stands here. docs/format.md says where each thing comes from.

/** The files of a folder: "arrows/save-this.md", and its text. */
export type Texts = Record<string, string>;

export type Kind = "parts" | "arrows" | "events";

/** Something to say about a file: which one, which line, and what to write instead. */
export type Remark = { file: string; line: number; says: string };

/** Words in a line. A link goes to a page of the map ("arrows/save-this"), or to an address that begins with http. */
export type Span =
  | { is: "text" | "code"; text: string }
  | { is: "strong" | "stress" | "struck"; of: Span[] }
  | { is: "break" }
  | { is: "link"; to: string; of: Span[] };

export type Block =
  | { is: "paragraph" | "heading"; of: Span[] }
  | { is: "list"; numbered: boolean; items: Item[] }
  | { is: "quote"; of: Block[] }
  | { is: "code"; text: string }
  | { is: "table"; rows: Span[][][] }
  | { is: "line" };

/** One point of a list. */
export type Item = { of: Block[]; line: number };

export type Section = { name: string; line: number; of: Block[] };

/** How somebody knows what a page says: a file and its version, or a person and the day. "about" are the words of the point that it stands under, or the heading. */
export type Known = { about: string; from: Block[] };

/** What every page has. Its name is its address: "arrows/save-this". */
export type Page = { page: string; name: string; title: string; before: Block[]; sections: Section[]; knownFrom: Known[] };

export type Part = Page & {
  kind: "parts";
  inside: string | null;
  responsibleFor: string;
  /** What it is, when it isn't responsible for anything: a price, for example. Then the other one is empty. */
  whatItIs: string;
  /** The groups that it belongs to, by their names. */
  groups: string[];
  note: string;
  code: string[];
  talkTo: string;
  /** It only shows separate systems beside each other, and is none itself. So no line goes around them. */
  overview: boolean;
  /** Where a map of its own stands, which somebody else keeps, and which version of that one somebody has read to draw this box. It is only an address, and opens nothing. */
  itsMap: { at: string; version: number | null } | null;
};

export type Arrow = Page & {
  kind: "arrows";
  from: string[];
  to: string;
  /** How the one changes the other: in the same way, or the other way. Null when the arrow says nothing about that. */
  sign: "plus" | "minus" | null;
  /** How long it takes until that shows, or "yes" when nobody has said how long. Empty when it says nothing. */
  delay: string;
  when: string;
  gets: string;
  note: string;
  aside: boolean;
};

/** One numbered point of a story, and the parts and arrows that its words lead to. */
export type Told = { of: Block[]; at: string[]; line: number };

export type Event = Page & { kind: "events"; inside: string | null; steps: Told[] };

export type AnyPage = Part | Arrow | Event;

export type SystemMap = {
  name: string;
  /** Is it written in a newer format than this app knows? Then something on it may be missing here. */
  isNewer: boolean;
  /** The part that stands open when the map opens. */
  opens: string;
  responsible: string;
  keptBy: string;
  /** Where the whole team opens its wiki: "https://map.our-team.example". Empty when the map names none. */
  wiki: string;
  /** Names for boxes that belong together, in the order in which the map names them. */
  groups: { name: string; title: string }[];
  parts: Part[];
  arrows: Arrow[];
  events: Event[];
  words: { word: string; means: string }[];
  /** What belongs on this map, and how it changes, when the map says so. */
  instructions: Page | null;
  /** For every level, the upper left corner of its boxes, in steps of ten pixels. */
  places: Record<string, Record<string, [number, number]>>;
};

/** The newest format that this app knows. docs/format.md says when the number goes up, and what is new in it. */
export const FORMAT = 2;

/** The map, what is wrong with it, and what is worth a look. */
export type Read = { map: SystemMap; wrong: Remark[]; look: Remark[] };

/** What stands under the name of a box: what it is responsible for, or what it is. */
export const underItsName = ({ responsibleFor, whatItIs }: Part): string => responsibleFor || whatItIs;

export const partNamed = (map: SystemMap, name: string | null | undefined): Part | undefined => map.parts.find((p) => p.name === name);

export const pageAt = (map: SystemMap, page: string): AnyPage | undefined => allPages(map).find((p) => p.page === page);

export const allPages = (map: SystemMap): AnyPage[] => [...map.parts, ...map.arrows, ...map.events];

/** What stands right inside a part. */
export const partsIn = (map: SystemMap, name: string): Part[] => map.parts.filter((p) => p.inside === name && p.name !== name);

/** The part, the one around it, the one around that, and so on. It ends also when somebody has put a part inside itself. */
export function around(map: SystemMap, name: string): Part[] {
  const out: Part[] = [];
  for (let p = partNamed(map, name); p && !out.includes(p); p = partNamed(map, p.inside)) out.push(p);
  return out;
}

/** What stands under a name, and never what every object in JavaScript has under it: a part can be called "constructor". */
export const named = <T>(all: Readonly<Record<string, T>>, name: string): T | undefined => (Object.hasOwn(all, name) ? all[name] : undefined);

/** Where the team has placed a box in the picture of what is inside a part. Null, when they haven't. */
export const placeOf = (map: SystemMap, picture: string, box: string): readonly [number, number] | null => named(named(map.places, picture) ?? {}, box) ?? null;
