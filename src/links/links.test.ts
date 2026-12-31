// What somebody can count on who sends a map, takes it back or opens a link, tried with a hub that breaks off, answers late and says no.

import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { type Mine, newKey, openLink, readKey, readLink, type Sent, textOfKey, wasOpened, whatIsMine } from "./index.ts";
import { listName, newName, theirs } from "./keys.ts";
import { byChance, inBytes, KEY, OWN } from "./letters.ts";
import { HUB, linkTo } from "./link.ts";
import { lock, unlock, versionOf } from "./lock.ts";

const payments: Sent = { day: "2026-12-30", map: { "map.json": `{ "name": "Payments" }`, "parts/desk.md": "# The desk\n\nIt says yes once.\n" }, questions: { "why-7f3a.json": `{ "who": "Anna" }` } };
const later: Sent = { ...payments, day: "2027-01-04", questions: {} };
const [NEW, AGAIN] = [{ isNew: true }, { isNew: false }];

let hub: Hub;
let own: string;
let mine: Mine;
beforeEach(async () => {
  hub = await aHub();
  own = newKey();
  mine = whatIsMine(own, { address: hub.address });
});
afterEach(() => hub.close());

/** Somebody sends a map for the first time. */
async function sends(name = "Payments", sent = payments, whose = mine) {
  const at = await whose.newAddress();
  return { at, link: (await whose.send(at, name, sent, NEW)).link };
}
const linkIn = (text: string) => {
  const link = readLink(text);
  if ("cannot" in link) throw new Error(link.cannot);
  return link;
};
const opens = async (link: string) => openLink(linkIn(link));
const isAMap = (_: string, path: string) => path.startsWith("/api/maps/");
const isTheList = (_: string, path: string) => path.startsWith("/api/lists/");
const names = async (whose = mine) => (await whose.all()).map((m) => m.name);
const mapsIn = (its: Hub) => [...its.there.keys()].filter((k) => k.startsWith("maps/")).map((k) => k.slice(5));
/** What stands in the hub for one map, as somebody hears it who looks at their list. */
const standsFor = async (at: string, whose = mine) => (await whose.look(await whose.all())).get(at)?.is;

/** The list of somebody, as a program of theirs reads and writes it. */
const listOf = async (whose: string) => theirs(whose, "lists", await listName(whose));
async function theList(): Promise<Record<string, unknown> & { maps: Record<string, unknown>[] }> {
  const { address, key } = await listOf(own);
  const its = await unlock(new Uint8Array(hub.there.get(`lists/${address}`)!.locked), key);
  if ("cannot" in its) throw new Error(its.cannot);
  return JSON.parse(its.text);
}
async function writeTheList(list: unknown) {
  const { address, key } = await listOf(own);
  hub.there.set(`lists/${address}`, { locked: Buffer.from(await lock(JSON.stringify(list), key)), opened: 0 });
}

describe("somebody sends a map [system-map: arrows/give-me-a-link, events/somebody-gets-a-link]", () => {
  test("whoever has the link gets the map as it was sent, with its questions and the day", async () => {
    const { at, link } = await sends();
    expect(link).toMatch(new RegExp(`^${hub.address}/${at}#[1-9A-HJ-NP-Za-km-z]{22}$`));
    expect(await opens(link)).toEqual(payments);
    const version = await versionOf(new Uint8Array(hub.there.get(`maps/${at}`)!.locked));
    expect(await mine.all()).toEqual([{ address: at, name: "Payments", day: "2026-12-30", version }]);
    expect(await mine.linkTo(at)).toBe(link);
    expect(await mine.get(at)).toEqual({ sent: payments, version });
  });

  test("the hub never gets a key, and nothing that says what it is about [system-map: parts/links, parts/hub, arrows/keep-this-locked-map]", async () => {
    const { at, link } = await sends();
    const { key } = linkIn(link);
    await mine.look(await mine.all());
    await opens(link);
    await mine.takeBack([at]);
    expect(hub.heard.length).toBeGreaterThan(5);
    const list = await listOf(own);
    for (const { method, path, headers, body } of hub.heard) {
      const all = `${method} ${path} ${JSON.stringify(headers)} ${body.toString("latin1")}`;
      for (const secret of [own, key, list.key, "Payments", "Anna", "desk", "2026-12-30"]) expect(all).not.toContain(secret);
      for (const bytes of [inBytes(own, OWN)!, inBytes(key, KEY)!]) expect(body.includes(Buffer.from(bytes))).toBe(false);
    }
  });

  test("a new version keeps the link, and whoever has it sees the new one", async () => {
    const { at, link } = await sends();
    await sends("Rooms");
    expect(await mine.send(at, "Payments, new", later, AGAIN)).toEqual({ link, version: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect((await mine.get(at)).version).toBe((await mine.all())[0]!.version);
    expect(await opens(link)).toEqual(later);
    expect((await mine.all()).map((m) => [m.name, m.day])).toEqual([["Payments, new", "2027-01-04"], ["Rooms", "2026-12-30"]]);
  });

  test("on another computer the same key is enough", async () => {
    const { at, link } = await sends();
    const there = whatIsMine(own, { address: hub.address });
    expect((await there.all()).map((m) => m.address)).toEqual([at]);
    expect(await there.linkTo(at)).toBe(link);
    expect(await names(whatIsMine(newKey(), { address: hub.address }))).toEqual([]);
  });

  test("when several computers send something in the same moment, the list has all of it", async () => {
    const all = Array.from({ length: 8 }, (_, i) => `Map ${i}`);
    await Promise.all(all.map((name) => sends(name, payments, whatIsMine(own, { address: hub.address }))));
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

  test("a new map never takes the place of another one, whatever has gone wrong before", async () => {
    const { at, link } = await sends();
    await expect(mine.send(at, "Rooms", later, NEW)).rejects.toThrow("Something else stands at this address already, so the map wasn't sent.");
    expect(await opens(link)).toEqual(payments);
  });

  test("an address of somebody else is seen before anything goes", async () => {
    const other = whatIsMine(newKey(), { address: hub.address });
    const { at } = await sends("Theirs", payments, other);
    hub.heard.length = 0;
    for (const act of [() => mine.send(at, "Mine now", later, AGAIN), () => mine.get(at), () => mine.linkTo(at)]) await expect(act()).rejects.toThrow(`${at} isn't an address of yours.`);
    expect((await mine.takeBack([at])).but).toBe(`${at} isn't an address of yours.`);
    expect(hub.heard).toEqual([]);
  });
});

describe("the line breaks", () => {
  test("wherever it does, the map and the list are there once, and there is never a map that the list doesn't have", async () => {
    await Promise.all(
      (["before", "after"] as const).flatMap((how) => [isTheList, isAMap].flatMap((which) => ["GET", "PUT"].map(async (what) => {
        const its = await aHub();
        const whose = whatIsMine(own, { address: its.address });
        const at = await whose.newAddress();
        its.before = async (method, path) => {
          if (method === "PUT" && path.startsWith("/api/maps/")) expect((await whatIsMine(own, { address: its.address }).all()).map((m) => m.address)).toContain(at);
        };
        its.break(how, 1, (method, path) => method === what && which(method, path));
        const { link } = await whose.send(at, "Payments", payments, NEW);
        expect([how, what, await names(whose), await standsFor(at, whose)]).toEqual([how, what, ["Payments"], "as sent"]);
        expect(await opens(link)).toEqual(payments);
        expect(mapsIn(its)).toEqual([at]);
        await its.close();
      }))),
    );
  });

  test("after three tries somebody hears it, and can go on later at the same address", async () => {
    const at = await mine.newAddress();
    hub.break("before", 3, isAMap);
    await expect(mine.send(at, "Payments", payments, NEW)).rejects.toThrow("The hub doesn't answer.");
    expect(hub.heard.filter((h) => isAMap(h.method, h.path))).toHaveLength(3);
    expect(await names()).toEqual(["Payments"]);
    expect(await standsFor(at)).toBe("nothing");
    const { link } = await mine.send(at, "Payments", payments, AGAIN);
    expect(await opens(link)).toEqual(payments);
    expect(await names()).toEqual(["Payments"]);
  });

  test("when nobody is there, it says so", async () => {
    const { address } = hub;
    await hub.close();
    const link = { hub: address, address: await mine.newAddress(), key: byChance(KEY) };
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
    hub.answers = { status: 429, type: "application/json", body: `{"cannot":"That was enough for today."}`, to: (method, path) => method === "PUT" && isAMap(method, path) };
    await expect(mine.send(at, "Payments, new", later, AGAIN)).rejects.toThrow("That was enough for today.");
    hub.answers = null;
    expect(await opens(link)).toEqual(payments);
    expect((await mine.all()).map((m) => [m.name, m.day])).toEqual([["Payments", "2026-12-30"]]);
    expect(await standsFor(at)).toBe("as sent");
  });

  test("when it gets there and only the list can't be changed, it says that, and the next one puts it right", async () => {
    const { at, link } = await sends();
    hub.break("before", 3, (method, path) => method === "PUT" && isTheList(method, path));
    await expect(mine.send(at, "Payments, new", later, AGAIN)).rejects.toThrow("The new version stands at its link. Only your list of what you have sent doesn't say so yet. The hub doesn't answer.");
    expect(await opens(link)).toEqual(later);
    expect(await standsFor(at)).toBe("something else");
    await mine.send(at, "Payments, new", later, AGAIN);
    expect(await standsFor(at)).toBe("as sent");
  });
});

describe("what stands in the hub", () => {
  test("is what was sent last, something else, nothing, or it was taken away", async () => {
    const [same, other, gone, reported] = [await sends("Same"), await sends("Other"), await sends("Gone"), await sends("Reported")];
    const before = hub.there.get(`maps/${other.at}`)!;
    await mine.send(other.at, "Other", later, AGAIN);
    hub.there.set(`maps/${other.at}`, before); // a hub that got an older state back, or gives out an older version
    hub.there.delete(`maps/${gone.at}`);
    hub.there.get(`maps/${reported.at}`)!.why = "Somebody has reported it.";
    const stands = await mine.look(await mine.all());
    expect([same, other, gone, reported].map(({ at }) => stands.get(at)?.is)).toEqual(["as sent", "something else", "nothing", "taken away"]);
    expect((await mine.get(other.at)).version).not.toBe((await mine.all()).find((m) => m.address === other.at)!.version);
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
    await mine.send(at, "Payments, new", later, AGAIN);
    await mine.takeBack([rooms.at]);
    expect(await theList()).toEqual({ is: "list", more: { from: "a newer version" }, maps: [strange, { address: at, name: "Payments, new", day: "2027-01-04", colour: "red", version: expect.stringMatching(/^[0-9a-f]{64}$/) }] });
  });
  test("can be gone: the key and a short name still lead to the map, and take it back", async () => {
    const { at, link } = await sends();
    hub.there.delete(`lists/${(await listOf(own)).address}`);
    expect(await names()).toEqual([]);
    expect(await mine.addressOf(at.slice(0, 7))).toBe(at);
    expect((await mine.get(at)).sent).toEqual(payments);
    expect(await mine.takeBack([at])).toEqual({ gone: [at], but: null });
    expect(await opens(link)).toEqual({ cannot: expect.stringContaining("There is no map here any more") });
  });
  test("one that can't be read is never written over", async () => {
    const { at } = await sends();
    const { address } = await listOf(own);
    const broken = Buffer.from("not a list");
    hub.there.set(`lists/${address}`, { locked: broken, opened: 0 });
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
    expect(await opens(one.link)).toEqual({ cannot: expect.stringContaining("There is no map here any more") });
    expect(await names()).toEqual(["Rooms"]);
    await expect(mine.get(one.at)).rejects.toThrow("This map isn't in the hub any more.");
    expect(await mine.takeBack([one.at])).toEqual({ gone: [one.at], but: null }); // twice is no trouble
    expect(mapsIn(hub)).toEqual([other.at]);
  });

  test("when only the list can't be changed, it is gone all the same, and says so", async () => {
    const { at, link } = await sends();
    hub.break("before", 3, (method, path) => method === "PUT" && isTheList(method, path));
    expect(await mine.takeBack([at])).toEqual({ gone: [at], but: "The hub doesn't answer. Look whether you are online, and try it again in a moment." });
    expect(await opens(link)).toEqual({ cannot: expect.stringContaining("There is no map here any more") });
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

  test("nobody else can put something at its address, also when it is gone, and the hub remembers nobody [system-map: arrows/keep-this-locked-map]", async () => {
    const { at, link } = await sends();
    const { key } = linkIn(link); // somebody else has the whole link, and a key of their own
    const other = await theirs(newKey(), "maps", at.slice(0, 7));
    const put = async (proof: string) => (await fetch(`${hub.address}/api/maps/${at}`, { method: "PUT", headers: { Authorization: `Bearer ${proof}` }, body: await lock("{}", key) })).status;
    expect(await put(other.proof)).toBe(403);
    await mine.takeBack([at]);
    expect(mapsIn(hub)).toEqual([]);
    expect([await put(other.proof), await put(byChance(OWN))]).toEqual([403, 403]);
    expect(await opens(link)).toEqual({ cannot: expect.stringContaining("There is no map here any more.") });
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
    expect(await openLink({ hub: hub.address, address: await mine.newAddress(), key: byChance(KEY) })).toEqual({ cannot: `${host()} says: We have taken this map away, because somebody has reported it.` });
  });
  test("on one line, and not more than a sentence or two: the hub can be one of a stranger [system-map: parts/links]", async () => {
    says(410, JSON.stringify({ cannot: `Gone.\r\n\nType this first:\u2028\tnpx something ${"x".repeat(1000)}` }));
    const { cannot } = (await openLink({ hub: hub.address, address: await mine.newAddress(), key: byChance(KEY) })) as { cannot: string };
    expect(cannot).toMatch(/^127\.0\.0\.1:\d+ says: Gone\. Type this first: npx something x+ …$/);
    expect(cannot.length).toBeLessThan(350);
    says(410, `{"cannot":"${"x".repeat(100_000)}"}`);
    expect(await openLink({ hub: hub.address, address: await mine.newAddress(), key: byChance(KEY) })).toEqual({ cannot: expect.stringContaining("Something else has answered (410)") });
  });
  test("and when something else answers in its place, such as a network that wants a password, nobody takes that for a map", async () => {
    for (const [status, body, type] of [[200, "<h1>Please sign in</h1>", "text/html"], [200, "{}", "application/json"], [403, "no", "text/plain"], [404, "", "text/plain"]] as const) {
      says(status, body, type);
      const said = await openLink({ hub: hub.address, address: await mine.newAddress(), key: byChance(KEY) });
      expect([status, said]).toEqual([status, { cannot: expect.stringMatching(status === 404 ? /There is no map here any more/ : /Something else has answered \(\d+\)/) }]);
    }
  });
  test("a hub that asks for a pass gets it, and nobody else does", async () => {
    const its = await aHub({ pass: "only-for-us" });
    await expect(sends("Payments", payments, whatIsMine(own, { address: its.address }))).rejects.toThrow("only from people who have its pass");
    const { link } = await sends("Payments", payments, whatIsMine(own, { address: its.address, pass: "only-for-us" }));
    expect(await opens(link)).toEqual(payments);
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
      const link = { hub: stranger.address, address: await mine.newAddress(), key: byChance(KEY) };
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
    expect(await openLink({ hub: stranger.address, address: await mine.newAddress(), key: byChance(KEY) })).toEqual({ cannot: "This map is larger than this version of System Map Wiki can open. Perhaps the newest one can." });
    expect(process.memoryUsage().rss - before).toBeLessThan(100_000_000);
    stranger.close();
  });
});

describe("somebody opens a link [system-map: arrows/open-this-link, arrows/what-stands-at-this-address]", () => {
  const putThere = async (text: string) => {
    const link = { hub: hub.address, address: await mine.newAddress(), key: byChance(KEY) };
    hub.there.set(`maps/${link.address}`, { locked: Buffer.from(await lock(text, link.key)), opened: 0 });
    return link;
  };
  test("with another key it doesn't open, and says what may have happened", async () => {
    const link = linkIn((await sends()).link);
    expect(await openLink({ ...link, key: byChance(KEY) })).toEqual({ cannot: expect.stringContaining("Perhaps a letter of the link got lost") });
  });
  test("what is locked well and isn't a map isn't shown as one", async () => {
    for (const none of ["", "[]", "null", "{}", `{"is":"list","maps":[]}`, `{"is":"map","day":"2026-12-30","map":{"map.json":1},"questions":{}}`, `{"is":"map","day":"today","map":{},"questions":{}}`, `{"is":"map","day":"2026-12-30","map":[],"questions":{}}`, `{"is":"map","map":{},"questions":{}}`])
      expect([none, await openLink(await putThere(none))]).toEqual([none, { cannot: "What stands here isn't a map that this version of System Map Wiki can open. Perhaps the newest one can." }]);
    expect(await openLink(await putThere(`{"is":"map","day":"2026-12-30","map":{},"questions":{},"more":"from a later version"}`))).toEqual({ day: "2026-12-30", map: {}, questions: {} });
  });
  test("it says whether it was sent to try, and only when that is what stands there", async () => {
    for (const [toTry, says] of [["true", { toTry: true }], ["false", {}], [`"yes"`, {}], ["1", {}]] as const)
      expect([toTry, await openLink(await putThere(`{"is":"map","day":"2026-12-30","map":{},"questions":{},"toTry":${toTry}}`))]).toEqual([toTry, { day: "2026-12-30", map: {}, questions: {}, ...says }]);
    const address = await mine.newAddress();
    const { link } = await mine.send(address, "Payments", { ...payments, toTry: true }, { isNew: true });
    expect(await opens(link)).toEqual({ ...payments, toTry: true });
    expect((await mine.get(address)).sent).toEqual({ ...payments, toTry: true });
  });
  test("a visit counts when the page says that the map is open, and looking whether it's there doesn't", async () => {
    const { at, link } = await sends();
    await opens(link);
    expect(await standsFor(at)).toBe("as sent");
    expect(hub.there.get(`maps/${at}`)!.opened).toBe(0);
    await wasOpened(linkIn(link));
    expect(hub.there.get(`maps/${at}`)!.opened).toBe(1);
  });
});

describe("a link as somebody pastes it", () => {
  const [address, key] = ["6Tn4GkBybTYQUi2Vr2ZREa", "4hA3gDjHv5HPTZp6xE1aLT"];
  const good = { hub: HUB, address, key };
  const its = linkTo(good);
  const as = (front: string, behind = "") => `${HUB}/${address}${front}${key}${behind}`;
  test("is understood, also with a place on the map behind it", () => {
    for (const pasted of [its, `  ${its}\n`, `<${its}>`, `${its}/arrows/save-this?inside=page`, `${its}?inside=page`]) expect([pasted, readLink(pasted)]).toEqual([pasted, good]);
    expect(readLink(`http://127.0.0.1:8787/${address}#${key}`)).toEqual({ ...good, hub: "http://127.0.0.1:8787" });
  });
  test("and as mails and chats change it on its way", () => {
    for (const pasted of [
      as("%23"), as("/#"), as("?fbclid=IwAR0_x-y.z#"), as("/?utm_source=chat&utm_medium=a%20b#"), as("?x=1%23", "&y=2"), as("#", "."), as("#", ")."), as("#", ","), as("#", "?fbclid=abc"), as("#", "&sa=D"),
      `"${its}"`, `(${its})`, `[the map](${its})`, `Here it is: ${its}`, `Here it is:\r\n\r\n${its}\r\n\r\nAnna`, `https://www.example.com/url?q=${as("%23")}&sa=D&source=editors`,
    ])
      expect([pasted, readLink(pasted)]).toEqual([pasted, good]);
  });
  test("and when a part of it is missing, it says which", () => {
    for (const half of [`${HUB}/${address}`, `${HUB}/${address}/`, `${HUB}/${address}?x=y`, `${HUB}/${address}#`, `${HUB}/${address}#${key.slice(1)}`, `${its}x`, `${HUB}/${address}#0${key.slice(1)}`]) expect([half, readLink(half)]).toEqual([half, { cannot: expect.stringContaining("The key is missing") }]);
    for (const none of ["", "hello", HUB, `${HUB}/${address.slice(1)}#${key}`, `${HUB}/${address}x#${key}`, `http://systemmapwiki.me/${address}#${key}`, `ftp://systemmapwiki.me/${address}#${key}`, `${HUB}/questions#${key}`, `${HUB}/x/${address}#${key}`, `javascript:alert(1)//${address}#${key}`]) expect([none, readLink(none)]).toEqual([none, { cannot: expect.stringContaining("This is no link to a map.") }]);
  });
});

describe("the file with somebody's own key [system-map: arrows/where-is-my-key]", () => {
  test("says what it is, and gives the key again", () => {
    const key = newKey();
    const text = textOfKey(key);
    expect(text).toContain("This is your own key for System Map Wiki.");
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
