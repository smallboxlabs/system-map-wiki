// Everything around what was sent: see which maps there are, take one back, bring the files of one here again, and open what somebody else has sent. How a map
// goes there stands in sending.ts.

import path from "node:path";
import { atALink, dayInWords, fileOf, filledIn, forOthers, fromOneFile, inARow, nameIn, read, readSent, type SystemMap, textOf } from "../core/index.ts";
import { bringMap, type Files, keyFileIn, linkFileIn, oneFile, openProject, portsIn, rememberedIn } from "../files/index.ts";
import { ALL, type Asked, asSent, type AtTheLink, atTheLink, changedKey, dayOn, type Found, goOn, hasCome, isAddress, isInvitation, type Kept, keysIn, type Link, linkTo, LONGEST_NAME, type Looked, type Mine, type No, MAY, openLink, readKey, readLink, rightsInWords, type Sent, SHORT, TOO_LARGE, wasOpened, whatIsMine } from "../links/index.ts";
import { type Around, isAgreed, short, some } from "./around.ts";
import { openHere } from "./here.ts";
import { namesOf, openBoxesAt, theyLeave } from "./boxes.ts";
import { andNews, newsOf, wentOn } from "./news.ts";
import { isBefore } from "./sending.ts";

export const FEWEST = 4; // so few letters of a short name are enough, when they fit only one

export const hostOf = (hub: string) => new URL(hub).host;
export const sentOn = ({ name, day, number, isLost }: Found) => (day ? `${name}${number ? `, version ${number}` : ""}, sent on ${dayInWords(day)}${isLost ? ", and your list has lost it" : ""}` : "a map that your list has lost");
export const nameOf = (map: SystemMap) => [...nameIn(map.name)].slice(0, LONGEST_NAME).join("");
/** What a map says about itself that has come from the hub. Nothing else of it is read here: a stranger can have made it so that this never ends. */
const settingsOf = ({ map }: Sent) => read({ "map.json": map["map.json"] ?? "" }).map;
export const nameIt = (sent: Sent) => nameOf(settingsOf(sent));
/** Who is responsible for the whole, as the map says it. */
export const responsibleIn = (sent: Sent): string => nameIn(settingsOf(sent).responsible);

export function sender({ home, today, heard }: Around, place: string, text: string, remembers = true) {
  const its = readKey(text);
  if ("cannot" in its) throw new Error(`${place}: ${its.cannot}`);
  const me = whatIsMine(its.key, its.hub, { signer: its.signer, day: today, ...(remembers && { memory: rememberedIn(home), hears: (address, news) => void heard?.set(address, [...(heard.get(address) ?? []), ...news]) }) });
  return { hub: its.hub, ...me, all: async () => each(await me.all(), async (one) => (one.isLost ? withItsName(me, one) : one)) };
}

/** Of a map that their list has lost, its name and its day come from the map itself. They stay empty when that can't be opened. */
async function withItsName(me: Pick<Mine, "get">, its: Found): Promise<Found> {
  const sent = await me.get(its.address).catch(() => null);
  return sent ? { ...its, name: nameIt(sent), day: sent.day, ...(sent.number && { number: sent.number }) } : its;
}

/** Whoever has sent something from this computer. Null, when nobody has. What is new on a list is said once. So where nobody would read it, this "remembers" nothing, and the next command says it. */
export async function whoSends(around: Around, { remembers = true } = {}) {
  const file = keyFileIn(around.home);
  const text = await keyHere(around);
  return text === null ? null : sender(around, file.place, text, remembers);
}

const AT_MOST = 5_000; // for other hubs than their own. Somebody who has typed a command doesn't wait for one that is silent
/** What lies on this computer. When somebody has locked out another one, and that couldn't be done at every map, it goes on first. */
export async function keyHere({ home, today, complain }: Around): Promise<string | null> {
  const file = keyFileIn(home);
  const text = await file.read();
  const its = text === null ? null : readKey(text);
  if (text === null || !its || "cannot" in its || !its.moving) return text;
  const { left, maps } = await goOn(its.moving, keysIn(its), { hub: its.hub, memory: rememberedIn(home), day: today(), atMost: AT_MOST });
  const next = changedKey(text, { moving: left });
  await file.replace(text, next);
  wentOn(maps).forEach(complain);
  return next;
}

export type Them = NonNullable<Awaited<ReturnType<typeof whoSends>>>;

/** One of theirs, for whoever goes on with what stands there. When another hub than their own doesn't answer, that ends here. */
export async function asItIsNow(me: Mine, one: Found): Promise<Looked> {
  const stands = (await me.look([one])).get(one.address)!;
  if (stands.is === "silent") throw new Error(whatIsWrong(stands, one));
  return stands;
}

/* ---------- which one ---------- */

/** A map of theirs that stands in the hub, when neither their list nor this computer knows it. Their own key finds it all the same, because an address says itself whose it is. */
async function lost(me: Mine, letters: string): Promise<Found | null> {
  const address = letters.length < SHORT ? "" : await me.addressOf(letters.slice(0, SHORT));
  if (!isAddress(address) || !address.startsWith(letters)) return null;
  const its: Found = { address, name: "", day: "", isLost: true };
  return (await me.look([its])).get(address)!.is === "nothing" ? null : withItsName(me, its);
}

/**
 * The map of this project, when they have sent it before. What stands beside it can also be a colleague's address, who has the same project, or something
 * that somebody else has written there. Only a whole address says which map is meant: the short name of one is no secret.
 */
export async function ofThisProject(files: Files | null, me: Mine, all: readonly Kept[]): Promise<Found | null> {
  const address = (await files?.address()) ?? "";
  return isAddress(address) ? (all.find((m) => m.address === address) ?? lost(me, address)) : null;
}

/** Which of them somebody means, who says the first letters of an address, or pastes the whole link. */
export async function oneOf(me: Mine, all: readonly Kept[], said: string): Promise<Found> {
  const letters = /([^/#?]+)(?:[#?].*)?$/.exec(said)?.[1] ?? "";
  const found = letters.length < FEWEST ? [] : all.filter((m) => m.address.startsWith(letters));
  const its = found.length === 1 ? found[0] : found.length ? null : await lost(me, letters);
  if (its) return its;
  const why = found.length ? `More than one map begins with ${letters}. Say more letters of it.` : isAddress(letters) ? `You haven't sent a map to ${letters}, or you have taken it back.` : `"${said}" is no short name of a map that you have sent.`;
  throw new Error(`${why} All of them: npx system-map-wiki links`);
}

/* ---------- what was sent ---------- */

export const NOTHING_YET = "Nobody has sent a map from this computer yet. To do it, in a project with a map: npx system-map-wiki link";
export const NEVER_CAME = "Either it never arrived, or nobody has opened it for two years, or the hub has lost it.";
export const CAME_BACK = "The hub had lost your last version, and it stands there again now, with all its links.";
/** "number" is the one that the hub says, and an older hub says none. */
const SAYS = ({ number, signIn, silent }: Looked, one: Pick<Kept, "address" | "as">) => ({
  "as sent": "",
  "something else": number === null ? "What stands there isn't what you have sent last. Perhaps your last version didn't arrive, so send it again." : "What stands there is older than what you have sent last, so the hub has lost something. Send the map again, and look at its links then: one that you have ended can be good again.",
  nothing: `It isn't there now. ${NEVER_CAME} Send it again, or take it back, and it goes from this list.`,
  "taken away": "The hub has taken it away, because somebody has reported it. Take it back, and it goes from this list.",
  "no way in": "You don't get in there any more. Somebody has taken you off its list, or the map was taken back.",
  "asks for login": `It asks for the login of a company. Open it in your browser, and sign in at ${signIn} there. That counts for twelve hours: npx system-map-wiki links ${short(one)} --open`,
  silent: silent ? `It stands at ${hostOf(silent)}, and that hub doesn't answer now.${one.as === undefined ? "" : ` When it never does, take the map off your list: npx system-map-wiki people ${short(one)} --leave`}` : "",
});

/** What is wrong with a map as it stands there, or nothing. */
export const whatIsWrong = (stands: Looked, one: Pick<Kept, "address" | "as">): string => (stands.isBack ? CAME_BACK : SAYS(stands, one)[stands.is]);

/** Whoever may change a map can have sent one since. Their own list doesn't know that, because it says only what they have sent or brought themselves. */
export const cameSince = ({ is, number }: Looked, one: Pick<Kept, "number">): string => (is === "as sent" && number !== null && one.number !== undefined && number > one.number ? `Somebody has sent version ${number} since then.` : "");

const talkOf = (asked: Asked | null) => (asked?.questions || asked?.fresh ? `${some(asked.questions, "question")} ${asked.questions === 1 ? "is" : "are"} open there.${asked.fresh ? ` ${some(asked.fresh, "thing")} ${asked.fresh === 1 ? "is" : "are"} new since you have opened it last.` : ""}` : "");

/** Another spare key of theirs, when one waits at any of their maps: the first day on which it counts. */
function theNext(stands: ReadonlyMap<string, Looked>): { from: string; counts: boolean } | null {
  const days = [...stands.values()].flatMap(({ waits }) => waits ?? []);
  return days.length ? { from: dayOn(Math.min(...days)), counts: hasCome(Math.min(...days)) } : null;
}
/** They read it each time, also when they have asked for it themselves: only they can know that nobody else has. */
function aboutTheNext({ from, counts }: NonNullable<ReturnType<typeof theNext>>): string {
  const notYou = (where: string) => `If you haven't asked for it, somebody else has your key. Then lock them out ${where}, with the spare key that you have`;
  return counts
    ? `Another spare key of yours counts since ${dayInWords(from)}. Type it once, and the one from before opens nothing any more: npx system-map-wiki me\n${notYou("there")}.`
    : `Another spare key of yours counts from ${dayInWords(from)}. Until then only the one from before locks out a computer.\n${notYou("now")}: npx system-map-wiki me`;
}

/** In which folders of this computer the files of a map stand, as far as this computer knows: where its wiki was opened once. */
async function foldersHere({ home }: Around): Promise<(one: Pick<Kept, "address">) => string[]> {
  const all = await each(await portsIn(home).folders(), async (folder) => ({ folder, address: await openProject(folder).address() }));
  return ({ address }) => all.filter((its) => its.address === address).map(({ folder }) => folder);
}

/** "files" is the project that somebody stands in, when it has a map. The links themselves stand only behind the short names that somebody asks for: whoever has them can open the maps. */
export async function links(files: Files | null, around: Around): Promise<boolean> {
  const { say } = around;
  const me = await whoSends(around);
  const all = (await me?.all()) ?? [];
  if (!me || !all.length) {
    say(me ? "You have sent nothing, or you have taken all of it back." : NOTHING_YET);
    return true;
  }
  const [stands, itsOwn, its, foldersOf] = [await me.look(all), await files?.address(), await files?.version(), await foldersHere(around)];
  const next = theNext(stands);
  const isOlder = (m: Found) => m.address === itsOwn && typeof its === "string" && stands.get(m.address)!.is === "as sent" && isBefore(its, m, stands.get(m.address)!);
  const newer = (m: Found) => `${cameSince(stands.get(m.address)!, m)}${isOlder(m) ? ` This folder has an older one. To get the newest, type this in an empty folder: npx system-map-wiki fetch ${short(m)}` : ""}`.trim();
  const where = (m: Found) => {
    const others = foldersOf(m).filter((folder) => folder !== files?.folder);
    return others.length ? `Its files are ${m.address === itsOwn ? "also " : ""}in ${inARow(others)}` : "";
  };
  const linesOf = (these: readonly Found[]) => these.map((m) => [`  ${short(m)}  ${sentOn(m)}${m.address === itsOwn ? ", from this project" : ""}${m.as ? `. You are "${m.as}" there` : ""}`, where(m), newer(m), `${whatIsWrong(stands.get(m.address)!, m)}${andNews(around, m)}`.trim(), talkOf(stands.get(m.address)!.asked)].filter(Boolean).join(`\n  ${" ".repeat(SHORT)}  `));
  const first = short(all[0]!);
  const theName = all.length > 1 ? "the short name of each" : "its short name";
  const group = (these: readonly Found[], says: string) => (these.length ? [`${says} ${some(these.length, "map")}${these.length > 1 ? ", the last one first" : ""}:\n\n${linesOf(these).join("\n")}`] : []);
  const groups = [...group(all.filter((m) => !m.as), "You have sent"), ...group(all.filter((m) => m.as), "Others have let you in at")];
  say(`${groups.join("\n\n")}\n\nIn front stands ${theName}.\nTo see its links: npx system-map-wiki links ${first}\nFor one with which people can also ask: npx system-map-wiki links ${first} --to-ask\nTo take it back: npx system-map-wiki take-back ${first}${next ? `\n\n${aboutTheNext(next)}` : ""}`);
  return true;
}

/** The same list for another program. It has no links in it, so whoever reads it can open nothing. "address" is what a box says that has this map inside it, "number" the version that stands there, and "folders" where its files stand on this computer. "asked" is null where nobody can ask yet, and "next" is another spare key that waits. */
export async function linksForAProgram(around: Around): Promise<boolean> {
  const me = await whoSends(around);
  const all = (await me?.all()) ?? [];
  const stands = await me?.look(all);
  const its = (m: Kept) => stands!.get(m.address)!;
  const foldersOf = await foldersHere(around);
  const talk = (asked: Asked | null) => asked && { questions: asked.questions, new: asked.fresh };
  around.say(JSON.stringify({ maps: all.map((m) => ({ short: short(m), address: `${m.hub || me!.hub.address}/${m.address}`, name: m.name, day: m.day, number: its(m).number ?? m.number ?? null, folders: foldersOf(m), wrong: whatIsWrong(its(m), m), asked: talk(its(m).asked), as: m.as ?? null, can: rightsInWords(its(m).may ?? (m.as === undefined ? ALL : its(m).signIn ? MAY.read : 0)), news: newsOf(around, m) })), next: stands ? theNext(stands) : null }, null, 2));
  return true;
}

/** One of theirs, for whoever wants something of its links. "but" is what they have to know about it, "stands" is what stands there, and "canAsk" says whether people can ask there. Null, when there is nothing to open, and then they have read why. */
export async function oneThatOpens(around: Around, name: string): Promise<{ me: Them; one: Found; called: string; but: string; stands: Looked; canAsk: boolean } | null> {
  const me = await whoSends(around);
  if (!me) {
    around.complain(NOTHING_YET);
    return null;
  }
  const one = await oneOf(me, await me.all(), name);
  const stands = await asItIsNow(me, one);
  const called = one.name ? `"${one.name}"` : "";
  const wrong = whatIsWrong(stands, one);
  if (stands.is === "nothing" || stands.is === "taken away" || stands.is === "no way in") {
    around.complain(`${called || "The map"} can't be opened. ${wrong}`);
    return null;
  }
  return { me, one, called, but: [wrong, cameSince(stands, one)].filter(Boolean).map((says) => ` ${says}`).join(""), stands, canAsk: stands.asked !== null || stands.signIn !== undefined };
}

/** Without a name it is the map of this project. */
export async function takeBack(files: Files | null, around: Around, names: readonly string[], isYes: boolean): Promise<boolean> {
  const { say, complain } = around;
  const me = await whoSends(around);
  if (!me) {
    complain(NOTHING_YET);
    return false;
  }
  const all = await me.all();
  const itsOwn = names.length ? null : await ofThisProject(files, me, all);
  const found = names.length ? await each(names, (one) => oneOf(me, all, one)) : itsOwn ? [itsOwn] : [];
  const these = [...new Map(found.map((m) => [m.address, m])).values()];
  if (!these.length) {
    complain("The map of this project isn't among those that you have sent. All of them: npx system-map-wiki links");
    return false;
  }
  const isOne = these.length === 1;
  say(`All links to ${isOne ? "this map" : "these maps"} would open nothing any more, for nobody, and what people have asked there would be gone:\n\n${these.map((m) => `  ${short(m)}  ${sentOn(m)}`).join("\n")}\n\nThe next time you send ${isOne ? "it, it gets" : "one of them, it gets"} other links. To end only one link: npx system-map-wiki links ${short(these[0]!)}`);
  const lie = (await each(these, (one) => openBoxesAt({ me, one }))).flat();
  if (lie.length) say(`\n${lie.length === 1 ? "A link lies" : "Links lie"} in ${namesOf(lie.map(({ box }) => box))}. ${lie.length === 1 ? "It goes, too, when it was" : "They go, too, when they were"} made for that box.`);
  const here = itsOwn && nameOf(read((await files!.read()).map).map);
  const isAnother = itsOwn !== null && itsOwn.name !== here;
  if (isAnother) say(`\nThe map in this folder is called "${here}". So look whether you mean this one.`);
  const agreed = await isAgreed(around, isYes && !isAnother, `\nTake ${isOne ? "it" : "them"} back?`, { no: "Nothing has changed.", toDoIt: `npx system-map-wiki take-back ${these.map(short).join(" ")} --yes` });
  if (agreed !== "yes") return agreed === "no";

  const { gone, but } = await me.takeBack(these.map((m) => m.address));
  if (gone.includes((await files?.address()) ?? "")) await files!.keepAddress(null);
  const left = these.filter((m) => !gone.includes(m.address));
  const are = (some: readonly Kept[]) => `${inARow(some.map(short))} ${some.length === 1 ? "is" : "are"}`;
  if (gone.length) say(`\n${!left.length ? (isOne ? "It is" : "They are") : are(these.filter((m) => !left.includes(m)))} gone. What somebody has seen or copied by now, nobody can take back.`);
  if (!left.length) for (const says of await theyLeave(me, lie)) say(`\n${says}`);
  if (left.length) complain(`${are(left)} still there. ${but}`);
  else if (but) complain(`Only your list of what you have sent still names ${isOne ? "it" : "them"}. ${but}`);
  return but === null;
}

/** Brings the files of a map that somebody has sent into this folder, so they can go on with it here, also when it was sent from another computer. */
export async function fetchMap(around: Around, name: string, isYes: boolean): Promise<boolean> {
  const me = await whoSends(around);
  if (!me) {
    around.complain(`${NOTHING_YET}\nWhen you have sent it from another computer, copy your key from there first. Its place is the same on both: ${keyFileIn(around.home).place}\n${FROM_OTHERS}`);
    return false;
  }
  const its = await oneOf(me, await me.all(), name).catch((e: Error) => Promise.reject(new Error(`${e.message}\n${FROM_OTHERS}`)));
  const stands = await asItIsNow(me, its);
  const sent = await me.get(its.address);
  if (settingsOf(sent).isNewer) {
    around.complain(NEWER + short(its));
    return false;
  }
  const [isLast, itsDay, isTheirs] = [stands.is === "as sent" && !its.isLost, dayInWords(sent.day), its.as !== undefined || cameSince(stands, its) !== ""];
  if (!isLast) {
    const isGone = `The hub hasn't got this map any more. Here is the last version that this computer has seen there, of ${itsDay}.`;
    const isUnknown = `Your list doesn't say what you have sent last, so nobody can tell whether this is it. It is the version of ${itsDay}.`;
    around.say(stands.is === "nothing" ? isGone : its.isLost ? isUnknown : `What stands there isn't what you have sent last, on ${dayInWords(its.day)}. It is the version of ${itsDay}. ${sent.number ? "The hub has lost something." : "Perhaps your last one didn't arrive."}`);
    const agreed = await isAgreed(around, isYes, "\nBring it here all the same?", { no: "Nothing was written.", toDoIt: `npx system-map-wiki fetch ${short(its)} --yes` });
    if (agreed !== "yes") return agreed === "no";
  }
  bring(around, sent);
  await openProject(around.folder).keepAddress(its.address, sent.number ? `${sent.number}` : (its.version ?? null));
  around.say(`"${nameIt(sent)}" stands in this folder now, in system-map, ${!isLast ? "in the version of" : isTheirs ? "as it was sent on" : "as you have sent it on"} ${itsDay}.\nIts instructions and the address of its wiki are only where ${isTheirs ? "it was" : "you have"} sent ${isTheirs ? "" : "it "}from. So is everything else that ${isTheirs ? "wasn't sent" : "you didn't send"}, such as names and answers at the questions.\nTo look at it: npx system-map-wiki\nTo send a new version to the same links: npx system-map-wiki link`);
  return true;
}

/** The same for a map that somebody else has sent, or that stands in "file". From then on it is a map of one's own. Only when it came with a link to ask, the folder knows its address, so one can go on asking there. */
export async function fetchTheirs(around: Around, file?: string): Promise<boolean> {
  const got = await (file === undefined ? pasted(around) : inOneFileAt(around, file));
  if ("cannot" in got) {
    around.complain(got.cannot);
    return false;
  }
  if ("invites" in got) {
    around.complain("This is an invitation, so you have to say yes to it first: npx system-map-wiki open");
    return false;
  }
  const { sent, link } = got;
  if (got.cutIn) {
    around.complain(`${isCut(got.cutIn)} Nothing was written here. Ask whoever has made it for all of it. Until then you can look at what is there: npx system-map-wiki open`);
    return false;
  }
  if (settingsOf(sent).isNewer) {
    around.complain(NEWER.trim());
    return false;
  }
  bring(around, sent);
  if (link && got.canAsk) {
    await linkFileIn(around.home, link.address).keep(linkTo(link));
    await openProject(around.folder).keepAskAt(link.address);
  }
  const canAsk = got.canAsk ? "\nWith this link you can also ask. This gives what people have asked there so far: npx system-map-wiki questions --at-the-link" : "";
  around.say(`"${nameIt(sent)}" stands in this folder now, in system-map, ${link ? `as it was sent on ${dayInWords(sent.day)}. It is yours to change, and what they have sent stays as it is.\nSomebody else has written it.` : `as it stood on ${dayInWords(sent.day)}. It is yours to change.\nSomebody else can have written it.`} So look at it before an AI works with it: npx system-map-wiki${canAsk}`);
  return true;
}

const NEWER = "A newer version of System Map Wiki has sent this map, and this one would lose something of it. Take the newest: npx system-map-wiki@latest fetch ";
const FROM_OTHERS = "When somebody else has sent it, type only this, and it asks for the link: npx system-map-wiki fetch";

/** Only what this command would have sent itself comes here. Whatever somebody has put there with another program stays out. */
function bring({ folder }: Around, sent: Sent): void {
  const { map, questions } = forOthers(sent, { withAnswers: true });
  bringMap(folder, { "system-map": map, ".system-map-wiki": questions });
}

/** One after the other, so whatever goes wrong first is what somebody reads. */
async function each<From, To>(all: readonly From[], make: (one: From) => Promise<To>): Promise<To[]> {
  const made: To[] = [];
  for (const one of all) made.push(await make(one));
  return made;
}

/* ---------- opening what somebody else has sent ---------- */

/** A map that somebody has got, and the link that it came with. Null, when it came in a file. */
type Got = { sent: Sent; link: Link | null; canAsk: boolean; /** The last thing in a file whose end is missing. */ cutIn?: string };

const isCut = (cutIn: string) => `The end of this file is missing, and ${cutIn} is the last thing in it. So something of the map may be missing, too.`;

async function inOneFileAt({ folder, today }: Around, name: string): Promise<Got | No> {
  const text = await oneFile(path.resolve(folder, name)).read();
  if (text === null) return { cannot: `There is no file ${name} here.` };
  const its = fromOneFile(text);
  if ("cannot" in its) return its;
  const sent = asSent(filledIn(its, today()));
  return sent ? { sent, link: null, canAsk: false, ...(its.cutIn && { cutIn: its.cutIn }) } : { cannot: TOO_LARGE };
}

/** It asks for the link, because a command line is no place for one: other programs can read it there, and it stays in the list of what was typed. */
async function pasted({ paste }: Around): Promise<Got | { invites: Link } | No> {
  const link = readLink(await paste("Paste the link that somebody has sent you, and press Enter: "));
  if ("cannot" in link) return link;
  if (isInvitation(link.secret)) return { invites: link };
  const { window: _, ...its } = link; // that part is for one browser alone
  const opened = await openLink(its);
  return "cannot" in opened ? opened : { sent: opened.sent, link: its, canAsk: opened.canAsk };
}

/** "file": what they want to see stands in one file. Otherwise it asks for a link. An invitation opens nothing before a yes, so that one goes on elsewhere. */
export async function open(around: Around, file: string | undefined, invited: (link: Link) => Promise<boolean>): Promise<boolean> {
  const got = await (file === undefined ? pasted(around) : inOneFileAt(around, file));
  if ("cannot" in got) {
    around.complain(got.cannot);
    return false;
  }
  if ("invites" in got) return invited(got.invites);
  const { sent, link } = got;
  const its = `${nameIt(sent)}${sent.number ? `, version ${sent.number}` : ""}`;
  if (!link) {
    const { address } = await openHere(sent, around, { hub: null, withOwn: true, file: { cutIn: got.cutIn } });
    around.say(`${its}, as it stood on ${dayInWords(sent.day)}${got.cutIn ? `\n${isCut(got.cutIn)}` : ""}\n\n  ${address}\n\nOnly this computer can see it. What you ask there stays on that page, until you save the map there, or copy it for your AI. The file itself stays as it is. Ctrl+C closes it.`);
    return true;
  }
  const { address } = await openHere(await withTheTalk(sent, got.canAsk ? atTheLink(link) : null), around, { hub: link.hub, withOwn: true });
  await wasOpened(link);
  around.say(`${its}, as it was sent on ${dayInWords(sent.day)}\n\n  ${address}\n\nIt was opened on this computer, and not by the page at ${hostOf(link.hub)}. Only this computer can see it, and nobody can change it.${got.canAsk ? " What people have asked at this map stands there, too, as it is now." : ""} Ctrl+C closes it.`);
  return true;
}

/** A map with everything that people have said at it, when they can ask there. */
export async function withTheTalk(sent: Sent, asked: AtTheLink | null): Promise<Sent> {
  const said = await asked?.read();
  return said ? { ...sent, questions: Object.fromEntries(atALink(readSent(sent), said.pieces).questions.map((q) => [fileOf(q), textOf(q)])) } : sent;
}
