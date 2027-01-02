// A box of a map can have a map of its own, which somebody else keeps. This says which boxes do, which version stands there now, and who can look inside. And it
// puts a link to that map into its box, for everybody who can open this one, or takes it out again. The link itself is never said here.

import { read } from "../core/index.ts";
import { type Files, linkFileIn } from "../files/index.ts";
import { ALL, type AtTheLink, atTheLink, type Found, type Inside, isAddress, isInvitation, type Link, linkInside, linkTo, markOf, MAY, type No, NOTHING_HERE, openLink, readLink, type Sent, whereItStands } from "../links/index.ts";
import { type Around, isAgreed, short } from "./around.ts";
import { type Box, boxesOf, boxesThere, FOR_A_BOX, itLeaves, openBoxes } from "./boxes.ts";
import { LONGEST_NAME } from "./its-links.ts";
import { hostOf, nameIt, oneThatOpens, sentOn, type Them, whatIsWrong, whoSends } from "./links.ts";
import { sendFromHere } from "./sending.ts";

const HOW = "npx system-map-wiki inside";
const NOT_THERE = "This map doesn't stand in the hub, so nobody opens it with a link. To send it: npx system-map-wiki link";
const AN_ADDRESS = "map: https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa, version 4";
const ONLY_THEY = "Only whoever has a place at that map can look inside.";

/** The boxes that somebody means, as this folder has them: one, or all of them. Null, and then they have read why there is none. */
async function boxesIn(files: Files, { complain }: Around, said: string | undefined): Promise<Box[] | null> {
  const { map } = read((await files.read()).map);
  if (said === undefined) return boxesOf(map);
  const page = said.startsWith("parts/") ? said : `parts/${said}`;
  const box = boxesOf(map).find((one) => one.page === page);
  if (box) return [box];
  const isThere = map.parts.some((part) => part.page === page);
  complain(`${isThere ? `${page} has no map of its own. When it has one, its page says where that one stands, such as: ${AN_ADDRESS}` : `There is no box ${page} on this map.`}\nAll boxes that have one: ${HOW}`);
  return null;
}

/* ---------- which boxes do, and who can look inside ---------- */

/** "mine" is there when they have a place at that map. "name" and "number" say what stands there now, and are empty when nobody here can tell. "link" is what everybody can do with the one in the box. */
type State = { box: Box; mine: Found | null; name: string; number: number | null; link: "to read" | "to ask" | "asks for login" | "ended" | null };

async function statesOf(files: Files, around: Around, boxes: readonly Box[]): Promise<{ here: { short: string; number: number } | null; states: State[] }> {
  const me = await whoSends(around);
  if (!me) return { here: null, states: boxes.map((box) => ({ box, mine: null, name: "", number: null, link: null })) };
  const [all, address] = [await me.all(), (await files.address()) ?? ""];
  const hubOf = (its: Found) => its.hub || me.hub.address;
  const one = all.find((m) => m.address === address);
  const theirs = boxes.map((box) => all.find((m) => `${hubOf(m)}/${m.address}` === box.itsMap.at) ?? null);
  const looked = await me.look([one ?? null, ...theirs].filter((m) => m !== null));
  if (one && looked.get(address)!.is === "silent") throw new Error(whatIsWrong(looked.get(address)!, one));
  const number = one ? looked.get(address)!.number : null;
  const sent = number === null ? null : await me.asItStands(address);
  const states: State[] = [];
  for (const [i, box] of boxes.entries()) {
    const mine = theirs[i]!;
    const link = sent && linkInside(sent.inside, { box: box.page, at: box.itsMap.at }, hubOf(one!));
    const opened = link && (await openLink(link));
    const its = opened && !("cannot" in opened) ? opened : null;
    states.push({ box, mine, name: mine?.name || (its ? nameIt(its.sent) : ""), number: (mine && looked.get(mine.address)!.number) ?? its?.sent.number ?? null, link: its ? (its.canAsk ? "to ask" : "to read") : opened && "signIn" in opened ? "asks for login" : link ? "ended" : null });
  }
  return { here: number === null ? null : { short: short({ address }), number }, states };
}

const WHO = {
  "to read": "Everybody who can open this map can look inside and read.",
  "to ask": "Everybody who can open this map can look inside, read, and ask and answer there.",
  "asks for login": "That map asks for the login of a company. Everybody who can open this map can look inside when they have signed in there.",
  ended: "The link in this box opens nothing any more, so only whoever has a place at that map can look inside.",
};

function about({ box: { page, title, itsMap }, mine, name, number, link }: State): string {
  const [there, drawn] = [name ? `"${name}"${number ? `, version ${number}` : ""}.` : `It stands at ${itsMap.at}, and nobody here can tell what is there now.`, itsMap.version];
  const isNewer = drawn !== null && number !== null && drawn < number;
  const from = drawn === null ? "This box doesn't say from which version it was drawn." : `This box was drawn from version ${drawn}${isNewer ? `, so something is new there.${mine ? ` To see it: npx system-map-wiki links ${short(mine)} --open` : ""}` : "."}`;
  return `  ${page}, "${title}"\n    ${there} ${from}\n    ${link ? WHO[link] : ONLY_THEY}`;
}

export async function showInside(files: Files, around: Around, said: string | undefined): Promise<boolean> {
  const boxes = await boxesIn(files, around, said);
  if (!boxes) return false;
  if (!boxes.length) {
    around.say(`No box of this map has a map of its own. When somebody else keeps a map of what is in one, its page says where that one stands, such as: ${AN_ADDRESS}\nThe address is what stands in front of the # in a link to it.`);
    return true;
  }
  const { here, states } = await statesOf(files, around, boxes);
  const closed = states.find(({ link }) => !link);
  const how = `${closed ? "To let everybody look inside who can open this map" : "To put another link in"}: ${HOW} ${(closed ?? states[0]!).box.page} --to-read\nWith --to-ask they can also ask there, and with --with-a-link it asks for a link that somebody has given you. --without-a-link takes it out again.`;
  const all = said === undefined ? `${boxes.length === 1 ? "1 box of this map has a map of its own" : `${boxes.length} boxes of this map have a map of their own`}:\n\n` : "";
  around.say(`${all}${states.map(about).join("\n\n")}\n\n${here ? how : NOT_THERE}`);
  return true;
}

/** The same for another program. No link stands in it, so whoever reads it gets in nowhere. "short" is there when they have a place at that map. */
export async function insideForAProgram(files: Files, around: Around, said: string | undefined): Promise<boolean> {
  const boxes = await boxesIn(files, around, said);
  if (!boxes) return false;
  const { here, states } = await statesOf(files, around, boxes);
  around.say(JSON.stringify({ sent: here, boxes: states.map(({ box, mine, name, number, link }) => ({ box: box.page, title: box.title, address: box.itsMap.at, drawnFrom: box.itsMap.version, short: mine && short(mine), name, number, link })) }, null, 2));
  return true;
}

/* ---------- the way into it ---------- */

/** The address that opens the map inside a box in a browser, the map itself as it stands there, and what people ask at it. */
export type WayIn = { hub: string; address: () => Promise<string>; sent: () => Promise<Sent>; asked: () => Promise<AtTheLink | null> };
/** What lies in the boxes of the outer map, and in which hub that one stands. */
type Outer = { inside: Inside | undefined; hub: string };

export const NO_BOX = { cannot: "This box has no map of its own any more. Load the page again." };
const NO_PLACE = "You have no place at that map, and no link to it lies in this box. Whoever keeps it can let you in.";
const NO_LINK = "No link to it lies in this box. Whoever has a place at that map opens it from their own maps.";
const NOT_NOW = { cannot: "What is inside can't be found out right now. Try it again in a moment. When that doesn't help, tell whoever has started this wiki: they can read why." };
const HAS_ENDED = "The link in this box opens nothing any more. Whoever keeps that map has ended it, or has taken the map back. Ask them.";

/** First it is their own place at that map, because with it they can do most. Otherwise it is the link in the box. "withOwn" is false where others sit in front of the page, too. */
export async function wayInto({ page, itsMap: { at } }: Box, me: Them | null, outerNow: () => Promise<Outer | null>, { withOwn }: { withOwn: boolean }): Promise<WayIn | No> {
  const one = withOwn ? (await me?.all())?.find((m) => `${m.hub || me!.hub.address}/${m.address}` === at) : undefined;
  const stands = one && (await me!.look([one])).get(one.address)!;
  const { hub } = whereItStands(at);
  if (stands && ["as sent", "something else", "asks for login"].includes(stands.is))
    return { hub, address: async () => (await me!.linkToOpen(one!.address)).link, sent: () => me!.get(one!.address), asked: async () => (stands.asked ? me!.questionsAt(one!.address) : null) };
  const outer = await outerNow(); // not before that: it can ask for a login, and whoever has a place at the other map doesn't need it
  const link = outer && linkInside(outer.inside, { box: page, at }, outer.hub);
  const opened = link && (await openLink(link));
  if (!opened) return { cannot: stands ? `"${one!.name}" can't be opened. ${whatIsWrong(stands, one!)}` : withOwn ? NO_PLACE : NO_LINK };
  if ("cannot" in opened) {
    const cannot = opened.cannot === NOTHING_HERE ? HAS_ENDED : opened.cannot;
    const none = () => Promise.reject(new Error(cannot)); // in a browser somebody can sign in there, and nowhere else
    return opened.signIn ? { hub, address: async () => linkTo(link), sent: none, asked: none } : { cannot };
  }
  return { hub, address: async () => linkTo(link), sent: async () => opened.sent, asked: async () => (opened.canAsk ? atTheLink(link) : null) };
}

/** The map of this folder as it stands in the hub: one of theirs, or one that came with a link to ask. Null, when there is none. */
async function outerOf(files: Files, { home }: Around, me: Them | null): Promise<Outer | null> {
  const [address, askAt] = [await files.address(), (await files.askAt()) ?? ""];
  const one = (await me?.all())?.find((m) => m.address === address);
  if (one) return { inside: (await me!.asItStands(one.address))?.inside, hub: one.hub || me!.hub.address };
  const link = readLink((isAddress(askAt) && (await linkFileIn(home, askAt).read())) || "");
  const opened = "cannot" in link ? link : await openLink(link);
  return "cannot" in opened ? null : { inside: opened.sent.inside, hub: (link as Link).hub };
}

/** The way into a box of this folder, for whoever has started this. */
async function wayIntoOne(files: Files, around: Around, box: Box, how: { withOwn: boolean }): Promise<WayIn | No> {
  const me = await whoSends(around, { remembers: false });
  return wayInto(box, me, () => outerOf(files, around, me), how);
}

/**
 * What a click on a box opens in the wiki of a project. In one that others can open, only the link in the box counts, because the place at the other map belongs
 * to whoever has started the wiki. And only they read why something has failed, because that can name a folder of their computer.
 */
export const insideAWiki = (files: Files, around: Around, { isShared }: { isShared: boolean }) => async (page: string): Promise<{ to: string } | No> => {
  const opens = async () => {
    const box = boxesOf(read((await files.read()).map).map).find((one) => one.page === page);
    const way = box ? await wayIntoOne(files, around, box, { withOwn: !isShared }) : NO_BOX;
    return "cannot" in way ? way : { to: await way.address() };
  };
  if (!isShared) return opens();
  return opens().catch((e: Error) => {
    around.complain(`Somebody wanted to look inside ${page}, and it didn't work. ${e.message}`);
    return NOT_NOW;
  });
};

/** The map inside a box, and what people ask there, for whoever wants to save it. */
export async function whatIsInside(files: Files, around: Around, said: string): Promise<{ sent: Sent; asked: AtTheLink | null } | null> {
  const [box] = (await boxesIn(files, around, said)) ?? [];
  const way = box ? await wayIntoOne(files, around, box, { withOwn: true }) : null;
  if (way && "cannot" in way) around.complain(way.cannot);
  return way && !("cannot" in way) ? { sent: await way.sent(), asked: await way.asked() } : null;
}

/* ---------- a link goes into the box ---------- */

/** This map as it stands in the hub, and which link lies in the box now. */
type There = { me: Them; one: Found; sent: Sent; number: number; hub: string; before: Link | null };

/** Null, and then they have read what is in the way. */
async function toChange(files: Files, around: Around, box: Box): Promise<There | null> {
  const { complain } = around;
  const address = (await files.address()) ?? "";
  if (!isAddress(address)) complain(NOT_THERE);
  const its = isAddress(address) ? await oneThatOpens(around, address) : null;
  if (!its) return null;
  const { me, one, stands: { number, may = ALL } } = its;
  const [hub, leads] = [one.hub || me.hub.address, { box: box.page, at: box.itsMap.at }];
  const sent = number !== null && may & MAY.change ? await me.get(address) : null;
  if (number !== null && sent && boxesThere(sent, [box.page])[0]?.itsMap.at === leads.at) return { me, one, sent, number, hub, before: linkInside(sent.inside, leads, hub) };
  if (number === null) complain(`The hub at ${hostOf(hub)} knows only one link to each map, so none can lie in a box yet.`);
  else if (sent) complain(`The version that stands there doesn't say yet that this map is inside "${box.title}". So send yours first: npx system-map-wiki link`);
  else complain("You can't change this map as it stands there, and what lies in its boxes belongs to it. Whoever looks after its list can allow it.");
  return null;
}

/** The same version once more, with this link in the box, or without one. When this folder had the version that stood there, it has the new one, too. */
async function sendsWith(files: Files, { today }: Around, { me, one, sent, number, hub }: There, box: Box, link: string | null): Promise<number> {
  const { inside: _, ...its } = sent;
  const others = openBoxes(sent, hub).filter((open) => open.box.page !== box.page).map((open): [string, string] => [open.box.page, linkTo(open.link)]);
  const inside = Object.fromEntries(link ? [...others, [box.page, link]] : others);
  const goes: Sent = { ...its, day: today(), ...(Object.keys(inside).length && { inside }) };
  const sends = () => me.send(one.address, nameIt(sent), goes, { instead: number });
  const went = (await files.version()) === `${number}` ? await sendFromHere(files, one.address, `${number}`, goes, sends) : await sends();
  return went.number!; // a hub that has said a number has one for the next version
}

/** Both names have to fit into the one that the link gets. */
function nameFor(box: Box, map: string): string {
  const half = Math.floor((LONGEST_NAME - `${FOR_A_BOX}" of ""`.length) / 2);
  const cut = (name: string) => ([...name].length > half ? `${[...name].slice(0, half - 1).join("").trimEnd()}…` : name);
  return `${FOR_A_BOX}${cut(box.title)}" of "${cut(map)}"`;
}

/** What goes in: a new link to read, or also to ask, or one that somebody has given them. */
export type Which = "to-read" | "to-ask" | "with-a-link";
/** The other map, and what everybody can do there then. "given" is the link, when somebody has given it to them. */
type Other = { given: Link | null; name: string; number: number | null; mayAsk: boolean };

async function theOther(around: Around, { me, hub }: There, box: Box, which: Which): Promise<Other | null> {
  const { complain } = around;
  const at = whereItStands(box.itsMap.at);
  if (at.hub !== hub) {
    complain(`That map stands at ${hostOf(at.hub)}, and this one at ${hostOf(hub)}. A page follows only links to its own hub, so none to that map can lie in the box.`);
    return null;
  }
  if (which === "with-a-link") return theGiven(around, box, hub);
  const isTheirs = (await me.all()).some(({ address }) => address === at.address);
  const other = isTheirs ? await oneThatOpens(around, at.address) : null;
  if (isTheirs && !other) return null;
  if (other && (other.stands.may ?? ALL) & MAY.link) return { given: null, name: nameIt(await me.get(at.address)), number: other.stands.number, mayAsk: which === "to-ask" };
  complain(`${other ? "You can't make links to that map" : "You have no place at that map, so you can't make a link to it"}. Whoever keeps it can give you one. Then type this, and it asks for the link: ${HOW} ${box.page} --with-a-link`);
  return null;
}

/** It asks for the link, because a command line is no place for one. */
async function theGiven({ complain, paste }: Around, box: Box, hub: string): Promise<Other | null> {
  const link = readLink(await paste(`Paste the link to the map inside "${box.title}", and press Enter: `));
  if (!("cannot" in link)) delete link.window; // that part is for one browser alone
  const why = "cannot" in link ? link.cannot
    : isInvitation(link.secret) ? "This is an invitation, and it lets in one person. What lies in a box is for everybody who can open this map, so it has to be a link."
    : !link.secret ? "This is the address of a window that somebody has opened for themselves, so it is for them alone. Take a link that is there to be given away."
    : linkInside({ [box.page]: linkTo(link) }, { box: box.page, at: box.itsMap.at }, hub) ? null
    : `This link leads somewhere else than the page of "${box.title}" says: ${box.itsMap.at}`;
  const opened = why === null ? await openLink(link as Link) : { cannot: why };
  if (!("cannot" in opened)) return { given: link as Link, name: nameIt(opened.sent), number: opened.sent.number ?? null, mayAsk: opened.canAsk };
  complain(opened.cannot);
  return null;
}

/** "yesTo" says what a yes was for, as with a map that is sent: the box can lead somewhere else since then. */
export async function putIn(files: Files, around: Around, said: string, which: Which, { isYes, yesTo }: { isYes: boolean; yesTo: string | undefined }): Promise<boolean> {
  const { say } = around;
  const [box] = (await boxesIn(files, around, said)) ?? [];
  const there = box ? await toChange(files, around, box) : null;
  const other = there && (await theOther(around, there, box!, which));
  if (!box || !there || !other) return false;
  const { me, one, sent, before } = there;
  const { given, name, number, mayAsk } = other;
  const called = nameFor(box, nameIt(sent));
  const what = mayAsk ? `look inside "${box.title}", read what stands there, and ask and answer` : `look inside "${box.title}" and read what stands there`;
  say(
    [
      sentOn(one),
      `Everybody who can open this map could then ${what}: "${name}"${number ? `, version ${number}` : ""}. Those are all who have a link to this map, also an older one, all who are on its list, and whoever gets in later.`,
      given ? "Whoever keeps that map can end this link at any time." : `On the list of that map the link is called: ${called}\nSo whoever looks after that one sees it, and can end it there.`,
      ...(before ? ["It takes the place of the link that lies in the box now."] : []),
    ].join("\n\n"),
  );
  const mark = await markOf(JSON.stringify([one.address, box.page, box.itsMap.at, mayAsk, given && linkTo(given)]));
  const isLate = isYes && yesTo !== undefined && yesTo !== mark;
  if (isLate) say("\nThis isn't what the yes was for: something is different since then. So nothing has changed.");
  const agreed = await isAgreed(around, isYes && !isLate, "\nPut it into the box?", { no: "Nothing has changed.", toDoIt: `${HOW} ${box.page} --${which} --yes ${mark}` });
  if (agreed !== "yes") return agreed === "no";

  const link = given ? linkTo(given) : (await me.newLink(whereItStands(box.itsMap.at).address, { name: called, mayAsk, until: null }))!; // a hub with numbers knows more than one
  const went = await sendsWith(files, around, there, box, link).catch(async (e: unknown) => {
    if (!given) await itLeaves(me, readLink(link) as Link); // nobody has it, and later nobody would know what it is for
    throw e;
  });
  const old = before && linkTo(before) !== link ? ` The one that lay there ${await itLeaves(me, before)}` : "";
  say(`\nThe link lies in the box now, from version ${went} of this map on. Whoever has the map open sees it when they load the page again.${old}\nTo take it out again: ${HOW} ${box.page} --without-a-link`);
  return true;
}

export async function takeOut(files: Files, around: Around, said: string, isYes: boolean): Promise<boolean> {
  const [box] = (await boxesIn(files, around, said)) ?? [];
  const there = box ? await toChange(files, around, box) : null;
  if (!box || !there) return false;
  if (!there.before) {
    around.say(`No link lies in "${box.title}". ${ONLY_THEY}`);
    return true;
  }
  around.say(`${sentOn(there.one)}\n\nThen only whoever has a place at the map inside "${box.title}" could look inside there.`);
  const agreed = await isAgreed(around, isYes, "\nTake the link out of the box?", { no: "Nothing has changed.", toDoIt: `${HOW} ${box.page} --without-a-link --yes` });
  if (agreed !== "yes") return agreed === "no";
  const went = await sendsWith(files, around, there, box, null);
  around.say(`\nNo link lies in the box any more, from version ${went} of this map on. The one that lay there ${await itLeaves(there.me, there.before)}`);
  return true;
}
