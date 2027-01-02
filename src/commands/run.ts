// What somebody types in a terminal, or a team's build does: open the wiki, share it with a team, check the map, begin with one, ask, or get a link to it.

import path from "node:path";
import { parseArgs } from "node:util";
import { circlesOf, circlesSaid, notYetAsked, onlySeen, OPENS_AT, read, readQuestions, type Remark, type SystemMap } from "../core/index.ts";
import { copyOfOurs, type Files, findProject, openProject, portsIn, whichVersion } from "../files/index.ts";
import { RIGHTS_IN_WORDS } from "../links/index.ts";
import { EVERY_WAY_IN, openDoor, THIS_COMPUTER } from "../server/index.ts";
import { type Around, some } from "./around.ts";
import { addOn, WHAT_IT_GIVES } from "./add-on.ts";
import { questionsAtTheLink } from "./at-the-link.ts";
import { init, WHAT_IT_DOES } from "./init.ts";
import { insideAWiki, insideForAProgram, putIn, showInside, takeOut, type Which } from "./inside.ts";
import { addLink, copyOne, endOne, itsLinksForAProgram, openOne, readDay, showLinks, showLinkToAsk } from "./its-links.ts";
import { fetchMap, fetchTheirs, links, linksForAProgram, open, takeBack } from "./links.ts";
import { lookAtThePictures } from "./look.ts";
import { me, openMine } from "./me.ts";
import { leftUnsaid } from "./news.ts";
import { askForLogin, askForNone, changeOne, copyInvitation, endPerson, giveOne, inviteAgain, inviteOne, leaveOne, peopleForAProgram, sayYes, showPeople, takeOne } from "./people.ts";
import { questions, THE_VERSION, WHAT_A_FILE_SAYS } from "./questions.ts";
import { save, saveWhatIsSent } from "./save.ts";
import { link } from "./sending.ts";
import { sharing } from "./share.ts";

const USUAL = "X-Forwarded-User"; // the name that many logins give to that header

const HOW = `How it goes:

  npx system-map-wiki         opens the wiki of this project for you, and says at which address
  npx system-map-wiki init    ${WHAT_IT_DOES}
  npx system-map-wiki share   opens it for your team: for everybody who can reach this computer
  npx system-map-wiki check   says what is wrong with the map: which file, which line, and what to write instead
  npx system-map-wiki link    gives you a link to the map, for somebody who can't open your wiki
  npx system-map-wiki add-on  ${WHAT_IT_GIVES}

If you work with Codex, type --codex behind "init" and "add-on". Then Codex gets the same.

A link shows what would go, and nothing goes before a yes. The map is locked on this computer first, and only the link opens it. The next time, the
same link gets the new version. What you type behind it says how it goes:

  --look                opens the page as others will see it, and sends nothing
  --with-answers        sends who has asked and what people have answered, too. Without it only the questions go
  --without-questions   sends no questions either
  --to-try              lets everybody who opens it ask and answer, each on their own page, where nobody else sees it
  --after 15            when somebody else has sent version 15 in the meantime, and everything of that one stands in this folder by now

And around that:

  npx system-map-wiki links                shows what you have sent, the maps at which others have let you in, and the short name of each
  npx system-map-wiki links <short name>   shows every link to that map. More about these stands below
  npx system-map-wiki take-back            takes the map of this project back, or the ones whose short names you type behind it
  npx system-map-wiki open                 asks for a link that somebody has sent you, and opens it on this computer. An invitation says what it
                                           is for, and with your yes you are on the list of that map
  npx system-map-wiki fetch                asks for one, too, and brings the files of that map into this folder, so you can go on with it
  npx system-map-wiki fetch <short name>   does that with a map that you have sent yourself

A map can have several links, and each of them can end alone. Behind "links <short name>" you say what you want:

  --to-ask                       the link with which people can also ask and answer there
  --new "For the accountant"     one more link, with a name that only you see. With --to-ask people can also ask with it, and with
                                 --until 2027-01-31 it opens nothing any more after that day. With --new - it asks for the name
  --end "For the accountant"     this link opens nothing any more, and all others stay as they are. The ones without a name are called
                                 "to read" and "to ask". With --with-questions everything goes, too, that was asked with it
  --copy                         puts the link into your clipboard, and shows it nowhere. Alone it is the one to read, and it goes together
                                 with --to-ask, with --new, and with --called "For the accountant"
  --open                         opens the map in your browser, so you can also answer and delete there

A link is for whoever has it. People with whom you work on a map can have a place on its list: each with a key of their own, and with a name that nobody
else can use there. "people <short name>" shows who is on it and what each of them can do, and behind that you say what you want:

  --invite "Marta"               an invitation for one person. It works once, and for a week. They say yes in their browser, and then they can read
                                 the map, ask and answer. With --may "ask, change" you say it differently, and for more than asking they need
                                 System Map Wiki on their computer. There are: ${RIGHTS_IN_WORDS.join(", ")}.
                                 --from "Anna" is your own name, as they read it. With --invite - it asks for theirs, and --copy works as with a link
  --change "Marta"               from now on they can do what stands behind --may, and nothing else
  --end "Marta"                  takes them off the list, or ends their invitation. --with-questions works as with a link
  --again "Marta"                they have lost their key, so this is an invitation to their own place. The old key opens nothing there afterwards
  --give-to "Marta"              offers them the map. They say that they take it with --take, and then you say this once more. You stay on the list
  --leave                        takes yourself off the list of somebody else's map
  --company-login <address>      from now on nobody gets in who hasn't signed in at the login of your company, too, with a link or from the list.
                                 --client <number> says what our page is called there, and --only hd=example.com what that login has to say about
                                 somebody. What to do there first, step by step, stands in docs/company-login.md. --no-company-login ends it again

A box can have a map of its own, which somebody else keeps. Then its page says at which address that one stands, and whoever has a place there opens it from
their own maps. A link to it can lie in the box, too, and then everybody can look inside who can open your map:

  npx system-map-wiki inside               shows which boxes have a map of their own, which version stands there now, and who can look inside
  npx system-map-wiki inside <box>         does that for one box, such as parts/payments. Behind it you say what you want:

  --to-read                      puts a new link into the box, with which they can read that map
  --to-ask                       puts one in with which they can also ask and answer there
  --with-a-link                  asks for one that somebody has given you, when you have no place at that map
  --without-a-link               takes it out again, and ends it when it was made for the box

All of this belongs to a key that lies on your computer, and there is no account. So there is a spare key, for paper or for the place where you keep your
passwords. No terminal shows it, because an AI can read what stands there:

  npx system-map-wiki me         opens a window in your browser, for you alone. There you connect your phone, so that all of your maps stand on it, write
                                 down your spare key, lock out a computer that you have lost, and let in a new one. With --hub <address> when your
                                 maps stand in a hub of your own, and with --open the command ends at once and the window stays

The hub keeps only the last version of a map. To keep one yourself, or to give all of it to an AI, there is a file:

  npx system-map-wiki save                 puts the whole map into one file of plain text, and sends nothing. Behind it you can say what the
                                           file is called, and --with-answers and --without-questions work as with a link. With
                                           --of <short name> it is the version that stands at the links to that map, with its number, and with
                                           --of <box> it is the map inside that box
  npx system-map-wiki open <file>          opens such a file as a map, and "fetch <file>" brings the files of that map into this folder.
                                           Whoever hasn't got this app opens it at ${OPENS_AT}, and nothing of it is sent

What people do on the page, an AI or another program can do with a command, on the computer where the questions stand. And "links --json" gives it the
list of what you have sent, or behind a short name the names of its links, and never a link itself. "people <short name> --json" does it with the people:

  npx system-map-wiki questions            gives everything that has been asked and answered
  npx system-map-wiki questions <file>     does what stands in that file, all of it or nothing, and then the file goes:

${WHAT_A_FILE_SAYS.replace(/^/gm, "  ")}

What people have asked at a link stands there, and not on your computer. The same command reads it, and does there what a file says, after a yes:

  npx system-map-wiki questions --at-the-link           at the link that this map has, or that it came with
  npx system-map-wiki questions --of <short name>       at the link of another map that you have sent

${THE_VERSION}

A shared wiki stands at port 4747, or at the one you type behind it: share 8080. And you choose where the names come from:

  npx system-map-wiki share
    Everybody who can reach this computer gets in, and can read, ask, answer and delete. They type a name, and nobody checks it. That is for a
    network that you trust.

  npx system-map-wiki share ${THIS_COMPUTER}:4747 --names-from ${USUAL}
    Your team's own login says who somebody is, and nobody can write under another name. The login stands on the same computer and sends
    people on to this address, so nobody in the network can go around it. Behind --names-from stands the header in which it passes the name on,
    and yours may call it something else. If it passes none on, leave that part out: then names are typed there too.`;

const BEGIN = "For a map of your own project, type this in its folder: npx system-map-wiki init";

const [FINE, WRONG, NOT_LIKE_THIS] = [0, 1, 2];

/** Does what somebody has typed. What came up on the way, on the list of a map, stands at the end, when the command itself has said nothing of it. */
export async function run(args: string[], around: Around): Promise<number> {
  const told = { ...around, heard: new Map() };
  const status = await does(args, told);
  for (const says of leftUnsaid(told)) around.complain(harmless(says)); // beside what another program reads
  return status;
}

async function does(args: string[], around: Around): Promise<number> {
  const say = (text: string) => around.say(harmless(text));
  const complain = (text: string) => around.complain(harmless(text));

  const typed = typedIn(args);
  if (typed?.word === "help" || typed?.word === "version") {
    say(typed.word === "help" ? `System Map Wiki ${whichVersion()}. ${HOW}` : whichVersion());
    return FINE;
  }
  if (typed?.word === "open" && typed.behind.some(isALink)) {
    complain("Don't type a link behind a command. Other programs on this computer can read it there, and it stays in the list of what you have typed. Type only this, and it asks for the link: npx system-map-wiki open");
    return NOT_LIKE_THIS;
  }
  const place = placeIn(typed?.word === "share" ? typed.behind[0] : undefined);
  if (!typed || !isKnown(typed) || !place) {
    complain(`"system-map-wiki ${args.join(" ")}" isn't anything it knows.\n\n${HOW}`);
    return NOT_LIKE_THIS;
  }
  const { word, behind, options } = typed;
  const { yes: isYes = false, "names-from": namesFrom } = options;
  if (options["with-answers"] && options["without-questions"]) {
    complain("Either the answers go along, or the questions stay here. Type one of the two: --with-answers or --without-questions");
    return NOT_LIKE_THIS;
  }
  const after = options.after === undefined ? undefined : /^[1-9]\d{0,8}$/.test(options.after) ? Number(options.after) : null;
  if (after === null) {
    complain(`"${options.after}" is no number of a version. Write it like this: --after 15`);
    return NOT_LIKE_THIS;
  }
  if (namesFrom !== undefined && !NAMES_A_HEADER.test(namesFrom)) {
    complain(`"${namesFrom}" is no place for a name. Take the header in which your login says who has signed in, such as ${USUAL}.`);
    return NOT_LIKE_THIS;
  }
  if (namesFrom !== undefined && place.host !== THIS_COMPUTER) {
    complain(`Names from a login count only when nobody in the network can go around it. So the wiki has to stand behind it on the same computer:\n\n  npx system-map-wiki share ${THIS_COMPUTER}:${place.port} --names-from ${namesFrom}`);
    return NOT_LIKE_THIS;
  }

  try {
    const told = { ...around, say, complain };
    if (word === "init") return (await init(told, isYes, options.codex === true)) ? FINE : WRONG;
    if (word === "add-on") return addOn(told, options.codex === true) ? FINE : WRONG;
    if (word === "open") return (await open(told, behind[0], (link) => sayYes(told, link, isYes))) ? FINE : WRONG;
    if (word === "me") return (await (options.open ? openMine : me)(told, options.hub)) ? FINE : WRONG;
    if (word === "people") return (await onAList(told, behind[0]!, options)) ? FINE : WRONG;
    if (word === "links" && behind[0] !== undefined) return (await oneMap(told, behind, options)) ? FINE : WRONG;
    if (word === "links" && options.json) return (await linksForAProgram(told)) ? FINE : WRONG;
    if (word === "fetch") return (await (behind[0] === undefined || isAFile(behind[0]) ? fetchTheirs(told, behind[0]) : fetchMap(told, behind[0], isYes))) ? FINE : WRONG;
    const folder = findProject(around.folder);
    if (word === "links") return (await links(folder === null ? null : openProject(folder), told)) ? FINE : WRONG;
    if (word === "take-back") return (await takeBack(folder === null ? null : openProject(folder), told, behind, isYes)) ? FINE : WRONG;
    if (word === "save" && options.of !== undefined) return (await saveWhatIsSent(folder === null ? null : openProject(folder), told, options.of, { as: behind[0], talk: talkIn(options) })) ? FINE : WRONG;
    if (word === "questions" && isAtALink(options)) return (await questionsAtTheLink(folder === null ? null : openProject(folder), told, behind[0], { of: options.of, isYes, yesTo: behind[1] })) ? FINE : WRONG;
    if (folder === null && word === "") {
      const { others } = await portsIn(around.home).of("");
      const { addresses } = await openDoor({ files: openProject(copyOfOurs()), today: around.today, others });
      say(`There is no map in this folder yet. So this is the one of the app itself, and it says how the app works. It is a copy, so you can try everything there:\n\n  ${addresses[0]}\n\nOnly this computer can open it, and what you write there is gone when you close it with Ctrl+C.\n${BEGIN}`);
      return FINE;
    }
    if (folder === null) {
      complain(`There is no map in this folder, or in one above it. A map is a folder called system-map, with a map.json and a folder for its parts.\n${BEGIN}`);
      return WRONG;
    }
    const files = openProject(folder);
    const talk = talkIn(options);
    if (word === "save") return (await save(files, told, { as: behind[0], talk })) ? FINE : WRONG;
    if (word === "inside") return (await aBox(files, told, behind, options)) ? FINE : WRONG;
    if (word === "link") {
      return (await link(files, told, { isYes, yesTo: behind[0], isLook: options.look ?? false, talk, toTry: options["to-try"] ?? false, insteadOf: options["instead-of"], hub: options.hub, after })) ? FINE : WRONG;
    }
    if (word === "questions") return (await questions(files, told, behind[0])) ? FINE : WRONG;
    const texts = await files.read();
    const { map, wrong, look: atThePages } = read(texts.map);
    if (word === "") {
      const ports = portsIn(around.home);
      const { its, others } = await ports.of(folder);
      const { addresses, port } = await openDoor({ files, today: around.today, inside: insideAWiki(files, told, { isShared: false }), share: sharing(files, told), others, ...(its !== null && { port: its }) });
      await ports.keep(folder, port).catch(() => {}); // where nothing can be written it opens all the same, and only the next time maybe at another one
      say(`${map.name}\n\n  ${addresses[0]}\n\nOnly this computer can open it. How to share it with your team, with a login or without one: npx system-map-wiki help\nWhen a file of the map changes, the page follows by itself. Ctrl+C closes it.`);
      return FINE;
    }
    if (word === "share") {
      const { addresses } = await openDoor({ files, today: around.today, shared: true, inside: insideAWiki(files, told, { isShared: true }), ...place, ...(namesFrom && { namesFrom }) });
      const others = place.host !== THIS_COMPUTER;
      const first = map.wiki ? [map.wiki] : addresses;
      const listens = map.wiki ? `It listens at ${addresses.join(" and ")}. ` : "";
      const who = others ? "Everybody who can reach this computer can open it, and read, ask, answer and delete. It asks nobody for a login." : "Only what runs on this computer can reach it, such as your team's own login in front of it.";
      const names = namesFrom
        ? `Names come from that login, in ${namesFrom}, and nothing gets in without one. The login has to put the name there itself, in place of whatever a browser sends in it.`
        : "Names are typed, and nobody checks them. When your team has a login, they can come from there: npx system-map-wiki help says how.";
      const before = readQuestions(texts.questions).questions.length; // somebody may have written them when nobody else could read them
      const old = before ? `\n${some(before, "question")} from before ${before === 1 ? "is" : "are"} open to everybody who gets in.` : "";
      const write = `\nWrite the address that people open into system-map/map.json, such as "wiki": "${others ? addresses[0] : "https://map.our-team.example"}". ${map.keptBy} gets the questions from there, and the wiki doesn't open at an address that it doesn't know.`;
      say(`${map.name}\n\n${first.map((address) => `  ${address}`).join("\n")}\n\n${listens}${who}${old}\n${names}${map.wiki ? "" : write}\nWhen a file of the map changes, every open page follows by itself. Ctrl+C closes it.`);
      return FINE;
    }
    const look = [...notYetAsked(atThePages, readQuestions(texts.questions).questions), ...(wrong.length ? [] : lookAtThePictures(map, texts.map["places.json"]))];
    const list = (of: Remark[]) => of.map((r) => `${path.relative(around.folder, path.join(folder, "system-map", r.file))}:${r.line}  ${r.says}`).join("\n");
    say(wrong.length ? `${some(wrong.length, "mistake")}:\n${list(wrong)}` : `The map holds together: ${some(map.parts.length, "part")}, ${some(map.arrows.length, "arrow")} and ${some(map.events.length, "event")}.`);
    if (!wrong.length) sayCircles(map, say);
    if (look.length) say(`\n${some(look.length, "thing")} worth a look, and no mistake:\n${list(look)}`);
    return wrong.length ? WRONG : FINE;
  } catch (e) {
    complain(e instanceof Error ? e.message : String(e));
    return WRONG;
  }
}

const MOST = 12; // the short ones come first, and nobody reads more
/** Nobody has written these down, and whoever keeps the map wants to know whether they are what people mean. */
function sayCircles(map: SystemMap, say: (text: string) => void) {
  const circles = circlesOf(map);
  if (!circles.length) return;
  const { means, each } = circlesSaid(map, circles.slice(0, MOST));
  const more = circles.length > MOST ? [`And ${some(circles.length - MOST, "longer one")}.`] : [];
  say([`\nIts arrows lead back to where they began in ${some(circles.length, "circle")}:`, ...each, ...more, ...means].join("\n"));
}

const talkIn = (options: Options) => (options["with-answers"] ? "all" : options["without-questions"] ? "none" : "questions");

/** What somebody wants of the links to one map of theirs. */
async function oneMap(told: Around, names: readonly string[], options: Options): Promise<boolean> {
  const [name, mayAsk] = [names[0]!, options["to-ask"] ?? false];
  if (options.new !== undefined) {
    const until = options.until === undefined ? null : readDay(options.until, told.today());
    if (until !== null && typeof until !== "number") {
      told.complain(until.cannot);
      return false;
    }
    const called = options.new === "-" ? await told.paste("For whom is it? ") : options.new; // what somebody has typed into another program comes as a line, so nothing in it can be taken for a command
    return addLink(told, name, { called, mayAsk, until, isCopied: options.copy ?? false });
  }
  if (options.end !== undefined) return endOne(told, name, options.end, { isYes: options.yes ?? false, withQuestions: options["with-questions"] ?? false });
  if (options.json) return itsLinksForAProgram(told, name);
  if (options.open) return openOne(told, name);
  if (options.copy) return copyOne(told, name, { which: options.called, mayAsk });
  return mayAsk ? showLinkToAsk(told, name) : showLinks(told, names);
}

const WHICH: readonly Which[] = ["to-read", "to-ask", "with-a-link"];
/** What somebody wants of a box with a map of its own, or of all of them. */
async function aBox(files: Files, told: Around, [box, yesTo]: readonly string[], options: Options): Promise<boolean> {
  const [isYes, which] = [options.yes ?? false, WHICH.find((one) => options[one])];
  if (which) return putIn(files, told, box!, which, { isYes, yesTo });
  if (options["without-a-link"]) return takeOut(files, told, box!, isYes);
  return options.json ? insideForAProgram(files, told, box) : showInside(files, told, box);
}

/** What somebody wants of the people on the list of one map. */
async function onAList(told: Around, name: string, options: Options): Promise<boolean> {
  const { may, from, copy: isCopied = false, yes: isYes = false } = options;
  if (options.invite !== undefined) return inviteOne(told, name, options.invite === "-" ? await told.paste("For whom is it? ") : options.invite, { may, from, isCopied });
  if (options.again !== undefined) return inviteAgain(told, name, options.again, { may, from, isCopied });
  if (options.change !== undefined) return changeOne(told, name, options.change, may ?? "", isYes);
  if (options.end !== undefined) return endPerson(told, name, options.end, { isYes, withQuestions: options["with-questions"] ?? false });
  if (options["give-to"] !== undefined) return giveOne(told, name, options["give-to"], { from, isYes });
  if (options.take) return takeOne(told, name, isYes);
  if (options.leave) return leaveOne(told, name, isYes);
  if (options["company-login"] !== undefined) return askForLogin(told, name, { issuer: options["company-login"], client: options.client, only: options.only }, isYes);
  if (options["no-company-login"]) return askForNone(told, name, isYes);
  if (options.copy) return copyInvitation(told, name, options.called ?? "");
  return options.json ? peopleForAProgram(told, name) : showPeople(told, name);
}

/** What a header can be called. Never one in which a password or a key stands: that would be on the page for everybody. */
const NAMES_A_HEADER = /^(?!.*(?:authorization|cookie))[\w-]+$/i;

/** Every word with "--" that somebody can type, and whether something stands behind it. */
const OPTIONS = {
  yes: { type: "boolean", short: "y" }, "names-from": { type: "string" }, look: { type: "boolean" }, "with-answers": { type: "boolean" }, "without-questions": { type: "boolean" }, "to-try": { type: "boolean" },
  "instead-of": { type: "string" }, hub: { type: "string" }, open: { type: "boolean" }, copy: { type: "boolean" }, called: { type: "string" }, json: { type: "boolean" }, "to-ask": { type: "boolean" },
  new: { type: "string" }, until: { type: "string" }, end: { type: "string" }, "with-questions": { type: "boolean" }, "at-the-link": { type: "boolean" }, of: { type: "string" },
  after: { type: "string" }, invite: { type: "string" }, again: { type: "string" }, change: { type: "string" }, may: { type: "string" }, from: { type: "string" }, "give-to": { type: "string" }, take: { type: "boolean" }, leave: { type: "boolean" },
  "to-read": { type: "boolean" }, "with-a-link": { type: "boolean" }, "without-a-link": { type: "boolean" }, codex: { type: "boolean" },
  "company-login": { type: "string" }, client: { type: "string" }, only: { type: "string" }, "no-company-login": { type: "boolean" },
} as const;
type Options = { [Name in keyof typeof OPTIONS]?: (typeof OPTIONS)[Name]["type"] extends "string" ? string : boolean };
type Typed = { word: string; behind: string[]; options: Options };

/** What can stand behind each word: how many more words, at least and at most, and which options. */
const KNOWN: Record<string, { words?: [number, number]; options?: (keyof Options)[] }> = {
  "": {},
  init: { options: ["yes", "codex"] },
  "add-on": { options: ["codex"] },
  share: { words: [0, 1], options: ["names-from"] },
  check: {},
  questions: { words: [0, 2], options: ["at-the-link", "of", "yes"] },
  link: { words: [0, 1], options: ["yes", "look", "with-answers", "without-questions", "to-try", "instead-of", "hub", "after"] },
  links: { words: [0, 1000], options: ["open", "copy", "called", "json", "to-ask", "new", "until", "end", "with-questions", "yes"] },
  me: { options: ["hub", "open"] },
  people: { words: [1, 1], options: ["json", "invite", "again", "change", "may", "from", "copy", "called", "end", "with-questions", "give-to", "take", "leave", "company-login", "client", "only", "no-company-login", "yes"] },
  inside: { words: [0, 2], options: ["json", "to-read", "to-ask", "with-a-link", "without-a-link", "yes"] },
  "take-back": { words: [0, 1000], options: ["yes"] },
  fetch: { words: [0, 1], options: ["yes"] },
  open: { words: [0, 1], options: ["yes"] },
  save: { words: [0, 1], options: ["with-answers", "without-questions", "of"] },
};
/** What can stand together behind "links <short name>", each of these alone or with some of the others. */
const TOGETHER: (keyof Options)[][] = [["json"], ["open"], ["copy", "to-ask"], ["copy", "called"], ["new", "to-ask", "until", "copy"], ["end", "with-questions", "yes"]];
/** The same behind "people <short name>". */
const TOGETHER_THERE: (keyof Options)[][] = [["json"], ["invite", "may", "from", "copy"], ["again", "may", "from", "copy"], ["change", "may", "yes"], ["end", "with-questions", "yes"], ["give-to", "from", "yes"], ["take", "yes"], ["leave", "yes"], ["company-login", "client", "only", "yes"], ["no-company-login", "yes"], ["copy", "called"]];
/** And behind "inside <box>". */
const TOGETHER_IN: (keyof Options)[][] = [["json"], ["to-read", "yes"], ["to-ask", "yes"], ["with-a-link", "yes"], ["without-a-link", "yes"]];
const goTogether = (all: readonly (keyof Options)[][], said: readonly (keyof Options)[]) => all.some((these) => said.includes(these[0]!) && said.every((option) => these.includes(option)));

const isALink = (said: string) => /#|%23|:\/\//.test(said);
/** A short name has only letters and digits in it, and the name of a file ends with a dot and something more. */
const isAFile = (said: string) => /[./\\]/.test(said) && !isALink(said);

function isKnown({ word, behind, options }: Typed): boolean {
  if (!Object.hasOwn(KNOWN, word)) return false;
  if (word === "link" && behind.length && !options.yes) return false; // what stands behind it says what a yes was for
  const said = Object.keys(options) as (keyof Options)[];
  if (word === "links" && said.length && (behind.length ? behind.length > 1 || !TOGETHER.some((these) => said.every((option) => these.includes(option)) && (said.includes(these[0]!) || said.join() === "to-ask")) : said.join() !== "json")) return false;
  if (word === "people" && said.length && !goTogether(TOGETHER_THERE, said)) return false;
  if (word === "inside" && ((said.length && !goTogether(TOGETHER_IN, said)) || (!behind.length && said.length && !options.json) || (behind.length > 1 && !options.yes))) return false; // what stands behind the box says what a yes was for
  if (word === "open" && behind.length && options.yes) return false; // a file needs none
  if (word === "questions" && (options.yes ? !behind.length || !isAtALink(options) : behind.length > 1)) return false; // only what goes to a link needs a yes, and what stands behind it says what it was for
  const { words: [least, most] = [0, 0], options: its = [] } = KNOWN[word]!;
  return behind.length >= least && behind.length <= most && said.every((option) => its.includes(option));
}

const isAtALink = (options: Options) => options["at-the-link"] === true || options.of !== undefined;

/** What somebody has typed. Nothing, when there is a word with "--" that the wiki doesn't know, or one that says nothing. */
function typedIn(args: string[]): Typed | null {
  try {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { ...OPTIONS, help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" } } });
    const { help, version, ...options } = values;
    return { word: help ? "help" : version ? "version" : (positionals[0] ?? ""), behind: positionals.slice(1), options };
  } catch {
    return null;
  }
}

/** Where a shared wiki listens. Somebody types a port, or "127.0.0.1:4747". */
function placeIn(says = "4747"): { host: string; port: number } | null {
  const m = /^(?:(\d{1,3}(?:\.\d{1,3}){3}):)?(\d{1,5})$/.exec(says);
  return m && Number(m[2]) < 65_536 ? { host: m[1] ?? EVERY_WAY_IN, port: Number(m[2]) } : null;
}

/** Without the signs that would do something to a terminal, and without what no terminal shows. */
const harmless = (text: string) => onlySeen(text.replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, ""));
