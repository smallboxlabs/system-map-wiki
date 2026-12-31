// Locks an example and a list as the app does it today, and writes them beside this file: node tests/sent/make.ts 2026-12-30
// It is only needed when the way in which a map is locked or written down has changed. The files that stand here already are never made again.

import { writeFileSync } from "node:fs";
import path from "node:path";
import { atALink, type Deed, read, readQuestions, stepsFor } from "../../src/core/index.ts";
import { ASKING, atTheLink, type AtTheLink, firstKey, HUB, letItWait, type Link, MAY, newKey, newSpare, ownList, type Piece, readLink, sayYesThere, signerOf, whatIsMine } from "../../src/links/index.ts";
import { aMeeting, comeTo } from "../../src/links/meeting.ts";
import { ownFrom } from "../../src/links/spare.ts";
import { aHub, answersFor } from "../a-hub.ts";
import { askedIn, oldAndNew, roomBooking } from "../maps.ts";

const day = process.argv[2]!;
const spare = "PhNBmk2vAVNU3AbWKavfGF"; // no key of anybody
const [own, signer] = [await ownFrom(spare, 1), await signerOf(spare)];
const LONG_AFTER = 60_000; // a day in 2134
const questions = askedIn("examples/old-and-new");
const { map } = read(oldAndNew);

const hub = await aHub();
const isOver = answersFor(hub, HUB); // what somebody comes with is made for the name of the hub, too
const mine = whatIsMine(own, { address: HUB }, { signer, day: () => day });
const address = await mine.addressOf("6Tn4GkB");

// Somebody else keeps a map of what is inside the storage, and has given them a link for that box
const [others, BOX] = [whatIsMine(newKey(), { address: HUB }, { day: () => day }), "parts/storage"];
const inner = await others.newAddress();
await others.send(inner, read(roomBooking).map.name, { day, map: roomBooking, questions: {} }, { instead: null });
const inside = { [BOX]: (await others.newLink(inner, { name: `Inside "Storage" of "${map.name}"`, mayAsk: true, until: null }))! };
const withIts = { ...oldAndNew, "map.json": oldAndNew["map.json"]!.replace('"format": 1', '"format": 2'), [`${BOX}.md`]: oldAndNew[`${BOX}.md`]!.replace("---\n", `---\nmap: ${HUB}/${inner}, version 1\n`) };
const { link: toRead } = await mine.send(address, map.name, { day, map: withIts, questions, inside }, { instead: null });

// Two people ask and answer, each with another link. One of the links ends, and so the map gets another key. After that somebody goes on
const came = readQuestions(questions).questions;
let pieces: Piece[] = [];
async function says(link: string | AtTheLink, deed: Deed & { who: string; words: string }) {
  const there = typeof link === "string" ? atTheLink(readLink(link) as Link) : link;
  const made = stepsFor(map, atALink({ map, questions: came }, pieces), deed, { day, moment: "mxq1z8k0", version: 1 });
  if ("cannot" in made) throw new Error(made.cannot);
  pieces = (await there.do(made.steps, pieces))!;
  return made.question!.id;
}
const toAsk = (await mine.usualLink(address, true))!;
const guests = (await mine.newLink(address, { name: "Für die Gäste", mayAsk: true, until: LONG_AFTER }))!;
const ended = (await mine.newLink(address, { name: "For one afternoon", mayAsk: true, until: null }))!;
const id = await says(ended, { at: `parts/${map.opens}`, who: "Marta", words: "How long do both of them run at the same time?" });
await says(guests, { to: id, who: "Ben", words: "Until nobody opens the old one any more." });
await mine.endLink(address, (await mine.links(address)).find(({ link }) => link === ended)!.way, { withQuestions: false });
await says(toAsk, { to: id, who: "Marta", words: "Then somebody has to count that." });
await says(guests, { to: came[0]!.id, who: "Ben", words: "Zoë knows that, and her note says 部屋." });
// Somebody is on the list with a key of their own, and says something there. And an invitation waits for somebody else
const person = { own: newKey(), name: "Marta", may: MAY.read | MAY.ask | MAY.link };
const theirs = whatIsMine(person.own, { address: HUB }, { day: () => day });
const invites = async (name: string, may: number) => (await mine.invite(address, { name, may, from: "Anna", called: map.name, place: null }))!;
await theirs.sayYes(readLink(await invites(person.name, person.may)) as Link);
await mine.people(address);
await says(await theirs.questionsAt(address), { to: id, who: person.name, words: "I count that from now on." });
await (await mine.questionsAt(address)).saw(pieces.length - 1);
// Somebody else says yes in a browser, and has nothing else. The spare key is written down, a phone is connected, and another spare key waits for its day
const onlyThere = await firstKey();
const inABrowser = { spare: onlyThere.spare!, name: "Oskar", may: ASKING };
await sayYesThere(readLink(await invites(inABrowser.name, inABrowser.may)) as Link, onlyThere, { address: HUB }, day);
await mine.people(address);
await ownList(own, { address: HUB }).onPaper();
const phone = { key: newKey(), name: "Safari on an iPhone", day };
await mine.browsers.connect(phone);
const another = newSpare();
await letItWait(another, { own, nth: 1, signer }, { address: HUB });
await mine.look(await mine.all());
// And right now one more browser stands where it meets their computer
const meeting = { ...(await aMeeting()), comes: { key: newKey(), number: "046213", name: "Firefox on Windows" } };
await comeTo({ address: HUB }, meeting.open, meeting.comes);
const invitation = await invites("Zoë", MAY.read);

const whoGetsIn = (at: string) => {
  const { locked: _, opened: __, ...its } = hub.there.get(`maps/${at}`)!;
  return { ...its, said: its.said.map((s) => ({ ...s, locked: s.locked.toString("base64") })) };
};
const its = whoGetsIn(address);
for (const way of its.ways) if (way.kind === "invitation" || way.kind === "browser") way.until = LONG_AFTER; // so that they still get in in later years
const standsAt = Object.fromEntries([...hub.there].map(([at, { locked }]) => [at, locked.toString("base64")]));
isOver();
await hub.close();

const kept = {
  "what this is": `A map and a list, as somebody could have sent them on ${day}. Nobody changes this file: when it can't be opened any more, links that people have put somewhere open nothing.`,
  day, own, spare, address, person, inABrowser, phone, meeting, another: { spare: another, counts: its.ways.find(({ kind }) => kind === "owner")!.counts },
  says: { name: map.name, parts: map.parts.length, arrows: map.arrows.length, events: map.events.length, questions: came.length },
  standsAt,
  whoGetsIn: its,
  others: { [inner]: whoGetsIn(inner) },
  inside,
  links: { toRead, toAsk, "Für die Gäste": guests, ended, invitation },
  asked: atALink({ map, questions: came }, pieces).questions.filter((q) => q.answers.length).flatMap((q) => [q, ...q.answers].map(({ who, words }) => `${who}: ${words}`)),
};
writeFileSync(path.join(import.meta.dirname, `${day}.json`), `${JSON.stringify(kept, null, 2)}\n`, { flag: "wx" });
