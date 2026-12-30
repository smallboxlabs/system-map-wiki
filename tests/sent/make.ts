// Locks an example and a list as the app does it today, and writes them beside this file: node tests/sent/make.ts 2026-12-30
// It is only needed when the way in which a map is locked or written down has changed. The files that stand here already are never made again.

import { writeFileSync } from "node:fs";
import path from "node:path";
import { read, readQuestions } from "../../src/core/index.ts";
import { whatIsMine } from "../../src/links/index.ts";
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
const standsAt = Object.fromEntries([...hub.there].map(([at, { locked }]) => [at, locked.toString("base64")]));
await hub.close();

const says = { name: map.name, parts: map.parts.length, arrows: map.arrows.length, events: map.events.length, questions: readQuestions(questions).questions.length };
const what = `A map and a list, as somebody could have sent them on ${day}. Nobody changes this file: when it can't be opened any more, links that people have put somewhere open nothing.`;
writeFileSync(path.join(import.meta.dirname, `${day}.json`), `${JSON.stringify({ "what this is": what, day, own, address, says, standsAt }, null, 2)}\n`, { flag: "wx" });
