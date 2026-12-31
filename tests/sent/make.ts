// Locks an example and a list as the app does it today, and writes them beside this file: node tests/sent/make.ts 2026-12-30
// It is only needed when the way in which a map is locked or written down has changed. The files that stand here already are never made again.

import { writeFileSync } from "node:fs";
import path from "node:path";
import { atALink, type Deed, read, readQuestions, stepsFor } from "../../src/core/index.ts";
import { atTheLink, HUB, type Link, type Piece, readLink, whatIsMine } from "../../src/links/index.ts";
import { aHub } from "../a-hub.ts";
import { askedIn, oldAndNew } from "../maps.ts";

const day = process.argv[2]!;
const own = "HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu"; // no key of anybody
const questions = askedIn("examples/old-and-new");
const { map } = read(oldAndNew);

const hub = await aHub();
const mine = whatIsMine(own, { address: hub.address });
const address = await mine.addressOf("6Tn4GkB");
await mine.send(address, map.name, { day, map: oldAndNew, questions }, { isNew: true });

// two links to ask: the first one was thrown away, and with the second one two people ask and answer
await mine.linkToAsk(address);
await mine.throwAway(address);
const link = (await mine.linkToAsk(address))!;
const there = atTheLink(readLink(link) as Link);
const came = readQuestions(questions).questions;
let pieces: Piece[] = [];
async function says(deed: Deed & { who: string; words: string }) {
  const made = stepsFor(map, atALink(came, pieces), deed, { day, moment: "mxq1z8k0" });
  if ("cannot" in made) throw new Error(made.cannot);
  pieces = (await there.do(made.steps, pieces))!;
  return made.question!.id;
}
const id = await says({ at: `parts/${map.opens}`, who: "Marta", words: "How long do both of them run at the same time?" });
await says({ to: id, who: "Ben", words: "Until nobody opens the old one any more." });
await says({ to: id, who: "Marta", words: "Then somebody has to count that." });
await says({ to: came[0]!.id, who: "Ben", words: "Zoë knows that, and her note says 部屋." });
await atTheLink(readLink((await mine.linkToOpen(address)).link) as Link).saw(pieces.length - 1);
const its = hub.asking.get(`maps/${address}`)!;
const asked = {
  link: link.replace(hub.address, HUB), asks: its.asks, deletes: its.deletes, seen: its.seen,
  said: its.said.map((s) => ({ ...s, locked: s.locked.toString("base64") })),
  says: atALink(came, pieces).questions.filter((q) => q.answers.length).flatMap((q) => [q, ...q.answers].map(({ who, words }) => `${who}: ${words}`)),
};
const standsAt = Object.fromEntries([...hub.there].map(([at, { locked }]) => [at, locked.toString("base64")]));
await hub.close();

const has = { name: map.name, parts: map.parts.length, arrows: map.arrows.length, events: map.events.length, questions: came.length };
const what = `A map and a list, as somebody could have sent them on ${day}. Nobody changes this file: when it can't be opened any more, links that people have put somewhere open nothing.`;
writeFileSync(path.join(import.meta.dirname, `${day}.json`), `${JSON.stringify({ "what this is": what, day, own, address, says: has, standsAt, asked }, null, 2)}\n`, { flag: "wx" });
