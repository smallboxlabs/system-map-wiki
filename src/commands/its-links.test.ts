// The links to one map, in a terminal: whoever has sent it sees them with their names, makes one more, copies one, and ends one without the others.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { aProject, type By, empty, lineIn, linkIn, type, works } from "../../tests/a-terminal.ts";
import { type Opened, openLink, readKey, readLink, whatIsMine } from "../links/index.ts";

const NAME = "An example: booking a meeting room";
const SENT_ON = `${NAME}, version 1, sent on 31 December 2026`;
const NOTHING_HERE = { cannot: expect.stringMatching(/^This link opens nothing any more\./) };

let hub: Hub;
let anna: By;
beforeEach(async () => {
  [hub, anna] = [await aHub(), { home: empty("Anna's home") }];
});
afterEach(() => hub.close());

/** Anna has sent the map of her project. */
async function sent() {
  const folder = aProject();
  const toRead = linkIn(await works(folder, ["link", "--hub", hub.address, "--yes"], anna));
  return { folder, toRead, short: new URL(toRead).pathname.slice(1, 8) };
}
async function opens(link: string) {
  const its = readLink(link);
  if ("cannot" in its) throw new Error(its.cannot);
  return openLink(its);
}
const canOpen = async (link: string) => !("cannot" in (await opens(link)));
const canAsk = async (link: string) => ((await opens(link)) as Opened).canAsk;
/** Somebody asks this at a link, on a computer of their own. */
async function asks(link: string, words: string) {
  const [folder, them] = [empty("a project"), { home: empty("a home"), pastes: link }];
  await works(folder, ["fetch"], them);
  writeFileSync(path.join(folder, "to-ask.json"), JSON.stringify([{ at: "parts/desk", who: "Ben", words }]));
  await works(folder, lineIn((await type(folder, ["questions", "to-ask.json", "--at-the-link"], them)).complains)!, them);
}
const wordsAt = async (short: string) => (JSON.parse(await works(empty("nowhere"), ["questions", "--of", short], anna)) as { questions: { who: string; words: string }[] }).questions.filter(({ who }) => who === "Ben").map(({ words }) => words);

describe("the links to one map [system-map: parts/commands, arrows/give-me-a-link]", () => {
  test("stand behind its short name, each with its name, what one can do with it, its last day, and how much came with it", async () => {
    const { short, toRead } = await sent();
    const whatElse = `One more, with a name of its own: npx system-map-wiki links ${short} --new "For the accountant"\nWith --to-ask people can also ask and answer with it, and with --until 2027-01-31 that is its last day.\nTo end one, so that it opens nothing any more: npx system-map-wiki links ${short} --end "For the accountant"`;
    expect(await works(empty("nowhere"), ["links", short], anna)).toBe(`${SENT_ON}. Whoever has one of these can open it:\n\n  to read\n  ${toRead}\n\n${whatElse}`);
    const toAsk = linkIn(await works(empty("nowhere"), ["links", short, "--to-ask"], anna));
    const guests = linkIn(await works(empty("nowhere"), ["links", short, "--new", "For the guests", "--to-ask", "--until", "2099-01-31"], { ...anna, today: "2027-01-02" }));
    await asks(guests, "Why?");
    expect(await works(empty("nowhere"), ["links", short], anna)).toBe(
      `${SENT_ON}. Whoever has one of these can open it:\n\n  to read\n  ${toRead}\n\n  to ask\n  ${toAsk}\n\n  For the guests: to read and ask, made on 2 January 2027, until 31 January 2099, 1 question came with it\n  ${guests}\n\n${whatElse}`,
    );
  });

  test("another program reads their names, and no link", async () => {
    const { short } = await sent();
    const guests = linkIn(await works(empty("nowhere"), ["links", short, "--new", "For the guests", "--until", "2099-01-31"], anna));
    const says = await works(empty("nowhere"), ["links", short, "--json"], anna);
    expect(JSON.parse(says)).toEqual({
      short, name: NAME, day: "2026-12-31", isAll: true,
      links: [
        { id: expect.stringMatching(/^[1-9A-HJ-NP-Za-km-z]{22}$/), name: "to read", isUsual: true, mayAsk: false, day: "2026-12-31", until: null, questions: 0, canEnd: true },
        { id: expect.any(String), name: "For the guests", isUsual: false, mayAsk: false, day: "2026-12-31", until: "2099-01-31", questions: 0, canEnd: true },
      ],
    });
    expect([says.includes(new URL(guests).hash.slice(1)), says.includes("http")]).toEqual([false, false]);
  });

  test("the usual one to ask is made once, and is the same each time. The one to read stays what it was", async () => {
    const { short, toRead } = await sent();
    const says = await works(empty("nowhere"), ["links", short, "--to-ask"], anna);
    const toAsk = linkIn(says);
    expect(says).toBe(`Whoever has this link can read the map, ask and answer there, and read what others have asked:\n\n  ${SENT_ON}\n  ${toAsk}\n\nWhat has been asked: npx system-map-wiki questions --of ${short}\nWhen somebody asks nonsense with it, end it: npx system-map-wiki links ${short} --end "to ask"`);
    expect(linkIn(await works(empty("nowhere"), ["links", short, "--to-ask"], anna))).toBe(toAsk);
    expect([toAsk === toRead, await canAsk(toAsk), await canAsk(toRead)]).toEqual([false, true, false]);
  });
});

describe("one more link, with a name [system-map: parts/commands]", () => {
  test("opens the same map, and says for whom it is only to whoever has sent it", async () => {
    const { short } = await sent();
    const says = await works(empty("nowhere"), ["links", short, "--new", "  For the\taccountant "], anna);
    const link = linkIn(says);
    expect(says).toBe(`Whoever has this link can read the map. Only you see its name:\n\n  For the accountant\n  ${link}\n\nWhen it isn't needed any more: npx system-map-wiki links ${short} --end "For the accountant"`);
    expect([await canOpen(link), await canAsk(link)]).toEqual([true, false]);
    const toAsk = await works(empty("nowhere"), ["links", short, "--new", "For the guests", "--to-ask", "--until", "2099-01-31"], anna);
    expect(toAsk).toContain("Whoever has this link can read the map, ask and answer there, and read what others have asked. Its last day is 31 January 2099. Only you see its name:");
    expect(await canAsk(linkIn(toAsk))).toBe(true);
    expect(JSON.stringify([...hub.there.values()].map(({ locked: _, ...its }) => its))).not.toMatch(/accountant|guests/); // the hub can't read it
    expect(hub.heard.map((h) => h.url + h.body.toString("latin1")).join()).not.toMatch(/accountant|guests/);
  });

  test("a name that nobody could tell from another one isn't taken, and neither is none, or a very long one", async () => {
    const { short } = await sent();
    await works(empty("nowhere"), ["links", short, "--new", "For the guests"], anna);
    for (const name of ["To read", "to ask", "for the GUESTS"]) expect(await type(empty("nowhere"), ["links", short, "--new", name], anna)).toEqual({ status: 1, says: "", complains: `There is a link called "${name}" already, so nobody could tell them apart. Give this one another name.` });
    expect(await type(empty("nowhere"), ["links", short, "--new", " "], anna)).toEqual({ status: 1, says: "", complains: "Say for whom it is, so that you know later which one to end." });
    expect((await type(empty("nowhere"), ["links", short, "--new", "ü".repeat(61)], anna)).complains).toBe("A name has 60 letters at most.");
    expect((await type(empty("nowhere"), ["links", short, "--new", "ü".repeat(60)], anna)).status).toBe(0);
  });

  test("another program hands over the name as a line, so nothing in it can be taken for a command", async () => {
    const { short } = await sent();
    const says = await works(empty("nowhere"), ["links", short, "--new", "-", "--to-ask"], { ...anna, pastes: `R&D "50%" --yes` });
    expect(says).toContain(`Only you see its name:\n\n  R&D "50%" --yes\n`);
    expect(await canAsk(linkIn(says))).toBe(true);
    expect(await type(empty("nowhere"), ["links", short, "--new", "-"], anna)).toEqual({ status: 1, says: "", complains: "Say for whom it is, so that you know later which one to end." });
  });

  test("after its last day it opens nothing. That day is one that is there, and that isn't over", async () => {
    const { short } = await sent();
    const heard = hub.heard.length;
    for (const [day, why] of [["31.1.2027", `"31.1.2027" is no day. Write it like this: 2026-12-31`], ["2027-02-29", `"2027-02-29" is no day. Write it like this: 2026-12-31`], ["2026-12-30", "30 December 2026 is over already, so this link would open nothing."]])
      expect(await type(empty("nowhere"), ["links", short, "--new", "For Ben", "--until", day!], anna)).toEqual({ status: 1, says: "", complains: why });
    expect(hub.heard).toHaveLength(heard);
    expect(await works(empty("nowhere"), ["links", short, "--new", "For today", "--until", "2026-12-31"], anna)).toContain("Its last day is 31 December 2026.");
    const link = linkIn(await works(empty("nowhere"), ["links", short, "--new", "For Ben", "--until", "2099-01-31"], anna));
    expect(await canOpen(link)).toBe(true);
    const its = hub.there.get(`maps/${new URL(link).pathname.slice(1)}`)!.ways.at(-1)!;
    its.until = Math.floor(Date.now() / 86_400_000) - 1;
    expect(await opens(link)).toEqual(NOTHING_HERE);
    expect(await works(empty("nowhere"), ["links", short], anna)).not.toContain("For Ben");
  });

  test("goes into the clipboard, also when it is made, and then nothing says it", async () => {
    const { short, toRead } = await sent();
    const copied: string[] = [];
    const by = { ...anna, copy: async (text: string) => void copied.push(text) };
    const copies = async (...more: string[]) => works(empty("nowhere"), ["links", short, "--copy", ...more], by);
    expect(await copies("--new", "For the guests", "--to-ask")).toBe(`The link "For the guests" is made and copied. Whoever has it can read the map, ask and answer there, and read what others have asked.`);
    expect(await copies("--called", "for the guests")).toBe(`The link to "${NAME}" with the name "For the guests" is copied. Whoever has it can read the map, and ask and answer there.`);
    expect(await copies()).toBe(`The link to "${NAME}" is copied. Whoever has it can read the map.`);
    expect(await copies("--to-ask")).toBe(`The link to "${NAME}" is copied. Whoever has it can read the map, and ask and answer there.`);
    expect(await copies("--called", "to ask")).toBe(`The link to "${NAME}" is copied. Whoever has it can read the map, and ask and answer there.`);
    const [guests, again, read, ask, asked] = copied;
    expect([guests === again, read === toRead, ask === asked, new Set(copied).size]).toEqual([true, true, true, 3]);
    expect(await Promise.all([guests, ask].map((link) => canAsk(link!)))).toEqual([true, true]);
    expect(await type(empty("nowhere"), ["links", short, "--copy", "--called", "For Ben"], by)).toMatchObject({ status: 1, complains: `There is no link called "For Ben" to this map. All of them: npx system-map-wiki links ${short}` });
    expect(await type(empty("nowhere"), ["links", short, "--copy", "--to-ask"], anna)).toMatchObject({ status: 1, says: "", complains: expect.stringContaining("No program here could copy it.") });
  });
});

describe("a link ends, and no other one [system-map: parts/commands, arrows/keep-this-locked-map]", () => {
  test("after a yes it opens nothing, and all others open the map as before", async () => {
    const { short, toRead } = await sent();
    const [toAsk, guests, ben] = [["--to-ask"], ["--new", "For the guests"], ["--new", "For Ben", "--to-ask"]].map((which) => () => works(empty("nowhere"), ["links", short, ...which], anna).then(linkIn));
    const [ask, theirs, bens] = [await toAsk!(), await guests!(), await ben!()];
    const what = `This link would open nothing any more, for nobody. All others stay as they are:\n\n  ${SENT_ON}\n  For the guests: to read, made on 31 December 2026`;
    expect(await works(empty("nowhere"), ["links", short, "--end", "for the guests"], { ...anna, answers: false })).toBe(`${what}\n\nEnd it?\nNothing has changed.`);
    const nobody = await type(empty("nowhere"), ["links", short, "--end", "For the guests"], anna);
    expect([nobody.status, nobody.says, nobody.complains]).toEqual([1, what, expect.stringMatching(/^Nobody is here to say yes\. Nothing has changed\. After/)]);
    expect(await canOpen(theirs)).toBe(true);
    const line = lineIn(nobody.complains)!.map((word) => word.replaceAll(`"`, ""));
    expect(line).toEqual(["links", short, "--end", expect.stringMatching(/^[1-9A-HJ-NP-Za-km-z]{22}$/), "--yes"]); // its id, because a name can have anything in it
    expect(await works(empty("nowhere"), line, anna)).toBe(`${what}\n\nIt has ended. What somebody has seen or copied by now, nobody can take back.`);
    expect(await opens(theirs)).toEqual(NOTHING_HERE);
    expect(await Promise.all([toRead, ask, bens].map(canOpen))).toEqual([true, true, true]);
    expect(await type(empty("nowhere"), ["links", short, "--end", "For the guests", "--yes"], anna)).toMatchObject({ status: 1, complains: `There is no link called "For the guests" to this map. All of them: npx system-map-wiki links ${short}` });
  });

  test("the usual ones can end, too, and the next one is another one. A new version goes to whoever still has a link", async () => {
    const { folder, short, toRead } = await sent();
    const guests = linkIn(await works(folder, ["links", short, "--new", "For the guests"], anna));
    await works(folder, ["links", short, "--end", "to read", "--yes"], anna);
    const says = await works(folder, ["link", "--yes"], anna);
    expect(says).toContain(`Version 2 stands there now, for everybody who has a link to it. The usual one to read has ended. All that there are: npx system-map-wiki links ${short}`);
    expect([await opens(toRead), await opens(guests)]).toEqual([NOTHING_HERE, { canAsk: false, canDelete: false, sent: expect.objectContaining({ number: 2 }) }]);
    await works(folder, ["links", short, "--end", "For the guests", "--yes"], anna);
    expect(await works(folder, ["links", short], anna)).toContain(`version 2, sent on 31 December 2026. Nobody has a link to it, because all of them have ended.`);
    const copied: string[] = [];
    await works(folder, ["links", short, "--copy"], { ...anna, copy: async (text) => void copied.push(text) });
    expect([copied[0] === toRead, await canOpen(copied[0]!)]).toEqual([false, true]);
  });

  test("what was asked with it stays, or goes with it when somebody wants that", async () => {
    const { short } = await sent();
    const [guests, ben] = [linkIn(await works(empty("nowhere"), ["links", short, "--new", "For the guests", "--to-ask"], anna)), linkIn(await works(empty("nowhere"), ["links", short, "--new", "For Ben", "--to-ask"], anna))];
    await asks(guests, "Nonsense?");
    await asks(ben, "Why?");
    const stays = await works(empty("nowhere"), ["links", short, "--end", "For Ben"], { ...anna, answers: true });
    expect(stays).toContain("made on 31 December 2026, 1 question came with it\n\nWhat was asked with it stays. When that should go, too: --with-questions\n");
    expect([await wordsAt(short), await opens(ben)]).toEqual([["Nonsense?", "Why?"], NOTHING_HERE]);
    const goes = await type(empty("nowhere"), ["links", short, "--end", "For the guests", "--with-questions"], anna);
    expect(goes.says).toContain("\n\nThe question that came with it goes, too, with everything that people have answered there.");
    expect(goes.complains).toMatch(/ --with-questions --yes$/);
    await works(empty("nowhere"), ["links", short, "--end", "For the guests", "--with-questions", "--yes"], anna);
    expect(await wordsAt(short)).toEqual(["Why?"]);
  });

  test("when two have the same name, because two computers have made them, somebody says which one", async () => {
    const { short, toRead } = await sent();
    const its = readKey(readFileSync(path.join(anna.home!, ".system-map-wiki-key.json"), "utf8")) as Exclude<ReturnType<typeof readKey>, { cannot: string }>;
    const both = [1, 2].map(async () => whatIsMine(its.key, its.hub).newLink(new URL(toRead).pathname.slice(1), { name: "For Ben", mayAsk: false, until: null }));
    const [one, two] = (await Promise.all(both)) as [string, string];
    const { status, complains } = await type(empty("nowhere"), ["links", short, "--end", "for ben", "--yes"], anna);
    const ids = [...complains.matchAll(/^ {2}([1-9A-HJ-NP-Za-km-z]{22}) {2}For Ben: to read, /gm)].map(([, id]) => id!);
    expect([status, complains.split("\n")[0], ids.length]).toEqual([1, `Two links are called "for ben". Say which one you mean with its id in place of the name:`, 2]);
    await works(empty("nowhere"), ["links", short, "--end", ids[0]!, "--yes"], anna);
    expect((await Promise.all([one, two, toRead].map(canOpen))).filter(Boolean)).toHaveLength(2);
  });

  test("when the hub breaks off in the middle, it opens nothing all the same, and the rest comes the next time", async () => {
    const { short, toRead } = await sent();
    const guests = linkIn(await works(empty("nowhere"), ["links", short, "--new", "For the guests"], anna));
    const whole = hub.break("before", 3, (method, at) => method === "PUT" && at.endsWith("/ways"));
    const half = await type(empty("nowhere"), ["links", short, "--end", "For the guests", "--yes"], anna);
    whole();
    expect([half.status, half.complains]).toEqual([1, expect.stringMatching(/^Only the new key for the map is still missing, and it comes the next time you look at its links\. The hub doesn't answer\./)]);
    expect(half.says).toContain("\nIt has ended.");
    const its = () => hub.there.get(`maps/${new URL(toRead).pathname.slice(1)}`)!;
    expect([await opens(guests), await canOpen(toRead), its().isDue]).toEqual([NOTHING_HERE, true, true]);
    expect(await works(empty("nowhere"), ["links", short], anna)).not.toContain("For the guests");
    expect([its().isDue, its().lock, await canOpen(toRead)]).toEqual([false, 2, true]);
  });
});

describe("where there is no such thing", () => {
  test("an older hub knows one link to each map, and says so [system-map: arrows/open-this-link]", async () => {
    const older = await aHub({ older: true });
    const folder = aProject();
    const toRead = linkIn(await works(folder, ["link", "--hub", older.address, "--yes"], anna));
    const [short, host] = [new URL(toRead).pathname.slice(1, 8), new URL(older.address).host];
    const copied: string[] = [];
    const by = { ...anna, copy: async (text: string) => void copied.push(text) };
    for (const args of [["--to-ask"], ["--copy", "--to-ask"]]) expect(await type(folder, ["links", short, ...args], by)).toEqual({ status: 1, says: "", complains: `The hub at ${host} can't keep questions yet, so there is no link to ask.` });
    expect(await type(folder, ["links", short, "--new", "For Ben"], by)).toEqual({ status: 1, says: "", complains: `The hub at ${host} knows only one link to each map, so there can't be another one yet.` });
    expect(await type(folder, ["links", short, "--end", "to read", "--yes"], by)).toEqual({ status: 1, says: "", complains: `The hub at ${host} knows only one link to each map, so it can't end alone. To take the map back: npx system-map-wiki take-back ${short}` });
    expect(linkIn(await works(folder, ["links", short], by))).toBe(toRead);
    await works(folder, ["links", short, "--copy"], by);
    expect(copied).toEqual([toRead]);
    const to: (string | null)[] = [];
    await works(folder, ["links", short, "--open"], { ...anna, browse: async (address) => void to.push((await fetch(address, { redirect: "manual" })).headers.get("location")) });
    expect(to).toEqual([toRead]);
    expect(JSON.parse(await works(folder, ["links", "--json"], by))).toMatchObject({ maps: [{ asked: null }] });
    expect((await type(folder, ["questions", "--of", short], by)).complains).toBe(`Nobody can ask at this map yet, because it has no link to ask. To get one: npx system-map-wiki links ${short} --to-ask`);
    await older.close();
  });

  test("a map that is gone has no links, and nobody else's has any", async () => {
    const { folder, short } = await sent();
    const them = { home: empty("Ben's home") };
    for (const more of [[], ["--new", "For Ben"], ["--end", "to read", "--yes"], ["--json"], ["--copy"]]) expect((await type(folder, ["links", short, ...more], them)).complains).toContain("Nobody has sent a map from this computer yet.");
    await works(folder, ["take-back", "--yes"], anna);
    for (const more of [[], ["--new", "For Ben"], ["--end", "to read", "--yes"], ["--json"]]) expect((await type(folder, ["links", short, ...more], anna)).complains).toBe(`"${short}" is no short name of a map that you have sent. All of them: npx system-map-wiki links`);
    expect(existsSync(path.join(folder, ".system-map-wiki/.link"))).toBe(false);
  });

  test("what somebody types wrong comes back with how it goes, and a 2", async () => {
    for (const args of [["links", "--to-ask"], ["links", "--new", "x"], ["links", "a", "--new"], ["links", "a", "b", "--new", "x"], ["links", "a", "--to-ask", "--open"], ["links", "a", "--to-ask", "--json"], ["links", "a", "b", "--to-ask"], ["links", "a", "--until", "2027-01-31"], ["links", "a", "--to-ask", "--until", "2027-01-31"], ["links", "a", "--called", "x"], ["links", "a", "--copy", "--called", "x", "--to-ask"], ["links", "a", "--with-questions"], ["links", "a", "--yes"], ["links", "a", "--new", "x", "--end", "y"], ["links", "a", "--end", "x", "--to-ask"], ["take-back", "a", "--to-ask"]])
      expect([args, await type(empty("here"), args, anna)]).toEqual([args, { status: 2, says: "", complains: expect.stringContaining(`--end "For the accountant"`) }]);
    expect(hub.heard).toEqual([]);
  });
});

/* ---------- days ---------- */

describe("the last day of a link, wherever somebody is", () => {
  const zone = process.env.TZ;
  afterAll(() => void (zone === undefined ? delete process.env.TZ : (process.env.TZ = zone)));
  test.each(["Pacific/Honolulu", "America/New_York", "UTC", "Europe/Copenhagen", "Asia/Kolkata", "Pacific/Kiritimati"])("in %s it is good until that day is over there, and is said as it was typed", async (where) => {
    process.env.TZ = where;
    const { short } = await sent();
    for (const day of ["2099-01-31", "2099-07-01"]) {
      const says = await works(empty("nowhere"), ["links", short, "--new", day, "--until", day], anna);
      expect([where, says]).toEqual([where, expect.stringContaining(`Its last day is ${day === "2099-01-31" ? "31 January" : "1 July"} 2099.`)]);
      const { links } = JSON.parse(await works(empty("nowhere"), ["links", short, "--json"], anna)) as { links: { name: string; until: string }[] };
      expect(links.find(({ name }) => name === day)!.until).toBe(day);
      const until = hub.there.get([...hub.there.keys()].find((at) => at.startsWith("maps/"))!)!.ways.at(-1)!.until!;
      const itsEnd = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8)), 23, 59, 59).getTime(); // the last second of that day, where they are
      expect(Math.floor(itsEnd / 86_400_000)).toBeLessThanOrEqual(until);
      expect((until + 1) * 86_400_000 - itsEnd).toBeLessThan(86_400_000 + 1_000); // and it isn't good for a day more than it has to
    }
  });
});
