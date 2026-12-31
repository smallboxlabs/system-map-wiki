// What somebody types in a terminal, or a team's build does: open the wiki, share it with a team, check the map, begin with one, ask, or get a link to it.

import path from "node:path";
import { parseArgs } from "node:util";
import { onlySeen, read, readQuestions, type Remark } from "../core/index.ts";
import { copyOfOurs, findProject, openProject, whichVersion } from "../files/index.ts";
import { EVERY_WAY_IN, openDoor, THIS_COMPUTER } from "../server/index.ts";
import { type Around, some } from "./around.ts";
import { addOn, WHAT_IT_GIVES } from "./add-on.ts";
import { questionsAtTheLink } from "./at-the-link.ts";
import { init, WHAT_IT_DOES } from "./init.ts";
import { copyOne, fetchMap, fetchTheirs, link, links, linksForAProgram, open, openOne, showLinkToAsk, takeBack } from "./links.ts";
import { onThePictures } from "./look.ts";
import { questions, WHAT_A_FILE_SAYS } from "./questions.ts";
import { save } from "./save.ts";

const USUAL = "X-Forwarded-User"; // the name that many logins give to that header

const HOW = `How it goes:

  npx system-map-wiki         opens the wiki of this project for you, and says at which address
  npx system-map-wiki init    ${WHAT_IT_DOES}
  npx system-map-wiki share   opens it for your team: for everybody who can reach this computer
  npx system-map-wiki check   says what is wrong with the map: which file, which line, and what to write instead
  npx system-map-wiki link    gives you a link to the map, for somebody who can't open your wiki
  npx system-map-wiki add-on  ${WHAT_IT_GIVES}

A link shows what would go, and nothing goes before a yes. The map is locked on this computer first, and only the link opens it. The next time, the
same link gets the new version. What you type behind it says how it goes:

  --look                opens the page as others will see it, and sends nothing
  --with-answers        sends who has asked and what people have answered, too. Without it only the questions go
  --without-questions   sends no questions either
  --to-try              lets everybody who opens it ask and answer, each on their own page, where nobody else sees it

And around that:

  npx system-map-wiki links                shows what you have sent, and the short name of each. Behind a short name it shows that link,
                                           with --open behind that it opens the map in your browser instead, and with --copy the link
                                           goes into your clipboard. With --to-ask it is the link with which people can also ask there
  npx system-map-wiki take-back            takes the map of this project back, or the ones whose short names you type behind it. With
                                           --to-ask only the link to ask goes, and what was asked with it
  npx system-map-wiki open                 asks for a link that somebody has sent you, and opens it on this computer
  npx system-map-wiki fetch                asks for one, too, and brings the files of that map into this folder, so you can go on with it
  npx system-map-wiki fetch <short name>   does that with a map that you have sent yourself

The hub keeps only the last version of a map. To keep one yourself, or to give all of it to an AI, there is a file:

  npx system-map-wiki save                 puts the whole map into one file of plain text, and sends nothing. Behind it you can say what the
                                           file is called, and --with-answers and --without-questions work as with a link
  npx system-map-wiki open <file>          opens such a file as a map, and "fetch <file>" brings the files of that map into this folder

What people do on the page, an AI or another program can do with a command, on the computer where the questions stand. And "links --json" gives it the
list of what you have sent, without the links:

  npx system-map-wiki questions            gives everything that has been asked and answered
  npx system-map-wiki questions <file>     does what stands in that file, all of it or nothing, and then the file goes:

${WHAT_A_FILE_SAYS.replace(/^/gm, "  ")}

What people have asked at a link stands there, and not on your computer. The same command reads it, and does there what a file says, after a yes:

  npx system-map-wiki questions --at-the-link           at the link that this map has, or that it came with
  npx system-map-wiki questions --of <short name>       at the link of another map that you have sent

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

export async function run(args: string[], around: Around): Promise<number> {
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
    if (word === "init") return (await init(told, isYes)) ? FINE : WRONG;
    if (word === "add-on") return addOn(told) ? FINE : WRONG;
    if (word === "open") return (await open(told, behind[0])) ? FINE : WRONG;
    if (word === "links" && options.json) return (await linksForAProgram(told)) ? FINE : WRONG;
    if (word === "links" && options.open) return (await openOne(told, behind[0]!)) ? FINE : WRONG;
    if (word === "links" && options.copy) return (await copyOne(told, behind[0]!, options["to-ask"] ?? false)) ? FINE : WRONG;
    if (word === "links" && options["to-ask"]) return (await showLinkToAsk(told, behind[0]!)) ? FINE : WRONG;
    if (word === "fetch") return (await (behind[0] === undefined || isAFile(behind[0]) ? fetchTheirs(told, behind[0]) : fetchMap(told, behind[0], isYes))) ? FINE : WRONG;
    const folder = findProject(around.folder);
    if (word === "links") return (await links(folder === null ? null : openProject(folder), told, behind)) ? FINE : WRONG;
    if (word === "take-back") return (await takeBack(folder === null ? null : openProject(folder), told, behind, { isYes, toAsk: options["to-ask"] ?? false })) ? FINE : WRONG;
    if (word === "questions" && isAtALink(options)) return (await questionsAtTheLink(folder === null ? null : openProject(folder), told, behind[0], { of: options.of, isYes, yesTo: behind[1] })) ? FINE : WRONG;
    if (folder === null && word === "") {
      const { addresses } = await openDoor({ files: openProject(copyOfOurs()), today: around.today });
      say(`There is no map in this folder yet. So this is the one of the app itself, and it says how the app works. It is a copy, so you can try everything there:\n\n  ${addresses[0]}\n\nOnly this computer can open it, and what you write there is gone when you close it with Ctrl+C.\n${BEGIN}`);
      return FINE;
    }
    if (folder === null) {
      complain(`There is no map in this folder, or in one above it. A map is a folder called system-map, with a map.json and a folder for its parts.\n${BEGIN}`);
      return WRONG;
    }
    const files = openProject(folder);
    const talk = options["with-answers"] ? "all" : options["without-questions"] ? "none" : "questions";
    if (word === "save") return (await save(files, told, { as: behind[0], talk })) ? FINE : WRONG;
    if (word === "link") {
      return (await link(files, told, { isYes, yesTo: behind[0], isLook: options.look ?? false, talk, toTry: options["to-try"] ?? false, insteadOf: options["instead-of"], hub: options.hub })) ? FINE : WRONG;
    }
    if (word === "questions") return (await questions(files, told, behind[0])) ? FINE : WRONG;
    const texts = await files.read();
    const { map, wrong, look: atThePages } = read(texts.map);
    if (word === "") {
      const { addresses } = await openDoor({ files, today: around.today });
      say(`${map.name}\n\n  ${addresses[0]}\n\nOnly this computer can open it. How to share it with your team, with a login or without one: npx system-map-wiki help\nWhen a file of the map changes, the page follows by itself. Ctrl+C closes it.`);
      return FINE;
    }
    if (word === "share") {
      const { addresses } = await openDoor({ files, today: around.today, shared: true, ...place, ...(namesFrom && { namesFrom }) });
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
    const look = [...atThePages, ...(wrong.length ? [] : onThePictures(map, texts.map["places.json"]))];
    const list = (of: Remark[]) => of.map((r) => `${path.relative(around.folder, path.join(folder, "system-map", r.file))}:${r.line}  ${r.says}`).join("\n");
    say(wrong.length ? `${some(wrong.length, "mistake")}:\n${list(wrong)}` : `The map holds together: ${some(map.parts.length, "part")}, ${some(map.arrows.length, "arrow")} and ${some(map.events.length, "event")}.`);
    if (look.length) say(`\n${some(look.length, "thing")} worth a look, and no mistake:\n${list(look)}`);
    return wrong.length ? WRONG : FINE;
  } catch (e) {
    complain(e instanceof Error ? e.message : String(e));
    return WRONG;
  }
}

/** What a header can be called. Never one in which a password or a key stands: that would be on the page for everybody. */
const NAMES_A_HEADER = /^(?!.*(?:authorization|cookie))[\w-]+$/i;

type Options = { yes?: boolean; "names-from"?: string; look?: boolean; "with-answers"?: boolean; "without-questions"?: boolean; "to-try"?: boolean; "instead-of"?: string; hub?: string; open?: boolean; copy?: boolean; json?: boolean; "to-ask"?: boolean; "at-the-link"?: boolean; of?: string };
type Typed = { word: string; behind: string[]; options: Options };

/** What can stand behind each word: how many more words, at least and at most, and which options. */
const KNOWN: Record<string, { words?: [number, number]; options?: (keyof Options)[] }> = {
  "": {},
  init: { options: ["yes"] },
  "add-on": {},
  share: { words: [0, 1], options: ["names-from"] },
  check: {},
  questions: { words: [0, 2], options: ["at-the-link", "of", "yes"] },
  link: { words: [0, 1], options: ["yes", "look", "with-answers", "without-questions", "to-try", "instead-of", "hub"] },
  links: { words: [0, 1000], options: ["open", "copy", "json", "to-ask"] },
  "take-back": { words: [0, 1000], options: ["yes", "to-ask"] },
  fetch: { words: [0, 1], options: ["yes"] },
  open: { words: [0, 1] },
  save: { words: [0, 1], options: ["with-answers", "without-questions"] },
};

const isALink = (said: string) => /#|%23|:\/\//.test(said);
/** A short name has only letters and digits in it, and the name of a file ends with a dot and something more. */
const isAFile = (said: string) => /[./\\]/.test(said) && !isALink(said);

function isKnown({ word, behind, options }: Typed): boolean {
  if (!Object.hasOwn(KNOWN, word)) return false;
  if (word === "link" && behind.length && !options.yes) return false; // what stands behind it says what a yes was for
  if (word === "links" && Object.keys(options).length && ([options.open, options.copy, options.json].filter(Boolean).length > 1 || (options["to-ask"] && (options.open || options.json)) || behind.length !== (options.json ? 0 : 1))) return false; // one map opens, or one link is copied, and a program gets the whole list
  if (word === "questions" && (options.yes ? !behind.length || !isAtALink(options) : behind.length > 1)) return false; // only what goes to a link needs a yes, and what stands behind it says what it was for
  const { words: [least, most] = [0, 0], options: its = [] } = KNOWN[word]!;
  return behind.length >= least && behind.length <= most && (Object.keys(options) as (keyof Options)[]).every((option) => its.includes(option));
}

const isAtALink = (options: Options) => options["at-the-link"] === true || options.of !== undefined;

/** What somebody has typed. Nothing, when there is a word with "--" that the wiki doesn't know, or one that says nothing. */
function typedIn(args: string[]): Typed | null {
  try {
    const { values, positionals } = parseArgs({
      args, allowPositionals: true,
      options: {
        help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" }, yes: { type: "boolean", short: "y" }, "names-from": { type: "string" }, look: { type: "boolean" }, "with-answers": { type: "boolean" },
        "without-questions": { type: "boolean" }, "to-try": { type: "boolean" }, "instead-of": { type: "string" }, hub: { type: "string" }, open: { type: "boolean" }, copy: { type: "boolean" }, json: { type: "boolean" },
        "to-ask": { type: "boolean" }, "at-the-link": { type: "boolean" }, of: { type: "string" },
      },
    });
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
