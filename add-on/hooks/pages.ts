// What stands on each page of the menu /maps, and what the app is told when somebody chooses something there. Only words: menu.tsx draws them, and hears the keys.

import type { AnotherSpareKey, ItsLink, Menu, OnItsList, SentMap, Somebody } from "../types/index.d.ts"; // the tests of the app read this page, too, and they want the whole name of a file

const MONTHS = "January February March April May June July August September October November December".split(" ");
const NONE_YET = "You haven't sent a map yet. /system-map:link sends one.";
/** Where somebody types a name. */
export const FIELD = "name";

/** One line that can be chosen. "beside" stands behind it in a list, and is as bright as its name when there is something new. */
export type Line = { key: string; says: string; beside?: string; isNew?: boolean };
export type Page = {
  title: string;
  words: string;
  lines: readonly Line[];
  /** Any number of lines, and each of them leads on. */
  isList?: true;
  /** What stands below the list in any case, also when only some of it fits. Where there is hardly any room, only the last one of these. */
  below?: readonly Line[];
  /** What they have to know, however little room there is. */
  notice?: string;
  /** Something would go. So what a yes means is more important than which keys there are. */
  isAsking?: true;
  /** What stands in front of the field, when somebody types something here, and what could stand in it. Claude Code puts a colon behind the first. */
  field?: { says: string; example: string };
  /** What Enter does here, and the other keys. */
  keys: string;
};

/** Where the left arrow leads from a page behind a map. The arrow stands then where it was before. */
export const BEFORE: Record<Exclude<Menu["page"], "">, Menu["page"]> = {
  links: "", link: "links", new: "links", "new to ask": "links", end: "link",
  people: "", person: "people", invite: "people", "invite to change": "people", rights: "person", "take off": "person",
  leave: "", delete: "",
};
/** And what is chosen first there: where somebody types, or the first line. When something would go, that is always no. */
export const firstOf = ({ field, lines }: Page): string => (field ? FIELD : (lines[0]?.key ?? ""));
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

/** With a map of their own somebody can do everything. */
const may = ({ as, can }: SentMap, what: string) => !as || can.includes(what);
/** What this session remembers can be from before there were people. */
const newAt = ({ asked, news }: SentMap) => (asked?.new ?? 0) + (news?.length ?? 0);
function besideMap(map: SentMap): string {
  const { wrong, day, asked, as } = map;
  if (wrong) return wrong.split(". ")[0]!;
  return `${newAt(map) ? `${newAt(map)} new` : asked?.questions ? some(asked.questions, "question") : inWords(day)}${as ? ", invited" : ""}`;
}
/** What belongs to somebody, and to no map. */
export const ME = "me";
/** A map that isn't there yet. */
export const NEW = "create";
/** They read it each time, also when they have asked for it themselves: only they can know that nobody else has. What to do then stands in their window. */
const aboutTheNext = ({ from, counts }: AnotherSpareKey): string =>
  `Another spare key of yours counts ${counts ? "since" : "from"} ${inWords(from)}. ${counts ? "Open the last line now, also when you haven't asked for it." : "If you haven't asked for it, open the last line now."}`;
function theMaps({ maps, hasLooked, next }: Menu): Page {
  const below = [{ key: NEW, says: "Create a new map" }, { key: ME, says: "Your phone, computers and spare key" }];
  if (!maps.length) return { title: "Your maps", words: NONE_YET, lines: hasLooked ? below : [], keys: "choose" };
  return {
    title: "Your maps",
    words: "Choose one, and it opens in your browser.",
    isList: true,
    lines: maps.map((map) => ({ key: map.short, says: map.name, beside: besideMap(map), isNew: !map.wrong && newAt(map) > 0 })),
    below,
    ...(next && { notice: aboutTheNext(next) }),
    keys: "open \u00b7 \u2192 to share or delete",
  };
}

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
  const { isUsual, mayAsk, day, by, until, questions, canEnd } = link;
  const facts = [
    `Whoever has it can read the map${mayAsk ? ", and ask and answer there" : ""}.`,
    ...(isUsual || !day ? [] : [`${by === undefined ? "You have" : `${by || "Somebody else"} has`} made it on ${inWords(day)}.`]),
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

/* ---------- the people ---------- */

const theirs = ({ can }: Somebody) => (can.includes("people") ? "looks after this list" : can.includes("change") ? "can change it" : can.includes("ask") ? "can ask" : "can read");
const besideSomebody = (one: Somebody) => (one.is === "invitation" ? `invited until ${inWords(one.until!)}` : theirs(one));

function thePeople({ name }: SentMap, on: OnItsList | null): Page {
  const others = on?.people.filter(({ is, isMe }) => is !== "owner" && !isMe) ?? [];
  return {
    title: `The people at "${name}"`,
    words: `${others.length ? "Each of them has" : "Nobody is invited yet. Whoever is gets"} a key of their own, and a name that nobody else can use there.`,
    isList: true,
    lines: on ? [...others.map((one) => ({ key: one.id, says: one.name, beside: besideSomebody(one) })), { key: "invite", says: "Invite somebody to ask and answer" }, { key: "invite to change", says: "Invite somebody to change it, too" }] : [],
    keys: "choose \u00b7 \u2190 back",
  };
}

function somebody(one: Somebody, isAll: boolean): Page {
  const isOpen = one.is === "invitation";
  const facts = isOpen
    ? [`Invited until ${inWords(one.until!)}, and has said nothing yet. Then they ${one.says}.`]
    : [`They ${one.says}.`, ...(one.isInABrowser ? ["They have only a browser."] : []), `On the list since ${inWords(one.day)}.`, ...(one.questions ? [`${some(one.questions, "open question")} came from them.`] : [])];
  const off = { key: "take off", says: isOpen ? "End it" : "Take them off the list" };
  return { title: one.name, words: facts.join(" "), lines: isOpen ? [{ key: "copy invitation", says: "Copy the invitation" }, off] : isAll ? [{ key: "rights", says: "Change what they can do" }, off] : [], keys: "choose \u00b7 \u2190 back" };
}

/** What a click can allow. Everything else is for the command, because it is rare. */
const LEVELS = [["read", "Read it"], ["ask", "Read it, ask and answer"], ["change", "Read it, ask and answer, and change it"]] as const;
function theirRights({ name, can, isInABrowser = false }: Somebody): Page {
  const isNow = (i: number) => can.length === i + 1 && can.at(-1) === LEVELS[i]![0];
  return {
    title: `What can ${name} do there?`,
    words: isInABrowser ? "It counts at once. They have only a browser, and there nobody can do more than this." : "It counts at once, and they need no new invitation.",
    isList: true,
    lines: LEVELS.slice(0, isInABrowser ? 2 : LEVELS.length).map(([what, says], i) => (isNow(i) ? { key: "keep", says, beside: "now" } : { key: `may ${what}`, says })),
    keys: "choose \u00b7 \u2190 back",
  };
}

function shouldTheyGo({ is, name, questions }: Somebody): Page {
  const keys = "choose \u00b7 \u2190 back";
  if (is === "invitation") return { title: `End the invitation for ${name}?`, words: "It opens nothing any more.", isAsking: true, lines: [{ key: "keep", says: "No, keep it" }, { key: "really take off", says: "Yes, end it" }], keys };
  const its = some(questions, "question");
  const yes = questions
    ? [{ key: "really take off", says: `Yes, and their ${its} ${questions === 1 ? "stays" : "stay"}` }, { key: "take off all", says: `Yes, and their ${its} ${questions === 1 ? "goes" : "go"}, too` }]
    : [{ key: "really take off", says: "Yes, take them off" }];
  return { title: `Take ${name} off the list?`, words: "They get in no more. What they have copied stays with them.", isAsking: true, lines: [{ key: "keep", says: "No, keep them" }, ...yes], keys };
}

/** Somebody who doesn't get in any more has it only on their own list. */
const isOut = ({ as, can }: SentMap) => Boolean(as) && !can.length;
const shouldILeave = (map: SentMap): Page => ({
  title: isOut(map) ? `Take "${map.name}" off your list?` : `Take yourself off the list of "${map.name}"?`,
  words: isOut(map) ? "You don't get in there any more, so it only goes from your own list." : "You get in no more, and somebody has to invite you again. What you have asked and sent there stays.",
  isAsking: true,
  lines: [{ key: "keep", says: isOut(map) ? "No, keep it" : "No, stay on it" }, { key: "really leave", says: isOut(map) ? "Yes, take it off" : "Yes, take me off" }],
  keys: "choose \u00b7 \u2190 back",
});

/* ---------- which page ---------- */

/** What can be done with a map. At somebody else's it is only what they allow. */
function theMap(map: SentMap): Page {
  const all: readonly (Line | false)[] = [
    may(map, "links") && { key: "copy", says: "Copy a link to read" },
    may(map, "links") && may(map, "ask") && { key: "ask", says: "Copy a link to read and ask questions" },
    may(map, "links") && { key: "links", says: "All its links" },
    may(map, "invite") && { key: "people", says: "Its people" },
    may(map, "change") && { key: "update", says: "Update this map" },
    map.as ? { key: "leave", says: isOut(map) ? "Take it off your list" : "Take yourself off its list" } : { key: "delete", says: "Delete this map" },
  ];
  const says = [map.as && `You are "${map.as}" there.`, `Sent on ${inWords(map.day)}.`, map.wrong, talkAt(map), ...(map.news ?? [])];
  return { title: map.name, words: says.filter(Boolean).join(" "), lines: all.filter((line) => line !== false), keys: "choose \u00b7 \u2190 back" };
}

/** What stands there now. */
export function pageOf(now: Menu): Page {
  const { maps, its, page, links, link, on, person } = now;
  const map = maps.find(({ short }) => short === its);
  if (!map) return theMaps(now);
  const one = links?.find(({ id }) => id === link);
  if ((page === "link" || page === "end") && one) return page === "link" ? oneLink(one) : shouldItEnd(one);
  if (page === "new" || page === "new to ask")
    return { title: `One more link to "${map.name}", to read${page === "new" ? "" : " and ask"}`, words: "Say for whom it is. Only you see that, and later you know which one to end.", field: { says: "Its name", example: "For the accountant" }, lines: [{ key: "keep", says: "No, back to its links" }], keys: "choose \u00b7 \u2190 back" };
  if (page === "delete")
    return { title: `Delete "${map.name}"?`, words: `All its links end${map.asked?.questions ? `, and its ${some(map.asked.questions, "question")} ${map.asked.questions === 1 ? "goes" : "go"}` : ""}. The files of the map stay in their folder.`, isAsking: true, lines: [{ key: "keep", says: "No, keep it" }, { key: "really delete", says: "Yes, delete it" }], keys: "choose \u00b7 \u2190 back" };
  const who = on?.people.find(({ id }) => id === person);
  if (who && page === "person") return somebody(who, on!.isAll);
  if (who && page === "rights") return theirRights(who);
  if (who && page === "take off") return shouldTheyGo(who);
  if (page === "invite" || page === "invite to change") {
    const words = `They can read the map, ask and answer${page === "invite" ? "" : ", and change it"}.${on?.from ? ` They read that "${on.from}" invites them.` : ""} It works once, and for a week.`;
    return { title: `Invite somebody to "${map.name}"`, words, field: { says: "Their name", example: "Marta" }, lines: [{ key: "keep", says: "No, back to the people" }], keys: "choose \u00b7 \u2190 back" };
  }
  if (page === "leave") return shouldILeave(map);
  if (page === "") return theMap(map);
  return page === "links" || BEFORE[page] === "links" || page === "end" ? theLinks(map, links) : thePeople(map, on); // also when the one that it was about isn't there any more
}

/** What only a talk can do, because Claude has to ask something: the skill of this add-on with which it begins, and what stands behind its name. */
export type Talk = { skill: "create" | "update"; behind?: string };

/** Claude hears which map it is by its short name alone. What a map is called can say anything, also when somebody else has sent it. */
export function talkOf(key: string, map?: SentMap): Talk | null {
  if (key === NEW) return { skill: "create" };
  return key === "update" && map ? { skill: "update", behind: map.short } : null;
}

/** What the app is told, what stands there meanwhile, and the quiet line above the prompt when it is done. Claude doesn't get that line. */
export type Deed = { command: readonly string[]; typed?: string; meanwhile: string; done: string | null };

/** The window for them alone. It stays when the menu has gone. */
export const OPEN_MINE: Deed = { command: ["me", "--open"], meanwhile: "Opening it in your browser ...", done: "" };

/** What happens when somebody chooses this. "typed" is a name for a new link, or of somebody whom they invite. It goes to the app as a line that it reads, and never into a command. Where "done" is null, the app itself says how it ended. */
export function deedOf(key: string, { short, name }: SentMap, { link, one, typed = "" }: { link?: ItsLink | undefined; one?: Somebody | undefined; typed?: string } = {}): Deed | null {
  const opens = (mayAsk: boolean) => `Whoever has it can read "${name}"${mayAsk ? ", and ask and answer there" : ""}.`;
  const [copying, its] = ["Copying the link ...", ["links", short]];
  if (key === "open") return { command: [...its, "--open"], meanwhile: "Opening it in your browser ...", done: "" };
  if (key === "copy") return { command: [...its, "--copy"], meanwhile: copying, done: `The link is copied. ${opens(false)}` };
  if (key === "ask") return { command: [...its, "--copy", "--to-ask"], meanwhile: copying, done: `The link is copied. ${opens(true)}` };
  if (key === "really delete") return { command: ["take-back", short, "--yes"], meanwhile: "Deleting it ...", done: `"${name}" is deleted, and all its links have ended.` };
  if (key === "new") return { command: [...its, "--copy", "--new", "-"], typed, meanwhile: "Making it ...", done: `The link "${typed}" is made and copied. ${opens(false)}` };
  if (key === "new to ask") return { command: [...its, "--copy", "--to-ask", "--new", "-"], typed, meanwhile: "Making it ...", done: `The link "${typed}" is made and copied. ${opens(true)}` };
  const [people, invites] = [["people", short], (whom: string) => `The invitation for ${whom} is copied. It works once, and for a week, so send it in a way that only they can read.`];
  if (key === "invite") return { command: [...people, "--copy", "--invite", "-"], typed, meanwhile: "Making it ...", done: invites(typed) };
  if (key === "invite to change") return { command: [...people, "--copy", "--may", "change", "--invite", "-"], typed, meanwhile: "Making it ...", done: invites(typed) };
  if (key === "really leave") return { command: [...people, "--leave", "--yes"], meanwhile: "Taking you off ...", done: `"${name}" is gone from your maps.` };
  if (one) return deedWith(key, people, one, invites(one.name));
  if (!link) return null;
  const ended = `${theLink(link).replace("t", "T")} has ended. All others stay as they are.`;
  if (key === "copy it") return { command: [...its, "--copy", "--called", link.id], meanwhile: copying, done: `${theLink(link).replace("t", "T")} is copied. ${opens(link.mayAsk)}` };
  if (key === "really end") return { command: [...its, "--end", link.id, "--yes"], meanwhile: "Ending it ...", done: ended };
  if (key === "end all") return { command: [...its, "--end", link.id, "--with-questions", "--yes"], meanwhile: "Ending it ...", done: ended };
  return null;
}

/** And with somebody who is on the list. */
function deedWith(key: string, people: readonly string[], { id, name, is }: Somebody, isCopied: string): Deed | null {
  if (key === "copy invitation") return { command: [...people, "--copy", "--called", id], meanwhile: "Copying it ...", done: isCopied };
  if (key === "may read") return { command: [...people, "--change", id, "--may", "read", "--yes"], meanwhile: "Changing it ...", done: `${name} can only read it from now on.` };
  if (key === "may ask") return { command: [...people, "--change", id, "--may", "ask", "--yes"], meanwhile: "Changing it ...", done: `${name} can read it, ask and answer from now on.` };
  if (key === "may change") return { command: [...people, "--change", id, "--may", "change", "--yes"], meanwhile: "Changing it ...", done: `${name} can read it, ask and answer, and change it from now on.` };
  const done = is === "invitation" ? `The invitation for ${name} has ended.` : null; // whoever goes can still know a link, and the app says which one
  if (key === "really take off") return { command: [...people, "--end", id, "--yes"], meanwhile: "Taking them off ...", done };
  if (key === "take off all") return { command: [...people, "--end", id, "--with-questions", "--yes"], meanwhile: "Taking them off ...", done };
  return null;
}
