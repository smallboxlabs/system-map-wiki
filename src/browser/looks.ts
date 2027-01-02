// How somebody wants to see the picture. It is only theirs: the map stays the same, and nobody else hears of it, until they give on a link that says it.

import { type AnyPage, aroundThem, type Arrow, canMeet, type Circle, circleIn, circlesOf, circleThrough, inARow, type Level, level, named, pageAt, type Part, pictureOf, stepsIn, type SystemMap, wayRound, withAPicture } from "../core/index.ts";
import { hidesNames } from "../drawing/index.ts";

/** So pale that every word on them can be read. What they are stands in style.css. */
export const COLOURS = ["green", "pink", "blue", "yellow", "violet"] as const;
export type Colour = (typeof COLOURS)[number];
/** A plus and a minus are seen as signs, or only as lines, of which a minus is dotted, or as both. */
export const SEEN_AS = ["signs", "lines", "both"] as const;
export type Looks = {
  junctions: boolean;
  signs: (typeof SEEN_AS)[number];
  /** Do the words of an arrow with a sign stand in the picture, too? */
  words: boolean;
  /** Does a box have the names of everything that stands in it, also when there are many? */
  names: boolean;
  /** By the name of a group. */
  colours: Readonly<Record<string, Colour>>;
  /** What stands out with everything that it deals with, while the rest is pale: whatever is open, or always the same box, arrow, story or group, by its name. Empty: nothing is pale. */
  focus: string;
  /** Or a circle, by the name of an arrow on it. Then that one stands out, whatever the focus is. */
  circle: string;
  /** Is the whole picture there at once, as small as it has to be for that? */
  whole: boolean;
};
/** The focus that goes along with whatever somebody opens. */
export const IS_OPEN = "1";

/** How every map looks until somebody chooses something else. */
export const PLAIN: Looks = { junctions: false, signs: "signs", words: true, names: false, colours: {}, focus: "", circle: "", whole: false };

/** What this browser has kept, or what an address says. Anything can stand there, also from a newer version of this page, and what isn't known looks plain. */
export function looksFrom(kept: unknown): Looks {
  const its = (typeof kept === "object" && kept !== null ? kept : {}) as Partial<Record<keyof Looks, unknown>>;
  const colours = typeof its.colours === "object" && its.colours !== null ? Object.entries(its.colours) : [];
  const nameOf = (one: unknown) => (typeof one === "string" ? one : "");
  return {
    junctions: its.junctions === true,
    signs: SEEN_AS.find((s) => s === its.signs) ?? PLAIN.signs,
    words: its.words !== false,
    names: its.names === true,
    colours: Object.fromEntries(colours.filter((one): one is [string, Colour] => COLOURS.includes(one[1]))),
    focus: nameOf(its.focus),
    circle: nameOf(its.circle),
    whole: its.whole === true,
  };
}

/** A colour for every group, in their order. Only on a map with very many groups one comes twice. */
export const aColourForEach = ({ groups }: SystemMap): Looks["colours"] => Object.fromEntries(groups.map(({ name }, i) => [name, COLOURS[i % COLOURS.length]!]));

/** The colours of a box: those of its groups, in the order of the map, and each of them once. */
export const coloursOf = ({ groups }: SystemMap, { colours }: Looks, part: Part): Colour[] =>
  [...new Set(groups.filter((g) => part.groups.includes(g.name)).flatMap((g) => named(colours, g.name) ?? []))];

export const showsSigns = ({ signs }: Looks): boolean => signs !== "lines";
export const isDotted = ({ signs }: Looks, { sign }: Pick<Arrow, "sign">): boolean => signs !== "signs" && sign === "minus";
/** Where an arrow has no sign, only its words say what it does. So these stay. */
export const hidesItsWords = ({ words }: Looks, { sign }: Pick<Arrow, "sign">): boolean => !words && Boolean(sign);

const withHidden = new WeakMap<SystemMap, boolean>();
/** Is there a box on this map that says only how many stand in it, or cuts a name, as long as nobody wants all of them? */
export function hidesSomeNames(map: SystemMap): boolean {
  const its = withHidden.get(map) ?? withAPicture(map).some(({ name }) => hidesNames(pictureOf(map, level(map, name))));
  withHidden.set(map, its);
  return its;
}

/* ---------- what stands out ---------- */

const CROWDED = 6; // so many arrows, and nobody sees at once any more which of them belong to a box
/** Is there a picture on this map in which it helps when the rest gets pale? */
export const isCrowded = (map: SystemMap): boolean => withAPicture(map).some(({ name }) => level(map, name).arrows.length > CROWDED);

/** The same where nothing is open, as on paper. */
export const notOpen = (looks: Looks): Looks => (looks.focus === IS_OPEN ? { ...looks, focus: "" } : looks);

type Group = SystemMap["groups"][number];
const GROUP = "groups/"; // before its name, where a box, an arrow or a story is called the same
const pageCalled = (map: SystemMap, its: string): AnyPage | undefined => [map.parts, map.arrows, map.events].flatMap((all) => all.find(({ name }) => name === its) ?? [])[0];

/** The focus with which this group stands out. */
export const focusOn = (map: SystemMap, { name }: Group): string => (pageCalled(map, name) ? GROUP + name : name);
/** What stands out, when there is something: a page, or a group. */
export const inFocus = (map: SystemMap, { focus }: Pick<Looks, "focus">, open = ""): AnyPage | Group | undefined =>
  focus === IS_OPEN ? pageAt(map, open) : focus ? (pageCalled(map, focus) ?? map.groups.find(({ name }) => [name, GROUP + name].includes(focus))) : undefined;
export const isPage = (its: AnyPage | Group): its is AnyPage => "kind" in its;

const withCircles = new WeakMap<SystemMap, readonly Circle[]>();
/** Where arrows with a sign lead back to where they began, the short ones first. */
export function circlesOn(map: SystemMap): readonly Circle[] {
  const its = withCircles.get(map) ?? circlesOf(map);
  withCircles.set(map, its);
  return its;
}
export const circleAt = (map: SystemMap, { circle }: Pick<Looks, "circle">): Circle | null => (circle ? circleThrough(circlesOn(map), circle) : null);

/** The places in this picture that stand out. Null: nothing there is pale. */
export function standsOut(map: SystemMap, level: Level, looks: Looks, open: string): ReadonlySet<string> | null {
  const circle = circleAt(map, looks);
  if (circle) return circleIn(level, circle);
  const its = inFocus(map, looks, open);
  if (!its) return null;
  return isPage(its) ? aroundThem(map, level, [its], stepsIn(its.before)) : aroundThem(map, level, map.parts.filter(({ groups }) => groups.includes(its.name)));
}

const ALSO = { parts: (title: string) => `"${title}" and its arrows`, arrows: (title: string) => `the arrow "${title}" and its ends`, events: (title: string) => `the steps of "${title}"` };
/** The same in a sentence, or nothing. */
function inWords(map: SystemMap, looks: Looks, open: string): string {
  const circle = circleAt(map, looks);
  if (circle) return `Only one circle stands out: ${wayRound(map, circle)}. The rest is pale.`;
  const its = inFocus(map, looks, open);
  if (!its) return looks.focus === IS_OPEN ? "Whatever is open stands out, and the rest is pale then." : "";
  return `Only ${isPage(its) ? ALSO[its.kind](its.title) : `the group "${its.title}" and its arrows`} stand out. The rest is pale.`;
}

/* ---------- in an address ---------- */

const THERE = ["junctions", "signs", "words", "names", "focus", "circle", "whole", ...COLOURS];

/** An address that says how the map should look, at its very end: "junctions=1&signs=lines&green=desired-outcomes". A colour comes before its group, so a group can have any name. */
export function withLooks(address: string, looks: Looks | null): string {
  if (!looks) return address;
  const { junctions, signs, words, names, colours, focus, circle, whole } = looks;
  const groups = COLOURS.flatMap((colour) => Object.keys(colours).flatMap((group) => (named(colours, group) === colour ? `${colour}=${encodeURIComponent(group)}` : [])));
  const its = [junctions && "junctions=1", signs !== PLAIN.signs && `signs=${signs}`, !words && "words=0", names && "names=1", focus && `focus=${encodeURIComponent(focus).replaceAll("%2F", "/")}`, circle && `circle=${encodeURIComponent(circle)}`, whole && "whole=1", ...groups].filter(Boolean);
  return `${address}${address.includes("?") ? "&" : "?"}${its.join("&") || `signs=${PLAIN.signs}`}`;
}

/** What an address says of that. Null: nothing, so it is up to whoever opens it. */
export function looksIn(address: string): Looks | null {
  const { searchParams: says } = new URL(`http://map${address}`);
  if (!THERE.some((one) => says.has(one))) return null;
  const isOn = (one: string) => /^(?:1|true)$/.test(says.get(one) ?? "");
  const nameAt = (one: string) => (/^(?:0|false)$/.test(says.get(one) ?? "") ? "" : says.get(one));
  return looksFrom({
    junctions: isOn("junctions"),
    signs: says.get("signs"),
    words: !/^(?:0|false)$/.test(says.get("words") ?? ""),
    names: isOn("names"),
    colours: Object.fromEntries(COLOURS.flatMap((colour) => says.getAll(colour).map((group) => [group, colour]))),
    focus: isOn("focus") ? IS_OPEN : nameAt("focus"),
    circle: nameAt("circle"),
    whole: isOn("whole"),
  });
}

/** The same as a small file, for other programs. "of" is the address of the map without its key, so whoever has only this file can't open it. Nothing is open there, so only what always stands out has its name in it. */
export function asAFile(of: string, looks: Looks): string {
  const { junctions, signs, words, names, colours, focus, circle, whole } = notOpen(looks);
  const arrowStyle = { signs: "explicit-signs", lines: "dotted-lines", both: "both" }[signs];
  return `${JSON.stringify({ map: of, appearance: { junctions, arrowStyle, arrowWords: words, boxNames: names, groupColours: colours, focus: focus || null, circle: circle || null, wholePicture: whole } }, null, 2)}\n`;
}

/** Only what makes a difference on this map. A colour can be kept for a group that isn't there any more, and arrows can only meet where there are several. */
export function onThisMap(map: SystemMap, looks: Looks): Looks {
  const { junctions, signs, words, names, colours, focus, circle, whole } = looks;
  const hasSigns = map.arrows.some((a) => a.sign);
  return {
    junctions: junctions && canMeet(map),
    signs: hasSigns ? signs : PLAIN.signs,
    words: words || !hasSigns,
    names: names && hidesSomeNames(map),
    colours: Object.fromEntries(Object.entries(colours).filter(([group]) => map.groups.some((g) => g.name === group))),
    focus: focus === IS_OPEN || inFocus(map, looks) ? focus : "",
    circle: circleAt(map, looks) ? circle : "",
    whole,
  };
}
export const isPlain = (looks: Looks): boolean => withLooks("/", looks) === withLooks("/", PLAIN);

/** What somebody has chosen, in a few words: "with junctions and colours". */
export function whatIsChosen({ junctions, signs, words, names, colours, focus, circle, whole }: Looks): string {
  const one = circle ? "one circle that stands out" : focus ? "one thing that stands out" : "";
  const has = [junctions ? "junctions" : "", signs !== "signs" ? "dotted lines" : "", Object.keys(colours).length ? "colours" : "", names ? "all names in the boxes" : "", one, whole ? "the whole picture at once" : ""].filter(Boolean);
  return [has.length > 0 && `with ${inARow(has)}`, !words && "without words at the arrows"].filter(Boolean).join(", and ");
}

/* ---------- in words ---------- */

/** Something that looks different, in a sentence, and what shows it in the picture. */
export type Different = { shownBy: "a dotted line" | "no words" | "a square" | "something pale" | "several colours" | Colour; says: string };

/** Everything that looks different from how the map looks at first: for whoever reads how to read it, for an AI, and on paper. "open" is the page that is open, and when nothing in the picture is pale, "isPale" says so. */
export function whatIsDifferent(map: SystemMap, looks: Looks, { meet = true, open = "", isPale = true } = {}): Different[] {
  const out = isPale ? inWords(map, looks, open) : "";
  const signed = map.arrows.filter((a) => a.sign);
  const isEvery = signed.length === map.arrows.length;
  const asLines = `A dotted line is a minus. Every other line is a plus${isEvery ? "" : ", or its page says nothing of a plus or a minus"}.${looks.junctions && meet ? " Behind a square, a line without dots can stand for both." : ""}`;
  const coloured = COLOURS.flatMap((colour) => {
    const its = map.groups.filter((g) => named(looks.colours, g.name) === colour).map((g) => `"${g.title}"`);
    const says = `${colour[0]!.toUpperCase()}${colour.slice(1)} boxes belong to ${its.length > 1 ? "the groups" : "the group"} ${inARow(its)}${its.length > 1 ? ", to one of them or to several" : ""}.`;
    return its.length ? [{ shownBy: colour, says }] : [];
  });
  return [
    ...(signed.length && looks.signs !== "signs" ? [{ shownBy: "a dotted line", says: looks.signs === "lines" ? asLines : "The line of a minus is dotted, too." } as const] : []),
    ...(signed.length && !looks.words ? [{ shownBy: "no words", says: "What an arrow with a plus or a minus is called doesn't stand in the picture." } as const] : []),
    ...coloured,
    ...(map.parts.some((p) => coloursOf(map, looks, p).length > 1) ? [{ shownBy: "several colours", says: "A box with several colours belongs to several groups." } as const] : []),
    ...(looks.junctions && meet ? [{ shownBy: "a square", says: "Where arrows meet at a small black square, they go on to the same box as one." } as const] : []),
    ...(out ? [{ shownBy: "something pale", says: out } as const] : []),
  ];
}

export const looksInWords = (...its: Parameters<typeof whatIsDifferent>): string[] => whatIsDifferent(...its).map(({ says }) => says);
