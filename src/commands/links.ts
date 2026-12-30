// Everything around a link: get one for this map, see what was sent, take one back, bring the files of a map here again, and open what somebody else
// has sent. Nothing of a map leaves this computer before somebody has seen what would go, and has said yes.

import { dayInWords, forOthers, inARow, nameIn, type Question, read, readQuestions, type SystemMap, whatItNames } from "../core/index.ts";
import { bringMap, type Files, keyFileIn, openProject } from "../files/index.ts";
import { isAddress, type Kept, newAddress, newKey, openLink, readKey, readLink, type Sent, textOfKey, wasOpened, whatIsMine } from "../links/index.ts";
import { openDoor } from "../server/index.ts";
import { type Around, isAgreed, some } from "./around.ts";

const SHORT = 7; // so many letters of an address are its short name
const FEWEST = 4; // and so few are enough, when they fit only one
const LONGEST_NAME = 100;

const short = ({ address }: Kept) => address.slice(0, SHORT);
const hostOf = (hub: string) => new URL(hub).host;
const sentOn = ({ name, day }: Kept) => `${name}, sent on ${dayInWords(day)}`;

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
  const { questions } = readQuestions(withoutQuestions ? {} : texts.questions);
  const asked = Object.fromEntries(questions.map((q) => [`${q.id}.json`, texts.questions[`${q.id}.json`]!])); // and nothing else that lies there
  const sent: Sent = { day: today(), map: forOthers(texts.map), questions: asked };
  const name = [...nameIn(map.name)].slice(0, LONGEST_NAME).join("");

  // so far nothing goes anywhere. Looking at one's own list says nothing about this map
  const file = keyFileIn(home);
  const itsKey = await file.read();
  const key = itsKey ?? textOfKey(newKey(), hub);
  const me = sender(file.place, key);
  if (hub !== undefined && me.hub.address !== hub.replace(/\/$/, "")) throw new Error(`Your key is for ${me.hub.address}, so your maps go there. Another hub needs a key of its own. Yours stands in ${file.place}`);
  const all = itsKey === null ? [] : await me.all();
  const itsOwn = await files.address();
  const before = insteadOf === undefined ? all.find((m) => m.address === itsOwn) : oneOf(all, insteadOf);
  const toSend = ["npx system-map-wiki link", withoutQuestions && "--without-questions", hub && `--hub ${hub}`].filter(Boolean).join(" ");

  say(whatWouldGo(map, sent, questions, me.hub.address));
  if (before) say(`\nThis takes the place of what you have sent before: ${sentOn(before)}. Everybody who has that link sees this version from then on.`);
  for (const same of before ? [] : all.filter((m) => m.name === name))
    say(`\nYou have sent a map with this name before: ${short(same)}, on ${dayInWords(same.day)}. This one gets a link of its own. To put it in the place of that one: ${toSend} --instead-of ${short(same)}`);
  const agreed = await isAgreed(around, isYes, "\nSend it?", { no: "Nothing was sent.", toDoIt: toSend + (insteadOf === undefined ? "" : ` --instead-of ${short(before!)}`) });
  if (agreed !== "yes") return agreed === "no";

  const from = itsKey === null ? sender(file.place, await file.make(key)) : me;
  const address = before?.address ?? newAddress();
  await files.keepAddress(address); // first, so a line that breaks leads to the same address the next time
  const its = await from.send(address, name, sent);
  say(`\n${before ? "The new version stands at the same link:" : "Whoever has this link can open the map:"}\n\n  ${its}\n\nGive them all of it. Without what stands behind the #, nobody can open the map.`);
  if (!before) say(`When the map changes, the same command sends the new version to the same link. To take it away: npx system-map-wiki take-back\nIt goes by itself when nobody has opened it for two years.`);
  if (itsKey === null) say(`\nThis was the first map from this computer, so you have a key of your own now: ${file.place}\nOnly with it can you change what you have sent, or take it back. Keep a copy of that file in a safe place, and show it to nobody.`);
  return true;
}

function whatWouldGo(map: SystemMap, sent: Sent, questions: readonly Question[], hub: string): string {
  const { people, addresses, code } = whatItNames(map, questions, [sent.map, sent.questions]);
  const has = [some(map.parts.length, "part"), some(map.arrows.length, "arrow"), some(map.events.length, "event"), some(questions.length, "question")];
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
    "",
    `It would stand at ${hostOf(hub)}. It is locked on this computer before it goes, and the key stands only in the link. So nobody there can read it.`,
  ].join("\n");
}

/* ---------- what was sent ---------- */

const NOTHING_YET = "Nobody has sent a map from this computer yet. To do it, in a project with a map: npx system-map-wiki link";
const NOT_THERE = "It isn't there any more: nobody has opened it for two years, or somebody has reported it. To take it off this list, take it back.";

/** "files" is the project that somebody stands in, when it has a map. */
export async function links(files: Files | null, around: Around): Promise<boolean> {
  const me = await whoSends(around);
  const all = me ? await me.all() : [];
  if (!me || !all.length) {
    around.say(me ? "You have sent nothing, or you have taken all of it back." : NOTHING_YET);
    return true;
  }
  const [there, itsOwn] = [await me.stillThere(all), await files?.address()];
  const each = all.map((m) => `  ${short(m)}  ${sentOn(m)}${m.address === itsOwn ? ", from this project" : ""}\n  ${" ".repeat(SHORT)}  ${there.has(m.address) ? m.link : NOT_THERE}`);
  around.say(`You have sent ${some(all.length, "map")}, the last one first:\n\n${each.join("\n\n")}\n\nIn front stands the short name of each. To take one back: npx system-map-wiki take-back ${short(all[0]!)}`);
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
  const [all, itsOwn] = [await me.all(), await files?.address()];
  const these = [...new Set(names.length ? names.map((one) => oneOf(all, one)) : all.filter((m) => m.address === itsOwn))];
  if (!these.length) {
    complain("The map of this project isn't among those that you have sent. All of them: npx system-map-wiki links");
    return false;
  }
  const isOne = these.length === 1;
  say(`${isOne ? "The link to this map" : "The links to these maps"} would open nothing any more, for nobody:\n\n${these.map((m) => `  ${short(m)}  ${sentOn(m)}`).join("\n")}`);
  const agreed = await isAgreed(around, isYes, `\nTake ${isOne ? "it" : "them"} back?`, { no: "Nothing has changed.", toDoIt: `npx system-map-wiki take-back ${these.map(short).join(" ")}` });
  if (agreed !== "yes") return agreed === "no";
  for (const { address } of these) {
    await me.takeBack(address);
    if (address === itsOwn) await files?.keepAddress(null);
  }
  say(`\n${isOne ? "It is" : "They are"} gone. What somebody has seen or copied by now, nobody can take back.`);
  return true;
}

/** Brings the files of a map that somebody has sent into this folder, so they can go on with it here, also when it was sent from another computer. */
export async function fetchMap(around: Around, name: string): Promise<boolean> {
  const me = await whoSends(around);
  if (!me) {
    around.complain(`${NOTHING_YET}\nWhen you have sent it from another computer, copy your key from there first. Its place is the same on both: ${keyFileIn(around.home).place}`);
    return false;
  }
  const its = oneOf(await me.all(), name);
  const sent = await me.get(its.address);
  bringMap(around.folder, { "system-map": sent.map, ".system-map-wiki": sent.questions });
  await openProject(around.folder).keepAddress(its.address);
  around.say(`"${its.name}" stands in this folder now, in system-map, as you have sent it on ${dayInWords(sent.day)}.\nTo look at it: npx system-map-wiki\nTo send a new version to the same link: npx system-map-wiki link`);
  return true;
}

/** Which of them somebody means, who says the first letters of an address, or pastes the whole link. */
function oneOf<K extends Kept>(all: readonly K[], said: string): K {
  const letters = /([^/#?]+)(?:[#?].*)?$/.exec(said)?.[1] ?? "";
  const found = letters.length < FEWEST ? [] : all.filter((m) => m.address.startsWith(letters));
  if (found.length === 1) return found[0]!;
  const why = found.length ? `More than one map begins with ${letters}. Say more letters of it.` : isAddress(letters) ? `You haven't sent a map to ${letters}, or you have taken it back.` : `"${said}" is no short name of a map that you have sent.`;
  throw new Error(`${why} All of them: npx system-map-wiki links`);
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
  around.say(`${read(sent.map).map.name}, as it was sent on ${dayInWords(sent.day)}\n\n  ${addresses[0]}\n\nIt was opened on this computer, and not by the page at ${hostOf(its.hub)}. Only this computer can see it, and nobody can change it. Ctrl+C closes it.`);
  return true;
}

/** A map that stands in no folder. */
const onlyToLookAt = ({ map, questions }: Sent): Files => ({
  folder: "", look: () => "", read: async () => ({ map, questions }),
  keep: () => Promise.reject(new Error("This map was sent to look at, and nothing here can be changed.")),
  address: async () => null, keepAddress: async () => {},
});
