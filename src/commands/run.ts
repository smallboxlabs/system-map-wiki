// What somebody types in a terminal, or a team's build does: open the wiki, share it with a team, or check the map.

import path from "node:path";
import { parseArgs } from "node:util";
import { read, readQuestions, type Remark } from "../core/index.ts";
import { findProject, openProject } from "../files/index.ts";
import { EVERY_WAY_IN, openDoor, THIS_COMPUTER } from "../server/index.ts";

/** Where a command is run: it is told everything that isn't in the project. */
export type Around = { folder: string; today: () => string; say: (text: string) => void; complain: (text: string) => void };

const USUAL = "X-Forwarded-User"; // the name that many logins give to that header

const HOW = `How it goes:

  system-map-wiki         opens the wiki of this project for you, and says at which address
  system-map-wiki share   opens it for your team: for everybody who can reach this computer
  system-map-wiki check   says what is wrong with the map: which file, which line, and what to write instead

A shared wiki stands at port 4747, or at the one you type behind it: share 8080. And you choose where the names come from:

  system-map-wiki share
    Everybody who can reach this computer gets in, and can read, ask, answer and delete. They type a name, and nobody checks it. That is for a
    network that you trust.

  system-map-wiki share ${THIS_COMPUTER}:4747 --names-from ${USUAL}
    Your team's own login says who somebody is, and nobody can write under another name. The login stands on the same computer and sends
    people on to this address, so nobody in the network can go around it. Behind --names-from stands the header in which it passes the name on,
    and yours may call it something else. If it passes none on, leave that part out: then names are typed there too.`;

const [FINE, WRONG, NOT_LIKE_THIS] = [0, 1, 2];

export async function run(args: string[], around: Around): Promise<number> {
  const say = (text: string) => around.say(harmless(text));
  const complain = (text: string) => around.complain(harmless(text));

  const typed = typedIn(args);
  if (typed?.word === "help") {
    say(HOW);
    return FINE;
  }
  const place = placeIn(typed?.at);
  const isShare = typed?.word === "share";
  if (!typed || !["", "share", "check"].includes(typed.word) || typed.more || (!isShare && (typed.at ?? typed.namesFrom) !== undefined) || !place) {
    complain(`"system-map-wiki ${args.join(" ")}" isn't anything it knows.\n\n${HOW}`);
    return NOT_LIKE_THIS;
  }
  const { word, namesFrom } = typed;
  if (namesFrom !== undefined && !NAMES_A_HEADER.test(namesFrom)) {
    complain(`"${namesFrom}" is no place for a name. Take the header in which your login says who has signed in, such as ${USUAL}.`);
    return NOT_LIKE_THIS;
  }
  if (namesFrom !== undefined && place.host !== THIS_COMPUTER) {
    complain(`Names from a login count only when nobody in the network can go around it. So the wiki has to stand behind it on the same computer:\n\n  system-map-wiki share ${THIS_COMPUTER}:${place.port} --names-from ${namesFrom}`);
    return NOT_LIKE_THIS;
  }

  const folder = findProject(around.folder);
  if (folder === null) {
    complain("There is no map in this folder, or in one above it. A map is a folder called system-map, with a map.json and a folder for its parts.");
    return WRONG;
  }
  try {
    const files = openProject(folder);
    const texts = await files.read();
    const { map, wrong, look } = read(texts.map);
    if (word === "") {
      const { addresses } = await openDoor({ files, today: around.today });
      say(`${map.name}\n\n  ${addresses[0]}\n\nOnly this computer can open it. How to share it with your team, with a login or without one: system-map-wiki help\nWhen a file of the map changes, the page follows by itself. Ctrl+C closes it.`);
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
        : "Names are typed, and nobody checks them. When your team has a login, they can come from there: system-map-wiki help says how.";
      const before = readQuestions(texts.questions).questions.length; // somebody may have written them when nobody else could read them
      const old = before ? `\n${some(before, "question")} from before ${before === 1 ? "is" : "are"} open to everybody who gets in.` : "";
      const write = `\nWrite the address that people open into system-map/map.json, such as "wiki": "${others ? addresses[0] : "https://map.our-team.example"}". ${map.keptBy} gets the questions from there, and the wiki doesn't open at an address that it doesn't know.`;
      say(`${map.name}\n\n${first.map((address) => `  ${address}`).join("\n")}\n\n${listens}${who}${old}\n${names}${map.wiki ? "" : write}\nWhen a file of the map changes, every open page follows by itself. Ctrl+C closes it.`);
      return FINE;
    }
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

/** What somebody has typed. Nothing, when there is a word with "--" that the wiki doesn't know, or one that says nothing. */
function typedIn(args: string[]): { word: string; at: string | undefined; more: boolean; namesFrom: string | undefined } | null {
  try {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { help: { type: "boolean", short: "h" }, "names-from": { type: "string" } } });
    return { word: values.help ? "help" : (positionals[0] ?? ""), at: positionals[1], more: positionals.length > 2, namesFrom: values["names-from"] };
  } catch {
    return null;
  }
}

/** Where a shared wiki listens. Somebody types a port, or "127.0.0.1:4747". */
function placeIn(says = "4747"): { host: string; port: number } | null {
  const m = /^(?:(\d{1,3}(?:\.\d{1,3}){3}):)?(\d{1,5})$/.exec(says);
  return m && Number(m[2]) < 65_536 ? { host: m[1] ?? EVERY_WAY_IN, port: Number(m[2]) } : null;
}

const some = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Without the signs that would do something to a terminal, or turn the direction of the words round. */
const harmless = (text: string) => text.replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, "");
