// What stands on each page of the menu /maps, and what the app is told when somebody chooses something there. Only words: menu.tsx draws them, and hears the keys.

import type { ItsLink, Menu, SentMap } from "../types/index.d.ts"; // the tests of the app read this page, too, and they want the whole name of a file

const MONTHS = "January February March April May June July August September October November December".split(" ");
const NONE_YET = "You haven't sent a map yet. /system-map:link sends one.";
/** Where somebody types the name of a new link. */
export const FIELD = "name";

/** One line that can be chosen. "beside" stands behind it in a list, and is as bright as its name when there is something new. */
export type Line = { key: string; says: string; beside?: string; isNew?: boolean };
export type Page = {
  title: string;
  words: string;
  lines: readonly Line[];
  /** Any number of lines, and each of them leads on. */
  isList?: true;
  /** Something would go. So what a yes means is more important than which keys there are. */
  isAsking?: true;
  /** What stands in front of the field, when somebody types something here. Claude Code puts a colon behind it. */
  field?: string;
  /** What Enter does here, and the other keys. */
  keys: string;
};

/** Where the left arrow leads from a page behind a map. The arrow stands then where it was before. */
export const BEFORE: Record<Exclude<Menu["page"], "">, Menu["page"]> = { links: "", delete: "", link: "links", new: "links", "new to ask": "links", end: "link" };
/** And what is chosen first there. No is always the first answer. A list begins with its first line, which comes later. */
export const FIRST: Record<Menu["page"], string> = { "": "copy", links: "", link: "copy it", new: FIELD, "new to ask": FIELD, end: "keep", delete: "keep" };
export const isPage = (key: string): key is keyof typeof BEFORE => Object.hasOwn(BEFORE, key);

/** "2026-12-30" as people write it. */
function inWords(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month! - 1]} ${year}`;
}
const some = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;
const are = (n: number) => (n === 1 ? "is" : "are");

/** What people have asked there, or nothing. */
function talkAt({ asked }: SentMap): string {
  if (!asked?.questions && !asked?.new) return "";
  const open = asked.questions ? `${some(asked.questions, "question")} ${are(asked.questions)} open there.` : "No question is open there.";
  return asked.new ? `${open} ${some(asked.new, "thing")} ${are(asked.new)} new since you have opened it last.` : open;
}

const besideMap = ({ wrong, day, asked }: SentMap) => (wrong ? wrong.split(". ")[0]! : asked?.new ? `${asked.new} new` : asked?.questions ? some(asked.questions, "question") : inWords(day));
const theMaps = (maps: readonly SentMap[]): Page => ({
  title: "Your maps",
  words: maps.length ? "Choose one, and it opens in your browser." : NONE_YET,
  isList: true,
  lines: maps.map((map) => ({ key: map.short, says: map.name, beside: besideMap(map), isNew: !map.wrong && Boolean(map.asked?.new) })),
  keys: "open \u00b7 \u2192 to share or delete",
});

/** A usual one has no name, so it is called by what people can do with it. */
const called = ({ name, isUsual, mayAsk }: ItsLink) => (isUsual ? `The usual one to ${mayAsk ? "ask" : "read"}` : name);
const theLink = ({ name, isUsual, mayAsk }: ItsLink) => (isUsual ? `the usual link to ${mayAsk ? "ask" : "read"}` : `the link "${name}"`);
const besideLink = ({ isUsual, mayAsk, until }: ItsLink) => (isUsual ? "" : `to ${mayAsk ? "ask" : "read"}${until ? `, until ${inWords(until)}` : ""}`);

function theLinks({ name }: SentMap, links: readonly ItsLink[] | null): Page {
  const isOnlyOne = links !== null && links.length > 0 && !links.some(({ canEnd }) => canEnd);
  const more = [{ key: "new", says: "One more to read" }, { key: "new to ask", says: "One more to read and ask" }];
  return {
    title: `The links to "${name}"`,
    words: isOnlyOne ? "The hub knows only this one so far." : "Each of them can end alone, and the others stay.",
    isList: true,
    lines: links ? [...links.map((link) => ({ key: link.id, says: called(link), beside: besideLink(link) })), ...(isOnlyOne ? [] : more)] : [],
    keys: "choose \u00b7 \u2190 back",
  };
}

function oneLink(link: ItsLink): Page {
  const { isUsual, mayAsk, day, until, questions, canEnd } = link;
  const facts = [
    `Whoever has it can read the map${mayAsk ? ", and ask and answer there" : ""}.`,
    ...(isUsual || !day ? [] : [`You have made it on ${inWords(day)}.`]),
    ...(until ? [`Its last day is ${inWords(until)}.`] : []),
    ...(questions ? [`${some(questions, "open question")} came with it.`] : []),
    ...(canEnd ? [] : ["The hub knows only this one so far, so it can't end alone."]),
  ];
  return { title: called(link), words: facts.join(" "), lines: [{ key: "copy it", says: "Copy it" }, ...(canEnd ? [{ key: "end", says: "End it" }] : [])], keys: "choose \u00b7 \u2190 back" };
}

function shouldItEnd(link: ItsLink): Page {
  const its = some(link.questions, "question");
  const yes = link.questions
    ? [{ key: "really end", says: `Yes, and its ${its} ${link.questions === 1 ? "stays" : "stay"}` }, { key: "end all", says: `Yes, and its ${its} ${link.questions === 1 ? "goes" : "go"}, too` }]
    : [{ key: "really end", says: "Yes, end it" }];
  return { title: `End ${theLink(link)}?`, words: "It opens nothing any more, and all others stay as they are.", isAsking: true, lines: [{ key: "keep", says: "No, keep it" }, ...yes], keys: "choose \u00b7 \u2190 back" };
}

/** What stands there now. */
export function pageOf({ maps, its, page, links, link }: Menu): Page {
  const map = maps.find(({ short }) => short === its);
  if (!map) return theMaps(maps);
  const one = links?.find(({ id }) => id === link);
  if ((page === "link" || page === "end") && one) return page === "link" ? oneLink(one) : shouldItEnd(one);
  if (page === "new" || page === "new to ask")
    return { title: `One more link to "${map.name}", to read${page === "new" ? "" : " and ask"}`, words: "Say for whom it is. Only you see that, and later you know which one to end.", field: "Its name", lines: [{ key: "keep", says: "No, back to its links" }], keys: "choose \u00b7 \u2190 back" };
  if (page === "delete")
    return { title: `Delete "${map.name}"?`, words: `All its links end${map.asked?.questions ? `, and its ${some(map.asked.questions, "question")} ${map.asked.questions === 1 ? "goes" : "go"}` : ""}. The files of the map stay in their folder.`, isAsking: true, lines: [{ key: "keep", says: "No, keep it" }, { key: "really delete", says: "Yes, delete it" }], keys: "choose \u00b7 \u2190 back" };
  if (page !== "") return theLinks(map, links); // also when the link that it was about isn't there any more
  return {
    title: map.name,
    words: [`Sent on ${inWords(map.day)}.`, map.wrong, talkAt(map)].filter(Boolean).join(" "),
    lines: [{ key: "copy", says: "Copy a link to read" }, { key: "ask", says: "Copy a link to read and ask questions" }, { key: "links", says: "All its links" }, { key: "delete", says: "Delete this map" }],
    keys: "choose \u00b7 \u2190 back",
  };
}

/** What the app is told, what stands there meanwhile, and the quiet line above the prompt when it is done. Claude doesn't get that line. */
export type Deed = { command: readonly string[]; typed?: string; meanwhile: string; done: string };

/** What happens when somebody chooses this. "typed" is a name that they have given to a new link. It goes to the app as a line that it reads, and never into a command. */
export function deedOf(key: string, { short, name }: SentMap, link?: ItsLink, typed = ""): Deed | null {
  const opens = (mayAsk: boolean) => `Whoever has it can read "${name}"${mayAsk ? ", and ask and answer there" : ""}.`;
  const [copying, its] = ["Copying the link ...", ["links", short]];
  if (key === "open") return { command: [...its, "--open"], meanwhile: "Opening it in your browser ...", done: "" };
  if (key === "copy") return { command: [...its, "--copy"], meanwhile: copying, done: `The link is copied. ${opens(false)}` };
  if (key === "ask") return { command: [...its, "--copy", "--to-ask"], meanwhile: copying, done: `The link is copied. ${opens(true)}` };
  if (key === "really delete") return { command: ["take-back", short, "--yes"], meanwhile: "Deleting it ...", done: `"${name}" is deleted, and all its links have ended.` };
  if (key === "new") return { command: [...its, "--copy", "--new", "-"], typed, meanwhile: "Making it ...", done: `The link "${typed}" is made and copied. ${opens(false)}` };
  if (key === "new to ask") return { command: [...its, "--copy", "--to-ask", "--new", "-"], typed, meanwhile: "Making it ...", done: `The link "${typed}" is made and copied. ${opens(true)}` };
  if (!link) return null;
  const ended = `${theLink(link).replace("t", "T")} has ended. All others stay as they are.`;
  if (key === "copy it") return { command: [...its, "--copy", "--called", link.id], meanwhile: copying, done: `${theLink(link).replace("t", "T")} is copied. ${opens(link.mayAsk)}` };
  if (key === "really end") return { command: [...its, "--end", link.id, "--yes"], meanwhile: "Ending it ...", done: ended };
  if (key === "end all") return { command: [...its, "--end", link.id, "--with-questions", "--yes"], meanwhile: "Ending it ...", done: ended };
  return null;
}
