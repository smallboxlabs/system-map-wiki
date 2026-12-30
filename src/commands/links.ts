// Everything around a link: get one for this map, see what was sent, take one back, bring the files of a map here again, and open what somebody else
// has sent. Nothing of a map leaves this computer before somebody has seen what would go, and has said yes.

import { dayInWords, forOthers, inARow, nameIn, read, readQuestions, type SystemMap, whatItNames, whatStays } from "../core/index.ts";
import { bringMap, type Files, keyFileIn, openProject } from "../files/index.ts";
import { isAddress, type Kept, type Mine, newKey, openLink, readKey, readLink, type Sent, SHORT, type Stands, textOfKey, wasOpened, whatIsMine } from "../links/index.ts";
import { openDoor } from "../server/index.ts";
import { type Around, isAgreed, some } from "./around.ts";

const FEWEST = 4; // so few letters of a short name are enough, when they fit only one
const LONGEST_NAME = 100;

/** A map of theirs that they mean. When their list has lost it, its name and its day come from the map itself, and are empty when that can't be opened. */
type Found = Kept & { isLost?: true };

const short = ({ address }: Kept) => address.slice(0, SHORT);
const hostOf = (hub: string) => new URL(hub).host;
const sentOn = ({ name, day, isLost }: Found) => (day ? `${name}, sent on ${dayInWords(day)}${isLost ? ", and your list has lost it" : ""}` : "a map that your list has lost");
const nameOf = (map: SystemMap) => [...nameIn(map.name)].slice(0, LONGEST_NAME).join("");
/** What a map says about itself that has come from the hub. Nothing else of it is read here: a stranger can have made it so that this never ends. */
const settingsOf = ({ map }: Sent) => read({ "map.json": map["map.json"] ?? "" }).map;
const nameIt = (sent: Sent) => nameOf(settingsOf(sent));

function sender(place: string, text: string) {
  const its = readKey(text);
  if ("cannot" in its) throw new Error(`${place}: ${its.cannot}`);
  return { hub: its.hub, ...whatIsMine(its.key, its.hub) };
}

/** Whoever has sent something from this computer. Null, when nobody has. */
async function whoSends({ home }: Around) {
  const file = keyFileIn(home);
  const text = await file.read();
  return text === null ? null : sender(file.place, text);
}

/* ---------- which one ---------- */

/** A map of theirs that stands in the hub, and that their list has lost. Their own key finds it all the same, because an address says itself whose it is. */
async function lost(me: Mine, letters: string): Promise<Found | null> {
  const address = letters.length < SHORT ? "" : await me.addressOf(letters.slice(0, SHORT));
  if (!isAddress(address) || !address.startsWith(letters)) return null;
  const its: Found = { address, name: "", day: "", isLost: true };
  if ((await me.look([its])).get(address) === "nothing") return null;
  const there = await me.get(address).catch(() => null);
  return there ? { ...its, name: nameIt(there.sent), day: there.sent.day } : its;
}

/**
 * The map of this project, when they have sent it before. What stands beside it can also be a colleague's address, who has the same project, or something
 * that somebody else has written there. Only a whole address says which map is meant: the short name of one is no secret.
 */
async function ofThisProject(files: Files | null, me: Mine, all: readonly Kept[]): Promise<Found | null> {
  const address = (await files?.address()) ?? "";
  return isAddress(address) ? (all.find((m) => m.address === address) ?? lost(me, address)) : null;
}

/** Which of them somebody means, who says the first letters of an address, or pastes the whole link. */
async function oneOf(me: Mine, all: readonly Kept[], said: string): Promise<Found> {
  const letters = /([^/#?]+)(?:[#?].*)?$/.exec(said)?.[1] ?? "";
  const found = letters.length < FEWEST ? [] : all.filter((m) => m.address.startsWith(letters));
  const its = found.length === 1 ? found[0] : found.length ? null : await lost(me, letters);
  if (its) return its;
  const why = found.length ? `More than one map begins with ${letters}. Say more letters of it.` : isAddress(letters) ? `You haven't sent a map to ${letters}, or you have taken it back.` : `"${said}" is no short name of a map that you have sent.`;
  throw new Error(`${why} All of them: npx system-map-wiki links`);
}

/* ---------- sending a map ---------- */

export type Wanted = { isYes: boolean; withoutQuestions: boolean; insteadOf: string | undefined; /** The address of a hub of their own. It is said once, with the first map. */ hub: string | undefined };

export async function link(files: Files, around: Around, { isYes, withoutQuestions, insteadOf, hub }: Wanted): Promise<boolean> {
  const { say, complain, home, today } = around;
  const texts = await files.read();
  const { map, wrong } = read(texts.map);
  if (wrong.length) {
    complain(`${some(wrong.length, "thing")} on this map ${wrong.length === 1 ? "is" : "are"} wrong, so it isn't sent. What it is: npx system-map-wiki check`);
    return false;
  }
  const sent: Sent = { day: today(), ...forOthers({ map: texts.map, questions: withoutQuestions ? {} : texts.questions }) };
  const name = nameOf(map);

  // so far nothing goes anywhere. Looking at one's own list says nothing about this map
  const file = keyFileIn(home);
  const itsKey = await file.read();
  if (itsKey === null && insteadOf !== undefined) throw new Error(NOTHING_YET);
  const key = itsKey ?? textOfKey(newKey(), hub);
  const me = sender(file.place, key);
  if (hub !== undefined && me.hub.address !== hub.replace(/\/$/, "")) throw new Error(`Your key is for ${me.hub.address}, so your maps go there. Another hub needs a key of its own. Yours stands in ${file.place}`);
  const all = itsKey === null ? [] : await me.all();
  const before = itsKey === null ? null : insteadOf === undefined ? await ofThisProject(files, me, all) : await oneOf(me, all, insteadOf);
  const stands = before && (await me.look([before])).get(before.address)!;
  if (before && stands === "taken away") {
    complain(`The hub has taken away what stood at the link to this map, because somebody has reported it, and nothing can stand there any more. Take it back first, and the next one gets a link of its own: npx system-map-wiki take-back ${short(before)}`);
    return false;
  }

  const again = ["npx system-map-wiki link", withoutQuestions && "--without-questions", hub && `--hub ${hub}`].filter(Boolean).join(" ");
  say(whatWouldGo(map, sent, me.hub.address));
  if (before) say(`\n${stands === "nothing" ? `What you have sent before isn't there now: ${sentOn(before)}. ${NEVER_CAME} This goes to the same link, and opens again for everybody who has that link.` : `This takes the place of what you have sent before: ${sentOn(before)}. Everybody who has that link sees this version from then on.`}`);
  // whoever copies a project to begin another map has its address there too, and a folder can come from somebody else. A yes behind the command says nothing about that
  const isAnother = before !== null && insteadOf === undefined && before.name !== name;
  if (isAnother) say(`${before.name ? `That one is called "${before.name}", and this one "${name}".` : "Nobody can tell what that one is called, because it can't be opened."} When it is another map, it needs a link of its own: delete ${files.addressStands}, and send it then.`);
  for (const same of before ? [] : all.filter((m) => m.name === name))
    say(`\nYou have sent a map with this name before: ${short(same)}, on ${dayInWords(same.day)}. This one gets a link of its own. To put it in the place of that one: ${again} --instead-of ${short(same)}`);
  const toDoIt = again + (before && (isAnother || insteadOf !== undefined) ? ` --instead-of ${short(before)}` : "");
  const agreed = await isAgreed(around, isYes && !isAnother, "\nSend it?", { no: "Nothing was sent.", toDoIt });
  if (agreed !== "yes") return agreed === "no";

  const from = itsKey === null ? sender(file.place, await file.make(key)) : me;
  const address = before?.address ?? (await from.newAddress());
  await files.keepAddress(address); // first, so a line that breaks leads to the same address the next time
  const its = await from.send(address, name, sent, { isNew: !before });
  say(`\n${before ? "The new version stands at the same link:" : "Whoever has this link can open the map:"}\n\n  ${its}\n\nGive them all of it. Without what stands behind the #, nobody can open the map.`);
  if (!before) say(`When the map changes, the same command sends the new version to the same link. To take it away: npx system-map-wiki take-back\nIt goes by itself when nobody has opened it for two years.`);
  if (itsKey === null) say(`\nThis was the first map from this computer, so you have a key of your own now: ${file.place}\nOnly with it can you change what you have sent, or take it back. Keep a copy of that file in a safe place, and show it to nobody.`);
  return true;
}

function whatWouldGo(map: SystemMap, sent: Sent, hub: string): string {
  const { questions } = readQuestions(sent.questions);
  const { people, addresses, code } = whatItNames(map, questions, [sent.map, sent.questions]);
  const has = [some(map.parts.length, "part"), some(map.arrows.length, "arrow"), some(map.events.length, "event"), ...(map.words.length ? [some(map.words.length, "explained word")] : []), some(questions.length, "question")];
  const stays = whatStays(map);
  return [
    "This is what would go. Whoever has the link can read all of it:",
    "",
    `  ${map.name}`,
    `  ${inARow(has)}${questions.length ? ", with what people have answered. To leave the questions out: --without-questions" : ""}`,
    "",
    `Who is named: ${inARow(people)}`,
    ...(addresses.length ? [`Addresses in it: ${inARow(addresses)}`] : []),
    ...(code.length ? [`Places in the code: ${inARow(code)}`] : []),
    "The words themselves can give away more, and only a person can tell. So read them once with the eyes of whoever gets the link.",
    ...(stays.length ? [`What stays here: ${inARow(stays)}`] : []),
    "",
    `It would stand at ${hostOf(hub)}. It is locked on this computer before it goes, and the key stands only in the link. So nobody there can read it.`,
  ].join("\n");
}

/* ---------- what was sent ---------- */

const NOTHING_YET = "Nobody has sent a map from this computer yet. To do it, in a project with a map: npx system-map-wiki link";
const NEVER_CAME = "Either it never arrived, or nobody has opened it for two years.";
const SAYS: Record<Stands, string> = {
  "as sent": "",
  "something else": "What stands there isn't what you have sent last. Perhaps your last version didn't arrive, so send it again.",
  nothing: `It isn't there now. ${NEVER_CAME} Send it again, or take it back, and it goes from this list.`,
  "taken away": "The hub has taken it away, because somebody has reported it. Take it back, and it goes from this list.",
};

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
    const lines = await each(these, async (m) => [sentOn(m), await me.linkTo(m.address), SAYS[stands.get(m.address)!]].filter(Boolean).map((line) => `  ${line}`).join("\n"));
    say(`Whoever has a link can open its map:\n\n${lines.join("\n\n")}`);
    return true;
  }
  if (!all.length) {
    say("You have sent nothing, or you have taken all of it back.");
    return true;
  }
  const [stands, itsOwn] = [await me.look(all), await files?.address()];
  const lines = all.map((m) => [`  ${short(m)}  ${sentOn(m)}${m.address === itsOwn ? ", from this project" : ""}`, SAYS[stands.get(m.address)!]].filter(Boolean).join(`\n  ${" ".repeat(SHORT)}  `));
  const first = short(all[0]!);
  const [inOrder, theName] = all.length > 1 ? [", the last one first", "the short name of each"] : ["", "its short name"];
  say(`You have sent ${some(all.length, "map")}${inOrder}:\n\n${lines.join("\n")}\n\nIn front stands ${theName}.\nTo see its link: npx system-map-wiki links ${first}\nTo take it back: npx system-map-wiki take-back ${first}`);
  return true;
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
  say(`${isOne ? "The link to this map" : "The links to these maps"} would open nothing any more, for nobody:\n\n${these.map((m) => `  ${short(m)}  ${sentOn(m)}`).join("\n")}`);
  const here = itsOwn && nameOf(read((await files!.read()).map).map);
  const isAnother = itsOwn !== null && itsOwn.name !== here;
  if (isAnother) say(`\nThe map in this folder is called "${here}". So look whether you mean this one.`);
  const agreed = await isAgreed(around, isYes && !isAnother, `\nTake ${isOne ? "it" : "them"} back?`, { no: "Nothing has changed.", toDoIt: `npx system-map-wiki take-back ${these.map(short).join(" ")}` });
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

/** Brings the files of a map that somebody has sent into this folder, so they can go on with it here, also when it was sent from another computer. */
export async function fetchMap(around: Around, name: string, isYes: boolean): Promise<boolean> {
  const me = await whoSends(around);
  if (!me) {
    around.complain(`${NOTHING_YET}\nWhen you have sent it from another computer, copy your key from there first. Its place is the same on both: ${keyFileIn(around.home).place}`);
    return false;
  }
  const its = await oneOf(me, await me.all(), name);
  const { sent, version } = await me.get(its.address);
  if (settingsOf(sent).isNewer) {
    around.complain(`A newer version of System Map Wiki has sent this map, and this one would lose something of it. Take the newest: npx system-map-wiki@latest fetch ${short(its)}`);
    return false;
  }
  const [isLast, itsDay] = [its.version === version, dayInWords(sent.day)];
  if (!isLast) {
    around.say(its.version ? `What stands there isn't what you have sent last, on ${dayInWords(its.day)}. It is the version of ${itsDay}. Perhaps your last one didn't arrive.` : `Your list doesn't say what you have sent last, so nobody can tell whether this is it. It is the version of ${itsDay}.`);
    const agreed = await isAgreed(around, isYes, "\nBring it here all the same?", { no: "Nothing was written.", toDoIt: `npx system-map-wiki fetch ${short(its)}` });
    if (agreed !== "yes") return agreed === "no";
  }
  const theirs = forOthers(sent); // the same as they have sent. Whatever somebody else has put there with the link stays out
  bringMap(around.folder, { "system-map": theirs.map, ".system-map-wiki": theirs.questions });
  await openProject(around.folder).keepAddress(its.address);
  around.say(`"${nameIt(sent)}" stands in this folder now, in system-map, ${isLast ? "as you have sent it on" : "in the version of"} ${itsDay}.\nInstructions and the address of a wiki never go along, so they are only where you have sent it from.\nTo look at it: npx system-map-wiki\nTo send a new version to the same link: npx system-map-wiki link`);
  return true;
}

/** One after the other, so whatever goes wrong first is what somebody reads. */
async function each<From, To>(all: readonly From[], make: (one: From) => Promise<To>): Promise<To[]> {
  const made: To[] = [];
  for (const one of all) made.push(await make(one));
  return made;
}

/* ---------- opening what somebody else has sent ---------- */

/** It asks for the link, because a command line is no place for a key: other programs can read it there, and it stays in the list of what was typed. */
export async function open(around: Around): Promise<boolean> {
  const its = readLink(await around.paste("Paste the link that somebody has sent you, and press Enter: "));
  const sent = "cannot" in its ? its : await openLink(its);
  if ("cannot" in its || "cannot" in sent) {
    around.complain("cannot" in sent ? sent.cannot : "");
    return false;
  }
  const { addresses } = await openDoor({ files: onlyToLookAt(sent), today: around.today, sent: sent.day });
  await wasOpened(its);
  around.say(`${nameIt(sent)}, as it was sent on ${dayInWords(sent.day)}\n\n  ${addresses[0]}\n\nIt was opened on this computer, and not by the page at ${hostOf(its.hub)}. Only this computer can see it, and nobody can change it. Ctrl+C closes it.`);
  return true;
}

/** A map that stands in no folder. */
const onlyToLookAt = ({ map, questions }: Sent): Files => ({
  folder: "", addressStands: "", look: () => "", read: async () => ({ map, questions }),
  keep: () => Promise.reject(new Error("This map was sent to look at, and nothing here can be changed.")),
  address: async () => null, keepAddress: async () => {},
});
