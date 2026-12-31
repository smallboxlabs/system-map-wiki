// Everything around a link: get one for this map, see what was sent, take one back, bring the files of a map here again, and open what somebody else
// has sent. Nothing of a map leaves this computer before somebody has seen what would go, and has said yes.

import path from "node:path";
import { atALink, dayInWords, fileOf, forOthers, fromOneFile, GOES_ALONG, inARow, nameIn, questionsSent, read, readQuestions, type Remark, type SystemMap, talkAt, textOf, whatItNames, whatStays } from "../core/index.ts";
import { bringMap, type Files, keyFileIn, linkFileIn, oneFile, openProject } from "../files/index.ts";
import { asSent, type Asked, atTheLink, isAddress, type Kept, type Link, linkTo, markOf, type Mine, newKey, type No, openLink, readKey, readLink, type Sent, SHORT, type Stands, textOfKey, wasOpened, whatIsMine } from "../links/index.ts";
import { leadOnce, openDoor } from "../server/index.ts";
import { type Around, isAgreed, some } from "./around.ts";

export const FEWEST = 4; // so few letters of a short name are enough, when they fit only one
const LONGEST_NAME = 100;

/** A map of theirs that they mean. When their list has lost it, its name and its day come from the map itself, and are empty when that can't be opened. */
type Found = Kept & { isLost?: true };

export const short = ({ address }: Kept) => address.slice(0, SHORT);
const hostOf = (hub: string) => new URL(hub).host;
const sentOn = ({ name, day, isLost }: Found) => (day ? `${name}, sent on ${dayInWords(day)}${isLost ? ", and your list has lost it" : ""}` : "a map that your list has lost");
export const nameOf = (map: SystemMap) => [...nameIn(map.name)].slice(0, LONGEST_NAME).join("");
/** What a map says about itself that has come from the hub. Nothing else of it is read here: a stranger can have made it so that this never ends. */
const settingsOf = ({ map }: Sent) => read({ "map.json": map["map.json"] ?? "" }).map;
const nameIt = (sent: Sent) => nameOf(settingsOf(sent));

function sender(place: string, text: string) {
  const its = readKey(text);
  if ("cannot" in its) throw new Error(`${place}: ${its.cannot}`);
  return { hub: its.hub, ...whatIsMine(its.key, its.hub) };
}

/** Whoever has sent something from this computer. Null, when nobody has. */
export async function whoSends({ home }: Around) {
  const file = keyFileIn(home);
  const text = await file.read();
  return text === null ? null : sender(file.place, text);
}

type Them = NonNullable<Awaited<ReturnType<typeof whoSends>>>;

/* ---------- which one ---------- */

/** A map of theirs that stands in the hub, and that their list has lost. Their own key finds it all the same, because an address says itself whose it is. */
async function lost(me: Mine, letters: string): Promise<Found | null> {
  const address = letters.length < SHORT ? "" : await me.addressOf(letters.slice(0, SHORT));
  if (!isAddress(address) || !address.startsWith(letters)) return null;
  const its: Found = { address, name: "", day: "", isLost: true };
  if ((await me.look([its])).get(address)!.is === "nothing") return null;
  const there = await me.get(address).catch(() => null);
  return there ? { ...its, name: nameIt(there.sent), day: there.sent.day } : its;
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

/* ---------- sending a map ---------- */

export type Wanted = {
  isYes: boolean;
  /** What the yes was for: a few letters that this command has said when it showed what would go. Without them it is for whatever goes. */
  yesTo: string | undefined;
  /** Only to look at it as others will see it, and to send nothing. */
  isLook: boolean;
  /** What goes along of what people have asked: only the questions, everything, or nothing. */
  talk: "questions" | "all" | "none";
  toTry: boolean;
  insteadOf: string | undefined;
  /** The address of a hub of their own. It is said once, with the first map. */
  hub: string | undefined;
};

export async function link(files: Files, around: Around, { isYes, yesTo, isLook, talk, toTry, insteadOf, hub }: Wanted): Promise<boolean> {
  const { say, complain, home, today } = around;
  const texts = await files.read();
  const { map, wrong, look } = read(texts.map);
  if (wrong.length) {
    complain(`${some(wrong.length, "thing")} on this map ${wrong.length === 1 ? "is" : "are"} wrong, so it isn't sent. What it is: npx system-map-wiki check`);
    return false;
  }
  const sent: Sent = { day: today(), ...forOthers({ map: texts.map, questions: talk === "none" ? {} : texts.questions }, { withAnswers: talk === "all", withInstructions: toTry }), ...(toTry && { toTry }) };
  const name = nameOf(map);
  if (isLook) {
    say(`This is the page as others will see it, and nothing was sent:\n\n  ${(await openHere(sent, around)).address}\n\nOnly this computer can open it. Ctrl+C closes it.`);
    return true;
  }

  // so far nothing goes anywhere. Looking at one's own list says nothing about this map
  const file = keyFileIn(home);
  const itsKey = await file.read();
  if (itsKey === null && insteadOf !== undefined) throw new Error(NOTHING_YET);
  const key = itsKey ?? textOfKey(newKey(), hub);
  const me = sender(file.place, key);
  if (hub !== undefined && me.hub.address !== hub.replace(/\/$/, "")) throw new Error(`Your key is for ${me.hub.address}, so your maps go there. Another hub needs a key of its own. Yours stands in ${file.place}`);
  const all = itsKey === null ? [] : await me.all();
  const before = itsKey === null ? null : insteadOf === undefined ? await ofThisProject(files, me, all) : await oneOf(me, all, insteadOf);
  const stands = before && (await me.look([before])).get(before.address)!.is;
  const its = before && before.address === (await files.address()) ? await files.version() : null; // the version that this folder has
  if (before && stands === "taken away") {
    complain(`The hub has taken away what stood at the link to this map, because somebody has reported it, and nothing can stand there any more. Take it back first, and the next one gets a link of its own: npx system-map-wiki take-back ${short(before)}`);
    return false;
  }

  const again = ["npx system-map-wiki link", talk === "none" && "--without-questions", talk === "all" && "--with-answers", toTry && "--to-try", hub && `--hub ${hub}`].filter(Boolean).join(" ");
  say(whatWouldGo(map, sent, { withAnswers: talk === "all", goAlong: goAlongIn(look), hub: me.hub.address }));
  if (before) say(`\n${stands === "nothing" ? `What you have sent before isn't there now: ${sentOn(before)}. ${NEVER_CAME} This goes to the same link, and opens again for everybody who has that link.` : `This takes the place of what you have sent before: ${sentOn(before)}. Everybody who has that link sees this version from then on.`}`);
  // whoever copies a project to begin another map has its address there too, and a folder can come from somebody else. A yes behind the command says nothing about that
  const isAnother = before !== null && insteadOf === undefined && before.name !== name;
  if (isAnother) say(`${before.name ? `That one is called "${before.name}", and this one "${name}".` : "Nobody can tell what that one is called, because it can't be opened."} When it is another map, it needs a link of its own: delete ${files.addressStands}, and send it then.`);
  const isOlder = before !== null && insteadOf === undefined && Boolean(before.version && its && before.version !== its);
  if (isOlder) say(`\nSomebody has sent it again since this folder has it, from another folder or from another computer with your key. What is new in that version would be gone. To bring that one here first, type this in an empty folder: npx system-map-wiki fetch ${short(before)}`);
  for (const same of before ? [] : all.filter((m) => m.name === name))
    say(`\nYou have sent a map with this name before: ${short(same)}, on ${dayInWords(same.day)}. This one gets a link of its own. To put it in the place of that one: ${again} --instead-of ${short(same)}`);
  const mark = await markOf(JSON.stringify([me.hub.address, before?.address, before?.version, sent.map, sent.questions, toTry]));
  const isLate = isYes && yesTo !== undefined && yesTo !== mark;
  if (isLate) say("\nThis isn't what the yes was for: something is different since then. So nothing was sent.");
  const toDoIt = `${again}${before && (isAnother || isOlder || insteadOf !== undefined) ? ` --instead-of ${short(before)}` : ""} --yes ${mark}`;
  const isSaid = isYes && !isAnother && !isOlder && !isLate;
  const page = !isSaid && around.ask ? await openHere(sent, around) : null; // it stands open as long as somebody is asked
  if (!isSaid) say(`\nTo see the page as they will: ${page ? `it stands here until you have answered:\n\n  ${page.address}` : `${again} --look`}`);
  const agreed = await isAgreed(around, isSaid, "\nSend it?", { no: "Nothing was sent.", toDoIt }).finally(() => page?.close());
  if (agreed !== "yes") return agreed === "no";

  const from = itsKey === null ? sender(file.place, await file.make(key)) : me;
  const address = before?.address ?? (await from.newAddress());
  await files.keepAddress(address, its); // first, so a line that breaks leads to the same address the next time
  const { link, version } = await from.send(address, name, sent, { isNew: !before });
  await files.keepAddress(address, version);
  say(`\n${before ? "The new version stands at the same link:" : "Whoever has this link can open the map:"}\n\n  ${link}\n\nGive them all of it. Without what stands behind the #, nobody can open the map.`);
  if (!before) say(`When the map changes, the same command sends the new version to the same link. To take it away: npx system-map-wiki take-back\nIt goes by itself when nobody has opened it for two years.`);
  if (!before) say(`\nWith this link people can only read. For one with which they can also ask you something there: npx system-map-wiki links ${address.slice(0, SHORT)} --to-ask`);
  if (itsKey === null) say(`\nThis was the first map from this computer, so you have a key of your own now: ${file.place}\nOnly with it can you change what you have sent, or take it back. Keep a copy of that file in a safe place, and show it to nobody.`);
  return true;
}

type How = { withAnswers: boolean; goAlong: string[] };

function whatWouldGo(map: SystemMap, sent: Sent, { hub, ...how }: How & { hub: string }): string {
  return [
    "This is what would go. Whoever has the link can read all of it:",
    "",
    ...whatIsIn(map, sent, how),
    "",
    `It would stand at ${hostOf(hub)}. It is locked on this computer before it goes, and the key stands only in the link. So nobody there can read it.`,
  ].join("\n");
}

/** Where people have written how they know something in the middle of their words, so that it goes along. */
export const goAlongIn = (look: readonly Remark[]): string[] => look.filter(({ says }) => says === GOES_ALONG).map(({ file, line }) => `${file}:${line}`);

/** What stands in a map that leaves the house, who is named in it, and what stays here. */
export function whatIsIn(map: SystemMap, sent: Pick<Sent, "map" | "questions" | "toTry">, { withAnswers, goAlong }: How): string[] {
  const { questions } = readQuestions(sent.questions);
  const { people, addresses, code } = whatItNames(map, questions, [sent.map, sent.questions]);
  const has = [some(map.parts.length, "part"), some(map.arrows.length, "arrow"), some(map.events.length, "event"), ...(map.words.length ? [some(map.words.length, "explained word")] : []), some(questions.length, "question")];
  const talk = talkAt(questions);
  const stays = [...whatStays(map, { withInstructions: sent.toTry }), ...(withAnswers ? [] : talk)];
  return [
    `  ${map.name}`,
    `  ${inARow(has)}${questions.length && withAnswers ? `, with ${inARow(talk)}` : ""}`,
    "",
    ...(sent.toTry ? ["Whoever opens it can try to ask and answer there. That stays on their own page: nobody else sees it, and you don't get it.", ...(map.instructions ? ["The instructions for whoever keeps the map go along, too."] : []), ""] : []),
    `Who is named: ${inARow(people)}`,
    ...(addresses.length ? [`Addresses in it: ${inARow(addresses)}`] : []),
    ...(code.length ? [`Places in the code: ${inARow(code)}`] : []),
    ...(goAlong.length ? [`How you know something goes along here, because it stands among the words: ${inARow(goAlong)}. In a point of its own it stays with you: "- Known from: ...".`] : []),
    "The words themselves can give away more, and only a person can tell. So read them once with the eyes of whoever gets it.",
    ...(stays.length ? [`What stays here: ${inARow(stays)}`] : []),
    ...(questions.length ? [`${withAnswers ? "" : `To send ${inARow(talk)}, too: --with-answers. `}To leave the questions out: --without-questions`] : []),
  ];
}

/* ---------- what was sent ---------- */

export const NOTHING_YET = "Nobody has sent a map from this computer yet. To do it, in a project with a map: npx system-map-wiki link";
const NEVER_CAME = "Either it never arrived, or nobody has opened it for two years.";
const SAYS: Record<Stands, string> = {
  "as sent": "",
  "something else": "What stands there isn't what you have sent last. Perhaps your last version didn't arrive, so send it again.",
  nothing: `It isn't there now. ${NEVER_CAME} Send it again, or take it back, and it goes from this list.`,
  "taken away": "The hub has taken it away, because somebody has reported it. Take it back, and it goes from this list.",
};

const talkOf = (asked: Asked | null) => (asked?.questions || asked?.fresh ? `${some(asked.questions, "question")} ${asked.questions === 1 ? "is" : "are"} open there.${asked.fresh ? ` ${some(asked.fresh, "thing")} ${asked.fresh === 1 ? "is" : "are"} new since you have opened it last.` : ""}` : "");

/** "files" is the project that somebody stands in, when it has a map. The links themselves stand only behind the short names that somebody asks for: whoever has them can open the maps. */
export async function links(files: Files | null, around: Around, names: readonly string[]): Promise<boolean> {
  const { say, complain } = around;
  const me = await whoSends(around);
  if (!me) {
    (names.length ? complain : say)(NOTHING_YET);
    return !names.length;
  }
  const all = await me.all();
  if (names.length) {
    const these = await each(names, (one) => oneOf(me, all, one));
    const stands = await me.look(these);
    const lines = await each(these, async (m) => [sentOn(m), await me.linkTo(m.address), SAYS[stands.get(m.address)!.is]].filter(Boolean).map((line) => `  ${line}`).join("\n"));
    say(`Whoever has a link can open its map:\n\n${lines.join("\n\n")}`);
    return true;
  }
  if (!all.length) {
    say("You have sent nothing, or you have taken all of it back.");
    return true;
  }
  const [stands, itsOwn] = [await me.look(all), await files?.address()];
  const lines = all.map((m) => [`  ${short(m)}  ${sentOn(m)}${m.address === itsOwn ? ", from this project" : ""}`, SAYS[stands.get(m.address)!.is], talkOf(stands.get(m.address)!.asked)].filter(Boolean).join(`\n  ${" ".repeat(SHORT)}  `));
  const first = short(all[0]!);
  const [inOrder, theName] = all.length > 1 ? [", the last one first", "the short name of each"] : ["", "its short name"];
  say(`You have sent ${some(all.length, "map")}${inOrder}:\n\n${lines.join("\n")}\n\nIn front stands ${theName}.\nTo see its link: npx system-map-wiki links ${first}\nFor one with which people can also ask: npx system-map-wiki links ${first} --to-ask\nTo take it back: npx system-map-wiki take-back ${first}`);
  return true;
}

/** The same list for another program. It has no links in it, so whoever reads it can open nothing. "asked" is null where nobody can ask yet. */
export async function linksForAProgram(around: Around): Promise<boolean> {
  const me = await whoSends(around);
  const all = (await me?.all()) ?? [];
  const stands = await me?.look(all);
  const its = (m: Kept) => stands!.get(m.address)!;
  const talk = (asked: Asked | null) => asked && { questions: asked.questions, new: asked.fresh };
  around.say(JSON.stringify({ maps: all.map((m) => ({ short: short(m), name: m.name, day: m.day, wrong: SAYS[its(m).is], asked: talk(its(m).asked) })) }, null, 2));
  return true;
}

/** One of theirs, for a program that takes its link from here. Null, when that would open nothing, and then they have read why. */
async function oneThatOpens(around: Around, name: string): Promise<{ me: Them; one: Found; called: string; but: string } | null> {
  const me = await whoSends(around);
  if (!me) {
    around.complain(NOTHING_YET);
    return null;
  }
  const one = await oneOf(me, await me.all(), name);
  const stands = (await me.look([one])).get(one.address)!.is;
  const called = one.name ? `"${one.name}"` : "";
  if (stands === "nothing" || stands === "taken away") {
    around.complain(`${called || "The map"} can't be opened. ${SAYS[stands]}`);
    return null;
  }
  return { me, one, called, but: SAYS[stands] && ` ${SAYS[stands]}` };
}

/** Null, when there can be none, and then they have read why. */
async function linkToAsk(around: Around, me: Them, one: Found): Promise<string | null> {
  const link = await me.linkToAsk(one.address);
  if (!link) around.complain(one.isLost ? "Your list has lost this map, so nobody can say which link to ask it has. Send the map again, and it stands there again." : `The hub at ${hostOf(me.hub.address)} can't keep questions yet, so there is no link to ask.`);
  return link;
}

/** The link with which people can also ask at one of theirs. */
export async function showLinkToAsk(around: Around, name: string): Promise<boolean> {
  const its = await oneThatOpens(around, name);
  const link = its && (await linkToAsk(around, its.me, its.one));
  if (link) around.say(`Whoever has this link can read the map, ask and answer there, and read what all others have said with it:\n\n  ${sentOn(its.one)}\n  ${link}\n\nWhat has been asked: npx system-map-wiki questions --of ${short(its.one)}\nWhen somebody asks nonsense with it, throw it away: npx system-map-wiki take-back ${short(its.one)} --to-ask`);
  return link !== null;
}

/** Opens one of theirs in their browser, so that they can also ask, answer and delete there. Nothing here says the link, because whoever reads along could open the map with it. */
export async function openOne(around: Around, name: string): Promise<boolean> {
  const { say, complain, browse } = around;
  const its = await oneThatOpens(around, name);
  if (!its) return false;
  const { address, came, close } = await leadOnce((await its.me.linkToOpen(its.one.address)).link);
  await (browse?.(address) ?? Promise.reject(new Error("no browser"))).catch(close);
  if (!(await came)) {
    complain(`No browser came for it. This shows its link, so you can open it yourself: npx system-map-wiki links ${short(its.one)}`);
    return false;
  }
  say(`${its.called || "The map"} is open in your browser.${its.but}`);
  return true;
}

/** Puts the link of one of theirs into their clipboard, to read or to ask, and doesn't say it either. */
export async function copyOne(around: Around, name: string, toAsk: boolean): Promise<boolean> {
  const { say, complain, copy } = around;
  const its = await oneThatOpens(around, name);
  const link = its && (toAsk ? await linkToAsk(around, its.me, its.one) : await its.me.linkTo(its.one.address));
  if (!its || !link) return false;
  const isCopied = await (copy?.(link) ?? Promise.reject(new Error("no clipboard"))).then(() => true, () => false);
  if (isCopied) say(`The link to ${its.called || "the map"} is copied. Whoever has it can read the map${toAsk ? ", and ask and answer there" : ""}.${its.but}`);
  else complain(`No program here could copy it. On Linux that is wl-clipboard or xclip. This shows its link, so you can copy it yourself: npx system-map-wiki links ${short(its.one)}${toAsk ? " --to-ask" : ""}`);
  return isCopied;
}

/** Without a name it is the map of this project. "toAsk": only the link to ask goes, with what was asked there. */
export async function takeBack(files: Files | null, around: Around, names: readonly string[], { isYes, toAsk }: { isYes: boolean; toAsk: boolean }): Promise<boolean> {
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
  if (toAsk) return throwAway(me, these, around, isYes);
  const isOne = these.length === 1;
  say(`${isOne ? "The link to this map" : "The links to these maps"} would open nothing any more, for nobody:\n\n${these.map((m) => `  ${short(m)}  ${sentOn(m)}`).join("\n")}`);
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
  if (left.length) complain(`${are(left)} still there. ${but}`);
  else if (but) complain(`Only your list of what you have sent still names ${isOne ? "it" : "them"}. ${but}`);
  return but === null;
}

/** Nobody can ask any more with the links to ask at these maps. The maps stay, and so do the links to read. */
async function throwAway(me: Mine, these: readonly Found[], around: Around, isYes: boolean): Promise<boolean> {
  const { say, complain } = around;
  const stands = await me.look(these);
  const its = these.filter((m) => stands.get(m.address)!.asked);
  if (!its.length) {
    complain("Nobody can ask there, so there is no link to ask that you could throw away.");
    return false;
  }
  const asked = (m: Found) => some(stands.get(m.address)!.asked!.questions, "question");
  say(`Nobody could ask any more with the link to ask, and everything would be gone that was asked with it:\n\n${its.map((m) => `  ${short(m)}  ${sentOn(m)}: ${asked(m)}`).join("\n")}\n\nThe map stays, and so does the link to read. The next link to ask is another one.`);
  const agreed = await isAgreed(around, isYes, "\nThrow it away?", { no: "Nothing has changed.", toDoIt: `npx system-map-wiki take-back ${its.map(short).join(" ")} --to-ask --yes` });
  if (agreed !== "yes") return agreed === "no";
  for (const { address } of its) await me.throwAway(address);
  say(`\nIt is thrown away. For the next one: npx system-map-wiki links ${short(its[0]!)} --to-ask`);
  return true;
}

/** Brings the files of a map that somebody has sent into this folder, so they can go on with it here, also when it was sent from another computer. */
export async function fetchMap(around: Around, name: string, isYes: boolean): Promise<boolean> {
  const me = await whoSends(around);
  if (!me) {
    around.complain(`${NOTHING_YET}\nWhen you have sent it from another computer, copy your key from there first. Its place is the same on both: ${keyFileIn(around.home).place}\n${FROM_OTHERS}`);
    return false;
  }
  const its = await oneOf(me, await me.all(), name).catch((e: Error) => Promise.reject(new Error(`${e.message}\n${FROM_OTHERS}`)));
  const { sent, version } = await me.get(its.address);
  if (settingsOf(sent).isNewer) {
    around.complain(NEWER + short(its));
    return false;
  }
  const [isLast, itsDay] = [its.version === version, dayInWords(sent.day)];
  if (!isLast) {
    around.say(its.version ? `What stands there isn't what you have sent last, on ${dayInWords(its.day)}. It is the version of ${itsDay}. Perhaps your last one didn't arrive.` : `Your list doesn't say what you have sent last, so nobody can tell whether this is it. It is the version of ${itsDay}.`);
    const agreed = await isAgreed(around, isYes, "\nBring it here all the same?", { no: "Nothing was written.", toDoIt: `npx system-map-wiki fetch ${short(its)} --yes` });
    if (agreed !== "yes") return agreed === "no";
  }
  bring(around, sent);
  await openProject(around.folder).keepAddress(its.address, version);
  around.say(`"${nameIt(sent)}" stands in this folder now, in system-map, ${isLast ? "as you have sent it on" : "in the version of"} ${itsDay}.\nIts instructions and the address of its wiki are only where you have sent it from. So is everything else that you didn't send, such as names and answers at the questions.\nTo look at it: npx system-map-wiki\nTo send a new version to the same link: npx system-map-wiki link`);
  return true;
}

/** The same for a map that somebody else has sent, or that stands in "file". From then on it is a map of one's own. Only when it came with a link to ask, the folder knows its address, so one can go on asking there. */
export async function fetchTheirs(around: Around, file?: string): Promise<boolean> {
  const sent = await (file === undefined ? pasted(around) : inOneFileAt(around, file));
  if ("cannot" in sent) {
    around.complain(sent.cannot);
    return false;
  }
  if (settingsOf(sent).isNewer) {
    around.complain(NEWER.trim());
    return false;
  }
  bring(around, sent);
  const { link } = sent;
  if (link?.asks) {
    await linkFileIn(around.home, link.address).keep(linkTo(link));
    await openProject(around.folder).keepAskAt(link.address);
  }
  const canAsk = link?.asks ? "\nWith this link you can also ask. This gives what people have asked there so far: npx system-map-wiki questions --at-the-link" : "";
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
type Got = Sent & { link: Link | null };

async function inOneFileAt({ folder }: Around, name: string): Promise<Got | No> {
  const text = await oneFile(path.resolve(folder, name)).read();
  if (text === null) return { cannot: `There is no file ${name} here.` };
  const its = fromOneFile(text);
  if ("cannot" in its) return its;
  const sent = asSent(its);
  return sent ? { ...sent, link: null } : { cannot: `This map is larger than anybody could look at. It can have 500 pages, and each of them 40,000 letters.` };
}

/** It asks for the link, because a command line is no place for a key: other programs can read it there, and it stays in the list of what was typed. */
async function pasted({ paste }: Around): Promise<Got | No> {
  const link = readLink(await paste("Paste the link that somebody has sent you, and press Enter: "));
  if ("cannot" in link) return link;
  const sent = await openLink(link);
  return "cannot" in sent ? sent : { ...sent, link };
}

/** "file": what they want to see stands in one file. Otherwise it asks for a link. */
export async function open(around: Around, file?: string): Promise<boolean> {
  const sent = await (file === undefined ? pasted(around) : inOneFileAt(around, file));
  if ("cannot" in sent) {
    around.complain(sent.cannot);
    return false;
  }
  if (!sent.link) {
    const { address } = await openHere(sent, around);
    around.say(`${nameIt(sent)}, as it stood on ${dayInWords(sent.day)}\n\n  ${address}\n\nOnly this computer can see it, and nobody can change it. Ctrl+C closes it.`);
    return true;
  }
  const said = sent.link.asks ? await atTheLink(sent.link).read() : null;
  const { address } = await openHere(said ? { ...sent, questions: withWhatWasSaid(sent, said.pieces) } : sent, around);
  await wasOpened(sent.link);
  const asked = said ? " What people have asked with this link stands there, too, as it is now." : sent.link.asks ? " With this link nobody can ask any more." : "";
  around.say(`${nameIt(sent)}, as it was sent on ${dayInWords(sent.day)}\n\n  ${address}\n\nIt was opened on this computer, and not by the page at ${hostOf(sent.link.hub)}. Only this computer can see it, and nobody can change it.${asked} Ctrl+C closes it.`);
  return true;
}

const withWhatWasSaid = ({ questions }: Sent, pieces: Parameters<typeof atALink>[1]) => Object.fromEntries(atALink(questionsSent(questions).questions, pieces).questions.map((q) => [fileOf(q), textOf(q)]));

/** The page of a map as somebody gets it who has the link, on this computer. */
async function openHere(sent: Sent, { today }: Around) {
  const { day, toTry } = sent;
  const { addresses, close } = await openDoor({ files: onlyToLookAt(sent), today, sent: { day, ...(toTry && { toTry }) } });
  return { address: addresses[0]!, close };
}

/** A map that stands in no folder. */
const onlyToLookAt = ({ map, questions }: Sent): Files => ({
  folder: "", addressStands: "", look: () => "", read: async () => ({ map, questions }),
  keep: () => Promise.reject(new Error("This map was sent to look at, and nothing here can be changed.")),
  address: async () => null, version: async () => null, keepAddress: async () => {}, askAt: async () => null, keepAskAt: async () => {},
});
