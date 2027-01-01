// What has happened at somebody's maps while they weren't looking, in words: on the lists of who gets in there, and when all of their places have got another key. The
// app hears it only once. So whoever asks says it, in a terminal or in the window for them alone.

import { inARow } from "../core/index.ts";
import { type Kept, type Moved, type News, rightsInWords, whatTheyCan } from "../links/index.ts";
import type { AtOneMap, HowItWent, Sentence } from "../server/index.ts";
import { type Around, short } from "./around.ts";

/* ---------- on the list of a map ---------- */

/** What is new on the list of a map: who has said yes, who has gone, and who takes it. Whoever asks says it, because it is heard only once. */
export function newsOf({ heard }: Around, one: Pick<Kept, "address">): string[] {
  const its = heard?.get(one.address) ?? [];
  heard?.delete(one.address);
  return inWords(its, one);
}
function inWords(news: readonly News[], one: Pick<Kept, "address">): string[] {
  return news.map((its) => {
    if ("came" in its && its.offered) return `${its.came} has said yes in a browser, and is on the list now. There they can ${inARow(whatTheyCan(its.may))}, and no more. When they have System Map Wiki on a computer, give them the rest: npx system-map-wiki people ${short(one)} --change ${asTyped(its.came)} --may "${rightsInWords(its.offered).join(", ")}"`;
    if ("came" in its) return `${its.came} has said yes, and is on the list now.`;
    if ("moved" in its) return `${its.moved} comes with another key now, and nobody gets in with the old one. That is what somebody does who has lost a computer, or who has System Map Wiki on one now and had only a browser before. When you don't expect it from them, ask them.`;
    if ("unread" in its) return `Nobody can read with which key ${its.unread} comes now, so ${its.unread} isn't on the list any more. Invite ${its.unread} again.`;
    if ("takes" in its) return `${its.takes} takes this map. To give it to them, say it once more: npx system-map-wiki people ${short(one)} --give-to ${asTyped(its.takes)}`;
    return `${its.gone} has gone from the list.${whatTheyKnow(its.knew, one)}`;
  });
}
/** The same, behind another sentence. */
export const andNews = (around: Around, one: Pick<Kept, "address">): string => newsOf(around, one).map((sentence) => ` ${sentence}`).join("");
/** And for the end of a command that has said nothing of it. */
export const leftUnsaid = (around: Around): string[] => [...(around.heard?.keys() ?? [])].map((address) => `New on the list of ${short({ address })}:${andNews(around, { address })}`);

/** A name behind a command, for whoever copies the whole line. Somebody else can have made it so that a terminal does something with it. */
export const asTyped = (name: string) => (/^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(name) ? `"${name}"` : '"…"');

/** Whoever goes still knows the links that they have made. */
export function whatTheyKnow(knew: readonly string[], one: Pick<Kept, "address">): string {
  if (!knew.length) return "";
  const usual = knew.includes("") ? ["the usual link"] : [];
  const named = knew.filter(Boolean).map((name) => `"${name}"`);
  return ` They still know ${inARow([...usual, ...named])}, so whoever has ${knew.length === 1 ? "it" : "one of these"} still gets in. To see and end links: npx system-map-wiki links ${short(one)}`;
}

/* ---------- when all of their places have got another key ---------- */

const MOST = 10; // whoever has found a computer can have written thousands on a list
const names = (its: readonly string[]): string => inARow([...its.slice(0, MOST).map((name) => (name ? `"${name}"` : "the usual link")), ...(its.length > MOST ? [`${its.length - MOST} more`] : [])]);
const SINCE = "since this computer has looked last";

/** How it has gone, for the window. What somebody has to know stands there in words: first about all of it, and then at each map what has come there. */
export function howItWent(all: readonly Moved[]): Omit<HowItWent, "you"> {
  const those = (is: Moved["is"]) => all.filter((one) => one.is === is);
  const [wereOff, gone, given, waits] = [all.filter(({ wasOff }) => wasOff), those("no way in"), those("given up"), those("not yet")];
  const namesOf = (some: readonly Moved[]) => names(some.map(nameOf));
  const why = (some: readonly Moved[]) => [...new Set(some.flatMap((one) => ("but" in one && one.but ? [one.but] : [])))].slice(0, MOST);
  const says = [
    ...why(waits),
    ...(wereOff.length ? [`Somebody has changed the list of your maps, and that needs a key of yours. ${wereOff.length === 1 ? "This one is" : "These are"} on it again as before: ${namesOf(wereOff)}.`] : []),
    ...(gone.length ? [`You don't get in any more at ${namesOf(gone)}, so ${gone.length === 1 ? "it isn't" : "they aren't"} on your list. When you haven't taken ${gone.length === 1 ? "it back or left it" : "them back or left them"} yourself in the last thirty days, somebody has done that with a key of yours, or whoever looks after ${gone.length === 1 ? "it" : "them"} has taken you off.`] : []),
    ...(given.length ? [[`For thirty days ${namesOf(given)} couldn't be given your new key, so ${given.length === 1 ? "it isn't" : "they aren't"} on your list any more. Whoever has the lost computer can still get in there.`, ...why(given)].join(" ")] : []),
  ];
  return { maps: all.map(atOneMap), says };
}

const nameOf = (one: Pick<Moved, "name" | "address">) => one.name || short(one);
function atOneMap(one: Moved): AtOneMap {
  const its = { name: nameOf(one), short: short(one), is: one.is };
  return one.is === "moved" ? { ...its, says: whatHasCome(one), people: one.people, knows: one.knows.length } : { ...its, says: [], people: [], knows: 0 };
}
function whatHasCome(one: Moved & { is: "moved" }): Sentence[] {
  const { but, isBack, links, news } = one;
  return [
    ...(but === undefined ? [] : [{ says: `You come in there with your new key, but something isn't right: ${but}` }]),
    ...(isBack ? [{ says: `Nobody could read any more what lay there for you. So the map stands there again as this computer has seen it last, with everybody who still gets in there in the same way.` }] : []),
    ...(links.length ? [{ says: `Links that are new in your name ${SINCE}: ${names(links)}. To see and end links:`, type: `links ${short(one)}` }] : []),
    ...inWords(news, one).map((says) => ({ says })),
  ];
}

/** The same in a terminal, when a command has gone on with what couldn't be reached before. */
export function wentOn(all: readonly Moved[]): string[] {
  const { maps, says } = howItWent(all);
  const those = (is: Moved["is"]) => maps.filter((one) => one.is === is).map(({ name }) => name);
  const [moved, waits] = [those("moved"), those("not yet")];
  return [
    ...(moved.length ? [`The computer that you have locked out doesn't get in any more at ${names(moved)}.`] : []),
    ...(waits.length ? [`The computer that you have locked out still gets in at ${names(waits)}. The next command tries it once more.`] : []),
    ...says,
    ...maps.flatMap(({ name, short: its, says: here, people }) => [
      ...(here.length ? [`At "${name}": ${here.map(({ says: one, type }) => (type ? `${one} npx system-map-wiki ${type}` : one)).join(" ")}`] : []),
      ...(people.length ? [`Who else gets in at "${name}": ${names(people)}. When you don't know one of them, take them off: npx system-map-wiki people ${its}`] : []),
    ]),
  ];
}
