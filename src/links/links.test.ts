// What somebody can count on who sends a map, takes it back or opens a link, tried with a hub that breaks off, answers late and says no.

import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, answersFor, asBefore, type Hub, sha256 } from "../../tests/a-hub.ts";
import { atTheLink, linkHere, type Memory, type Mine, newKey, openLink, ownList, readInvitation, readKey, readLink, type Sent, textOfKey, wasOpened, whatIsMine } from "./index.ts";
import { listName, madeOf, newName, opensCards, ownAt, theirs } from "./keys.ts";
import { byChance, fromBase64, inBase64, inBytes, KEY, OWN } from "./letters.ts";
import { HUB, linkAndBack, linkForThem, linkTo } from "./link.ts";
import { A_PIECE, lock, unlock, versionOf } from "./lock.ts";
import { ALL, MAY, textOfCard, textOfMap } from "./packets.ts";
import { aLink, linesOf, openBox, openList } from "./ways.ts";

const payments: Sent = { day: "2026-12-30", map: { "map.json": `{ "name": "Payments" }`, "parts/desk.md": "# The desk\n\nIt says yes once.\n" }, questions: { "why-7f3a.json": `{ "who": "Anna" }` } };
const later: Sent = { ...payments, day: "2027-01-04", questions: {} };
const NOTHING_HERE = { cannot: expect.stringContaining("This link opens nothing any more.") };
const TODAY = Math.floor(Date.now() / 86_400_000);

/** What one computer remembers of the maps that somebody has sent. */
const aComputer = () => {
  const files = new Map<string, string>();
  const memory: Memory = { all: async () => [...files.keys()], read: async (at) => files.get(at) ?? null, keep: async (at, text) => void (text === null ? files.delete(at) : files.set(at, text)) };
  return { files, memory, day: () => "2026-12-30" };
};

let hub: Hub;
let own: string;
let home: ReturnType<typeof aComputer>;
let mine: Mine;
beforeEach(async () => {
  hub = await aHub();
  own = newKey();
  home = aComputer();
  mine = whatIsMine(own, { address: hub.address }, home);
});
afterEach(() => hub.close());

/** Somebody sends a map for the first time. */
async function sends(name = "Payments", sent = payments, whose = mine) {
  const at = await whose.newAddress();
  return { at, link: (await whose.send(at, name, sent, { instead: null })).link! };
}
/** The same person, with the same key, on a computer that remembers nothing yet. */
const elsewhere = (its = hub, computer = aComputer()) => whatIsMine(own, { address: its.address }, computer);
/** With what they come to a map themselves. */
const mineAt = (at: string) => ownAt(own, hub.address, at);
const linkIn = (text: string) => {
  const link = readLink(text);
  if ("cannot" in link) throw new Error(link.cannot);
  return link;
};
/** The map that a link opens, or why it doesn't. */
const opens = async (link: string) => {
  const opened = await openLink(linkIn(link));
  return "cannot" in opened ? opened : opened.sent;
};
const isAMap = (_: string, path: string) => path.startsWith("/api/maps/");
const isTheList = (_: string, path: string) => path.startsWith("/api/lists/");
const isWritten = (method: string, path: string) => method === "PUT" && isAMap(method, path);
const names = async (whose = mine) => (await whose.all()).map((m) => m.name);
const mapsIn = (its: Hub) => [...its.there.keys()].filter((k) => k.startsWith("maps/")).map((k) => k.slice(5));
const there = (at: string, its = hub) => its.there.get(`maps/${at}`)!;
/** What stands in the hub for one map, as somebody hears it who looks at their list. */
const standsFor = async (at: string, whose = mine) => (await whose.look(await whose.all())).get(at)?.is;
const linkCalled = async (at: string, name: string, whose = mine) => (await whose.links(at)).find((link) => link.name === name)!;

/** The list of somebody, as a program of theirs reads and writes it. */
const listOf = async (whose: string) => theirs(whose, "lists", await listName(whose));
async function theList(): Promise<Record<string, unknown> & { maps: Record<string, unknown>[] }> {
  const { address, key } = await listOf(own);
  const its = await unlock(new Uint8Array(hub.there.get(`lists/${address}`)!.locked), key);
  if ("cannot" in its) throw new Error(its.cannot);
  return JSON.parse(its.text);
}
/** As another computer with the same key writes it. So it is newer than all that this one has seen, unless it says a number itself. */
async function writeTheList(list: object, its = hub) {
  const { address, key } = await listOf(own);
  its.there.set(`lists/${address}`, asBefore(Buffer.from(await lock(JSON.stringify({ number: 99, ...list }), key))));
}
/** The maps that a computer remembers. Their own list lies beside them. */
const remembered = ({ files }: { files: Map<string, string> }) => [...files.keys()].filter((name) => !name.startsWith("list-"));
/** A map as it was sent before there were numbers, and lists of who gets in: with the key of the map in its only link. */
async function fromBefore(its = hub) {
  const { address, key } = await theirs(own, "maps", newName());
  const locked = await lock(textOfMap(payments), key);
  its.there.set(`maps/${address}`, asBefore(Buffer.from(locked)));
  await writeTheList({ is: "list", maps: [{ address, name: "Payments", day: payments.day, version: await versionOf(locked) }] }, its);
  return { at: address, link: linkTo({ hub: its.address, address, secret: key }) };
}
/** The key with which a map is locked, as whoever has this link finds it. */
async function keyOf(at: string, link: string) {
  const { proof, opens } = await madeOf(linkIn(link).secret);
  const line = there(at).ways.find((way) => way.proof === sha256(proof))!;
  return (await openBox(at, line.way, line.lock, fromBase64(line.box), opens))!;
}

describe("somebody sends a map [system-map: arrows/give-me-a-link, events/somebody-gets-a-link]", () => {
  test("whoever has the link gets the map as it was sent, with its questions, the day and its number", async () => {
    const { at, link } = await sends();
    expect(link).toMatch(new RegExp(`^${hub.address}/${at}#[1-9A-HJ-NP-Za-km-z]{22}$`));
    expect(await openLink(linkIn(link))).toEqual({ sent: { ...payments, number: 1 }, canAsk: false, canDelete: false });
    expect(await mine.all()).toEqual([{ address: at, name: "Payments", day: "2026-12-30", number: 1, lock: 1 }]);
    expect(await mine.usualLink(at, false)).toBe(link);
    expect(await mine.get(at)).toEqual({ ...payments, number: 1 });
  });

  test("the hub never gets a key, and nothing that says what it is about [system-map: parts/links, parts/hub, arrows/keep-this-locked-map]", async () => {
    const { at, link } = await sends();
    const named = (await mine.newLink(at, { name: "For the accountant", mayAsk: true, until: null }))!;
    const { map, ask, list: cards } = (await openList(at, there(at) as never, await mineAt(at)))!.keys;
    await mine.look(await mine.all());
    for (const its of [link, named]) await opens(its);
    await mine.endLink(at, (await linkCalled(at, "For the accountant")).way, { withQuestions: false });
    await mine.takeBack([at]);
    expect(hub.heard.length).toBeGreaterThan(12);
    const list = await listOf(own);
    const { closed, knows } = (await mineAt(at)).opens;
    const keys = [linkIn(link).secret, linkIn(named).secret, map, ...Object.values(ask), cards!, list.key, (await madeOf(linkIn(named).secret)).opens];
    for (const { method, path, headers, body } of hub.heard) {
      const all = `${method} ${path} ${JSON.stringify(headers)} ${body.toString("latin1")}`;
      for (const secret of [own, closed, knows, ...keys, "Payments", "Anna", "desk", "accountant", "2026-12-30"]) expect(all).not.toContain(secret);
      for (const bytes of [...[own, closed, knows].map((key) => inBytes(key, OWN)!), ...keys.map((key) => inBytes(key, KEY)!)]) for (const its of [bytes, inBase64(bytes)]) expect(body.includes(Buffer.from(its as Uint8Array))).toBe(false);
    }
  });

  test("a new version keeps the link and gets the next number, and whoever has the link sees the new one", async () => {
    const { at, link } = await sends();
    await sends("Rooms");
    expect(await mine.send(at, "Payments, new", later, { instead: 1 })).toEqual({ link, number: 2 });
    expect(await opens(link)).toEqual({ ...later, number: 2 });
    expect((await mine.all()).map((m) => [m.name, m.day, m.number])).toEqual([["Payments, new", "2027-01-04", 2], ["Rooms", "2026-12-30", 1]]);
    expect(await mine.send(at, "Payments, new", payments, { instead: 2 })).toEqual({ link, number: 3 });
  });

  test("on another computer the same key is enough", async () => {
    const { at, link } = await sends();
    const other = elsewhere();
    expect((await other.all()).map((m) => m.address)).toEqual([at]);
    expect(await other.usualLink(at, false)).toBe(link);
    expect(await other.send(at, "Payments", later, { instead: 1 })).toEqual({ link, number: 2 });
    expect(await names(whatIsMine(newKey(), { address: hub.address }))).toEqual([]);
  });

  test("when several computers send something in the same moment, the list has all of it", async () => {
    const all = Array.from({ length: 8 }, (_, i) => `Map ${i}`);
    await Promise.all(all.map((name) => sends(name, payments, elsewhere())));
    expect((await names()).sort()).toEqual(all);
  });

  test("a map that is too large isn't sent, and stands on no list", async () => {
    const noise = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`parts/p${i}.md`, Array.from({ length: 850 }, () => newKey()).join("")]));
    await expect(sends("Too much", { ...payments, map: noise })).rejects.toThrow("This is too large for a link");
    await expect(sends("Too many", { ...payments, map: Object.fromEntries(Array.from({ length: 501 }, (_, i) => [`parts/p${i}.md`, ""])) })).rejects.toThrow("This is too large for a link");
    const long = "word ".repeat(8001);
    await expect(sends("Too long", { ...payments, map: { ...payments.map, "parts/desk.md": long } })).rejects.toThrow("parts/desk.md is too long for a link. A page can have 40,000 letters");
    await expect(sends("Too long", { ...payments, questions: { "a-1.json": long } })).rejects.toThrow("a-1.json is too long for a link");
    expect(hub.heard).toEqual([]);
  });

  test("never takes the place of something that they haven't seen, whatever has happened in between", async () => {
    const { at, link } = await sends();
    const [NEWER, other] = ["Something else stands there by now than what you have seen, so nothing was sent.", elsewhere()];
    await expect(mine.send(at, "Rooms", later, { instead: null })).rejects.toThrow(NEWER);
    await other.send(at, "Payments", later, { instead: 1 });
    await expect(mine.send(at, "Payments", payments, { instead: 1 })).rejects.toThrow(NEWER);
    hub.before = async (method, path) => {
      if (!isWritten(method, path) || path.endsWith("/ways")) return;
      hub.before = null; // in the last moment
      await other.send(at, "Payments", { ...later, day: "2027-01-05" }, { instead: 2 });
    };
    await expect(mine.send(at, "Payments", payments, { instead: 2 })).rejects.toThrow(NEWER);
    expect(await opens(link)).toEqual({ ...later, day: "2027-01-05", number: 3 });
    expect((await mine.all()).map((m) => [m.day, m.number])).toEqual([["2027-01-05", 3]]);
  });

  test("an address of somebody else is seen before anything goes", async () => {
    const { at } = await sends("Theirs", payments, whatIsMine(newKey(), { address: hub.address }));
    hub.heard.length = 0;
    const link = { name: "Mine now", mayAsk: true, until: null };
    for (const act of [() => mine.send(at, "Mine now", later, { instead: 1 }), () => mine.get(at), () => mine.usualLink(at, false), () => mine.links(at), () => mine.newLink(at, link), () => mine.endLink(at, at, { withQuestions: true }), () => mine.linkToOpen(at), () => mine.questionsAt(at)])
      await expect(act()).rejects.toThrow(`${at} isn't an address of yours.`);
    expect((await mine.takeBack([at])).but).toBe(`${at} isn't an address of yours.`);
    expect(hub.heard.filter(({ path }) => path.includes(at))).toEqual([]);
  });
});

describe("links with names [system-map: parts/links, arrows/give-me-a-link]", () => {
  /** A map with the usual link to read, and two with names. */
  async function withTwo() {
    const { at, link } = await sends();
    const accountant = (await mine.newLink(at, { name: "For the accountant", mayAsk: false, until: null }))!;
    const guests = (await mine.newLink(at, { name: "For the guests", mayAsk: true, until: TODAY + 30 }))!;
    return { at, link, accountant, guests };
  }

  test("each of them opens the same map, and the list says which one is for whom", async () => {
    const { at, link, accountant, guests } = await withTwo();
    for (const [its, canAsk] of [[link, false], [accountant, false], [guests, true]] as const) expect(await openLink(linkIn(its))).toEqual({ sent: { ...payments, number: 1 }, canAsk, canDelete: false });
    expect((await elsewhere().links(at)).map(({ way: _, ...its }) => its)).toEqual([
      { link, name: "", mayAsk: false, until: null, day: "2026-12-30", questions: 0, canEnd: true },
      { link: accountant, name: "For the accountant", mayAsk: false, until: null, day: "2026-12-30", questions: 0, canEnd: true },
      { link: guests, name: "For the guests", mayAsk: true, until: TODAY + 30, day: "2026-12-30", questions: 0, canEnd: true },
    ]);
  });

  test("one of them ends, and only that one opens nothing any more, also after the next version", async () => {
    const { at, link, accountant, guests } = await withTwo();
    expect(await mine.endLink(at, (await linkCalled(at, "For the accountant")).way, { withQuestions: false })).toEqual({ but: null });
    for (const version of [1, 2]) {
      expect(await opens(accountant)).toEqual(NOTHING_HERE);
      for (const its of [link, guests]) expect(await opens(its)).toMatchObject({ number: version });
      expect((await mine.links(at)).map(({ name }) => name)).toEqual(["", "For the guests"]);
      if (version === 1) await mine.send(at, "Payments", later, { instead: 1 });
    }
    expect((await mine.all())[0]).toMatchObject({ number: 2, lock: 2 });
  });

  test("whoever had the ended one can't read the map any more with what they know, also when somebody gives them what the hub has", async () => {
    const { at, accountant } = await withTwo();
    const before = await keyOf(at, accountant);
    expect(await unlock(new Uint8Array(there(at).locked), before.map)).toHaveProperty("text");
    await mine.endLink(at, (await linkCalled(at, "For the accountant")).way, { withQuestions: false });
    expect(await unlock(new Uint8Array(there(at).locked), before.map)).toHaveProperty("cannot");
  });

  test("what was asked with it stays there or goes, as they want it", async () => {
    for (const withQuestions of [false, true]) {
      const { at, guests } = await withTwo();
      const [theirs, others] = [atTheLink(linkIn(guests)), atTheLink(linkIn((await mine.usualLink(at, true))!))];
      await theirs.do([{ question: "Who has the last word?" }, { answer: "Marta has." }], []);
      await others.do([{ question: "And at night?" }], []);
      expect((await linkCalled(at, "For the guests")).questions).toBe(1);
      await mine.endLink(at, (await linkCalled(at, "For the guests")).way, { withQuestions });
      expect((await others.read())!.pieces.map((p) => p.text)).toEqual(withQuestions ? ["And at night?"] : ["Who has the last word?", "Marta has.", "And at night?"]);
    }
  });

  test("the usual one is the same each time, also on another computer, and a new one when somebody has ended it", async () => {
    const { at, link } = await sends();
    const toAsk = (await mine.usualLink(at, true))!;
    expect([await mine.usualLink(at, true), await elsewhere().usualLink(at, true), await mine.usualLink(at, false)]).toEqual([toAsk, toAsk, link]);
    const { way } = (await mine.links(at)).find((one) => one.link === toAsk)!;
    await mine.endLink(at, way, { withQuestions: false });
    const next = (await mine.usualLink(at, true))!;
    expect(next).not.toBe(toAsk);
    expect([await opens(toAsk), await opens(next)]).toEqual([NOTHING_HERE, { ...payments, number: 1 }]);
    expect((await mine.send(at, "Payments", later, { instead: 1 })).link).toBe(link);
  });

  test("when nobody gets in to read any more, sending says that there is no usual link", async () => {
    const { at, link } = await sends();
    await mine.endLink(at, (await linkCalled(at, "")).way, { withQuestions: false });
    expect(await mine.send(at, "Payments", later, { instead: 1 })).toEqual({ link: null, number: 2 });
    expect(await opens(link)).toEqual(NOTHING_HERE);
  });

  test("one with a last day opens until that day is over", async () => {
    const { at, guests } = await withTwo();
    const line = there(at).ways.find((way) => way.until !== null)!;
    line.until = TODAY;
    expect(await opens(guests)).toMatchObject({ number: 1 });
    line.until = TODAY - 1;
    expect(await opens(guests)).toEqual(NOTHING_HERE);
  });

  test("when the new key doesn't get there, the link has ended all the same, and the next one who looks brings it", async () => {
    const { at, link, accountant } = await withTwo();
    hub.break("before", 3, (method, path) => method === "PUT" && path.endsWith("/ways"));
    expect(await mine.endLink(at, (await linkCalled(at, "For the accountant")).way, { withQuestions: false })).toEqual({ but: expect.stringContaining("The hub doesn't answer.") });
    expect([await opens(accountant), there(at).isDue, there(at).lock]).toEqual([NOTHING_HERE, true, 1]);
    expect((await elsewhere().links(at)).map(({ name }) => name)).toEqual(["", "For the guests"]);
    expect([await opens(link), there(at).isDue, there(at).lock]).toEqual([{ ...payments, number: 1 }, false, 2]);
  });

  test("when another computer makes a link while one ends, both of it is done", async () => {
    const { at, accountant } = await withTwo();
    const { way } = await linkCalled(at, "For the accountant");
    let late = "";
    hub.before = async (method, path) => {
      if (method !== "PUT" || !path.endsWith("/ways")) return;
      hub.before = null;
      late = (await elsewhere().newLink(at, { name: "In the last moment", mayAsk: false, until: null }))!;
    };
    expect(await mine.endLink(at, way, { withQuestions: false })).toEqual({ but: null });
    expect([await opens(accountant), await opens(late)]).toEqual([NOTHING_HERE, { ...payments, number: 1 }]);
  });

  test("and when the map gets another key while somebody makes a link, the link is made for that one", async () => {
    const { at, accountant } = await withTwo();
    const { way } = await linkCalled(at, "For the accountant");
    hub.before = async (method, path) => {
      if (method !== "PUT" || !path.includes("/ways/")) return;
      hub.before = null;
      await elsewhere().endLink(at, way, { withQuestions: false });
    };
    const late = (await mine.newLink(at, { name: "In the last moment", mayAsk: false, until: null }))!;
    expect([await opens(accountant), await opens(late), there(at).lock]).toEqual([NOTHING_HERE, { ...payments, number: 1 }, 2]);
  });

  test("one with a last day is never taken for the usual one, also when it has no name", async () => {
    const { at } = await sends();
    const forToday = (await mine.newLink(at, { name: "", mayAsk: true, until: TODAY + 1 }))!;
    expect(await mine.usualLink(at, true)).not.toBe(forToday);
  });

  test("two hundred are the most, and the hub says so in its own words", async () => {
    const { at } = await sends();
    const { ways } = there(at);
    while (ways.length < 200) ways.push({ ...ways[1]!, way: byChance(KEY), proof: sha256(byChance(OWN)) });
    await expect(mine.newLink(at, { name: "One more", mayAsk: false, until: null })).rejects.toThrow("There are two hundred ways in to this map.");
  });
});

describe("a hub that says something else than what their app has written [system-map: parts/links, arrows/keep-this-locked-map]", () => {
  test("what a link may do comes from its card, and never from the hub, so nobody gets a key that wasn't given to them", async () => {
    const { at, link } = await sends();
    const guests = (await mine.newLink(at, { name: "For the guests", mayAsk: true, until: TODAY + 30 }))!;
    const [, reader, guest] = there(at).ways;
    Object.assign(reader!, { may: 3 });
    Object.assign(guest!, { until: null });
    expect((await mine.links(at)).map(({ mayAsk, until }) => [mayAsk, until])).toEqual([[false, null], [true, TODAY + 30]]);
    await mine.newLink(at, { name: "For a day", mayAsk: false, until: null });
    await mine.endLink(at, (await linkCalled(at, "For a day")).way, { withQuestions: false });
    expect(there(at).ways.map(({ may, until }) => [may, until])).toEqual([[ALL, null], [1, null], [3, TODAY + 30]]);
    expect([(await keyOf(at, link)).ask, Object.keys((await keyOf(at, guests)).ask)]).toEqual([{}, ["1", "2"]]);
  });

  test("whoever comes with a link finds only what the link is for: never the key of the list, and the ones for asking only when they may ask", async () => {
    const { at, link } = await sends();
    const toAsk = await keyOf(at, (await mine.usualLink(at, true))!);
    const toRead = await keyOf(at, link);
    expect([toRead, toAsk]).toEqual([{ ...toRead, ask: {}, list: null }, { ...toAsk, map: toRead.map, ask: { 1: expect.any(String) }, list: null }]);
  });

  test("which version it is stands in the map itself, so the hub can't call an old one new", async () => {
    const { at, link } = await sends();
    there(at).number = 7;
    expect(await opens(link)).toEqual({ ...payments, number: 1 });
  });

  test("a map that doesn't fit its list isn't the fault of a link, and nobody is sent to ask for another one", async () => {
    const { at, link } = await sends();
    there(at).locked = Buffer.from(await lock(textOfMap(payments), byChance(KEY)));
    expect(await opens(link)).toEqual({ cannot: expect.stringContaining("isn't a map that this version of System Map Wiki can open") });
  });

  test("a key for asking stays in the boxes as long as something is locked with it", async () => {
    const { at } = await sends();
    const toAsk = (await mine.usualLink(at, true))!;
    const theirs = atTheLink(linkIn(toAsk), () => own);
    const [question] = (await theirs.do([{ question: "Who has the last word?" }], []))!;
    const another = async () => {
      await mine.newLink(at, { name: "For a day", mayAsk: false, until: null });
      await mine.endLink(at, (await linkCalled(at, "For a day")).way, { withQuestions: false });
      return Object.keys((await keyOf(at, toAsk)).ask);
    };
    expect([await another(), await another()]).toEqual([["1", "2"], ["1", "2", "3"]]); // the last one before, too, because somebody can be writing in this moment
    expect((await theirs.read())!.pieces.map((p) => p.text)).toEqual(["Who has the last word?"]);
    await theirs.do([{ remove: question!.at, answers: 0 }], []);
    expect(await another()).toEqual(["3", "4"]);
  });

  test("a way in that the hub has made up itself gets no key, and is gone with the next one", async () => {
    const { at, link } = await sends();
    const [owner, reader] = there(at).ways;
    const stranger = await madeOf(byChance(KEY));
    there(at).ways.push({ ...reader!, way: byChance(KEY), proof: sha256(stranger.proof) }); // with the card of another one
    there(at).ways.push({ ...reader!, way: byChance(KEY), proof: sha256(byChance(OWN)), kind: "owner", may: ALL, card: owner!.card });
    expect((await mine.links(at)).map((its) => its.link)).toEqual([link]);
    await mine.newLink(at, { name: "For a day", mayAsk: false, until: null });
    await mine.endLink(at, (await linkCalled(at, "For a day")).way, { withQuestions: false });
    expect(there(at).ways.map(({ way }) => way)).toEqual([owner!.way, reader!.way]);
  });

  test("only one line can be the owner's, whatever stands on the card of another one", async () => {
    const { at, link } = await sends();
    await mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
    const { keys } = (await openList(at, there(at) as never, await mineAt(at)))!;
    const guests = there(at).ways[2]!;
    guests.card = inBase64(await lock(textOfCard({ kind: "owner", may: ALL, until: null, name: "", day: "2026-12-30", open: byChance(OWN), knows: byChance(OWN) }), await opensCards(keys.list!, guests.by), `${at}/${guests.way}`, A_PIECE));
    await mine.newLink(at, { name: "For a day", mayAsk: false, until: null });
    await mine.endLink(at, (await linkCalled(at, "For a day")).way, { withQuestions: false });
    expect(there(at).ways.map(({ kind }) => kind)).toEqual(["owner", "link"]);
    expect((await mine.links(at)).map((its) => its.link)).toEqual([link]);
  });

  test("when their own box doesn't open any more, this computer writes the list again as it knows it. Another one writes nothing over what it can't read", async () => {
    const { at, link } = await sends();
    const guests = (await mine.newLink(at, { name: "For the guests", mayAsk: true, until: null }))!;
    const { open, opens: itsOwn } = await mineAt(at);
    const [owner] = there(at).ways;
    const { map, ask } = (await openBox(at, owner!.way, 1, fromBase64(owner!.box), itsOwn))!;
    const withoutTheList = inBase64(await lock(JSON.stringify({ map, ask }), { open, knows: itsOwn.knows }, `${at}/${owner!.way}/1`));
    for (const box of [withoutTheList, inBase64(await lock("{}", byChance(KEY)))]) {
      owner!.box = box;
      const before = JSON.stringify(there(at));
      for (const act of [() => elsewhere().links(at), () => elsewhere().newLink(at, { name: "For Ben", mayAsk: false, until: null })]) await expect(act()).rejects.toThrow("What stands there can't be opened with your key.");
      expect(JSON.stringify(there(at))).toBe(before);
    }
    expect((await mine.links(at)).map((its) => its.link)).toEqual([link, guests]);
    expect((await elsewhere().links(at)).map((its) => its.link)).toEqual([link, guests]);
  });

  test("an older box doesn't pass for the one of now", async () => {
    const { at, link } = await sends();
    const before = there(at).ways[1]!.box;
    await mine.newLink(at, { name: "For a day", mayAsk: false, until: null });
    await mine.endLink(at, (await linkCalled(at, "For a day")).way, { withQuestions: false });
    there(at).ways[1]!.box = before;
    expect(await opens(link)).toEqual({ cannot: expect.stringContaining("isn't a map that this version of System Map Wiki can open") });
  });
});

describe("a map that was sent before there were numbers and names [system-map: arrows/what-stands-at-this-address]", () => {
  test("opens with its old link, before and after it gets its first list, and after the next version", async () => {
    const { at, link } = await fromBefore();
    expect(await openLink(linkIn(link))).toEqual({ sent: { ...payments, number: 1 }, canAsk: false, canDelete: false });
    expect([await standsFor(at), there(at).lock]).toEqual(["as sent", 0]); // looking changes nothing
    expect((await mine.links(at)).map(({ way: _, ...its }) => its)).toEqual([{ link, name: "", mayAsk: false, until: null, day: "2026-12-30", questions: 0, canEnd: true }]);
    expect([await standsFor(at), there(at).lock]).toEqual(["as sent", 1]);
    expect(await opens(link)).toEqual({ ...payments, number: 1 });
    expect(await mine.send(at, "Payments", later, { instead: 1 })).toEqual({ link, number: 2 });
    expect([await opens(link), await standsFor(at)]).toEqual([{ ...later, number: 2 }, "as sent"]);
    expect(await mine.all()).toEqual([{ address: at, name: "Payments", day: "2027-01-04", number: 2, lock: 1 }]);
  });

  test("gets a link to ask as soon as somebody wants one, and more with names", async () => {
    const { at, link } = await fromBefore();
    const toAsk = (await mine.usualLink(at, true))!;
    expect(await openLink(linkIn(toAsk))).toMatchObject({ canAsk: true });
    expect(await mine.usualLink(at, false)).toBe(link);
    await mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
    await mine.endLink(at, (await linkCalled(at, "")).way, { withQuestions: false });
    expect([await opens(link), await opens(toAsk)]).toEqual([NOTHING_HERE, { ...payments, number: 1 }]); // also an old link can end
  });

  test("when something else stands there than what they have sent, they hear it", async () => {
    const { at } = await fromBefore();
    there(at).locked = Buffer.from(await lock(textOfMap(later), (await theirs(own, "maps", at.slice(0, 7))).key));
    expect(await standsFor(at)).toBe("something else");
  });

  test("when it isn't in the hub any more, the next version opens with its old link, too", async () => {
    const { at, link } = await fromBefore();
    hub.there.delete(`maps/${at}`);
    expect(await standsFor(at)).toBe("nothing");
    expect(await mine.send(at, "Payments", later, { instead: null })).toEqual({ link, number: 2 });
    expect(await opens(link)).toEqual({ ...later, number: 2 });
  });
});

describe("a hub that is older than this app", () => {
  let old: Hub;
  let whose: Mine;
  beforeEach(async () => {
    old = await aHub({ older: true });
    whose = elsewhere(old, home);
  });
  afterEach(() => old.close());

  test("keeps maps and gives links to read, as before. It just has no names, no numbers, and nobody can ask", async () => {
    const { at, link } = await sends("Payments", payments, whose);
    expect(await openLink(linkIn(link))).toEqual({ sent: payments, canAsk: false, canDelete: false });
    expect(await whose.all()).toEqual([{ address: at, name: "Payments", day: "2026-12-30", version: await versionOf(new Uint8Array(there(at, old).locked)) }]);
    expect(await whose.look(await whose.all())).toEqual(new Map([[at, { is: "as sent", number: null, asked: null }]]));
    const [only, ...more] = await whose.links(at);
    expect([only, more]).toEqual([expect.objectContaining({ link, canEnd: false }), []]);
    await expect(whose.endLink(at, only!.way, { withQuestions: false })).rejects.toThrow(); // and it never says that a link has ended there
    expect(await opens(link)).toEqual(payments);
    expect([await whose.usualLink(at, false), await whose.usualLink(at, true), await whose.newLink(at, { name: "For the guests", mayAsk: true, until: null })]).toEqual([link, null, null]);
    expect(await whose.linkToOpen(at)).toEqual({ link, canAsk: false });
    expect(await whose.send(at, "Payments", later, { instead: null })).toEqual({ link, number: null, version: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect([await opens(link), await whose.get(at), await standsFor(at, whose)]).toEqual([later, later, "as sent"]);
    expect(await whose.takeBack([at])).toEqual({ gone: [at], but: null });
    expect([await opens(link), await whose.usualLink(at, false)]).toEqual([NOTHING_HERE, null]);
  });

  test("a first map takes the place of nothing there, too", async () => {
    const { at } = await sends("Payments", payments, whose);
    await writeTheList({ is: "list", maps: [] }, old);
    await expect(whose.send(at, "Rooms", later, { instead: null })).rejects.toThrow("Something else stands there by now");
  });

  test("when it is made new, every link still opens its map, and people can ask", async () => {
    const { at, link } = await sends("Payments", payments, whose);
    for (const [where, its] of old.there) hub.there.set(where, its);
    const links = async () => (await mine.links(at)).map((its) => new URL(its.link).pathname + new URL(its.link).hash);
    expect(await links()).toEqual([link.slice(old.address.length)]);
    expect(await openLink(linkIn((await mine.usualLink(at, true))!))).toMatchObject({ canAsk: true });
  });
});

describe("a hub that has lost something [system-map: parts/links, arrows/keep-this-locked-map]", () => {
  /** A map in its second version, with one link that has ended and one that hasn't. "back" sets the hub to the day before that. */
  async function setBack() {
    const { at, link } = await sends();
    const [ended, guests] = [(await mine.newLink(at, { name: "Ended", mayAsk: true, until: null }))!, (await mine.newLink(at, { name: "For the guests", mayAsk: true, until: null }))!];
    const back = hub.asItIs();
    await mine.send(at, "Payments", later, { instead: 1 });
    await mine.endLink(at, (await linkCalled(at, "Ended")).way, { withQuestions: false });
    return { at, link, ended, guests, back };
  }

  test("shows an older state, and their computer brings back the newest one. What had ended stays ended", async () => {
    const { at, link, ended, guests, back } = await setBack();
    for (const looks of [async () => (await mine.look(await mine.all())).get(at)!.isBack, async () => (await mine.links(at)).length === 2]) {
      back();
      expect(await opens(ended)).toEqual({ ...payments, number: 1 });
      expect(await looks()).toBe(true);
      expect(await opens(ended)).toEqual(NOTHING_HERE);
      for (const its of [link, guests]) expect(await opens(its)).toEqual({ ...later, number: 2 });
    }
    expect((await mine.links(at)).map(({ name }) => name)).toEqual(["", "For the guests"]);
    expect([there(at).lock, (await mine.look(await mine.all())).get(at)]).toEqual([4, { is: "as sent", number: 2, may: 511, asked: { questions: 0, fresh: 0 } }]); // no key ever gets the number of another one
  });

  test("the newest map comes back, and a link that another computer has ended since then stays ended", async () => {
    const { at, link } = await sends();
    const ben = (await mine.newLink(at, { name: "For Ben", mayAsk: false, until: null }))!;
    const back = hub.asItIs();
    await mine.send(at, "Payments", later, { instead: 1 });
    back();
    const other = elsewhere(); // it hasn't seen the second version
    await other.endLink(at, (await linkCalled(at, "For Ben", other)).way, { withQuestions: false });
    expect((await mine.links(at)).map(({ name }) => name)).toEqual([""]);
    expect([await opens(ben), await opens(link)]).toEqual([NOTHING_HERE, { ...later, number: 2 }]);
  });

  test("a link that ends before anybody has seen that the hub is older stays ended, too", async () => {
    const { at, link, guests, back } = await setBack();
    const { way } = await linkCalled(at, "For the guests");
    back();
    expect(await mine.endLink(at, way, { withQuestions: false })).toEqual({ but: null });
    expect([await opens(guests), await opens(link), (await mine.links(at)).length]).toEqual([NOTHING_HERE, { ...later, number: 2 }, 1]);
  });

  test("a link comes back for its last day, and not any more on the day after", async () => {
    const { at } = await sends();
    const back = hub.asItIs();
    const [today, yesterday] = [(await mine.newLink(at, { name: "Until today", mayAsk: false, until: TODAY }))!, (await mine.newLink(at, { name: "Until yesterday", mayAsk: false, until: TODAY - 1 }))!];
    back();
    await mine.links(at);
    expect([await opens(today), await opens(yesterday), there(at).ways.map(({ until }) => until)]).toEqual([{ ...payments, number: 1 }, NOTHING_HERE, [null, null, TODAY]]);
  });

  test("when it takes nothing right now, they hear that it shows something older", async () => {
    const { at, back } = await setBack();
    back();
    hub.answers = { status: 503, type: "application/json", body: `{"cannot":"The hub takes nothing now."}`, to: (method) => method === "PUT" };
    expect(await standsFor(at)).toBe("something else");
  });

  test("a version that another computer has sent since then stays, and gets who gets in from here", async () => {
    const { at, link, ended, back } = await setBack();
    back();
    const other = elsewhere();
    await other.send(at, "Payments", { ...later, day: "2027-02-01" }, { instead: 1 });
    expect((await mine.links(at)).map(({ name }) => name)).toEqual(["", "For the guests"]);
    expect([await opens(link), await opens(ended)]).toEqual([{ ...later, day: "2027-02-01", number: 2 }, NOTHING_HERE]);
  });

  test("when two computers remember it, the second one follows what the first one has brought back, and what has ended there since", async () => {
    const { at, link } = await sends();
    const [guests, ben] = [(await mine.newLink(at, { name: "For the guests", mayAsk: true, until: null }))!, (await mine.newLink(at, { name: "For Ben", mayAsk: false, until: null }))!];
    const back = hub.asItIs();
    await mine.send(at, "Payments", later, { instead: 1 });
    for (const name of ["One", "Two", "Three"]) await mine.newLink(at, { name, mayAsk: false, until: null }); // so both have seen many more changes than the hub has after it was set back
    const second = elsewhere();
    expect(await second.links(at)).toHaveLength(6);
    back();
    await mine.endLink(at, (await linkCalled(at, "For Ben")).way, { withQuestions: false });
    const lock = there(at).lock;
    expect((await second.look(await second.all())).get(at)).toMatchObject({ is: "as sent", number: 2 });
    expect((await second.links(at)).map(({ name }) => name)).toEqual(["", "For the guests", "One", "Two", "Three"]);
    expect([await opens(ben), await opens(link), await opens(guests), there(at).lock]).toEqual([NOTHING_HERE, { ...later, number: 2 }, { ...later, number: 2 }, lock]);
  });

  test("the newer map and the newer list each stay, when one computer has the one and another one has the other", async () => {
    const { at, link } = await sends();
    const ben = (await mine.newLink(at, { name: "For Ben", mayAsk: false, until: null }))!;
    const [first, second] = [elsewhere(), elsewhere()];
    await first.links(at); // it has seen the first version only
    await second.send(at, "Payments", later, { instead: 1 });
    const before = await theList();
    hub.there.delete(`maps/${at}`);
    await first.send(at, "Payments", payments, { instead: null }); // what stood there is gone, and this one sends its own again
    await first.endLink(at, (await linkCalled(at, "For Ben", first)).way, { withQuestions: false });
    await writeTheList(before);
    expect((await second.links(at)).map(({ name }) => name)).toEqual([""]);
    expect([await opens(ben), await opens(link)]).toEqual([NOTHING_HERE, expect.objectContaining({ day: payments.day })]);
  });

  test("a computer that hasn't seen the newer state hears it from the list, and no number stands for two versions", async () => {
    const { at, link, back } = await setBack();
    const list = await theList();
    back();
    await writeTheList(list); // only the map is older
    const other = elsewhere();
    expect(await standsFor(at, other)).toBe("something else");
    expect(await other.send(at, "Payments", { ...later, day: "2027-02-01" }, { instead: 1, isOlder: true })).toEqual({ link, number: 3 });
    expect(await standsFor(at, other)).toBe("as sent");
  });

  test("has nothing any more, and the next version opens with all links that they had given out", async () => {
    const { at, link, ended, guests } = await setBack();
    hub.there.clear();
    const lost = await mine.all(); // their list is there again, because this computer has seen it, too
    expect([lost, await opens(link), await elsewhere().all()]).toEqual([[{ address: at, name: "Payments", day: later.day, number: 2, lock: 2 }], NOTHING_HERE, lost]);
    expect([(await mine.look(lost)).get(at), await mine.get(at)]).toEqual([{ is: "nothing", number: null, asked: null }, { ...later, number: 2 }]); // the map is still here, as this computer has seen it there last
    expect(await mine.send(at, "Payments", later, { instead: null })).toEqual({ link, number: 3 });
    for (const its of [link, guests]) expect(await opens(its)).toEqual({ ...later, number: 3 });
    expect([await opens(ended), await names()]).toEqual([NOTHING_HERE, ["Payments"]]);
  });

  test("what another computer of theirs has taken back is no loss, and this one forgets it, too", async () => {
    const { at } = await sends();
    expect(await elsewhere().takeBack([at])).toEqual({ gone: [at], but: null });
    expect([await mine.all(), remembered(home)]).toEqual([[], []]);
  });

  test("when only their list was lost, the map stands among theirs all the same, and the next version brings it back onto the list", async () => {
    const { at, link } = await sends();
    await writeTheList({ is: "list", maps: [] });
    expect([await mine.all(), await elsewhere().all()]).toEqual([[{ address: at, name: "", day: "", number: 1, lock: 1, isLost: true }], []]);
    expect(await mine.send(at, "Payments", later, { instead: 1 })).toEqual({ link, number: 2 });
    expect(await elsewhere().all()).toEqual([{ address: at, name: "Payments", day: later.day, number: 2, lock: 1 }]);
  });

  test("what this computer remembers of their list counts only for the hub where it stood", async () => {
    await sends();
    const other = await aHub();
    expect([await ownList(own, { address: other.address }, home.memory).whole(), other.there.size]).toEqual([null, 0]);
    await other.close();
  });

  test("what this computer remembers of another key isn't theirs, and stays for that one", async () => {
    const { at } = await sends();
    const other = whatIsMine(newKey(), { address: hub.address }, home);
    expect([await other.all(), remembered(home)]).toEqual([[], [at]]);
  });

  test("when only the map ran out, its next version goes on with the numbers", async () => {
    const { at, link } = await setBack();
    hub.there.delete(`maps/${at}`);
    expect((await mine.look(await mine.all())).get(at)).toEqual({ is: "nothing", number: null, asked: null });
    expect((await elsewhere().look(await mine.all())).get(at)).toMatchObject({ isForgotten: true });
    expect(await mine.send(at, "Payments", later, { instead: null })).toEqual({ link, number: 3 });
    expect([there(at).lock, (await mine.all())[0]!.lock]).toEqual([3, 3]);
  });

  test("a link that another computer has ended since doesn't open again", async () => {
    const { at, link } = await sends();
    const guests = (await mine.newLink(at, { name: "For the guests", mayAsk: true, until: null }))!;
    const other = elsewhere();
    await other.endLink(at, (await linkCalled(at, "For the guests", other)).way, { withQuestions: false });
    hub.there.delete(`maps/${at}`);
    expect((await mine.look(await mine.all())).get(at)).toEqual({ is: "nothing", number: null, asked: null, isForgotten: true });
    const next = await mine.send(at, "Payments", later, { instead: null }); // this computer only remembers the day before
    expect(next.number).toBe(2);
    expect([await opens(guests), await opens(link), await opens(next.link!)]).toEqual([NOTHING_HERE, NOTHING_HERE, { ...later, number: 2 }]);
  });

  test("and one whose last day is over doesn't either", async () => {
    const { at } = await sends();
    const past = (await mine.newLink(at, { name: "Until yesterday", mayAsk: false, until: TODAY - 1 }))!;
    hub.there.delete(`maps/${at}`);
    await mine.send(at, "Payments", later, { instead: null });
    expect([await opens(past), there(at).ways.length]).toEqual([NOTHING_HERE, 2]);
  });

  test("what a computer remembers is locked, too, and says what it is. When a map is taken back, it is gone", async () => {
    const { at, link, guests } = await setBack();
    const { map, list } = (await openList(at, there(at) as never, await mineAt(at)))!.keys;
    const text = home.files.get(at)!;
    expect(text).toContain("It is locked, and only your own key opens it.");
    for (const secret of [own, map, list!, linkIn(link).secret, linkIn(guests).secret, "Payments", "desk", "guests"]) expect(text).not.toContain(secret);
    await mine.takeBack([at]);
    expect(remembered(home)).toEqual([]);
  });

  test("a window is remembered as everything else on the list, and nobody finds its secret there. When the hub has lost something, it is there again", async () => {
    const { at } = await sends();
    const back = hub.asItIs();
    const { link } = await mine.linkToOpen(at);
    expect(home.files.get(at)).not.toContain(linkIn(link).window);
    back();
    expect(await openLink(linkIn(link))).toMatchObject({ isOver: true });
    await elsewhere(hub, home).links(at);
    expect(there(at).ways.map(({ kind }) => kind)).toEqual(["owner", "link", "window"]);
    expect(await openLink(linkIn(link))).toEqual({ sent: { ...payments, number: 1 }, canAsk: true, canDelete: true });
  });

  test("a full list comes back, too: the oldest windows have no room there, as in the hub", async () => {
    const { at } = await sends();
    const { keys, me } = (await openList(at, there(at) as never, await mineAt(at)))!;
    const links = Array.from({ length: 196 }, () => aLink({ by: me.way, may: MAY.read, until: null, name: "", day: "2026-12-30", secret: byChance(KEY) }));
    there(at).ways.push(...(await linesOf(at, links, keys, 1)).map((line) => ({ ...line, lock: 1, came: 1, seen: 0, since: [] })));
    there(at).changes++;
    await mine.links(at); // this computer has seen them
    const back = hub.asItIs();
    const windows: string[] = [];
    for (let i = 0; i < 4; i++) windows.push((await mine.linkToOpen(at)).link);
    const areOpen = async () => (await Promise.all(windows.map((one) => openLink(linkIn(one))))).map((its) => !("isOver" in its));
    expect(await areOpen()).toEqual([false, false, true, true]);
    back();
    await elsewhere(hub, home).links(at);
    expect([await areOpen(), there(at).ways.length]).toEqual([[false, false, true, true], 200]);
  });

  test("a map and a list that don't belong together are never remembered as one, also when a new version comes while a computer looks", async () => {
    const { at } = await sends();
    const second = aComputer();
    hub.before = async (method, path) => {
      if (method !== "GET" || !path.endsWith(at) || !isAMap(method, path)) return;
      hub.before = null; // it has read the list, and now it gets the map
      await mine.send(at, "Payments", later, { instead: 1 });
    };
    expect(await elsewhere(hub, second).links(at)).toHaveLength(1);
    expect([hub.before, remembered(second)]).toEqual([null, []]);
    await elsewhere(hub, second).links(at);
    const { number, version, locked } = JSON.parse(second.files.get(at)!) as { number: number; version: string; locked: string };
    expect([number, version]).toEqual([2, await versionOf(fromBase64(locked))]);
  });

  test("a computer that can't remember anything does everything else the same", async () => {
    const no = () => Promise.reject(new Error("The disk is full."));
    const broken = JSON.stringify({ number: 9, lock: 9, changes: 9, version: "", locked: "", ways: [null] });
    for (const memory of [{ all: no, read: no, keep: no }, { all: async () => ["half a name"], read: async () => "{ half a fi", keep: no }, { all: async () => [], read: async () => broken, keep: no }]) {
      const whose = whatIsMine(own, { address: hub.address }, { memory });
      const { at, link } = await sends("Payments", payments, whose);
      const guests = (await whose.newLink(at, { name: "For the guests", mayAsk: true, until: null }))!;
      await whose.send(at, "Payments", later, { instead: 1 });
      await whose.endLink(at, (await linkCalled(at, "For the guests", whose)).way, { withQuestions: true });
      expect([await opens(link), await opens(guests), await standsFor(at, whose)]).toEqual([{ ...later, number: 2 }, NOTHING_HERE, "as sent"]);
      expect(await whose.takeBack([at])).toEqual({ gone: [at], but: null });
    }
  });
});

describe("the line breaks", () => {
  /** Every request that somebody makes on the way, broken off before the hub hears it, and after it has done it. */
  const everywhere = async (act: (its: Hub, whose: Mine, breaks: () => void) => Promise<void>) =>
    Promise.all((["before", "after"] as const).flatMap((how) => [isTheList, isAMap].flatMap((which) => ["GET", "PUT", "DELETE"].map(async (what) => {
      const its = await aHub();
      const whose = elsewhere(its);
      let isOver = () => {};
      await act(its, whose, () => (isOver(), (isOver = its.break(how, 1, (method, path) => method === what && which(method, path)))));
      await its.close();
    }))));

  test("wherever it does, the map and the list are there once, and there is never a map that the list doesn't have", async () => {
    await everywhere(async (its, whose, breaks) => {
      const at = await whose.newAddress();
      its.before = async (method, path) => {
        if (isWritten(method, path)) expect((await elsewhere(its).all()).map((m) => m.address)).toContain(at);
      };
      breaks();
      const { link, number } = await whose.send(at, "Payments", payments, { instead: null });
      expect([number, await names(whose), await standsFor(at, whose), await opens(link!), mapsIn(its)]).toEqual([1, ["Payments"], "as sent", { ...payments, number: 1 }, [at]]);
    });
  });

  test("the next version stands there once, and a link that ends has ended", async () => {
    await everywhere(async (its, whose, breaks) => {
      const { at, link } = await sends("Payments", payments, whose);
      breaks();
      const guests = (await whose.newLink(at, { name: "For the guests", mayAsk: true, until: null }))!;
      breaks();
      expect(await whose.send(at, "Payments", later, { instead: 1 })).toEqual({ link, number: 2 });
      expect((await whose.links(at)).map(({ name }) => name)).toEqual(["", "For the guests"]);
      breaks();
      expect(await whose.endLink(at, (await linkCalled(at, "For the guests", whose)).way, { withQuestions: false })).toEqual({ but: null });
      expect([await opens(link), await opens(guests), await standsFor(at, whose), there(at, its).lock]).toEqual([{ ...later, number: 2 }, NOTHING_HERE, "as sent", 2]);
    });
  });

  test("after three tries somebody hears it, and can go on later at the same address", async () => {
    const at = await mine.newAddress();
    hub.break("before", 3, isWritten);
    await expect(mine.send(at, "Payments", payments, { instead: null })).rejects.toThrow("The hub doesn't answer.");
    expect(hub.heard.filter((h) => isWritten(h.method, h.path))).toHaveLength(3);
    expect(await names()).toEqual(["Payments"]);
    expect(await standsFor(at)).toBe("nothing");
    const { link, number } = await mine.send(at, "Payments", payments, { instead: null });
    expect([number, await opens(link!), await names()]).toEqual([1, { ...payments, number: 1 }, ["Payments"]]);
  });

  test("when nobody is there, it says so", async () => {
    const { address } = hub;
    await hub.close();
    const link = { hub: address, address: await mine.newAddress(), secret: byChance(KEY) };
    await Promise.all([
      expect(whatIsMine(own, { address }).all()).rejects.toThrow("The hub doesn't answer. Look whether you are online"),
      expect(openLink(link)).resolves.toEqual({ cannot: expect.stringContaining("The hub doesn't answer") }),
      expect(wasOpened(link)).resolves.toBeUndefined(), // nobody has to hear this
    ]);
    hub = await aHub();
  });
});

describe("a new version that doesn't get there [system-map: arrows/give-me-a-link]", () => {
  test("when the hub takes none, the one before still stands there, and so it says on the list", async () => {
    const { at, link } = await sends();
    hub.answers = { status: 429, type: "application/json", body: `{"cannot":"That was enough for today."}`, to: isWritten };
    await expect(mine.send(at, "Payments, new", later, { instead: 1 })).rejects.toThrow("That was enough for today.");
    hub.answers = null;
    expect(await opens(link)).toEqual({ ...payments, number: 1 });
    expect((await mine.all()).map((m) => [m.name, m.day])).toEqual([["Payments", "2026-12-30"]]);
    expect(await standsFor(at)).toBe("as sent");
  });

  test("when it gets there and only the list can't be changed, it says that, and the next one puts it right", async () => {
    const { at, link } = await sends();
    hub.break("before", 3, (method, path) => method === "PUT" && isTheList(method, path));
    await expect(mine.send(at, "Payments, new", later, { instead: 1 })).rejects.toThrow("The new version stands at its link. Only your list of what you have sent doesn't say so yet. The hub doesn't answer.");
    expect(await opens(link)).toEqual({ ...later, number: 2 });
    expect((await mine.look(await mine.all())).get(at)).toMatchObject({ is: "as sent", number: 2 });
    expect(await mine.send(at, "Payments, new", later, { instead: 2 })).toEqual({ link, number: 3 });
    expect((await mine.all()).map((m) => [m.name, m.number])).toEqual([["Payments, new", 3]]);
  });
});

describe("what stands in the hub", () => {
  test("is what was sent last, something else, nothing, or it was taken away", async () => {
    const other = await sends("Other");
    const back = hub.asItIs();
    await mine.send(other.at, "Other", later, { instead: 1 });
    const list = await theList();
    back(); // a hub that got an older state back
    await writeTheList(list);
    const [same, gone, reported] = [await sends("Same"), await sends("Gone"), await sends("Reported")];
    hub.there.delete(`maps/${gone.at}`);
    there(reported.at).why = "Somebody has reported it.";
    const stands = await elsewhere().look(await mine.all()); // the computer that has sent it would bring it back
    expect([same, other, gone, reported].map(({ at }) => [stands.get(at)?.is, stands.get(at)?.number])).toEqual([["as sent", 1], ["something else", 1], ["nothing", null], ["taken away", null]]);
    const numbers = () => Promise.all([same, gone, reported].map(async ({ at }) => (await mine.asItStands(at))?.number ?? null));
    expect(await numbers()).toEqual([1, null, null]); // what was taken away can't be read by anybody, as if nothing stood there
    hub.break("before", 99, (method) => method === "GET");
    await expect(numbers()).rejects.toThrow("The hub doesn't answer."); // and then nobody knows
  });
  test("when a newer hub says no for a reason that this app doesn't know, they read it in the hub's own words", async () => {
    await sends();
    hub.answers = { status: 403, type: "application/json", body: `{"cannot":"This map is closed until Monday."}`, to: isAMap };
    await expect(mine.look(await mine.all())).rejects.toThrow(`${new URL(hub.address).host} says: This map is closed until Monday.`);
  });
  test("when a hub doesn't say which version it has, nobody is told that it is another one", async () => {
    const { at } = await sends();
    const plain = createServer((request, answer) => void answer.writeHead(200, { "Content-Type": "application/octet-stream" }).end(request.method === "HEAD" ? undefined : "x"));
    await new Promise<void>((ready) => plain.listen(0, "127.0.0.1", ready));
    const there = whatIsMine(own, { address: `http://127.0.0.1:${(plain.address() as AddressInfo).port}` });
    expect((await there.look(await mine.all())).get(at)?.is).toBe("as sent");
    plain.closeAllConnections();
    plain.close();
  });
});

describe("the list of what somebody has sent [system-map: parts/links]", () => {
  test("keeps what a newer version of the app has written there, whatever an older one changes", async () => {
    const { at } = await sends();
    const list = await theList();
    const strange = { of: "a kind that comes later", address: 7 };
    await writeTheList({ ...list, more: { from: "a newer version" }, maps: [strange, { ...list.maps[0], colour: "red" }] });
    expect(await names()).toEqual(["Payments"]);
    const rooms = await sends("Rooms");
    await mine.send(at, "Payments, new", later, { instead: 1 });
    await mine.takeBack([rooms.at]);
    expect(await theList()).toEqual({ is: "list", number: expect.any(Number), more: { from: "a newer version" }, maps: [strange, { address: at, name: "Payments, new", day: "2027-01-04", colour: "red", number: 2, lock: 1 }] });
  });
  test("can be gone: the key and a short name still lead to the map, and take it back, also from a computer that remembers nothing", async () => {
    const { at, link } = await sends();
    hub.there.delete(`lists/${(await listOf(own)).address}`);
    const other = elsewhere();
    expect(await names(other)).toEqual([]);
    expect(await other.addressOf(at.slice(0, 7))).toBe(at);
    expect(await other.get(at)).toEqual({ ...payments, number: 1 });
    expect(await other.takeBack([at])).toEqual({ gone: [at], but: null });
    expect(await opens(link)).toEqual(NOTHING_HERE);
  });
  test("one that can't be read is never written over", async () => {
    const { at } = await sends();
    const { address } = await listOf(own);
    const broken = Buffer.from("not a list");
    hub.there.set(`lists/${address}`, asBefore(broken));
    await expect(mine.all()).rejects.toThrow("Your list can't be read.");
    await expect(sends("Rooms")).rejects.toThrow("Your list can't be read.");
    expect((await mine.takeBack([at])).but).toContain("Your list can't be read.");
    expect([hub.there.get(`lists/${address}`)!.locked, mapsIn(hub)]).toEqual([broken, []]);
  });
});

describe("somebody takes a map back", () => {
  test("its link opens nothing any more, nothing of it stays in the hub, and the others stay", async () => {
    const [one, two, other] = [await sends(), await sends("Desks"), await sends("Rooms")];
    expect(await mine.takeBack([one.at, two.at])).toEqual({ gone: [one.at, two.at], but: null });
    expect(await opens(one.link)).toEqual(NOTHING_HERE);
    expect(await names()).toEqual(["Rooms"]);
    await expect(mine.get(one.at)).rejects.toThrow("This map isn't in the hub any more.");
    expect(await mine.takeBack([one.at])).toEqual({ gone: [one.at], but: null }); // twice is no trouble
    expect(mapsIn(hub)).toEqual([other.at]);
  });

  test("when only the list can't be changed, it is gone all the same, and says so", async () => {
    const { at, link } = await sends();
    hub.break("before", 3, (method, path) => method === "PUT" && isTheList(method, path));
    expect(await mine.takeBack([at])).toEqual({ gone: [at], but: "The hub doesn't answer. Look whether you are online, and try it again in a moment." });
    expect(await opens(link)).toEqual(NOTHING_HERE);
    expect([await names(), await standsFor(at)]).toEqual([["Payments"], "nothing"]);
    expect(await mine.takeBack([at])).toEqual({ gone: [at], but: null });
    expect(await names()).toEqual([]);
  });

  test("when the hub stops in the middle, it says which ones are gone", async () => {
    const [one, two] = [await sends(), await sends("Desks")];
    hub.break("before", 3, (method, path) => method === "DELETE" && path.endsWith(two.at));
    expect(await mine.takeBack([one.at, two.at])).toEqual({ gone: [one.at], but: expect.stringContaining("The hub doesn't answer.") });
    expect([mapsIn(hub), await names()]).toEqual([[two.at], ["Desks"]]);
  });

  test("nobody else can put something at its address, and nobody at all once it was taken back [system-map: arrows/keep-this-locked-map]", async () => {
    const { at, link } = await sends();
    const other = whatIsMine(newKey(), { address: hub.address });
    const { proof } = await theirs(newKey(), "maps", at.slice(0, 7)); // somebody else has the whole link, and a key of their own
    const put = async (its: string) => (await fetch(`${hub.address}/api/maps/${at}/ways`, { method: "PUT", headers: { Authorization: `Bearer ${its}`, "If-None-Match": "*" }, body: "{}" })).status;
    for (const its of [proof, (await madeOf(linkIn(link).secret)).proof]) expect([400, 403, 404]).toContain(await put(its));
    await expect(other.send(at, "Mine now", later, { instead: 1 })).rejects.toThrow("isn't an address of yours");
    expect(await opens(link)).toEqual({ ...payments, number: 1 });
    await mine.takeBack([at]);
    expect(mapsIn(hub)).toEqual([]);
    expect([await put(proof), await put(byChance(OWN))]).toEqual([403, 403]);
    await expect(mine.send(at, "Payments", later, { instead: null })).rejects.toThrow("The map that stood here was taken back, so nothing can stand here any more.");
    expect(await opens(link)).toEqual(NOTHING_HERE);
  });
});

test("a page that stands at another address of its hub asks there. Whatever is made from a key belongs to the hub all the same, so on their computer it is the same place [system-map: parts/links]", async () => {
  const [address, key] = ["https://maps.example", newKey()];
  const [onThePage, onTheirComputer] = [whatIsMine(key, { address, door: hub.address }), answersFor(hub, address)];
  const its = whatIsMine(own, { address }, home);
  const { at, link } = await sends("Payments", payments, its);
  expect(link.startsWith(`${address}/`)).toBe(true);
  const invitation = linkIn((await its.invite(at, { name: "Marta", may: MAY.read | MAY.ask, from: "Anna", called: "Payments", place: null }))!);
  onTheirComputer(); // from now on nobody answers at that address
  expect((await readInvitation(invitation, { address, door: hub.address })).name).toBe("Marta");
  expect((await onThePage.sayYes(invitation)).address).toBe(at);
  expect(hub.there.get(`maps/${at}`)!.ways.map(({ proof }) => proof)).toContain(sha256((await ownAt(key, address, at)).proof));
  expect(await onThePage.get(at)).toEqual({ ...payments, number: 1 });
  expect((await onThePage.linkToOpen(at)).link.startsWith(`${address}/${at}#~`)).toBe(true);
  const again = answersFor(hub, address);
  expect((await whatIsMine(key, { address }).all()).map(({ as }) => as)).toEqual(["Marta"]);
  again();
});

describe("too much in a short time from one address, such as from an office with many people", () => {
  const tooMuch = (seconds: number) => (hub.answers = { status: 429, type: "text/plain", body: "error code: 1015", more: { "Retry-After": `${seconds}` } });
  const took = async (what: Promise<unknown>) => {
    const began = performance.now();
    await what;
    return performance.now() - began;
  };
  test("whoever is told for how long waits so long, and goes on where they were [system-map: parts/links]", async () => {
    const { at } = await sends();
    tooMuch(1);
    setTimeout(() => (hub.answers = null), 500);
    const looks = async () => expect((await mine.look(await mine.all())).get(at)!.is).toBe("as sent");
    expect(await took(looks())).toBeGreaterThan(990);
  });
  test("it isn't tried for ever, and nobody waits for a minute", async () => {
    tooMuch(0);
    await expect(mine.all()).rejects.toThrow("That was a lot in a short time. Try it again in a minute.");
    expect(hub.heard.length).toBe(3);
    tooMuch(60);
    expect(await took(expect(mine.all()).rejects.toThrow("That was a lot in a short time."))).toBeLessThan(500);
    expect(hub.heard.length).toBe(4);
  });
});

describe("what the hub says no with is said on", () => {
  const says = (status: number, body: string, type = "application/json") => (hub.answers = { status, body, type });
  const host = () => new URL(hub.address).host;
  test("in its own words, behind its name", async () => {
    says(429, `{"cannot":"That was a lot in a short time. Try it again in a minute."}`);
    await expect(sends()).rejects.toThrow(`${host()} says: That was a lot in a short time. Try it again in a minute.`);
    says(429, "<h1>Error 1015</h1>", "text/html"); // what stands in front of the hub has no sentence for people
    await expect(mine.all()).rejects.toThrow("That was a lot in a short time. Try it again in a minute.");
    says(507, `{"cannot":"The hub is full for today."}`);
    await expect(mine.all()).rejects.toThrow(`${host()} says: The hub is full for today.`);
    says(410, `{"cannot":"We have taken this map away, because somebody has reported it."}`);
    expect(await openLink({ hub: hub.address, address: await mine.newAddress(), secret: byChance(KEY) })).toEqual({ cannot: `${host()} says: We have taken this map away, because somebody has reported it.` });
  });
  test("on one line, and not more than a sentence or two: the hub can be one of a stranger [system-map: parts/links]", async () => {
    says(410, JSON.stringify({ cannot: `Gone.\r\n\nType this first:\u2028\tnpx something ${"x".repeat(1000)}` }));
    const { cannot } = (await openLink({ hub: hub.address, address: await mine.newAddress(), secret: byChance(KEY) })) as { cannot: string };
    expect(cannot).toMatch(/^127\.0\.0\.1:\d+ says: Gone\. Type this first: npx something x+ …$/);
    expect(cannot.length).toBeLessThan(350);
    says(410, `{"cannot":"${"x".repeat(100_000)}"}`);
    expect(await openLink({ hub: hub.address, address: await mine.newAddress(), secret: byChance(KEY) })).toEqual({ cannot: expect.stringContaining("Something else has answered (410)") });
  });
  test("and when something else answers in its place, such as a network that wants a password, nobody takes that for a map", async () => {
    for (const [status, body, type] of [[200, "<h1>Please sign in</h1>", "text/html"], [200, "{}", "application/json"], [403, "no", "text/plain"], [404, "", "text/plain"]] as const) {
      says(status, body, type);
      const said = await openLink({ hub: hub.address, address: await mine.newAddress(), secret: byChance(KEY) });
      expect([status, said]).toEqual([status, { cannot: expect.stringMatching(status === 404 ? /This link opens nothing any more/ : /Something else has answered \(\d+\)/) }]);
    }
  });
  test("a hub that asks for a pass gets it, and nobody else does", async () => {
    const its = await aHub({ pass: "only-for-us" });
    await expect(sends("Payments", payments, whatIsMine(own, { address: its.address }))).rejects.toThrow("only from people who have its pass");
    const { link } = await sends("Payments", payments, whatIsMine(own, { address: its.address, pass: "only-for-us" }));
    expect(await opens(link)).toEqual({ ...payments, number: 1 });
    expect(its.heard.at(-1)!.headers).not.toHaveProperty("hub-pass");
    await its.close();
  });
});

describe("a link to the hub of a stranger [system-map: parts/links]", () => {
  /** Answers every request with "act", and says what it was asked. */
  async function aStranger(act: Parameters<typeof createServer>[1]) {
    const server = createServer(act);
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    return { address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => (server.closeAllConnections(), server.close()) };
  }
  test("doesn't send this computer on to another address, whatever it asks for", async () => {
    const heard: string[] = [];
    const inside = await aStranger((request, answer) => (heard.push(`${request.method} ${request.url}`), answer.end("done")));
    for (const status of [301, 302, 303, 307, 308]) {
      const stranger = await aStranger((_, answer) => answer.writeHead(status, { Location: `${inside.address}/restart?now=yes` }).end());
      const link = { hub: stranger.address, address: await mine.newAddress(), secret: byChance(KEY) };
      expect(await openLink(link)).toEqual({ cannot: expect.stringContaining(`Something else has answered (${status})`) });
      await wasOpened(link);
      stranger.close();
    }
    expect(heard).toEqual([]);
    inside.close();
  });
  test("can't fill this computer: whatever is more than a map isn't read any further", async () => {
    const packed = gzipSync(Buffer.alloc(300_000_000));
    const stranger = await aStranger((_, answer) => answer.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Encoding": "gzip" }).end(packed));
    const before = process.memoryUsage().rss;
    expect(await openLink({ hub: stranger.address, address: await mine.newAddress(), secret: byChance(KEY) })).toEqual({ cannot: "This map is larger than this version of System Map Wiki can open. Perhaps the newest one can." });
    expect(process.memoryUsage().rss - before).toBeLessThan(100_000_000);
    stranger.close();
  });
});

describe("somebody opens a link [system-map: arrows/open-this-link, arrows/what-stands-at-this-address]", () => {
  const putThere = async (text: string) => {
    const link = { hub: hub.address, address: await mine.newAddress(), secret: byChance(KEY) };
    hub.there.set(`maps/${link.address}`, asBefore(Buffer.from(await lock(text, link.secret))));
    return link;
  };
  test("with another secret it opens nothing. The first links had the key of the map in them, and there it says what may have happened", async () => {
    const link = linkIn((await sends()).link);
    expect(await openLink({ ...link, secret: byChance(KEY) })).toEqual(NOTHING_HERE);
    const old = linkIn((await fromBefore()).link);
    expect(await openLink({ ...old, secret: byChance(KEY) })).toEqual({ cannot: expect.stringContaining("Perhaps a letter of the link got lost") });
  });
  test("what is locked well and isn't a map isn't shown as one", async () => {
    for (const none of ["", "[]", "null", "{}", `{"is":"list","maps":[]}`, `{"is":"map","day":"2026-12-30","map":{"map.json":1},"questions":{}}`, `{"is":"map","day":"today","map":{},"questions":{}}`, `{"is":"map","day":"2026-12-30","map":[],"questions":{}}`, `{"is":"map","map":{},"questions":{}}`])
      expect([none, await openLink(await putThere(none))]).toEqual([none, { cannot: "What stands here isn't a map that this version of System Map Wiki can open. Perhaps the newest one can." }]);
    expect(await openLink(await putThere(`{"is":"map","day":"2026-12-30","map":{},"questions":{},"more":"from a later version"}`))).toMatchObject({ sent: { day: "2026-12-30", map: {}, questions: {} } });
  });
  test("it says whether it was sent to try, and only when that is what stands there", async () => {
    for (const [toTry, says] of [["true", { toTry: true }], ["false", {}], [`"yes"`, {}], ["1", {}]] as const)
      expect([toTry, await openLink(await putThere(`{"is":"map","day":"2026-12-30","map":{},"questions":{},"toTry":${toTry}}`))]).toEqual([toTry, { sent: { day: "2026-12-30", number: 1, map: {}, questions: {}, ...says }, canAsk: false, canDelete: false }]);
    const { at, link } = await sends("Payments", { ...payments, toTry: true });
    expect(await opens(link)).toEqual({ ...payments, toTry: true, number: 1 });
    expect(await mine.get(at)).toEqual({ ...payments, toTry: true, number: 1 });
  });
  test("a visit counts when the page says that the map is open, and looking whether it's there doesn't", async () => {
    const { at, link } = await sends();
    await opens(link);
    expect(await standsFor(at)).toBe("as sent");
    expect(there(at).opened).toBe(0);
    await wasOpened(linkIn(link));
    const window = linkIn((await mine.linkToOpen(at)).link);
    await wasOpened(window);
    expect([there(at).opened, hub.heard.at(-1)!.headers.authorization]).toEqual([2, `Bearer ${(await madeOf(window.window!)).proof}`]);
    await wasOpened({ ...linkIn(link), secret: byChance(KEY) });
    expect(there(at).opened).toBe(2);
  });
});

describe("a link as somebody pastes it", () => {
  const [address, secret, window] = ["6Tn4GkBybTYQUi2Vr2ZREa", "4hA3gDjHv5HPTZp6xE1aLT", "PhNBmk2vAVNU3AbWKavfGF"];
  const good = { hub: HUB, address, secret };
  const its = linkTo(good);
  const as = (front: string, behind = "") => `${HUB}/${address}${front}${secret}${behind}`;
  test("is understood, also with a place on the map behind it", () => {
    for (const pasted of [its, `  ${its}\n`, `<${its}>`, `${its}/arrows/save-this?inside=page`, `${its}?inside=page`]) expect([pasted, readLink(pasted)]).toEqual([pasted, good]);
    expect(readLink(`http://127.0.0.1:8787/${address}#${secret}`)).toEqual({ ...good, hub: "http://127.0.0.1:8787" });
  });
  test("with the window of whoever has sent the map behind it, and whoever writes the link down again leaves that out", () => {
    expect(readLink(`${its}~${window}/arrows/save-this`)).toEqual({ ...good, window });
    expect(linkTo({ ...good, window })).toBe(its);
    for (const none of [`${its}~`, `${its}~${window.slice(1)}`, `${its}~${window}x`, `${its}~0${window.slice(1)}`, `${its}-${window}`]) expect([none, readLink(none)]).toEqual([none, good]);
  });
  test("and as mails and chats change it on its way", () => {
    for (const pasted of [
      as("%23"), as("/#"), as("?fbclid=IwAR0_x-y.z#"), as("/?utm_source=chat&utm_medium=a%20b#"), as("?x=1%23", "&y=2"), as("#", "."), as("#", ")."), as("#", ","), as("#", "?fbclid=abc"), as("#", "&sa=D"),
      `"${its}"`, `(${its})`, `[the map](${its})`, `Here it is: ${its}`, `Here it is:\r\n\r\n${its}\r\n\r\nAnna`, `https://www.example.com/url?q=${as("%23")}&sa=D&source=editors`,
    ])
      expect([pasted, readLink(pasted)]).toEqual([pasted, good]);
  });
  test("where somebody has to sign in first, it also says where the app waits for them on their computer, and only with a window [system-map: parts/links, arrows/open-this-link]", () => {
    const [hub, address, secret, window] = ["https://hub.example", "6Tn4GkBybTYQUi2Vr2ZREa", "4hA3gDjHv5HPTZp6xE1aLT", "9hA3gDjHv5HPTZp6xE1aLT"];
    const waits = "http://127.0.0.1:51234/Ab-3_gDjHv5HPTZp6xE1aL";
    for (const its of [secret, ""]) {
      const link = linkForThem({ hub, address, secret: its, window });
      expect(linkAndBack(link, waits)).toBe(`${link}~51234.Ab-3_gDjHv5HPTZp6xE1aL`);
      expect(readLink(linkAndBack(link, waits))).toEqual({ hub, address, secret: its, window, back: waits });
      for (const odd of ["~512345.Ab-3_gDjHv5HPTZp6xE1aL", "~51234.Ab-3_gDjHv5HPTZp6xE1a", "~51234.Ab-3_gDjHv5HPTZp6xE1aLx", "~99999.Ab-3_gDjHv5HPTZp6xE1aL", "~evil.example.Ab-3_gDjHv5HPTZp6xE1aL"])
        expect([odd, readLink(link + odd)]).toEqual([odd, { hub, address, secret: its, window }]);
    }
    for (const none of ["", `~${"z".repeat(22)}`]) expect([none, readLink(`${hub}/${address}#${secret}${none}~51234.Ab-3_gDjHv5HPTZp6xE1aL`)]).toEqual([none, { hub, address, secret }]);
  });

  test("and a page opens only the one that its own address is. Otherwise whoever sends an address leads people anywhere with our name", () => {
    for (const here of [its, `${its}/arrows/save-this`, as("%23"), as("/#"), as("?x=1%23", "&y=2"), as("?from=https://www.example.com/#")]) expect([here, linkHere(new URL(here))]).toEqual([here, good]);
    const [there, invitation] = ["https://www.example.com", "BZbvhDSVJyPQpWmEnqhKyQT6rAGsWcTdbYhHgVf9Jm7K"];
    const maps = "https://my.systemmapwiki.me"; // the key of a browser lies at that address, so no map opens there
    for (const one of [
      `${HUB}/x?${there}/${address}#${invitation}`, `${HUB}/?${there}/${address}#${secret}`, `${HUB}/${there}/${address}#${invitation}`, `${HUB}/x#${there}/${address}#${secret}`, `${HUB}/x?${its}`,
      `https://somebody@systemmapwiki.me/${address}#${secret}`, `${maps}/assets/x?${maps}/${address}#${secret}`, `${maps}/${address}#${secret}`, `${maps}/x?${its}`,
    ])
      expect([one, linkHere(new URL(one))]).toEqual([one, { cannot: expect.stringContaining("This is no link to a map.") }]);
  });
  test("and when a part of it is missing, it says which", () => {
    for (const half of [`${HUB}/${address}`, `${HUB}/${address}/`, `${HUB}/${address}?x=y`, `${HUB}/${address}#`, `${HUB}/${address}#${secret.slice(1)}`, `${its}x`, `${HUB}/${address}#0${secret.slice(1)}`]) expect([half, readLink(half)]).toEqual([half, { cannot: expect.stringContaining("The key is missing") }]);
    for (const none of ["", "hello", HUB, `${HUB}/${address.slice(1)}#${secret}`, `${HUB}/${address}x#${secret}`, `http://systemmapwiki.me/${address}#${secret}`, `ftp://systemmapwiki.me/${address}#${secret}`, `${HUB}/questions#${secret}`, `${HUB}/x/${address}#${secret}`, `javascript:alert(1)//${address}#${secret}`]) expect([none, readLink(none)]).toEqual([none, { cannot: expect.stringContaining("This is no link to a map.") }]);
  });
});

describe("the file with somebody's own key [system-map: arrows/where-is-my-key]", () => {
  test("says what it is, and gives the key again", () => {
    const key = newKey();
    const text = textOfKey(key);
    expect(text).toContain("This is your own key for System Map Wiki, for this computer.");
    expect(readKey(text)).toEqual({ key, hub: { address: HUB, pass: undefined } });
    expect(readKey(`\uFEFF${text.replaceAll("\n", "\r\n")}`)).toHaveProperty("key", key); // as an editor on Windows can save it
  });
  test("can name a hub of somebody's own, and the pass for it", () => {
    const key = newKey();
    const says = (more: object) => readKey(JSON.stringify({ key, ...more }));
    expect(says({ hub: "https://maps.our-team.example/", pass: "only-for-us" })).toEqual({ key, hub: { address: "https://maps.our-team.example", pass: "only-for-us" } });
    expect(says({ hub: "http://127.0.0.1:8787" })).toHaveProperty("hub.address", "http://127.0.0.1:8787");
    for (const hub of ["http://maps.our-team.example", "https://maps.our-team.example/maps", "maps.our-team.example", 7]) expect([hub, says({ hub })]).toEqual([hub, { cannot: expect.stringContaining(`"hub" is the address`) }]);
    for (const pass of ["two words", "", 7, "new\nline"]) expect([pass, says({ pass })]).toEqual([pass, { cannot: expect.stringContaining(`"pass" is what your hub asks for`) }]);
  });
  test("a file without a key says so, and nothing of what stands in it", () => {
    for (const none of ["", "{", "[]", "null", "{}", `{"key":"secret but wrong"}`]) expect([none, readKey(none)]).toEqual([none, { cannot: "There is no key in it that System Map Wiki could have made." }]);
  });
  test("a short name is as long as a new one", () => expect(newName()).toHaveLength(7));
});
