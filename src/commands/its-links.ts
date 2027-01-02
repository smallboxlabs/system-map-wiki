// The links to one map that somebody has sent: the usual ones to read and to ask, and others with a name of their own. Each of them can end alone. A link opens
// the map for whoever has it, so it is said only where somebody asks for it.

import { dayInWords, nameIn } from "../core/index.ts";
import { ALL, type Found, linkAndBack, LONGEST_FOR_ONE, type Looked, MAY, type OneLink, WAITS } from "../links/index.ts";
import { leadOnce } from "../server/index.ts";
import { type Around, isAgreed, short, some } from "./around.ts";
import type { Said } from "./beside.ts";
import { alsoInside, openBoxesAt, stillInside } from "./boxes.ts";
import { hostOf, oneThatOpens, sentOn, type Them } from "./links.ts";

/** The two that have no name are called by what people can do with them. So no other one can be called like that. */
const USUAL = { read: "to read", ask: "to ask" };

export const calledOf = ({ name, mayAsk }: OneLink) => name || (mayAsk ? USUAL.ask : USUAL.read);
const can = (mayAsk: boolean) => (mayAsk ? "to read and ask" : "to read");

/** What stands there about one link, but not the link itself. */
function about(link: OneLink): string {
  const { name, mayAsk, until, day, by, questions } = link;
  const its = [...(name ? [can(mayAsk)] : []), ...(name && day ? [`made on ${dayInWords(day)}${by === undefined ? "" : ` by ${by || "somebody else"}`}`] : []), ...(until === null ? [] : [`until ${dayInWords(dayOf(until))}`]), ...(questions ? [`${some(questions, "question")} came with it`] : [])];
  return `${calledOf(link)}${its.length ? `: ${its.join(", ")}` : ""}`;
}

/* ---------- the last day of a link ---------- */

const A_DAY = 86_400_000;
const partsOf = (day: string) => day.split("-").map(Number) as [number, number, number];
/** How many milliseconds later it is there than in Greenwich, on this day. West of it the number is smaller than nothing. */
const later = (day: string) => {
  const [y, m, d] = partsOf(day);
  return Date.UTC(y, m - 1, d) - new Date(y, m - 1, d).getTime();
};
/** The hub counts its days in Greenwich, since 1970. Where the day ends later than there, a link is good until the end of the next one, so it never ends before the day is over that somebody has typed. */
const lastDay = (day: string): number => {
  const [y, m, d] = partsOf(day);
  return Date.UTC(y, m - 1, d) / A_DAY + (later(day) < 0 ? 1 : 0);
};
/** And back: the day where they are. */
export function dayOf(until: number): string {
  const inGreenwich = new Date(until * A_DAY).toISOString().slice(0, 10);
  return new Date(until * A_DAY + Math.min(0, later(inGreenwich))).toISOString().slice(0, 10);
}

/** What somebody has typed as the last day, or why it is none. */
export function readDay(typed: string, today: string): number | { cannot: string } {
  const [y, m, d] = /^\d{4}-\d{2}-\d{2}$/.test(typed) ? partsOf(typed) : [0, 0, 0];
  const its = new Date(Date.UTC(y, m - 1, d));
  if (!y || its.getUTCMonth() !== m - 1) return { cannot: `"${typed}" is no day. Write it like this: ${today}` };
  return typed < today ? { cannot: `${dayInWords(typed)} is over already, so this link would open nothing.` } : lastDay(typed);
}

/* ---------- showing them ---------- */

/** Whoever looks after the list of a map sees every link to it, and everybody else only those that they have made. */
const seesAll = ({ may = ALL }: Looked): boolean => (may & MAY.manage) !== 0;
const whichOnes = (stands: Looked, hasSome: boolean): string =>
  seesAll(stands)
    ? hasSome ? "Whoever has one of these can open it:" : "Nobody has a link to it, because all of them have ended."
    : hasSome ? "You have made these yourself, and whoever looks after its list sees all that there are. Whoever has one of these can open it:" : "You have made no link to it. Whoever looks after its list sees all that there are.";

/** The links to these maps, with their names. */
export async function showLinks(around: Around, names: readonly string[]): Promise<boolean> {
  const says: string[] = [];
  for (const name of names) {
    const its = await oneThatOpens(around, name);
    if (!its) return false;
    const { me, one, but, stands } = its;
    const links = await me.links(one.address);
    says.push([`${sentOn(one)}.${but} ${whichOnes(stands, links.length > 0)}`, ...links.map((link) => `  ${about(link)}\n  ${link.link}`), alsoInside(await openBoxesAt(its)).trim(), whatElse(one, stands)].filter(Boolean).join("\n\n"));
  }
  around.say(says.join("\n\n"));
  return true;
}
const whatElse = (one: Found, { may = ALL }: Looked) =>
  !(may & MAY.link) ? `To open it in your browser: npx system-map-wiki links ${short(one)} --open` : `One more, with a name of its own: npx system-map-wiki links ${short(one)} --new "For the accountant"\nWith --to-ask people can also ask and answer with it, and with --until 2027-01-31 that is its last day.\nTo end one, so that it opens nothing any more: npx system-map-wiki links ${short(one)} --end "For the accountant"`;

/** The same for another program, and without the links, so whoever reads it can open nothing. "id" says which one is meant, also when two have the same name. "isAll": there are no others. */
export async function itsLinksForAProgram(around: Around, name: string): Promise<boolean> {
  const its = await oneThatOpens(around, name);
  if (!its) return false;
  const { me, one, stands } = its;
  const links = (await me.links(one.address)).map((link) => ({ id: link.way, name: calledOf(link), isUsual: !link.name, mayAsk: link.mayAsk, day: link.day, until: link.until === null ? null : dayOf(link.until), questions: link.questions, canEnd: link.canEnd, ...(link.by !== undefined && { by: link.by }) }));
  around.say(JSON.stringify({ short: short(one), name: one.name, day: one.day, isAll: seesAll(stands), links }, null, 2));
  return true;
}

/** The usual link with which people can also ask at one of theirs. */
export async function showLinkToAsk(around: Around, name: string): Promise<boolean> {
  const its = await oneThatOpens(around, name);
  const link = its && (await itsUsualLink(around, its.me, its.one, true));
  const also = link && alsoInside(await openBoxesAt(its)).trim();
  if (link) around.say(`Whoever has this link can read the map, ask and answer there, and read what others have asked:\n\n  ${sentOn(its.one)}\n  ${link}\n\n${also && `${also}\n\n`}What has been asked: npx system-map-wiki questions --of ${short(its.one)}\nWhen somebody asks nonsense with it, end it: npx system-map-wiki links ${short(its.one)} --end "${USUAL.ask}"`);
  return link !== null;
}

/** Null, when there can be none, and then they have read why. */
export async function itsUsualLink(around: Around, me: Them, one: Found, mayAsk: boolean): Promise<string | null> {
  const link = await me.usualLink(one.address, mayAsk);
  if (!link) around.complain(`The hub at ${hostOf(me.hub.address)} can't keep questions yet, so there is no link to ask.`);
  return link;
}

/* ---------- opening and copying ---------- */

/** Opens one of theirs in their browser, so that they can also ask, answer and delete there. Nothing here says the link, because whoever reads along could open the map with it. */
export async function openOne(around: Around, name: string): Promise<boolean> {
  const { say, complain, browse, beside, window: { signsIn: waits = WAITS } = {} } = around;
  const its = await oneThatOpens(around, name);
  if (!its) return false;
  const { me, one, called, but, stands } = its;
  if (stands.signIn && beside) return saidBy(await beside(["links", short(one), "--open"]), around);
  const { link, signIn } = await me.linkToOpen(one.address);
  const { address, came, over, close } = await leadOnce((back) => (back ? linkAndBack(link, back) : link), signIn ? { back: { waits, brings: (forAll) => me.signedIn(one.address, forAll) } } : {});
  await (browse?.(address) ?? Promise.reject(new Error("no browser"))).catch(close);
  if (!(await came)) {
    complain(`No browser came for it${signIn ? `, and only a browser can sign in at ${signIn}. Do that on another computer of yours, and it counts here, too.` : `. This shows its links, so you can open it yourself: npx system-map-wiki links ${short(one)}`}`);
    return false;
  }
  say(`${called || "The map"} is open in your browser.${signIn ? ` It asks for the login of a company. So before you see it, sign in at ${signIn} there. That counts for twelve hours. The first time, the page also asks whether it should count on this computer, and with a yes it does.` : but}`);
  await over;
  return true;
}
/** What the other one has said, which goes on beside this command. */
function saidBy(said: Said, { say, complain }: Around): boolean {
  if ("says" in said) say(said.says);
  else complain(said.complains);
  return "says" in said;
}

export type Wanted = {
  /** Which one: its name, or its id. Without it, it is the usual one. */
  which: string | undefined;
  mayAsk: boolean;
};

/** Puts one link to a map of theirs into their clipboard, and doesn't say it either. */
export async function copyOne(around: Around, name: string, { which, mayAsk }: Wanted): Promise<boolean> {
  const its = await oneThatOpens(around, name);
  if (!its) return false;
  const { me, one, called, but } = its;
  const named = which === undefined ? null : theOne(await me.links(one.address), which, one);
  const link = named?.link ?? (await itsUsualLink(around, me, one, mayAsk));
  if (!link) return false;
  const map = `${called || "the map"}`;
  const also = alsoInside(await openBoxesAt(its));
  return copied(around, link, `The link to ${map}${named?.name ? ` with the name "${named.name}"` : ""} is copied. Whoever has it can read the map${(named?.mayAsk ?? mayAsk) ? ", and ask and answer there" : ""}.${also}${but}`, one);
}

export async function copied({ say, complain, copy }: Around, link: string, says: string, one: Found, where = "links"): Promise<boolean> {
  const isCopied = await (copy?.(link) ?? Promise.reject(new Error("no clipboard"))).then(() => true, () => false);
  if (isCopied) say(says);
  else complain(`No program here could copy it. On Linux that is wl-clipboard or xclip. This shows ${where === "links" ? "its links" : "it"}, so you can copy it yourself: npx system-map-wiki ${where} ${short(one)}`);
  return isCopied;
}

/** Which link somebody means, by the name that they have given it, by "to read" or "to ask", or by its id. */
function theOne(links: readonly OneLink[], which: string, one: Found): OneLink {
  const said = nameIn(which).toLowerCase();
  const found = links.filter((link) => link.way === which || calledOf(link).toLowerCase() === said);
  if (found.length === 1) return found[0]!;
  if (!found.length) throw new Error(`There is no link called "${which}" to this map. All of them: npx system-map-wiki links ${short(one)}`);
  throw new Error(`Two links are called "${which}". Say which one you mean with its id in place of the name:\n\n${found.map((link) => `  ${link.way}  ${about(link)}`).join("\n")}`);
}

/* ---------- one more, and one less ---------- */

/** One more link with a name of its own. It is shown, or it goes into the clipboard and nobody reads it here. */
export async function addLink(around: Around, name: string, { called: typed, mayAsk, until, isCopied }: { called: string; mayAsk: boolean; until: number | null; isCopied: boolean }): Promise<boolean> {
  const { say, complain } = around;
  const called = nameIn(typed);
  const isTooLong = [...called].length > LONGEST_FOR_ONE;
  const its = called && !isTooLong ? await oneThatOpens(around, name) : null;
  if (!called || isTooLong) complain(called ? `A name has ${LONGEST_FOR_ONE} letters at most.` : "Say for whom it is, so that you know later which one to end.");
  if (!its) return false;
  const { me, one } = its;
  if ([...Object.values(USUAL), ...(await me.links(one.address)).map(calledOf)].some((other) => other.toLowerCase() === called.toLowerCase())) {
    complain(`There is a link called "${called}" already, so nobody could tell them apart. Give this one another name.`);
    return false;
  }
  const also = alsoInside(await openBoxesAt(its)); // before it is made, because then nothing else can go wrong
  const link = await me.newLink(one.address, { name: called, mayAsk, until });
  if (!link) {
    complain(`The hub at ${hostOf(me.hub.address)} knows only one link to each map, so there can't be another one yet.`);
    return false;
  }
  const last = until === null ? "" : ` Its last day is ${dayInWords(dayOf(until))}.`;
  const what = `can read the map${mayAsk ? ", ask and answer there, and read what others have asked" : ""}`;
  if (isCopied) return copied(around, link, `The link "${called}" is made and copied. Whoever has it ${what}.${also}${last}`, one);
  say(`Whoever has this link ${what}.${also}${last} Only you see its name:\n\n  ${called}\n  ${link}\n\nWhen it isn't needed any more: npx system-map-wiki links ${short(one)} --end "${called}"`);
  return true;
}

/** Nobody gets in with this link any more. All others stay as they are. */
export async function endOne(around: Around, name: string, which: string, { isYes, withQuestions }: { isYes: boolean; withQuestions: boolean }): Promise<boolean> {
  const { say, complain } = around;
  const its = await oneThatOpens(around, name);
  if (!its) return false;
  const { me, one } = its;
  const link = theOne(await me.links(one.address), which, one);
  if (!link.canEnd) {
    complain(`The hub at ${hostOf(me.hub.address)} knows only one link to each map, so it can't end alone. To take the map back: npx system-map-wiki take-back ${short(one)}`);
    return false;
  }
  const [called, n] = [calledOf(link), link.questions];
  const theirs = !n ? "" : withQuestions ? `\n\n${n === 1 ? "The question that came with it goes" : `The ${n} questions that came with it go`}, too, with everything that people have answered there.` : `\n\nWhat was asked with it stays. When that should go, too: --with-questions`;
  say(`This link would open nothing any more, for nobody. All others stay as they are:\n\n  ${sentOn(one)}\n  ${about(link)}${theirs}${stillInside(await openBoxesAt(its))}`);
  const agreed = await isAgreed(around, isYes, "\nEnd it?", { no: "Nothing has changed.", toDoIt: `npx system-map-wiki links ${short(one)} --end "${link.name ? link.way : called}"${withQuestions ? " --with-questions" : ""} --yes` });
  if (agreed !== "yes") return agreed === "no";
  const { but } = await me.endLink(one.address, link.way, { withQuestions });
  say(`\nIt has ended. What somebody has seen or copied by now, nobody can take back.`);
  if (but) complain(`Only the new key for the map is still missing, and it comes the next time you look at its links. ${but}`);
  return but === null;
}
