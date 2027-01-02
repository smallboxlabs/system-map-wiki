// Sending a map: what of it would go, what is in the way of that, and the sending itself. Nothing leaves this computer before somebody has seen what would go, and has said
// yes. They see it in a terminal, with the command "link", or in a window, with the button Share. Both go through the same here, so what holds one of them back holds the
// other one back, too.

import { dayInWords, forOthers, GOES_ALONG, inARow, read, readQuestions, type Remark, type SystemMap, talkAt, type Texts, whatItNames, whatStays } from "../core/index.ts";
import { type Files, keyFileIn } from "../files/index.ts";
import { ALL, type Found, goAlong as thoseThatGo, type Inside, type Kept, type Looked, markOf, MAY, MAY_NOT_CHANGE, type No, NO_WAY_IN, type Sent, SHORT, textOfNewKey, type Went } from "../links/index.ts";
import { type Around, isAgreed, short, some } from "./around.ts";
import { type Box, boxesOf, leadsOf, namesOf, type Open, openBoxes, theyLeave } from "./boxes.ts";
import { openHere } from "./here.ts";
import { asItIsNow, CAME_BACK, hostOf, keyHere, nameIt, nameOf, NEVER_CAME, NOTHING_YET, ofThisProject, oneOf, sender, sentOn, type Them, whatIsWrong, whoSends } from "./links.ts";
import { firstKeyHere, WRITE_IT_DOWN } from "./me.ts";

/** What goes along of what people have asked: only the questions, everything, or nothing. */
export type Talk = "questions" | "all" | "none";

/* ---------- the map of this folder ---------- */

/** "goAlong" is where people have written how they know something, in the middle of their words. */
export type Here = { map: SystemMap; name: string; boxes: Box[]; goAlong: string[]; talk: Talk; sent: Sent };

/** The map in these files as it would go, or why it can't. "toTry": everybody who opens it can ask and answer there, each on their own page. */
export function asItWouldGo(files: { map: Texts; questions: Texts }, { day, talk, toTry }: { day: string; talk: Talk; toTry: boolean }): Here | No {
  const { map, wrong, look } = read(files.map);
  if (wrong.length) return { cannot: `${some(wrong.length, "thing")} on this map ${wrong.length === 1 ? "is" : "are"} wrong, so it isn't sent. What ${wrong.length === 1 ? "it is" : "they are"}: npx system-map-wiki check` };
  const sent: Sent = { day, ...forOthers({ map: files.map, questions: talk === "none" ? {} : files.questions }, { withAnswers: talk === "all", withInstructions: toTry }), ...(toTry && { toTry }) };
  return { map, name: nameOf(map), boxes: boxesOf(map), goAlong: goAlongIn(look), talk, sent };
}

/** What somebody types to send the map like that. "hub" is one of their own. */
export const typeToSend = ({ talk, toTry, hub }: { talk: Talk; toTry: boolean; hub?: string | undefined }): string =>
  ["npx system-map-wiki link", talk === "none" && "--without-questions", talk === "all" && "--with-answers", toTry && "--to-try", hub && `--hub ${hub}`].filter(Boolean).join(" ");

/* ---------- what stands there ---------- */

/**
 * What they have sent from this folder "before", with the name that the map has there now, how it "stands" there, and the "last" version, when it can be opened. "isFirst": no key of theirs lies on this computer.
 * Then "key" is a new one that nobody has kept yet, and nothing was ever sent with it.
 */
export type There = { me: Them; key: string; isFirst: boolean; all: Found[]; before: Found | null; stands: Looked | null; last: Sent | null };

/** "insteadOf" is another map of theirs that they want to replace, and "hub" one of their own. That one is said once, with the first map. */
export async function whatStandsThere(files: Files, around: Around, { insteadOf, hub }: { insteadOf?: string | undefined; hub?: string | undefined } = {}): Promise<There> {
  const { place } = keyFileIn(around.home);
  const its = await keyHere(around);
  if (its === null && insteadOf !== undefined) throw new Error(NOTHING_YET);
  const key = its ?? (await textOfNewKey(hub));
  const me = sender(around, place, key);
  if (hub !== undefined && me.hub.address !== hub.replace(/\/$/, "")) throw new Error(`Your key is for ${me.hub.address}, so your maps go there. Another hub needs a key of its own. Yours stands in ${place}`);
  const all = its === null ? [] : await me.all();
  const one = its === null ? null : insteadOf === undefined ? await ofThisProject(files, me, all) : await oneOf(me, all, insteadOf);
  const stands = one && (await asItIsNow(me, one));
  const isShut = stands?.is === "taken away" || stands?.signIn !== undefined;
  const last = one && !isShut ? await me.asItStands(one.address) : null; // when the hub doesn't answer, this ends here, so nobody loses a link that lies in a box without a word
  const before = one && last ? { ...one, name: nameIt(last) } : one; // somebody else can have given it another name since then
  if (before && last?.number && before.address === (await files.address()) && (await files.onItsWay()) === (await lettersOf(last))) await files.keepAddress(before.address, `${last.number}`);
  return { me, key, isFirst: its === null, all, before, stands, last };
}

/** A few letters that stand for what somebody sends, and not for the links in its boxes. */
const lettersOf = ({ map, questions, toTry }: Sent): Promise<string> => markOf(JSON.stringify([map, questions, toTry ?? false]));
/**
 * Sends a version to the address of this folder, and notes which one the folder has then. "its" is the one that it has until now. What goes stands there first. So when the line
 * breaks after the hub has got it, and before anybody here hears that, this folder knows its own version the next time.
 */
export async function sendFromHere(files: Files, address: string, its: string | null, sent: Sent, send: () => Promise<Went>): Promise<Went> {
  await files.keepAddress(address, its, await lettersOf(sent));
  const went = await send();
  await files.keepAddress(address, went.number === null ? went.version : `${went.number}`);
  return went;
}

/** The links in the boxes of the last version that go along with the next one, and those that don't, because their box leads nowhere or somewhere else now. */
export function whatLies(last: Sent | null, { boxes, sent }: Here, hub: string): { goes: Sent; leaves: Open[] } {
  const inside: Inside = thoseThatGo(last?.inside, leadsOf(boxes), hub);
  return { goes: { ...sent, ...(Object.keys(inside).length && { inside }) }, leaves: last ? openBoxes(last, hub).filter(({ box }) => !inside[box.page]) : [] };
}

/* ---------- before the yes ---------- */

/** All that somebody has to know before they say yes, and the sending itself. So far nothing has gone, and nothing is different on this computer. */
export type Ready = Here & {
  /** What goes, with the links in its boxes, and the ones that "leave". */
  goes: Sent;
  leaves: Open[];
  /** What stands there is called something else, so it can be another map. */
  isAnother: boolean;
  /** Somebody has sent it again since this folder has it, to a hub that can't say which version that is, or that has lost it. */
  isOlder: boolean;
  /** Others of theirs with the "same" name, when this one was never sent. */
  same: Found[];
  /** A few letters that stand for what goes and for what it replaces. A yes is only for that. */
  mark: string;
  send: () => Promise<{ from: Them; address: string; went: Went }>;
};

/** "after" is the version there of which this folder has everything by now, and "again" the command that does this. */
export async function getReady(files: Files, around: Around, here: Here, there: There, { insteadOf, after, again }: { insteadOf?: string | undefined; after?: number | undefined; again: string }): Promise<Ready | No> {
  const { me, key, isFirst, all, before, stands, last } = there;
  const { name, sent } = here;
  const its = before && before.address === (await files.address()) ? (after === undefined ? await files.version() : `${after}`) : null; // the version that this folder has
  if (before && stands?.is === "taken away")
    return { cannot: `The hub has taken away what stood at the link to this map, because somebody has reported it, and nothing can stand there any more. Take it back first, and the next one gets a link of its own: npx system-map-wiki take-back ${short(before)}` };
  if (before && stands?.signIn) return { cannot: `Nothing was sent. ${whatIsWrong(stands, before)}\nAfter that, try it once more.` };
  if (before && stands?.is === "no way in") return { cannot: `${NO_WAY_IN} Nothing was sent, and what you have changed stays in your folder.` };
  if (before && stands && !((stands.may ?? ALL) & MAY.change)) return { cannot: MAY_NOT_CHANGE };
  const number = stands?.number ?? 0;
  if (after !== undefined && after > number) return { cannot: number ? `Version ${number} stands there, and no version ${after}.` : `Nothing stands there that has a number, so leave out --after ${after}.` };
  const isOlder = before !== null && stands !== null && insteadOf === undefined && its !== null && isBefore(its, before, stands);
  if (isOlder && number > (Number(its) || 0))
    return { cannot: `Version ${number} stands there by now, and this folder ${after === undefined ? "has" : "knows only"} version ${its}. So nothing was sent, because what is new in version ${number} would be gone. To bring that one here, type this in an empty folder: npx system-map-wiki fetch ${short(before)}\nAs soon as everything of it stands in this map, too: ${again} --after ${number}` };

  const { goes, leaves } = whatLies(last, here, before?.hub || me.hub.address);
  const mark = await markOf(JSON.stringify([me.hub.address, before?.address, stands?.number ?? before?.version, sent.map, sent.questions, sent.toTry ?? false]));
  const send = async () => {
    const file = keyFileIn(around.home);
    const from = isFirst ? sender(around, file.place, await file.make(key)) : me;
    const address = before?.address ?? (await from.newAddress());
    const went = await sendFromHere(files, address, its, goes, () => from.send(address, name, goes, { instead: stands?.number ?? null, isOlder: stands?.is === "something else" }));
    return { from, address, went };
  };
  return { ...here, goes, leaves, isAnother: before !== null && insteadOf === undefined && before.name !== name, isOlder, same: before ? [] : all.filter((m) => m.name === name), mark, send };
}

/** Has this folder an older version than the one that was sent last? "its" is what the folder knows: a number, or for a map from before there were numbers a longer name. */
export const isBefore = (its: string, { number, version }: Kept, stands: Looked): boolean =>
  /^\d{1,9}$/.test(its) ? Number(its) < Math.max(number ?? 0, stands.number ?? 0) : version === undefined ? number !== undefined : version !== its;

/* ---------- the command ---------- */

export type Wanted = {
  isYes: boolean;
  /** What the yes was for: a few letters that this command has said when it showed what would go. Without them it is for whatever goes. */
  yesTo: string | undefined;
  /** Only to look at it as others will see it, and to send nothing. */
  isLook: boolean;
  talk: Talk;
  toTry: boolean;
  insteadOf: string | undefined;
  /** The address of a hub of their own. It is said once, with the first map. */
  hub: string | undefined;
  /** The version that stands there, when everything of it is in this folder by now. Somebody else can have sent that one. */
  after: number | undefined;
};

export async function link(files: Files, around: Around, { isYes, yesTo, isLook, talk, toTry, insteadOf, hub, after }: Wanted): Promise<boolean> {
  const { say, complain, home } = around;
  const here = asItWouldGo(await files.read(), { day: around.today(), talk, toTry });
  if ("cannot" in here) {
    complain(here.cannot);
    return false;
  }
  if (isLook) {
    const mine = here.boxes.length ? await whoSends(around) : null; // only such a box shows something that stands nowhere here
    const before = mine && (await ofThisProject(files, mine, await mine.all()));
    const its = mine && { last: before && (await mine.asItStands(before.address)), hub: before?.hub || mine.hub.address };
    const goes = its ? whatLies(its.last, here, its.hub).goes : here.sent;
    say(`This is the page as others will see it, and nothing was sent:\n\n  ${(await openHere(goes, around, { hub: its && its.hub, withOwn: false })).address}\n\nOnly this computer can open it. Ctrl+C closes it.`);
    return true;
  }

  // so far nothing goes anywhere. Looking at one's own list says nothing about this map
  const there = await whatStandsThere(files, around, { insteadOf, hub });
  const again = typeToSend({ talk, toTry, hub });
  const ready = await getReady(files, around, here, there, { insteadOf, after, again });
  if ("cannot" in ready) {
    complain(ready.cannot);
    return false;
  }
  const { me, isFirst, before, stands } = there;
  const { map, boxes, goes, leaves, isAnother, isOlder, same, mark } = ready;
  say(whatWouldGo(map, goes, { withAnswers: talk === "all", goAlong: here.goAlong, hub: me.hub.address, boxes, leaves }));
  if (before && stands) say(`\n${whatItReplaces(before, stands, there.last)}`);
  // whoever copies a project to begin another map has its address there too, and a folder can come from somebody else. A yes behind the command says nothing about that
  if (isAnother) say(itIsAnother(before!, here.name, files));
  if (isOlder) say(`\n${sentAgain(before!, stands!)}`);
  for (const one of same) say(`\n${hasThisName(one, again)}`);
  if (isFirst) say(`\n${firstKeyHere(ONLY_WITH_IT)}`);
  const isLate = isYes && yesTo !== undefined && yesTo !== mark;
  if (isLate) say("\nThis isn't what the yes was for: something is different since then. So nothing was sent.");
  const toDoIt = `${again}${after === undefined ? "" : ` --after ${after}`}${before && (isAnother || isOlder || insteadOf !== undefined) ? ` --instead-of ${short(before)}` : ""} --yes ${mark}`;
  const isSaid = isYes && !isAnother && !isOlder && !isLate;
  const page = !isSaid && around.ask ? await openHere(goes, around, { hub: before?.hub || me.hub.address, withOwn: false }) : null; // it stands open as long as somebody is asked
  if (!isSaid) say(`\nTo see the page as they will: ${page ? `it stands here until you have answered:\n\n  ${page.address}` : `${again} --look`}`);
  const agreed = await isAgreed(around, isSaid, "\nSend it?", { no: "Nothing was sent.", toDoIt }).finally(() => page?.close());
  if (agreed !== "yes") return agreed === "no";

  const { from, address, went } = await ready.send();
  say(`\n${itStands(went, address, before && stands, before?.as !== undefined)}`);
  for (const says of await theyLeave(from, leaves)) say(`\n${says}`);
  if (!before) say(`When the map changes, the same command sends the new version to the same link. To take it away: npx system-map-wiki take-back\n${TWO_YEARS}`);
  if (!before) say(`\nWith this link people can only read. For one with which they can also ask you something there: npx system-map-wiki links ${address.slice(0, SHORT)} --to-ask`);
  if (!before && boxes.length) say(toLookInside(boxes));
  if (isFirst) say(`\nThis was the first map from this computer, so you have a key of your own now: ${keyFileIn(home).place}\n${IT_IS_YOURS} ${WRITE_IT_DOWN}`);
  return true;
}

function itStands({ link, number }: Went, address: string, before: Looked | null, isTheirs: boolean): string {
  const its = number === null ? "The new version" : `Version ${number}`;
  if (!link && isTheirs) return `${its} stands there now, for everybody who gets in at this map.`;
  if (!link) return `${its} stands there now, for everybody who has a link to it. The usual one to read has ended. All that there are: npx system-map-wiki links ${address.slice(0, SHORT)}`;
  const says = before && !before.isForgotten ? `${its} stands at the same ${number === null ? "link" : "links"} now. The usual one to read:` : "Whoever has this link can open the map:";
  return `${says}\n\n  ${link}\n\nGive them all of it. Without what stands behind the #, nobody can open the map.`;
}

/* ---------- in words ---------- */

/** What somebody reads before they send a map again. "stands" is what the hub has there now, and "last" the version itself, when it can be opened. */
export function whatItReplaces(before: Found, stands: Looked, last: Sent | null): string {
  const { is, number, isBack, isForgotten } = stands;
  const theLast = `What you have sent before isn't there now: ${sentOn(before)}. ${NEVER_CAME}`;
  const there = sentOn({ ...before, ...(number && { number }), ...(last && { day: last.day }) });
  const isTheirLast = !before.as && (number === null || number === before.number); // or others can have sent it, or the line broke before this computer heard of it
  if (isForgotten) return `${theLast} This computer doesn't know who has a link to it. So this gets a new one, and an older link opens nothing any more. When you have sent it from another computer, send it from there: that one still knows them.`;
  if (is === "nothing") return `${theLast} This goes to the same address, and opens again for everybody who has a link to it.`;
  if (is === "something else") return `${whatIsWrong(stands, before)} This takes the place of what stands there: ${there}.`;
  return `This takes the place of what ${isTheirLast ? "you have sent before" : "stands there now"}: ${there}. Everybody who has a link to it sees this version from then on.${isBack ? ` ${CAME_BACK}` : ""}`;
}

export const itIsAnother = (before: Found, name: string, { addressStands }: Files): string =>
  `${before.name ? `That one is called "${before.name}", and this one "${name}".` : "Nobody can tell what that one is called, because it can't be opened."} When it is another map, it needs a link of its own: delete ${addressStands}, and send it then.`;
export const sentAgain = (before: Found, { is }: Looked): string =>
  is === "something else"
    ? `${before.number ? `Version ${before.number}` : "A newer version"} of this map was sent from another folder, or from another computer with your key, and the hub has lost it. What is new in it isn't in this folder. So send it from there.`
    : `Somebody has sent it again since this folder has it, from another folder or from another computer with your key. What is new in that version would be gone. To bring that one here first, type this in an empty folder: npx system-map-wiki fetch ${short(before)}`;
/** "again" is the command that sends this one. */
export const hasThisName = (one: Found, again: string): string =>
  `You have sent a map with this name before: ${short(one)}, on ${dayInWords(one.day)}. This one gets a link of its own. To put it in the place of that one: ${again} --instead-of ${short(one)}`;
export const ONLY_WITH_IT = "Only with it can you change this map later, or take it back.";
/** And when it is made. */
export const IT_IS_YOURS = "Only with it can you change what you have sent, or take it back.";
export const TWO_YEARS = "It goes by itself when nobody has opened it for two years.";
export const toLookInside = (boxes: readonly Box[]): string => `To let everybody look inside ${namesOf(boxes)} who has a link to this map: npx system-map-wiki inside`;

/** "inside" are the links that go along in the boxes, and "leaves" are those that don't. */
export function whoLooksInside(boxes: readonly Box[], inside: Inside = {}, leaves: readonly Open[]): string[] {
  const [open, closed] = [boxes.filter(({ page }) => inside[page]), boxes.filter(({ page }) => !inside[page])];
  return [
    ...(open.length ? [`Whoever opens it can also look inside ${namesOf(open)}, because a link lies there.`] : []),
    ...(closed.length ? [`${namesOf(closed)} ${closed.length === 1 ? "has a map of its" : "have maps of their"} own, and only whoever has a place there can look inside.`] : []),
    ...leaves.map(({ box }) => `The link in "${box.title}" wouldn't go along, because that box ${boxes.some(({ page }) => page === box.page) ? "leads somewhere else now" : "has no map of its own any more"}.`),
  ];
}

/** Where people have written how they know something in the middle of their words, so that it goes along. */
export const goAlongIn = (look: readonly Remark[]): string[] => look.filter(({ says }) => says === GOES_ALONG).map(({ file, line }) => `${file}:${line}`);

type How = { withAnswers: boolean; goAlong: string[] };

/** "boxes" are those that have a map of their own, and "leaves" are the ones whose links don't go along. */
function whatWouldGo(map: SystemMap, sent: Sent, { hub, boxes, leaves, ...how }: How & { hub: string; boxes: readonly Box[]; leaves: readonly Open[] }): string {
  return [
    "This is what would go. Whoever has the link can read all of it:",
    "",
    ...whatIsIn(map, sent, how),
    ...whoLooksInside(boxes, sent.inside, leaves),
    "",
    itWouldStandAt(hub),
  ].join("\n");
}
export const itWouldStandAt = (hub: string): string => `It would stand at ${hostOf(hub)}. It is locked on this computer before it goes, and the key stands only in the link. So nobody there can read it.`;

/** What stands in a map that leaves the house, who is named in it, and what stays here. "talk" is what goes of the questions only when somebody wishes it. What there is nothing of is empty. */
export function factsOf(map: SystemMap, sent: Pick<Sent, "map" | "questions" | "toTry">, { withAnswers }: { withAnswers: boolean }) {
  const { questions } = readQuestions(sent.questions);
  const { people, addresses, code } = whatItNames(map, questions, [sent.map, sent.questions]);
  const has = [some(map.parts.length, "part"), some(map.arrows.length, "arrow"), some(map.events.length, "event"), ...(map.words.length ? [some(map.words.length, "explained word")] : []), some(questions.length, "question")];
  const talk = talkAt(questions);
  return {
    inIt: `${inARow(has)}${talk.length && withAnswers ? `, with ${inARow(talk)}` : ""}`,
    named: inARow(people),
    addresses: inARow(addresses),
    code: inARow(code),
    stays: inARow([...whatStays(map, { withInstructions: sent.toTry }), ...(withAnswers ? [] : talk)]),
    talk: inARow(talk),
  };
}
const TO_TRY = "Whoever opens it can try to ask and answer there. That stays on their own page: nobody else sees it, and you don't get it.";
/** What somebody has to know before they send a map that others can try. */
export const toBeTried = ({ instructions }: SystemMap, { toTry }: Pick<Sent, "toTry">): string[] => (toTry ? [TO_TRY, ...(instructions ? ["The instructions for whoever keeps the map go along, too."] : [])] : []);
export const itGoesAlong = (goAlong: readonly string[]): string =>
  `How you know something goes along here, because it stands among the words: ${inARow(goAlong)}. In a point of its own it stays with you: "- Known from: ...".`;
export const READ_IT = "The words themselves can give away more, and only a person can tell. So read them once with the eyes of whoever gets it.";

/** The same in a terminal. */
export function whatIsIn(map: SystemMap, sent: Pick<Sent, "map" | "questions" | "toTry">, { withAnswers, goAlong }: How): string[] {
  const { inIt, named, addresses, code, stays, talk } = factsOf(map, sent, { withAnswers });
  return [
    `  ${map.name}`,
    `  ${inIt}`,
    "",
    ...toBeTried(map, sent),
    `Who is named: ${named}`,
    ...(addresses ? [`Addresses in it: ${addresses}`] : []),
    ...(code ? [`Places in the code: ${code}`] : []),
    ...(goAlong.length ? [itGoesAlong(goAlong)] : []),
    READ_IT,
    ...(stays ? [`What stays here: ${stays}`] : []),
    ...(talk ? [`${withAnswers ? "" : `To send ${talk}, too: --with-answers. `}To leave the questions out: --without-questions`] : []),
  ];
}
