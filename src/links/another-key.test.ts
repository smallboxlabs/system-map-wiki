// Somebody loses a computer. With their spare key they lock it out: every place of theirs gets another key. Whoever has found that computer knows this app, too.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { aHub, asBefore, type Hub, nothingIsDue, type Says } from "../../tests/a-hub.ts";
import { writesOnTheList } from "../../tests/a-list.ts";
import { getReady, goOn, type KeysHere, isGoodHere, isOnPaper as isWrittenDown, letItWait, type Moving, newestFrom, nextFrom, stillWaits, whereItWaits, whyItIsOver } from "./another-key.ts";
import { changedKey, type Memory, type News, newKey, openLink, type OwnKey, ownList, readKey, readLink, type Sent, textOfKey, whatIsMine } from "./index.ts";
import { listName, ownAt, theirs } from "./keys.ts";
import { fromBase64, inBase64 } from "./letters.ts";
import { type Line, putWhole } from "./hub.ts";
import { lock, utf8, versionOf } from "./lock.ts";
import { copyOf, inOrder, itsPlace, NO_MEMORY } from "./one-map.ts";
import { MAY, textOfMap, withAllOfIt } from "./packets.ts";
import { ownFrom, newSpare, signerOf } from "./spare.ts";
import { linesOf, newKeys, openBox, saysTheirKey, type WayIn } from "./ways.ts";

const DAY = "2026-12-31";
const REPLACED = `This spare key opens nothing any more. Another one has taken its place on ${DAY}, so look for that one.`;
const rooms: Sent = { day: DAY, map: { "map.json": `{ "name": "Room booking" }`, "parts/desk.md": "# The desk\n\nIt says yes once.\n" }, questions: {} };
const later: Sent = { ...rooms, map: { ...rooms.map, "parts/desk.md": "# The desk\n\nIt says yes twice.\n" } };
const [ASK, CHANGE, MANAGES] = [MAY.read | MAY.ask, withAllOfIt(MAY.change | MAY.link), withAllOfIt(MAY.manage)];

let hub: Hub;
/** One computer: what lies on it, and what it remembers. */
function computer(keys: KeysHere<string>, files = new Map<string, string>()) {
  const memory: Memory = { all: async () => [...files.keys()], read: async (at) => files.get(at) ?? null, keep: async (at, text) => void (text === null ? files.delete(at) : files.set(at, text)) };
  const heard: News[] = [];
  return { keys, files, memory, heard, mine: whatIsMine(keys.own, { address: hub.address }, { signer: keys.signer, memory, day: () => DAY, hears: (_, news) => void heard.push(...news) }) };
}
type Computer = ReturnType<typeof computer>;
const here = () => ({ address: hub.address });
/** Somebody with a spare key, and the first computer of theirs. They have written it down, and it lies on none of their computers any more. */
async function somebody({ isOnPaper = true } = {}) {
  const spare = newSpare();
  const first = computer({ own: await ownFrom(spare, 1), signer: await signerOf(spare), nth: 1 });
  if (isOnPaper) await ownList(first.keys.own, here()).onPaper();
  return { spare, first };
}
/** Where the list of whoever has this key stands in the hub. */
const listOf = async (own: string) => theirs(own, "lists", await listName(own));
/** They sit at this computer, or at a new one without anything, and lock out all others. */
async function locksOut(spare: string, at: Computer | null, { isAnother = false, atMost, before = null, ...how }: { breaks?: () => void; isAnother?: boolean; atMost?: number; /** What lies there still from the last time. */ before?: Moving<string> | null } = {}) {
  const memory = at?.memory ?? computer({ own: "" }).memory;
  const next = await nextFrom(spare, at?.keys ?? null, here(), { isAnother, memory, before });
  if (!next) throw new Error("Nothing was ever sent with this one.");
  const moving = await getReady(next, spare, { hub: here(), memory });
  how.breaks?.();
  const its = await goOn(moving, next.to, { hub: here(), memory, day: DAY, ...(atMost && { atMost }) });
  return { ...its, now: computer(next.to, at?.files), moving, to: next.to, fresh: next.fresh };
}
/** From these keys to those, and nothing was there before. */
const asNext = (from: KeysHere<string>, to: KeysHere<string>) => ({ from, to: to as { own: string; signer: string; nth: number }, earlier: [], older: [], fresh: null });
/** Whether this computer still opens a map, at this hub. */
const stillOpens = async ({ keys }: Computer, at: string, where = hub) => (await fetch(`${where.address}/api/maps/${at}`, { headers: { Authorization: `Bearer ${(await ownAt(keys.own, where.address, at)).proof}` } })).status === 200;
const aMap = async ({ mine }: Computer, name = "Room booking") => {
  const at = await mine.newAddress();
  return { at, link: (await mine.send(at, name, rooms, { instead: null })).link! };
};
const linkIn = (text: string) => {
  const link = readLink(text);
  if ("cannot" in link) throw new Error(link.cannot);
  return link;
};
const there = (at: string) => hub.there.get(`maps/${at}`)!;
const letsIn = async (by: Computer, who: Computer, at: string, name: string, may: number, from = "Anna") => who.mine.sayYes(linkIn((await by.mine.invite(at, { name, may, from, called: "Room booking", place: null }))!));
const newsOf = async ({ mine, heard }: Computer, at: string) => (await mine.people(at), heard.splice(0));
const stands = async ({ mine }: Computer, at: string) => (await mine.look((await mine.all()).filter((m) => m.address === at))).get(at)?.is;

let [patrick, anna]: Awaited<ReturnType<typeof somebody>>[] = [];
beforeEach(async () => {
  hub = await aHub();
  [patrick, anna] = [await somebody(), await somebody()];
});
afterEach(() => hub.close());

describe("locking out a lost computer [system-map: parts/links]", () => {
  test("it gets in nowhere any more, at one's own maps and at those of others, and everybody else goes on as before", async () => {
    const [laptop, { at, link }] = [patrick!.first, await aMap(patrick!.first)];
    const [home, theirMap] = [computer(laptop.keys), await aMap(anna!.first, "The kitchen")];
    await letsIn(anna!.first, laptop, theirMap.at, "Patrick", CHANGE);
    await letsIn(laptop, anna!.first, at, "Anna", MANAGES, "Patrick");
    const toAsk = (await home.mine.usualLink(at, true))!;
    const [before] = [await home.mine.links(at), await newsOf(anna!.first, at), await newsOf(anna!.first, theirMap.at)];

    const { left, maps, now } = await locksOut(patrick!.spare, home);
    expect([left, maps.map(({ address, is }) => [address, is])]).toEqual([null, [[at, "moved"], [theirMap.at, "moved"]]]);
    // the finder has the laptop open
    const finder = computer(laptop.keys, laptop.files);
    await expect(finder.mine.all()).rejects.toThrow("This computer was locked out on 2026-12-31, with your spare key");
    for (const one of [at, theirMap.at]) {
      const { proof } = await ownAt(laptop.keys.own, hub.address, one);
      const answer = await fetch(`${hub.address}/api/maps/${one}`, { headers: { Authorization: `Bearer ${proof}` } });
      expect(answer.status).toBe(404);
    }
    // and Patrick goes on at home
    expect((await now.mine.all()).map(({ address, name, as }) => [address, name, as])).toEqual([[theirMap.at, "Room booking", "Patrick"], [at, "Room booking", undefined]]);
    expect(await now.mine.links(at)).toEqual(before);
    expect((await now.mine.send(at, "Room booking", later, { instead: 1 })).link).toBe(link);
    expect((await now.mine.get(theirMap.at)).map).toEqual(rooms.map);
    for (const one of [link, toAsk]) expect((await openLink(linkIn(one)) as { sent: Sent }).sent.map).toEqual(later.map);
    expect((await now.mine.people(at))!.all.map(({ is, name }) => [is, name])).toEqual([["owner", ""], ["person", "Anna"]]);
    // Anna gets in as before, and hears of it once
    expect([await newsOf(anna!.first, at), await newsOf(anna!.first, theirMap.at)]).toEqual([[{ moved: "" }], [{ moved: "Patrick" }]]);
    expect([await newsOf(anna!.first, at), await newsOf(anna!.first, theirMap.at)]).toEqual([[], []]);
    expect((await now.mine.get(theirMap.at)).map).toEqual(rooms.map); // also after the map has got another key
  });

  test("it goes out also on a day on which the hub takes nothing else any more. The map gets its new key with the first look after that", async () => {
    const [laptop, { at }, theirMap, gone] = [patrick!.first, await aMap(patrick!.first), await aMap(anna!.first, "The kitchen"), await aMap(anna!.first, "The garden")];
    for (const one of [theirMap, gone]) await letsIn(anna!.first, laptop, one.at, "Patrick", ASK);
    hub.there.delete(`maps/${gone.at}`); // so it has to go from their new list
    expect(hub.heard.filter(({ headers }) => "hub-for" in headers)).toEqual([]); // only a lock-out says that it is one
    hub.isFull = true;
    await expect(laptop.mine.send(at, "Room booking", later, { instead: 1 })).rejects.toThrow("it takes nothing more before tomorrow");
    const nth = there(at).lock;
    const { left, maps, now } = await locksOut(patrick!.spare, null);
    expect([left, maps.map(({ is }) => is).sort()]).toEqual([null, ["moved", "moved", "no way in"]]);
    for (const one of [at, theirMap.at]) expect([await stillOpens(laptop, one), await stillOpens(now, one)]).toEqual([false, true]);
    expect((await now.mine.all()).map(({ address }) => address).sort()).toEqual([at, theirMap.at].sort());
    await expect(laptop.mine.all()).rejects.toThrow("This computer was locked out on 2026-12-31, with your spare key");
    hub.isFull = false;
    await now.mine.look(await now.mine.all());
    expect(there(at).lock).toBe(nth + 1);
    const saidSo = hub.heard.filter(({ headers }) => "hub-for" in headers);
    expect([...new Set(saidSo.map(({ method, path, headers }) => `${method} ${path.split("/")[2]} ${String(headers["hub-for"])}`))]).toEqual(["PUT lists lock-out"]);
  });

  test("the map gets a new key with that, also when the hub says that it needs none, and on a computer that has never seen it", async () => {
    const { at } = await aMap(patrick!.first);
    hub.lies = nothingIsDue;
    for (const sits of [patrick!.first, null]) {
      const nth = there(at).lock;
      await locksOut(patrick!.spare, sits);
      expect(there(at).lock).toBe(nth + 1);
    }
  });

  test("at a map of somebody else it gets one as soon as they look, also when the hub says that it needs none, and on a computer of theirs that has never seen it", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(anna!.first, "The kitchen")];
    await letsIn(anna!.first, laptop, at, "Patrick", ASK);
    await newsOf(anna!.first, at);
    hub.lies = nothingIsDue;
    let now: Computer = laptop;
    for (const looks of [anna!.first, computer(anna!.first.keys)]) {
      const nth = there(at).lock;
      ({ now } = await locksOut(patrick!.spare, now));
      expect(there(at).lock).toBe(nth);
      expect([await newsOf(looks, at), there(at).lock]).toEqual([[{ moved: "Patrick" }], nth + 1]);
    }
  });

  test("when the hub stops answering while their list goes to its new place, they read that, and nothing has changed yet", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    const heal = hub.break("before", Infinity, (method, path) => method === "PUT" && path.startsWith("/api/lists/"));
    await expect(locksOut(patrick!.spare, laptop)).rejects.toThrow("The hub doesn't answer.");
    heal();
    expect(await stands(laptop, at)).toBe("as sent");
    expect((await locksOut(patrick!.spare, laptop)).left).toBeNull();
  });

  test("the finder is faster, and can't lock anybody out without the spare key. Not at a map, and not by giving it away", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    const [finder, accomplice, before] = [await somebody(), await somebody(), JSON.stringify(there(at).ways)];
    const moving = await getReady(asNext(laptop.keys, finder.first.keys), finder.spare, { hub: here(), memory: laptop.memory }); // their own spare key has signed
    for (const from of [laptop.keys, { own: laptop.keys.own }, { ...laptop.keys, signer: finder.first.keys.signer }]) {
      expect((await goOn({ ...moving, from }, finder.first.keys, { hub: here(), memory: laptop.memory, day: DAY })).maps).toEqual([{ address: at, name: "Room booking", is: "not yet", but: expect.stringContaining("Only the spare key of whoever has this place can do that.") }]);
    }
    expect(JSON.stringify(there(at).ways)).toBe(before);

    await letsIn(laptop, accomplice.first, at, "Nobody", MANAGES, "Patrick");
    const way = (await laptop.mine.people(at))!.all.find(({ name }) => name === "Nobody")!.way;
    expect(await laptop.mine.giveTo(at, way, "Patrick")).toBe("offered");
    await accomplice.first.mine.takeIt(at);
    expect(await laptop.mine.giveTo(at, way, "Patrick")).toBe("needs it");
    await expect(laptop.mine.giveTo(at, way, "Patrick", finder.spare)).rejects.toThrow("Only the spare key of whoever has this place can do that.");
    expect((await laptop.mine.people(at))!.me.is).toBe("owner");
    expect(await laptop.mine.giveTo(at, way, "Patrick", patrick!.spare)).toBe("given"); // and with it, it goes
    expect((await accomplice.first.mine.people(at))!.me.is).toBe("owner");
  });

  test("the line breaks after some of the maps. The next command goes on, and nobody needs the spare key once more", async () => {
    const laptop = patrick!.first;
    const all = [await aMap(laptop, "One"), await aMap(laptop, "Two"), await aMap(laptop, "Three")];
    const [home, wrong] = [computer(laptop.keys), all[1]!.at];
    const heal = hub.break("before", Infinity, (_, path) => path.startsWith(`/api/maps/${wrong}`));
    const { left, maps, moving, to, now } = await locksOut(patrick!.spare, home);
    expect(maps.map(({ name, is }) => [name, is])).toEqual([["One", "moved"], ["Two", "not yet"], ["Three", "moved"]]);
    expect([Object.keys(left!.signs), left!.since]).toEqual([[wrong], moving.since]); // it counts from the day on which somebody has typed the spare key, also when nothing has gone since then
    expect(JSON.stringify(left)).not.toContain(patrick!.spare);
    expect((await goOn({ ...left!, since: left!.since! - 40 }, to, { hub: here(), memory: home.memory, day: DAY })).left?.signs).toEqual(left!.signs); // their own hub is never given up
    heal();
    const finder = computer(laptop.keys, laptop.files);
    expect(await stands(finder, wrong)).toBe("as sent"); // it still gets in there
    const kept = JSON.parse(JSON.stringify(left)) as Moving; // as it stands in a file
    expect(await goOn(kept, to, { hub: here(), memory: home.memory, day: DAY })).toEqual({ left: null, maps: [{ address: wrong, name: "Two", is: "moved", links: [], knows: [""], people: [], news: [] }] });
    await expect(finder.mine.all()).rejects.toThrow("locked out");
    expect(await Promise.all(all.map(({ at }) => stands(now, at)))).toEqual(["as sent", "as sent", "as sent"]);
  });

  test("an answer that gets lost on its way changes nothing about it", async () => {
    const { at } = await aMap(patrick!.first);
    hub.break("after", 1, (_, path) => path.endsWith("/keys"));
    expect((await locksOut(patrick!.spare, patrick!.first)).maps).toMatchObject([{ is: "moved" }]);
    expect(there(at).ways.filter(({ kind }) => kind === "owner")).toHaveLength(1);
  });

  test("the hub stops answering right after a place has its new key. That is nothing wrong: the next look does the rest, and what belonged to the lost computer is gone here, too", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    await laptop.mine.invite(at, { name: "Ben", may: ASK, from: "Patrick", called: "Room booking", place: null });
    await laptop.mine.people(at);
    const remembers = async () => (await copyOf(laptop.memory, at))!.ways.map(({ kind }) => kind).sort();
    expect(await remembers()).toEqual(["invitation", "link", "owner"]);
    let [nth, looks, heal] = [there(at).lock, 0, () => {}];
    const breaks = () => void (heal = hub.break("before", Infinity, (_, path) => path.endsWith("/ways") && ++looks > 3)); // the old key gets in, then it doesn't any more, and the new one does
    const { left, maps, now } = await locksOut(patrick!.spare, laptop, { breaks });
    expect([left, maps, await remembers()]).toEqual([null, [{ address: at, name: "Room booking", is: "moved", links: [], knows: [""], people: [], news: [] }], ["link", "owner"]]);
    heal();
    expect([there(at).lock, (await now.mine.people(at))!.all.map(({ is }) => is), there(at).lock]).toEqual([nth, ["owner"], nth + 1]);
  });

  test("until the next look this computer remembers of their place what the hub has there: also what they have said yes to, and nobody has read yet", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(anna!.first)];
    await letsIn(anna!.first, laptop, at, "Patrick", ASK);
    await letsIn(anna!.first, laptop, at, "Patrick, who works on it", CHANGE);
    await laptop.mine.people(at);
    let looks = 0;
    await locksOut(patrick!.spare, laptop, { breaks: () => void hub.break("before", Infinity, (_, path) => path.endsWith("/ways") && ++looks > 3) });
    const left = (ways: readonly { kind: string; since: readonly object[] }[]) => ways.find(({ kind }) => kind === "person")!.since.map((its) => Object.keys(its)[0]);
    expect([left(there(at).ways), left((await copyOf(laptop.memory, at))!.ways)]).toEqual([["yes", "key"], ["yes", "key"]]);
  });

  test("two computers do it at the same time with the same paper, and end with the same key", async () => {
    const maps = [await aMap(patrick!.first, "One"), await aMap(patrick!.first, "Two")];
    const [home, office] = [computer(patrick!.first.keys), computer(patrick!.first.keys)];
    const [a, b] = await Promise.all([locksOut(patrick!.spare, home), locksOut(patrick!.spare, office)]);
    expect([a.to, a.left, b.left]).toEqual([b.to, null, null]);
    for (const { now } of [a, b]) expect(await Promise.all(maps.map(({ at }) => stands(now, at)))).toEqual(["as sent", "as sent"]);
    // one has begun and has broken off, and the other one begins later
    const wrong = hub.break("before", Infinity, (_, path) => path.startsWith("/api/maps/"));
    const c = await locksOut(patrick!.spare, a.now);
    wrong();
    const d = await locksOut(patrick!.spare, b.now);
    expect([c.to.nth, d.to.nth, d.maps.map(({ is }) => is)]).toEqual([3, 4, ["moved", "moved"]]); // nobody can tell which of them is the lost one, so the last one is in
  });

  test("the lost computer reads that, also when it has seen a newer list than the one that was ended, and the one in front of them remembers the old list no more", async () => {
    const { spare, first: laptop } = await somebody();
    const home = computer(laptop.keys);
    await aMap(laptop);
    const back = hub.asItIs();
    for (const name of ["Two", "Three", "Four"]) await aMap(laptop, name);
    await home.mine.all();
    back(); // the hub has lost the last changes
    const { now } = await locksOut(spare, null);
    await expect(laptop.mine.all()).rejects.toThrow("This computer was locked out on 2026-12-31");
    await now.mine.all();
    const again = await locksOut(spare, now);
    await again.now.mine.all();
    const lists = await Promise.all([now, again.now].map(async ({ keys }) => `list-${(await listOf(keys.own)).address}`));
    expect([...now.files.keys()].filter((name) => name.startsWith("list-"))).toEqual(lists.slice(1));
  });

  test("a second time, it is the third key. And a computer that comes back later reads what has happened, and on which day", async () => {
    await aMap(patrick!.first);
    const { now } = await locksOut(patrick!.spare, patrick!.first);
    const again = await locksOut(patrick!.spare, now);
    expect([now.keys.nth, again.now.keys.nth, again.now.keys.own]).toEqual([2, 3, await ownFrom(patrick!.spare, 3)]);
    for (const old of [patrick!.first, now]) {
      const list = ownList(old.keys.own, here());
      expect(await list.whole()).toEqual({ number: expect.any(Number), over: DAY, maps: [], me: "", browsers: [], others: [], more: {} }); // and no name of any map
      for (const what of [() => list.callThem("Nobody"), () => list.onPaper(), () => list.takeIn({ maps: [], me: "Nobody", browsers: [], others: [], more: {} })]) await expect(what()).rejects.toThrow("locked out");
      for (const what of [() => old.mine.all(), () => old.mine.theirName(), () => old.mine.send("x".repeat(22), "", rooms, { instead: null })]) await expect(what()).rejects.toThrow("This computer was locked out on 2026-12-31, with your spare key, and gets in nowhere any more.");
    }
  });
});

describe("a spare key that may lie on the lost computer, too [system-map: parts/links, arrows/where-is-my-key]", () => {
  test("is over then, and they get a new one. Whoever has found the old one gets in nowhere with it, and locks out nobody", async () => {
    const { spare, first: laptop } = await somebody({ isOnPaper: false });
    const { at, link } = await aMap(laptop);
    const { left, maps, now, to, fresh } = await locksOut(spare, computer(laptop.keys));
    expect([left, maps.map(({ is }) => is), to]).toEqual([null, ["moved"], { own: await ownFrom(fresh!, 1), signer: await signerOf(fresh!), nth: 1 }]);
    expect(fresh).not.toBe(spare);

    const [finder, before] = [computer(laptop.keys, laptop.files), JSON.stringify(there(at).ways)];
    await expect(finder.mine.all()).rejects.toThrow("This computer was locked out on 2026-12-31");
    await expect(locksOut(spare, finder)).rejects.toThrow(REPLACED);
    expect([await newestFrom(spare, here()), await nextFrom(spare, null, here()), await whyItIsOver(spare, here())]).toEqual([null, null, REPLACED]);
    expect(JSON.stringify(there(at).ways)).toBe(before);

    expect(await newestFrom(fresh!, here())).toMatchObject({ nth: 1, own: to.own, isEnded: false }); // the new one finds everything
    expect((await now.mine.send(at, "Room booking", later, { instead: 1 })).link).toBe(link);
    expect((await locksOut(fresh!, now)).maps).toMatchObject([{ is: "moved" }]);
  });

  test("whoever has found it can be faster at a map that couldn't be reached in that moment. Then somebody reads which one it is, and all others are theirs", async () => {
    const { spare, first: laptop } = await somebody({ isOnPaper: false });
    const [{ at: kitchen }, { at: desk }] = [await aMap(laptop, "The kitchen"), await aMap(laptop, "The desk")];
    const goesOn = hub.break("before", Infinity, (_, to) => to.startsWith(`/api/maps/${kitchen}`));
    const { left, maps, to, now } = await locksOut(spare, null);
    expect(maps.map(({ name, is }) => [name, is])).toEqual([["The kitchen", "not yet"], ["The desk", "moved"]]);
    goesOn();

    const finder = await somebody(); // with a program of their own, because ours says that this spare key is over
    const theirs = await getReady(asNext(laptop.keys, finder.first.keys), spare, { hub: here(), memory: laptop.memory });
    await goOn(theirs, finder.first.keys, { hub: here(), memory: laptop.memory, day: DAY });
    expect([await stillOpens(finder.first, kitchen), await stillOpens(finder.first, desk)]).toEqual([true, false]);

    expect(await goOn(left!, to, { hub: here(), memory: now.memory, day: DAY })).toEqual({ left: null, maps: [{ address: kitchen, name: "The kitchen", is: "no way in" }] });
    expect((await now.mine.all()).map(({ name }) => name)).toEqual(["The desk"]);
  });

  test("stays the same one when it has gone from there: they have written it down, and said so", async () => {
    const { spare, first: laptop } = await somebody({ isOnPaper: false });
    await aMap(laptop);
    await ownList(laptop.keys.own, here()).onPaper();
    hub.listsAreOlder(31);
    const once = await locksOut(spare, computer(laptop.keys));
    const twice = await locksOut(spare, null); // also at a new computer, and also the next time
    expect([once.fresh, once.to.nth, twice.fresh, twice.to.nth]).toEqual([null, 2, null, 3]);
    // where it still lies on the one in front of them, it can lie on others, too. And nobody has written down the new one yet
    const third = await locksOut(spare, { ...twice.now, keys: { ...twice.to, hasSpare: true } });
    expect(third.fresh).not.toBeNull();
    expect((await locksOut(third.fresh!, null)).fresh).not.toBeNull();
  });

  test("whoever has found it there says in their place that it is on paper. That counts only when it was said for thirty days", async () => {
    const { spare, first: laptop } = await somebody({ isOnPaper: false });
    await aMap(laptop);
    await ownList(laptop.keys.own, here()).onPaper();
    for (const [days, isFresh] of [[0, true], [29, true], [2, false]] as const) {
      hub.listsAreOlder(days);
      expect([days, (await nextFrom(spare, null, here()))!.fresh !== null]).toEqual([days, isFresh]);
    }
  });

  test("another one takes its place whenever they want that. The one from before opens nothing any more, and all links go on", async () => {
    const [{ at, link }, theirMap] = [await aMap(patrick!.first), await aMap(anna!.first, "The kitchen")];
    await letsIn(anna!.first, patrick!.first, theirMap.at, "Patrick", ASK);
    const [home, seen] = [computer(patrick!.first.keys), patrick!.spare]; // it is on paper, and somebody has read it there
    const { fresh, left, maps, now, to } = await locksOut(seen, home, { isAnother: true });
    expect([left, maps.map(({ is }) => is), to]).toEqual([null, ["moved", "moved"], { own: await ownFrom(fresh!, 1), signer: await signerOf(fresh!), nth: 1 }]);
    expect([await newestFrom(seen, here()), await whyItIsOver(seen, here()), await stands(now, at), await stands(now, theirMap.at)]).toEqual([null, REPLACED, "as sent", "as sent"]);
    await expect(patrick!.first.mine.all()).rejects.toThrow("This computer was locked out on 2026-12-31");
    expect((await openLink(linkIn(link)) as { sent: Sent }).sent.map).toEqual(rooms.map);
    expect((await locksOut(fresh!, now)).maps.map(({ is }) => is)).toEqual(["moved", "moved"]); // and the new one signs for both
  });

  test("the list goes along with everything that stands in it, also when it has no map, and with what a newer version of this app has written there", async () => {
    const { address, key } = await listOf(patrick!.first.keys.own);
    const others = [{ kind: "something newer" }];
    hub.there.get(`lists/${address}`)!.locked = Buffer.from(await lock(JSON.stringify({ is: "list", me: "Patrick", spare: "on paper", colour: "blue", maps: others }), key));
    const { now, to } = await locksOut(patrick!.spare, patrick!.first);
    expect(await ownList(to.own, here()).whole()).toEqual({ number: 1, me: "Patrick", isOnPaper: true, maps: [], browsers: [], others, more: { colour: "blue" } });
    const empty = await locksOut(anna!.spare, anna!.first); // she has sent nothing yet, but her spare key is on paper
    expect([await now.mine.theirName(), (await nextFrom(anna!.spare, empty.now.keys, here()))!.fresh]).toEqual(["Patrick", null]);
  });

  test("a finder who writes that everything is over keeps nobody from locking them out", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    const home = computer(laptop.keys);
    await home.mine.links(at); // it has seen the map
    const { address, key } = await listOf(laptop.keys.own);
    hub.there.get(`lists/${address}`)!.locked = Buffer.from(await lock(JSON.stringify({ is: "list", over: "2026-12-30", maps: [] }), key));
    const { maps, now, fresh } = await locksOut(patrick!.spare, home);
    expect([maps.map((one) => [one.address, one.is]), await stands(now, at)]).toEqual([[[at, "moved"]], "as sent"]);
    expect(await newestFrom(fresh ?? patrick!.spare, here())).toMatchObject({ own: now.keys.own }); // and what is on paper finds it
  });
});

describe("another spare key, when they can't find theirs [system-map: parts/links, arrows/keep-this-locked-map, arrows/where-is-my-key]", () => {
  const A_DAY = 86_400_000;
  const inDays = (days: number) => Math.floor(Date.now() / A_DAY) + days;
  const date = (day: number) => new Date(day * A_DAY).toISOString().slice(0, 10);
  const daysGoBy = (days: number) => {
    const then = Date.now() + days * A_DAY; // for the hub as well
    vi.spyOn(Date, "now").mockReturnValue(then);
  };
  afterEach(() => void vi.restoreAllMocks());
  /** They ask for one at this computer, and write it down. */
  async function asksFor(at: Computer, { spare = newSpare(), isOnPaper = true } = {}) {
    await letItWait(spare, at.keys, here());
    if (isOnPaper) await isWrittenDown(spare, here());
    await looks(at);
    return spare;
  }
  const looks = async ({ mine }: Computer) => mine.look(await mine.all());
  const waitsAt = async (who: Computer, at: string) => (await looks(who)).get(at)?.waits;
  const nowOf = async (spare: string) => (await whereItWaits(spare, { hub: here(), memory: computer({ own: "" }).memory }))?.now ?? null;
  const lineOf = (at: string, kind = "owner") => there(at).ways.find((one) => one.kind === kind)!;
  const isOut = (who: Computer) => expect(who.mine.all()).rejects.toThrow("This computer was locked out on 2026-12-31");

  test("counts after thirty days, at every place of theirs. Until then only the one from before locks out a computer. When the new one does, that one opens nothing any more", async () => {
    const [laptop, { at, link }, theirMap] = [patrick!.first, await aMap(patrick!.first), await aMap(anna!.first, "The kitchen")];
    const home = computer(laptop.keys);
    await letsIn(anna!.first, laptop, theirMap.at, "Patrick", ASK);
    const [next, day] = [await asksFor(home), inDays(30)];
    expect([await waitsAt(home, at), await waitsAt(laptop, theirMap.at), await waitsAt(anna!.first, theirMap.at)]).toEqual([day, day, undefined]);
    const before = JSON.stringify(there(at).ways);
    const notYet = `This spare key counts from ${date(day)}. Until then only the one from before can do that.`;
    for (const from of [home, null]) await expect(locksOut(next, from)).rejects.toThrow(notYet);
    daysGoBy(29);
    await expect(locksOut(next, home)).rejects.toThrow(notYet);
    expect(JSON.stringify(there(at).ways)).toBe(before);

    daysGoBy(1);
    const { left, maps, now, to, fresh } = await locksOut(next, home);
    expect([left, maps.map(({ is }) => is), to, fresh]).toEqual([null, ["moved", "moved"], { own: await ownFrom(next, 1), signer: await signerOf(next), nth: 1 }, null]);
    await isOut(laptop);
    expect([await whyItIsOver(patrick!.spare, here()), await nowOf(next), await waitsAt(now, at)]).toEqual([REPLACED, null, undefined]);
    await expect(locksOut(patrick!.spare, now)).rejects.toThrow("not the one that belongs here");
    expect(await ownList(to.own, here()).whole()).toMatchObject({ isOnPaper: true, maps: [{ address: at }, { address: theirMap.at }] });
    expect(await ownList(to.own, here()).whole()).not.toHaveProperty("next");
    expect((await openLink(linkIn(link)) as { sent: Sent }).sent.map).toEqual(rooms.map);
    expect((await locksOut(next, now)).to.nth).toBe(2); // from now on it is a spare key like any other
  });

  test("lets a new computer in at once, so the maps aren't lost when the only one breaks. And when the day has come, it is enough by itself", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    const next = await asksFor(laptop);
    const now = (await nowOf(next))!;
    expect(now).toEqual(laptop.keys);
    expect(hub.older.has((await listOf(await ownFrom(next, 0))).address)).toBe(false); // that list has their key in it, and only what stands there now is any good
    expect(await stands(computer(now), at)).toBe("as sent");
    daysGoBy(30);
    const its = await locksOut(next, null); // at a computer without anything
    expect([its.maps.map(({ is }) => is), its.to.own, await stands(its.now, at)]).toEqual([["moved"], await ownFrom(next, 1), "as sent"]);
    await isOut(laptop);
  });

  test("the one from before stops it: by locking out a computer, or when they have found it again. Then the new one opens nothing", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    const home = computer(laptop.keys);
    const first = await asksFor(home);
    await ownList(home.keys.own, here()).next(null); // they have found it
    expect(await waitsAt(laptop, at)).toBe(inDays(30)); // it is said once more, and gone with that look
    expect([await waitsAt(home, at), lineOf(at).waits, await nowOf(first)]).toEqual([undefined, null, null]);
    expect(await whyItIsOver(first, here())).toBe("This spare key opens nothing any more. Another one has taken its place, so look for that one.");

    const second = await asksFor(home);
    const { now } = await locksOut(patrick!.spare, home);
    expect([await waitsAt(now, at), await nowOf(second), await whyItIsOver(second, here())]).toEqual([undefined, null, REPLACED]);
    daysGoBy(40);
    for (const over of [first, second]) {
      expect(await nextFrom(over, null, here())).toBeNull();
      await expect(locksOut(over, now)).rejects.toThrow("not the one that belongs here");
    }
    expect(await stands(now, at)).toBe("as sent");
  });

  test("the hub keeps what stood on the list of their maps, and nothing of the one that only this spare key finds", async () => {
    const laptop = patrick!.first;
    await aMap(laptop);
    const next = await asksFor(laptop); // it is written twice there
    const keeps = async (own: string) => {
      const { address } = await listOf(own);
      return [...new Set(hub.heard.filter(({ method, path }) => method === "PUT" && path === `/api/lists/${address}`).map(({ headers }) => headers["hub-older"] ?? "nothing"))];
    };
    expect([await keeps(laptop.keys.own), await keeps(await ownFrom(next, 0))]).toEqual([["keep"], ["nothing"]]);
  });

  test("a map that comes later has it with the same day, whether they send it or somebody lets them in there", async () => {
    const [laptop, first] = [patrick!.first, await aMap(patrick!.first)];
    const [next, day] = [await asksFor(laptop), inDays(30)];
    daysGoBy(10);
    const [sent, theirMap] = [await aMap(laptop, "Two"), await aMap(anna!.first, "The kitchen")];
    await letsIn(anna!.first, laptop, theirMap.at, "Patrick", ASK);
    for (const line of [lineOf(first.at), lineOf(sent.at), lineOf(theirMap.at, "person")]) expect(line).toMatchObject({ guard: expect.any(String), waits: expect.any(String), counts: day });
    expect(new Set([lineOf(first.at), lineOf(sent.at), lineOf(theirMap.at, "person")].map(({ waits }) => waits)).size).toBe(3); // and nobody can tell that they belong together
    daysGoBy(20);
    expect((await locksOut(next, laptop)).maps.map(({ is }) => is)).toEqual(["moved", "moved", "moved"]);
  });

  test("a map that couldn't be reached gets it from the next computer that looks", async () => {
    const [laptop, one, two] = [patrick!.first, await aMap(patrick!.first, "One"), await aMap(patrick!.first, "Two")];
    const [home, heal] = [computer(laptop.keys), hub.break("before", Infinity, (_, path) => path === `/api/maps/${two.at}/guard`)];
    await asksFor(laptop);
    expect([lineOf(one.at).waits, lineOf(two.at).waits]).toEqual([expect.any(String), null]);
    heal();
    daysGoBy(2);
    const stand = await looks(home);
    expect([stand.get(one.at)!.waits, stand.get(two.at)!.waits]).toEqual([inDays(28), inDays(30)]);
  });

  test("may lie on the lost computer when nobody has written it down. Then it is over with that, and they get one more", async () => {
    await aMap(patrick!.first);
    const next = await asksFor(patrick!.first, { isOnPaper: false });
    daysGoBy(30);
    const { fresh, to, maps } = await locksOut(next, computer(patrick!.first.keys));
    expect([maps.map(({ is }) => is), to.own]).toEqual([["moved"], await ownFrom(fresh!, 1)]);
    expect([fresh === next, await nextFrom(next, null, here())]).toEqual([false, null]);
  });

  test("two computers type it at the same time, and end with the same key", async () => {
    const maps = [await aMap(patrick!.first, "One"), await aMap(patrick!.first, "Two")];
    const next = await asksFor(patrick!.first);
    daysGoBy(31);
    const [a, b] = await Promise.all([locksOut(next, computer(patrick!.first.keys)), locksOut(next, computer(patrick!.first.keys))]);
    expect([a.to, a.left, b.left]).toEqual([b.to, null, null]);
    for (const { now } of [a, b]) expect(await Promise.all(maps.map(({ at }) => stands(now, at)))).toEqual(["as sent", "as sent"]);
  });

  test("gives a map away, too, from its day on", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    await letsIn(laptop, anna!.first, at, "Anna", ASK);
    const [next, where] = [await asksFor(laptop), { hub: here(), memory: laptop.memory }];
    const isGood = (spare: string) => isGoodHere(spare, laptop.keys, where).then(() => "good", (e: Error) => e.message);
    const notYet = `This spare key counts from ${date(inDays(30))}. Until then only the one from before can do that.`;
    expect(await Promise.all([patrick!.spare, next, newSpare()].map(isGood))).toEqual(["good", notYet, "This is a spare key, and not the one that belongs here."]);
    const annas = lineOf(at, "person").way;
    expect(await laptop.mine.giveTo(at, annas, "Patrick")).toBe("offered");
    await anna!.first.mine.takeIt(at);
    await expect(laptop.mine.giveTo(at, annas, "Patrick", next)).rejects.toThrow("This spare key counts here from");
    daysGoBy(30);
    expect([await isGood(next), await laptop.mine.giveTo(at, annas, "Patrick", next)]).toEqual(["good", "given"]);
    expect(lineOf(at).way).toBe(annas);
  });

  test("whoever has found a computer asks for one, too. Everybody who looks reads that, and the one from before locks them out", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    const [finder, home] = [computer(laptop.keys), computer(laptop.keys)];
    const theirs = await asksFor(finder);
    expect([await waitsAt(home, at), (await ownList(home.keys.own, here()).whole())!.next]).toEqual([inDays(30), { signer: await signerOf(theirs), from: inDays(30) }]);
    const { now } = await locksOut(patrick!.spare, home);
    await isOut(finder);
    daysGoBy(30);
    expect([await nextFrom(theirs, null, here()), await stands(now, at)]).toEqual([null, "as sent"]);
  });

  test("nor can a finder take the new one away when it counts already, whatever they write on the list", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    const home = computer(laptop.keys);
    const next = await asksFor(home);
    daysGoBy(30);
    const finder = computer(laptop.keys);
    const hears = [];
    await ownList(finder.keys.own, here()).next(null);
    hears.push(await waitsAt(finder, at), await waitsAt(home, at)); // it can't go any more, so it is said each time
    await asksFor(finder);
    hears.push(await waitsAt(home, at));
    expect(hears).toEqual([inDays(0), inDays(0), inDays(30)]);
    const { maps, now, to } = await locksOut(next, home);
    expect([maps.map(({ is }) => is), to.own, await stands(now, at)]).toEqual([["moved"], await ownFrom(next, 1), "as sent"]);
    await isOut(finder);
  });
});

describe("whoever has found the computer writes on the list what they want [system-map: parts/links, arrows/keep-this-locked-map]", () => {
  const SILENT = "http://127.0.0.1:9"; // nothing answers there
  let evil: Hub;
  beforeEach(async () => void (evil = await aHub()));
  afterEach(() => evil.close());
  const writes = (own: string, makes: Parameters<typeof writesOnTheList>[2], asText?: (list: object) => string) => writesOnTheList(hub, own, makes, asText);
  /** A copy of everything at the right hub: it says yes to all that somebody asks. */
  const playsAlong = () => [...hub.there].forEach(([at, its]) => evil.there.set(at, { ...its, ways: its.ways.map((one) => ({ ...one })) }));
  /** And at this map it lets in whoever has this key. What they show there is another thing at every hub, and the finder can make that, too. */
  async function letsThemIn({ keys }: Computer, at: string) {
    const [real, its] = [await itsPlace(keys, here(), at), await itsPlace(keys, { address: evil.address }, at)];
    const [map, proof] = [evil.there.get(`maps/${at}`)!, await versionOf(utf8(real.own.proof))];
    const line = map.ways.find((one) => one.proof === proof)!;
    const box = await openBox(at, line.way, map.lock, fromBase64(line.box), real.own.opens);
    const says = await saysTheirKey(at, map.lock, { way: line.way, box }, real.own, its.own, DAY);
    Object.assign(line, { proof: says.proof, box: says.box });
  }
  const listedAt = async ({ keys }: Computer) => (await ownList(keys.own, here()).whole())!.maps.map(({ address, name, hub: other }) => [address, name, other]);

  const WAYS: [string, Parameters<typeof writes>[1]][] = [
    ["deletes it", () => null],
    ["writes that it is over", () => ({ is: "list", over: "2026-12-30", maps: [] })],
    ["empties it", (list) => ({ ...list, maps: [] })],
    ["puts something else there", () => "no list at all"],
    ["names a hub where nothing stands", (list) => ({ ...list, maps: list.maps.map((one) => ({ ...one, hub: evil.address })) })],
    ["names a hub that plays along", (list) => (playsAlong(), { ...list, maps: list.maps.map((one) => ({ ...one, hub: evil.address })) })],
    ["names a hub that never answers", (list) => ({ ...list, maps: list.maps.map((one) => ({ ...one, hub: SILENT })) })],
    ["names something that is no hub", (list) => ({ ...list, maps: list.maps.map((one) => ({ ...one, hub: "nowhere" })) })],
  ];
  for (const [what, make] of WAYS) {
    test(`they ${what}, and the spare key locks them out of every map all the same, from another computer and from a new one`, async () => {
      for (const sits of ["at home", "at a new computer"]) {
        const { spare, first: laptop } = await somebody();
        const [own, theirMap] = [await aMap(laptop, "Payments"), await aMap(anna!.first, "The kitchen")];
        await letsIn(anna!.first, laptop, theirMap.at, "Patrick", ASK);
        const home = computer(laptop.keys);
        await writes(laptop.keys.own, make);
        const { left, maps, now } = await locksOut(spare, sits === "at home" ? home : null);
        expect([sits, left, maps.map(({ address, is }) => [address, is]).sort()]).toEqual([sits, null, [[own.at, "moved"], [theirMap.at, "moved"]].sort()]);
        expect([await stillOpens(laptop, own.at), await stillOpens(laptop, theirMap.at)]).toEqual([false, false]);
        expect((await listedAt(now)).sort()).toEqual([[own.at, "Payments", undefined], [theirMap.at, "Room booking", undefined]].sort());
        expect(evil.heard.filter(({ path }) => path.includes(own.at) || path.includes(theirMap.at))).toEqual([]); // a map stands at one hub, and the first that was named for it is the right one
        expect([await stands(now, own.at), await stands(now, theirMap.at)]).toEqual(["as sent", "as sent"]);
      }
    });
  }

  test("what nobody can read there hides nothing that stood there before it", async () => {
    const { spare, first: laptop } = await somebody();
    const { at } = await aMap(laptop, "Payments");
    await writes(laptop.keys.own, () => "no list at all");
    const { address, proof } = await listOf(laptop.keys.own);
    expect((await fetch(`${hub.address}/api/lists/${address}`, { method: "DELETE", headers: { Authorization: `Bearer ${proof}` } })).status).toBe(200);
    expect((await locksOut(spare, null)).maps).toMatchObject([{ address: at, is: "moved" }]);
  });

  const madeUp = (i: number) => "x".repeat(18) + String(1_000 + i).replaceAll("0", "a"); // as good as an address
  const elsewhere = (many: number, hubOf: (i: number) => string) => Array.from({ length: many }, (_, i) => ({ address: madeUp(i), name: "", day: DAY, hub: hubOf(i) }));
  test("they can't make it last for hours with a thousand hubs", async () => {
    const { spare, first: laptop } = await somebody();
    const maps = [await aMap(laptop, "One"), await aMap(laptop, "Two")];
    const strange = elsewhere(1_000, (i) => `https://h${i}.example`);
    await writes(laptop.keys.own, (list) => ({ ...list, maps: [...strange.slice(0, 500).map((one) => ({ ...one, address: maps[0]!.at })), ...strange.slice(500)] }));
    const places = Object.keys((await getReady(asNext(laptop.keys, laptop.keys), spare, { hub: here(), memory: laptop.memory })).signs);
    expect([new Set(places.filter((place) => place.includes("/")).map((place) => place.slice(0, place.lastIndexOf("/")))).size, places.slice(0, 2).sort()]).toEqual([20, maps.map(({ at }) => at).sort()]);
  });

  test("nor with thousands of maps. What stood there before them comes first", async () => {
    const { spare, first: laptop } = await somebody();
    const maps = [await aMap(laptop, "One"), await aMap(laptop, "Two")];
    await writes(laptop.keys.own, (list) => ({ ...list, maps: elsewhere(3_500, () => hub.address) }));
    const places = Object.keys((await getReady(asNext(laptop.keys, laptop.keys), spare, { hub: here(), memory: computer({ own: "" }).memory })).signs);
    expect([places.length, places.slice(0, 2)]).toEqual([3_000, maps.map(({ at }) => at)]);
  }, 40_000);

  test("nor with one that never answers. Theirs come first, all others have some time together, and after thirty days nobody waits for these any more", async () => {
    const { spare, first: laptop } = await somebody();
    await aMap(laptop, "One");
    await aMap(laptop, "Two");
    await writes(laptop.keys.own, (list) => ({ ...list, maps: elsewhere(40, () => evil.address) }));
    evil.before = () => new Promise(() => {});
    const { left, maps: all, now, to } = await locksOut(spare, null, { atMost: 300 });
    expect([all.filter(({ is }) => is === "moved").map(({ name }) => name).sort(), stillWaits(left!).length, evil.heard.length]).toEqual([["One", "Two"], 40, 6]);
    expect((await ownList(laptop.keys.own, here()).whole())!.over).toBeUndefined();
    const inDays = (days: number) => goOn({ ...left!, since: left!.since! - days }, to, { hub: here(), memory: now.memory, day: DAY, atMost: 50 });
    expect([(await inDays(29)).left, (await inDays(30)).left]).toEqual([{ ...left, since: left!.since! - 29 }, null]);
    expect((await ownList(laptop.keys.own, here()).whole())!.over).toBe(DAY);
  }, 20_000);

  /** So many maps that nobody has ever seen, with names as long as they want. */
  const filler = (many: number, where = {}, letters = 4_850) => Array.from({ length: many }, (_, i) => ({ address: madeUp(i), name: "a".repeat(letters), day: "", number: 1e9, lock: 1e9, ...where }));
  /** Up to the last letter, and written so that it is shorter than the app would write it. */
  const full = (list: object) => {
    const text = JSON.stringify(list).replaceAll("1000000000", "1e9");
    return text.replace("aaaa", "a".repeat(4 + 499_990 - text.length));
  };

  test("only the maps at which they get in stand on their list afterwards, also when it was so full that the app couldn't write it like that", async () => {
    const { spare, first: laptop } = await somebody();
    const [own, theirMap] = [await aMap(laptop, "Payments"), await aMap(anna!.first, "The kitchen")];
    await letsIn(anna!.first, laptop, theirMap.at, "Patrick", ASK);
    await writes(laptop.keys.own, (list) => ({ ...list, maps: [...filler(2_600, {}, 100), ...list.maps] }), full);
    await expect(ownList(laptop.keys.own, here()).callThem("Somebody")).rejects.toThrow("full");
    const { left, maps, now } = await locksOut(spare, null);
    expect([left, maps.filter(({ is }) => is === "moved").map(({ address }) => address).sort(), maps.filter(({ is }) => is === "no way in").length > 40]).toEqual([null, [own.at, theirMap.at].sort(), true]);
    expect((await listedAt(now)).map(([at]) => at).sort()).toEqual([own.at, theirMap.at].sort());
    await aMap(now, "One more");
  });

  test("when it is full of maps that wait at a hub that never answers, theirs still have room there. After thirty days only theirs are left", async () => {
    const { spare, first: laptop } = await somebody();
    const { at } = await aMap(laptop, "Payments");
    evil.before = () => new Promise(() => {});
    await writes(laptop.keys.own, (list) => ({ ...list, maps: filler(99, { hub: evil.address }) }), full);
    const { left, now, to } = await locksOut(spare, null, { atMost: 50 });
    const all = await listedAt(now);
    expect([all.some(([address]) => address === at), all.length > 1, stillWaits(left!).length]).toEqual([true, true, 99]);
    expect((await goOn({ ...left!, since: left!.since! - 30 }, to, { hub: here(), memory: now.memory, day: DAY, atMost: 50 })).left).toBeNull();
    expect(await listedAt(now)).toEqual([[at, "Payments", undefined]]);
  }, 20_000);

  test("a name that they have made very long pushes out no map at which somebody gets in, and none that still waits", async () => {
    const { spare, first: laptop } = await somebody();
    const [one, two] = [await aMap(laptop, "Payments"), await aMap(laptop, "Orders")];
    const ben = whatIsMine(newKey(), { address: evil.address }, { day: () => DAY }); // this time it is the honest hub of a friend, and it is silent for a moment
    const friends = await ben.newAddress();
    await ben.send(friends, "The kitchen", rooms, { instead: null });
    await laptop.mine.sayYes(linkIn((await ben.invite(friends, { name: "Patrick", may: ASK, from: "Ben", called: "The kitchen", place: null }))!));
    await writes(laptop.keys.own, (list) => ({ ...list, maps: list.maps.map((its) => (its["address"] === one.at ? { ...its, name: "a".repeat(60_000) } : its)) }));
    await writes(laptop.keys.own, (list) => ({ ...list, maps: [...filler(90, { hub: evil.address }), ...list.maps.filter((its) => its["address"] !== one.at)] }));
    evil.before = () => new Promise(() => {});
    const { left, now, to } = await locksOut(spare, null, { atMost: 50 });
    const those = async () => (await listedAt(now)).map(([at]) => at!).filter((at) => [one.at, two.at, friends].includes(at)).sort();
    expect(await those()).toEqual([one.at, two.at, friends].sort());
    evil.before = null;
    expect((await goOn(left!, to, { hub: here(), memory: now.memory, day: DAY })).left).toBeNull();
    expect([await those(), await stillOpens(laptop, friends, evil)]).toEqual([[one.at, two.at, friends].sort(), false]);
  }, 20_000);

  test("what this app doesn't know on that list comes along, but never so much that it would fill the next one", async () => {
    for (const [letters, comesAlong] of [[1_000, true], [30_000, false]] as const) {
      const { spare, first: laptop } = await somebody();
      await aMap(laptop);
      const [strange, more] = [{ of: "a kind that comes later", says: "x".repeat(letters) }, { later: "x".repeat(letters) }];
      await writes(laptop.keys.own, (list) => ({ ...list, ...more, maps: [strange, ...list.maps] }));
      const { now } = await locksOut(spare, null);
      expect(await ownList(now.keys.own, here()).whole()).toMatchObject(comesAlong ? { others: [strange], more } : { others: [], more: {} });
    }
  });

  test("a map at the hub of somebody else is found where it stood, and not only at one's own hub", async () => {
    const [laptop, ben] = [patrick!.first, computer({ own: newKey() })];
    const there = whatIsMine(ben.keys.own, { address: evil.address }, { day: () => DAY }); // this time it is the honest hub of a friend
    const at = await there.newAddress();
    await there.send(at, "The kitchen", rooms, { instead: null });
    await laptop.mine.sayYes(linkIn((await there.invite(at, { name: "Patrick", may: ASK, from: "Ben", called: "The kitchen", place: null }))!));
    expect(await stillOpens(laptop, at, evil)).toBe(true);
    await writes(laptop.keys.own, (list) => ({ ...list, maps: list.maps.map(({ hub: _, ...one }) => one) })); // as if it stood at their own
    const { maps, now } = await locksOut(patrick!.spare, null);
    expect([maps, await stillOpens(laptop, at, evil), await listedAt(now)]).toEqual([[expect.objectContaining({ address: at, is: "moved", wasOff: true })], false, [[at, "The kitchen", evil.address]]]);
  });

  test("a computer that has looked there in the meantime takes nothing of it along, and never asks there again", async () => {
    const { spare, first: laptop } = await somebody();
    const { at } = await aMap(anna!.first, "The kitchen");
    await letsIn(anna!.first, laptop, at, "Patrick", ASK);
    playsAlong();
    await letsThemIn(laptop, at);
    await writes(laptop.keys.own, (list) => ({ ...list, maps: list.maps.map((one) => ({ ...one, hub: evil.address })) }));
    const home = computer(laptop.keys);
    await home.mine.people(at);
    expect((await copyOf(home.memory, at))!.hub).toBe(evil.address);
    evil.heard.length = 0;
    const waits = hub.break("before", Infinity, (_, path) => path.includes(at));
    const { left, now, to } = await locksOut(spare, home);
    await expect(now.mine.people(at)).rejects.toThrow(); // as long as it waits, it stands nowhere
    waits();
    expect((await goOn(left!, to, { hub: here(), memory: now.memory, day: DAY })).maps).toMatchObject([{ is: "moved", wasOff: true }]);
    await now.mine.people(at);
    expect([(await copyOf(now.memory, at))!.hub, (await now.mine.get(at)).map, evil.heard]).toEqual([hub.address, rooms.map, []]);
  });

  test("they fill it with more places than anybody goes to. A map that only this computer still remembers comes along all the same", async () => {
    const { spare, first: laptop } = await somebody();
    const { at } = await aMap(laptop);
    const home = computer(laptop.keys);
    await home.mine.people(at);
    await writes(laptop.keys.own, (list) => ({ ...list, maps: Array.from({ length: 3_200 }, (_, i) => ({ address: madeUp(i), name: "", day: "" })) }));
    hub.listsAreOlder(31); // so no list says any more that it was there
    const [where, next] = [{ hub: here(), memory: home.memory }, await nextFrom(spare, home.keys, here(), { memory: home.memory })];
    const { signs } = await getReady(next!, spare, where);
    expect([Object.keys(signs).length, at in signs]).toEqual([3_000, true]);
  });

  test("what this computer has seen at another hub says nothing about the map where it really stands", async () => {
    const { spare, first: laptop } = await somebody();
    const { at } = await aMap(anna!.first, "The kitchen");
    await letsIn(anna!.first, laptop, at, "Patrick", MANAGES);
    playsAlong();
    await letsThemIn(laptop, at);
    evil.there.get(`maps/${at}`)!.number = 9; // and there it seems to be much newer
    await writes(laptop.keys.own, (list) => ({ ...list, maps: list.maps.map((one) => ({ ...one, hub: evil.address })) }));
    hub.listsAreOlder(31); // so both are asked
    const home = computer(laptop.keys);
    await home.mine.people(at);
    expect((await copyOf(home.memory, at))!.hub).toBe(evil.address);
    const nth = there(at).lock;
    const { maps, now } = await locksOut(spare, home);
    expect([maps.map(({ is, ...its }) => [is, "but" in its]), there(at).lock, (await now.mine.get(at)).map, (await copyOf(now.memory, at))!.hub]).toEqual([[["moved", false]], nth + 1, rooms.map, hub.address]);
  });

  test("nobody reads about a map that is gone for long, and that only this computer still remembers", async () => {
    const { spare, first: laptop } = await somebody();
    const [home, maps] = [computer(laptop.keys), [await aMap(laptop, "Stays"), await aMap(laptop, "Goes")]];
    for (const { at } of maps) await home.mine.people(at);
    await laptop.mine.takeBack([maps[1]!.at]);
    hub.listsAreOlder(31);
    expect((await locksOut(spare, home)).maps.map(({ name, is }) => [name, is])).toEqual([["Stays", "moved"]]);
  });

  test("this computer remembers where a map stands, when their list has named another hub for longer than thirty days", async () => {
    const { spare, first: laptop } = await somebody();
    const friend = whatIsMine(newKey(), { address: evil.address }, { day: () => DAY }); // this time it is the honest hub of a friend
    const at = await friend.newAddress();
    await friend.send(at, "The kitchen", rooms, { instead: null });
    await laptop.mine.sayYes(linkIn((await friend.invite(at, { name: "Patrick", may: ASK, from: "Ben", called: "The kitchen", place: null }))!));
    const home = computer(laptop.keys);
    await home.mine.people(at);
    await writes(laptop.keys.own, (list) => ({ ...list, maps: list.maps.map(({ hub: _, ...one }) => one) }));
    hub.listsAreOlder(31);
    const { maps, now } = await locksOut(spare, home);
    expect([maps, await stillOpens(laptop, at, evil), await listedAt(now)]).toEqual([[expect.objectContaining({ address: at, is: "moved", wasOff: true })], false, [[at, "The kitchen", evil.address]]]);
  });

  test("another hub can't say for theirs that a map has moved. When that one can't be reached, it waits, whatever the other says", async () => {
    for (const days of [0, 31]) { // after so many it is the first that was ever named, and is asked as well, but only when the map isn't at their own
      const { spare, first: laptop } = await somebody();
      const { at } = await aMap(anna!.first, "The kitchen");
      await letsIn(anna!.first, laptop, at, "Patrick", ASK);
      playsAlong();
      await letsThemIn(laptop, at);
      await writes(laptop.keys.own, (list) => ({ ...list, maps: list.maps.map((one) => ({ ...one, hub: evil.address })) }));
      hub.listsAreOlder(days);
      let goesOn = () => {};
      const { left, maps, now, to } = await locksOut(spare, null, { breaks: () => void (goesOn = hub.break("before", 1_000, (_, path) => path.includes(at))) });
      const [there, waits] = days ? [[at, `${evil.address}/${at}`], [[at, "Room booking", evil.address]]] : [[at], []]; // it comes onto the list as soon as somebody knows where it stands
      expect([days, maps.map(({ is }) => is), Object.keys(left!.signs), await listedAt(now)]).toEqual([days, ["not yet"], there, waits]);
      goesOn();
      const then = await goOn(left!, to, { hub: here(), memory: now.memory, day: DAY });
      expect([then.left, then.maps.map(({ is, wasOff }) => [is, wasOff]), evil.heard]).toEqual([null, [["moved", true]], []]);
      expect([await stillOpens(laptop, at), await listedAt(now)]).toEqual([false, [[at, "Room booking", undefined]]]);
    }
  });

  test("a map of their own that was taken back isn't found again at another hub that somebody has named for it", async () => {
    const { spare, first: laptop } = await somebody();
    const [stays, { at }] = [await aMap(laptop, "Stays"), await aMap(laptop, "Payments")];
    playsAlong();
    expect(await stillOpens(laptop, at, evil)).toBe(true); // what somebody shows at a map whose address they have made is the same at every hub
    await laptop.mine.takeBack([at]);
    await writes(laptop.keys.own, (list) => ({ ...list, maps: [...list.maps, { address: at, name: "Payments", day: DAY, hub: evil.address }] }));
    hub.listsAreOlder(31); // so nothing says any more at which hub it stood before
    evil.heard.length = 0;
    const { maps, now } = await locksOut(spare, null);
    expect([maps.map(({ name, is }) => [name, is]).sort(), await listedAt(now), evil.heard.length]).toEqual([[["Payments", "no way in"], ["Stays", "moved"]], [[stays.at, "Stays", undefined]], 0]);
  });

  test("a map at the hub of a friend stays, also when their own hub couldn't say at first that it isn't there", async () => {
    const { spare, first: laptop } = await somebody();
    const friend = whatIsMine(newKey(), { address: evil.address }, { day: () => DAY });
    const at = await friend.newAddress();
    await friend.send(at, "The kitchen", rooms, { instead: null });
    await laptop.mine.sayYes(linkIn((await friend.invite(at, { name: "Patrick", may: ASK, from: "Ben", called: "The kitchen", place: null }))!));
    let goesOn = () => {};
    const { left, maps, now, to } = await locksOut(spare, null, { breaks: () => void (goesOn = hub.break("before", 1_000, (_, path) => path.includes(at))) });
    expect(maps.map(({ is }) => is)).toEqual(["not yet"]);
    goesOn();
    expect((await goOn(left!, to, { hub: here(), memory: now.memory, day: DAY })).maps.map(({ is }) => is)).toEqual(["moved"]);
    expect([await stillOpens(laptop, at, evil), await listedAt(now)]).toEqual([false, [[at, "The kitchen", evil.address]]]);
  });

  test("somebody reads which maps weren't on their list any more, and nothing like that when nobody has changed it", async () => {
    const { spare, first: laptop } = await somebody();
    const [one, two] = [await aMap(laptop, "One"), await aMap(laptop, "Two")];
    const honest = await locksOut(spare, null);
    expect(honest.maps.map(({ name, wasOff }) => [name, wasOff])).toEqual([["One", undefined], ["Two", undefined]]);
    await writes(honest.now.keys.own, (list) => ({ ...list, maps: list.maps.filter(({ name }) => name === "One") }));
    const { maps } = await locksOut(spare, null);
    expect(maps.map(({ address, name, wasOff }) => [address, name, wasOff])).toEqual([[one.at, "One", undefined], [two.at, "Two", true]]);
  });

  test("they take one of somebody's maps back, and leave another one in their place. Both are named, because nobody else can tell whether that was the right person", async () => {
    const { spare, first: laptop } = await somebody();
    const [stays, goes, theirMap] = [await aMap(laptop, "Stays"), await aMap(laptop, "Goes"), await aMap(anna!.first, "The kitchen")];
    await letsIn(anna!.first, laptop, theirMap.at, "Patrick", ASK);
    await laptop.mine.takeBack([goes.at]);
    await laptop.mine.leave(theirMap.at);
    const { left, maps, now } = await locksOut(spare, null);
    expect([left, maps.map(({ name, is }) => [name, is]).sort()]).toEqual([null, [["Goes", "no way in"], ["Room booking", "no way in"], ["Stays", "moved"]]]);
    expect(await listedAt(now)).toEqual([[stays.at, "Stays", undefined]]);
  });

  test("they come in at the place of somebody else, with a key of their own. Somebody reads that name, and who gets in there, also on a computer that has never seen the map", async () => {
    const [{ spare, first: laptop }, stranger] = [await somebody(), await somebody()];
    const { at } = await aMap(laptop);
    await letsIn(laptop, anna!.first, at, "Marta", ASK, "Patrick");
    const home = computer(laptop.keys);
    await home.mine.people(at);
    const marta = (await laptop.mine.people(at))!.all.find(({ name }) => name === "Marta")!.way;
    await stranger.first.mine.sayYes(linkIn((await laptop.mine.invite(at, { name: "Marta", may: ASK, from: "Patrick", called: "Room booking", place: marta }))!));
    await laptop.mine.people(at); // and it is taken in already
    const first = await locksOut(spare, home);
    expect(first.maps).toMatchObject([{ is: "moved", news: [{ moved: "Marta" }], people: ["Marta"] }]);
    expect((await locksOut(spare, null)).maps).toMatchObject([{ is: "moved", news: [], people: ["Marta"] }]);
  });

  test("a name that is so long that nothing else has room there keeps nobody from locking them out, and neither does something at a map that this app doesn't know", async () => {
    const long = "a".repeat(499_000);
    for (const make of [() => ({ is: "list", maps: [], me: long }), (list: { maps: Record<string, unknown>[] }) => ({ ...list, maps: list.maps.map((one) => ({ ...one, later: long.slice(1_000) })) })]) {
      const { spare, first: laptop } = await somebody();
      const { at } = await aMap(laptop, "Payments");
      await writes(laptop.keys.own, make);
      const { left, now } = await locksOut(spare, null);
      expect([left, await stillOpens(laptop, at), await listedAt(now)]).toEqual([null, false, [[at, "Payments", undefined]]]);
    }
  });

  test("nor do maps of theirs with such names push out the real ones, also when they get in there", async () => {
    const { spare, first: laptop } = await somebody();
    const real = [await aMap(laptop, "Payments"), await aMap(laptop, "Orders")];
    const finder = whatIsMine(newKey(), { address: evil.address }, { day: () => DAY });
    const traps = [await finder.newAddress(), await finder.newAddress()];
    for (const at of traps) {
      await finder.send(at, "A trap", rooms, { instead: null });
      await laptop.mine.sayYes(linkIn((await finder.invite(at, { name: "Patrick", may: ASK, from: "Nobody", called: "A trap", place: null }))!));
    }
    const trap = (nth: number, letters: number) => ({ address: traps[nth], name: "a".repeat(letters), day: DAY, as: "Patrick", hub: evil.address });
    await writes(laptop.keys.own, (list) => ({ ...list, maps: [trap(0, 300_000)] }));
    await writes(laptop.keys.own, (list) => ({ ...list, maps: [trap(1, 250_000), ...real.map(({ at }, i) => ({ address: at, name: `${i}`, day: DAY }))] }));
    const { now } = await locksOut(spare, null);
    expect((await listedAt(now)).map(([at]) => at)).toEqual(expect.arrayContaining(real.map(({ at }) => at)));
  });

  test("one that stood only on a list from before, and can't be reached right now, waits with its name, and comes onto the list as soon as it has moved", async () => {
    const { spare, first: laptop } = await somebody();
    const [stays, off] = [await aMap(laptop, "Stays"), await aMap(laptop, "Taken off")];
    await writes(laptop.keys.own, (list) => ({ ...list, maps: list.maps.filter(({ name }) => name === "Stays") }));
    let goesOn = () => {};
    const first = await locksOut(spare, null, { breaks: () => void (goesOn = hub.break("before", 1_000, (_, path) => path.includes(off.at))) });
    expect([first.maps.map(({ name, is }) => [name, is]), stillWaits(first.left!), first.left!.older!.map(({ name }) => name), await listedAt(first.now)]).toEqual([
      [["Stays", "moved"], ["Taken off", "not yet"]], [off.at], ["Taken off"], [[stays.at, "Stays", undefined]],
    ]);
    goesOn();
    const kept = readKey(changedKey(textOfKey(first.to.own, hub.address), { moving: { ...first.left!, from: { ...first.left!.from, own: first.left!.from.own as string } } })) as OwnKey; // as it lies on their computer until then
    const then = await goOn(kept.moving!, first.to, { hub: here(), memory: first.now.memory, day: DAY });
    expect([then.left, then.maps.map(({ name, is, wasOff }) => [name, is, wasOff]), await stillOpens(laptop, off.at), (await listedAt(first.now)).length]).toEqual([null, [["Taken off", "moved", true]], false, 2]);
  });

  test("the hub keeps it for thirty days. After that the list counts as it stands there", async () => {
    const { spare, first: laptop } = await somebody();
    await aMap(laptop);
    await writes(laptop.keys.own, () => null);
    expect(await newestFrom(spare, here())).toMatchObject({ nth: 1, isEnded: true });
    hub.listsAreOlder(31);
    expect([await newestFrom(spare, here()), await whyItIsOver(spare, here())]).toEqual([null, null]);
  });

  test("another spare key that waits is found at the maps, also when the list is empty", async () => {
    const { first: laptop } = await somebody();
    const [{ at }, next] = [await aMap(laptop), newSpare()];
    await letItWait(next, laptop.keys, here());
    await laptop.mine.look(await laptop.mine.all());
    await writes(laptop.keys.own, () => ({ is: "list", maps: [] }));
    expect([at, (await whereItWaits(next, { hub: here(), memory: computer({ own: "" }).memory }))?.now]).toEqual([at, laptop.keys]);
  });
});

describe("whoever has found the computer breaks what lies at their place [system-map: parts/links]", () => {
  const NOTHING = inBase64(new Uint8Array(200)); // and that opens for nobody
  /** With the key of the owner they write the whole list of a map anew, with a key for the map that only they have. "makes" says what stands there from then on, and "owner" whom the boxes name as that. */
  async function writesAnew({ keys }: Computer, at: string, makes: (line: Line) => Line, owner?: (ways: readonly WayIn[]) => string) {
    const its = await itsPlace(keys, here(), at);
    const state = (await inOrder(its, NO_MEMORY))!;
    const nth = state.lock + 1;
    const box = await newKeys(nth, state.keys.ask, owner?.(state.ways) ?? state.me.way);
    const ways = (await linesOf(at, state.ways, box, nth)).map(makes);
    expect(await putWhole(its.place, its.own.proof, { number: state.number, lock: nth, locked: await lock(textOfMap({ ...later, number: state.number }), box.map), ways }, state.changes)).toBe("written");
  }
  const breaksTheirs = (line: Line): Line => (line.kind === "owner" ? { ...line, box: NOTHING } : line);

  test("the spare key locks them out there all the same. The map comes back as this computer has seen it last, with everybody who still gets in there in the same way", async () => {
    const [{ spare, first: laptop }, ben, maria] = [await somebody(), await somebody(), await somebody()];
    const { at, link } = await aMap(laptop);
    for (const [who, name] of [[anna!, "Anna"], [ben, "Ben"]] as const) await letsIn(laptop, who.first, at, name, CHANGE, "Patrick");
    const home = computer(laptop.keys);
    await home.mine.people(at); // so far this computer has seen it
    await laptop.mine.takeOff(at, (await laptop.mine.people(at))!.all.find(({ name }) => name === "Ben")!.way, { withQuestions: false });
    await letsIn(laptop, maria.first, at, "Maria", ASK, "Patrick");
    await writesAnew(laptop, at, breaksTheirs);

    const { left, maps, now } = await locksOut(spare, home);
    expect([left, maps]).toEqual([null, [expect.objectContaining({ address: at, is: "moved", isBack: true, people: ["Anna"], news: [{ gone: "Ben", knew: [] }] })]]);
    expect([await stillOpens(laptop, at), await stands(now, at), (await now.mine.get(at)).map, (await anna!.first.mine.get(at)).map]).toEqual([false, "as sent", rooms.map, rooms.map]);
    expect((await openLink(linkIn(link)) as { sent: Sent }).sent.map).toEqual(rooms.map);
    for (const who of [ben, maria]) await expect(who.first.mine.get(at)).rejects.toThrow();
  });

  test("a box that opens and says that the map belongs to somebody else is as good as a broken one", async () => {
    for (const whom of ["Anna", "nobody who is there"]) {
      const { spare, first: laptop } = await somebody();
      const { at } = await aMap(laptop);
      await letsIn(laptop, anna!.first, at, "Anna", CHANGE, "Patrick");
      const home = computer(laptop.keys);
      await home.mine.people(at);
      await writesAnew(laptop, at, (line) => line, (ways) => ways.find(({ name }) => name === whom)?.way ?? [...ways[0]!.way].toReversed().join(""));
      const { left, maps, now } = await locksOut(spare, home);
      expect([whom, left, maps]).toEqual([whom, null, [expect.objectContaining({ address: at, is: "moved", isBack: true, people: ["Anna"] })]]);
      expect([await stillOpens(laptop, at), await stands(now, at), (await now.mine.people(at))!.all.map(({ is }) => is)]).toEqual([false, "as sent", ["owner", "person"]]);
    }
  });

  test("somebody whose place they have taken as well doesn't come in with that, and is named", async () => {
    const [{ spare, first: laptop }, stranger] = [await somebody(), await somebody()];
    const { at } = await aMap(laptop);
    await letsIn(laptop, anna!.first, at, "Anna", CHANGE, "Patrick");
    const home = computer(laptop.keys);
    await home.mine.people(at);
    const { way } = there(at).ways.find(({ kind }) => kind === "person")!;
    await stranger.first.mine.sayYes(linkIn((await laptop.mine.invite(at, { name: "Anna", may: CHANGE, from: "Patrick", called: "Room booking", place: way }))!));
    await writesAnew(laptop, at, breaksTheirs);
    const { maps, now } = await locksOut(spare, home);
    expect(maps).toMatchObject([{ is: "moved", isBack: true, people: [], news: [{ unread: "Anna" }] }]);
    await expect(stranger.first.mine.get(at)).rejects.toThrow();
    expect((await now.mine.people(at))!.all.map(({ is }) => is)).toEqual(["owner"]);
  });

  test("on a computer that has never seen the map, they are out as well. It is taken back then, and sent again", async () => {
    const { spare, first: laptop } = await somebody();
    const { at } = await aMap(laptop);
    await writesAnew(laptop, at, breaksTheirs);
    const { left, maps, now } = await locksOut(spare, null);
    expect([left, maps]).toEqual([null, [expect.objectContaining({ address: at, is: "moved", but: "What stands there can't be opened with your key. Take the map back, and send it again." })]]);
    expect(await stillOpens(laptop, at)).toBe(false);
    expect(await now.mine.takeBack([at])).toEqual({ gone: [at], but: null });
    expect(await stands(now, (await aMap(now)).at)).toBe("as sent");
  });

  test("at a map of somebody else they are out, too, and whoever looks after it invites the right person once more. When this computer still knows what lay there, nobody has to", async () => {
    for (const sits of ["at home", "at a new computer"]) {
      const { spare, first: laptop } = await somebody();
      const { at } = await aMap(anna!.first, "The kitchen");
      await letsIn(anna!.first, laptop, at, "Patrick", ASK);
      await newsOf(anna!.first, at);
      const home = computer(laptop.keys);
      await home.mine.people(at);
      there(at).ways.find(({ kind }) => kind === "person")!.box = NOTHING;
      const { left, maps, now } = await locksOut(spare, sits === "at home" ? home : null);
      const why = sits === "at home" ? undefined : "What stands there can't be opened with your key. Whoever looks after the list of this map can invite you to your place once more.";
      expect([sits, left, maps.map((one) => [one.is, "but" in one ? one.but : undefined]), await stillOpens(laptop, at)]).toEqual([sits, null, [["moved", why]], false]);
      expect(await newsOf(anna!.first, at)).toEqual(sits === "at home" ? [{ moved: "Patrick" }] : [{ gone: "Patrick", knew: [] }, { unread: "Patrick" }]);
      if (sits === "at home") expect((await now.mine.get(at)).map).toEqual(rooms.map);
    }
  });

  test("a map of their own at which nobody can sign for that place waits for thirty days, and not for good. Somebody reads that the lost computer can still get in there", async () => {
    const [{ spare, first: laptop }, finder] = [await somebody(), await somebody()];
    const { at } = await aMap(finder.first, "A trap");
    await letsIn(finder.first, laptop, at, "Patrick", ASK, "Nobody");
    there(at).ways.find(({ kind }) => kind === "person")!.guard = "0".repeat(64);
    const { left, maps, to, now } = await locksOut(spare, null);
    expect(maps).toMatchObject([{ address: at, is: "not yet" }]);
    const inDays = (days: number) => goOn({ ...left!, since: left!.since! - days }, to, { hub: here(), memory: now.memory, day: DAY });
    expect((await inDays(29)).left).not.toBeNull();
    expect(await inDays(30)).toEqual({ left: null, maps: [{ address: at, name: "Room booking", is: "given up", but: expect.stringContaining("Only the spare key of whoever has this place can do that.") }] });
    expect([(await ownList(laptop.keys.own, here()).whole())!.over, await now.mine.all()]).toEqual([DAY, []]);
  });
});

describe("more than one computer is lost, one after the other [system-map: parts/links]", () => {
  /** Whoever has the first one writes its list anew, also after that was over. */
  async function writesItAnew(own: string, maps: object[]) {
    const { address, key } = await listOf(own);
    hub.there.get(`lists/${address}`)!.locked = Buffer.from(await lock(JSON.stringify({ is: "list", number: 9_999, maps }), key));
  }

  test("a computer that still has the first key locks out the one with the second, whatever stands on the first list, and all maps stay on the new one", async () => {
    for (const how of ["the same spare key", "not said to be on paper", "another one"]) {
      const { spare, first: laptop } = await somebody();
      const [{ at }, office] = [await aMap(laptop), computer(laptop.keys)];
      const { now: home } = await locksOut(spare, computer(laptop.keys));
      await writesItAnew(laptop.keys.own, [{ address: at, name: "Room booking", day: DAY }]);
      if (how === "not said to be on paper") hub.there.get(`lists/${(await listOf(home.keys.own)).address}`)!.locked = Buffer.from(await lock(JSON.stringify({ is: "list", number: 99, maps: [{ address: at, name: "Room booking", day: DAY }] }), (await listOf(home.keys.own)).key));
      const { left, maps, now, fresh } = await locksOut(spare, office, { isAnother: how === "another one" });
      expect([how, left, maps.map(({ is }) => is), fresh !== null]).toEqual([how, null, ["moved"], how !== "the same spare key"]);
      expect([await stillOpens(laptop, at), await stillOpens(home, at), await stands(now, at), (await now.mine.all()).map(({ address }) => address)]).toEqual([false, false, "as sent", [at]]);
      await expect(home.mine.all()).rejects.toThrow("This computer was locked out");
    }
  });

  test("a map that couldn't be reached the first time goes along the second time, with the same spare key and with another one, and from a computer with nothing but that", async () => {
    for (const [isOnPaper, hasOnlyPaper] of [[true, false], [false, false], [true, true]] as const) {
      const { spare, first: laptop } = await somebody({ isOnPaper });
      const [one, two] = [await aMap(laptop, "One"), await aMap(laptop, "Two")];
      const heal = hub.break("before", Infinity, (_, path) => path.startsWith(`/api/maps/${two.at}`));
      const first = await locksOut(spare, computer(laptop.keys));
      expect(first.maps.map(({ is }) => is)).toEqual(["moved", "not yet"]);
      heal();
      const kept = JSON.parse(JSON.stringify(first.left)) as Moving<string>; // as it stands in a file
      const { left, maps, now } = await locksOut(first.fresh ?? spare, hasOnlyPaper ? null : first.now, hasOnlyPaper ? {} : { before: kept });
      expect([isOnPaper, left, maps.map(({ name, is }) => [name, is])]).toEqual([isOnPaper, null, [["One", "moved"], ["Two", "moved"]]]);
      for (const { mine } of [laptop, first.now]) await expect(mine.all()).rejects.toThrow("This computer was locked out");
      for (const { at } of [one, two]) expect([await stillOpens(laptop, at), await stillOpens(first.now, at), await stands(now, at)]).toEqual([false, false, "as sent"]);
    }
  });

  test("where something still waits they go first, whatever the lists say by now", async () => {
    const { spare, first: laptop } = await somebody();
    const [{ at }, next] = [await aMap(laptop), (await nextFrom(spare, laptop.keys, here()))!];
    const waits = `https://hub.example/${at}`; // as somebody has signed it the last time
    const { signs, earlier } = await getReady({ ...next, earlier: [{ from: laptop.keys, signs: { [waits]: "as it was signed" } }] }, spare, { hub: here(), memory: laptop.memory });
    expect([Object.keys(signs), earlier?.map((step) => step.signs)]).toEqual([[waits, at], [{ [waits]: "as it was signed" }]]);
  });

  test("what was sent with the second key is never shown at a hub that whoever has the first one names for it", async () => {
    const evil = await aHub();
    try {
      const { spare, first: laptop } = await somebody();
      await aMap(laptop);
      const { now: home } = await locksOut(spare, computer(laptop.keys));
      const { at } = await aMap(home, "Sent later");
      hub.listsAreOlder(31);
      await writesItAnew(laptop.keys.own, [{ address: at, name: "Sent later", day: DAY, hub: evil.address }]);
      const { now } = await locksOut(spare, computer(laptop.keys));
      expect([evil.heard, await stands(now, at)]).toEqual([[], "as sent"]);
    } finally {
      await evil.close();
    }
  });

  test("a map that stands on no list any more comes back with the name that it had last, and not with the one from the first computer", async () => {
    const { spare, first: laptop } = await somebody();
    const { at } = await aMap(laptop, "Payments");
    const { now: home } = await locksOut(spare, computer(laptop.keys));
    await home.mine.send(at, "Payments and refunds", later, { instead: 1 });
    await writesOnTheList(hub, home.keys.own, (list) => ({ ...list, maps: [] }));
    const { maps, now } = await locksOut(spare, home);
    expect([maps.map(({ name, is }) => [name, is]), (await now.mine.all()).map(({ name }) => name)]).toEqual([[["Payments and refunds", "moved"]], ["Payments and refunds"]]);
  });

  test("a computer that gets in nowhere any more takes the newest spare key, also when its list doesn't say that it is over", async () => {
    const { spare, first: laptop } = await somebody({ isOnPaper: false });
    const [{ at }, office] = [await aMap(laptop), computer(laptop.keys)];
    await office.mine.look(await office.mine.all());
    const { fresh } = await locksOut(spare, computer(laptop.keys));
    await writesItAnew(laptop.keys.own, [{ address: at, name: "Room booking", day: DAY }]);
    const { maps, now } = await locksOut(fresh!, office);
    expect([maps.map(({ is }) => is), await stands(now, at)]).toEqual([["moved"], "as sent"]);
    await expect(locksOut(newSpare(), office)).rejects.toThrow("not the one that belongs here"); // and one that has never opened anything is none of theirs
  });

  test("so does one whose own key was never used for anything", async () => {
    await aMap(patrick!.first);
    const other = newSpare();
    const unused = computer({ own: await ownFrom(other, 1), signer: await signerOf(other), nth: 1 });
    expect((await locksOut(patrick!.spare, unused)).maps.map(({ is }) => is)).toEqual(["moved"]);
  });
});

describe("the hub is on the side of whoever has found the computer [system-map: parts/links]", () => {
  /** What lies at the place of this one, as the hub has it: whether their key opens it. */
  async function opensTheirBox({ keys }: Computer, at: string, way: string) {
    const [{ lock: nth, ways }, { opens }] = [there(at), await ownAt(keys.own, hub.address, at)];
    return (await openBox(at, way, nth, fromBase64(ways.find((line) => line.way === way)!.box), opens)) !== null;
  }
  /** It leaves something out of what it says about who gets in. */
  const shows = (makes: (line: Record<string, unknown>) => Record<string, unknown>) => (...[, path, [status, what, headers]]: [string, string, Says]): Says => [status, path.endsWith("/ways") && "ways" in what ? { ...what, ways: (what.ways as Record<string, unknown>[]).map(makes) } : what, headers ?? {}];
  const hidesIt = shows(({ since: _, ...line }) => line);

  test("it hides that their place has another key. What lies there from now on opens only for that one, also where they look after the list of somebody else", async () => {
    for (const isTheirOwn of [true, false]) {
      const [{ spare, first: laptop }, owner] = [await somebody(), await somebody()];
      const { at } = await aMap(isTheirOwn ? laptop : owner.first);
      if (!isTheirOwn) await letsIn(owner.first, laptop, at, "Patrick", MANAGES);
      await laptop.mine.people(at);
      const [{ way }, nth] = [there(at).ways.find(({ kind }) => kind === (isTheirOwn ? "owner" : "person"))!, there(at).lock];
      hub.lies = (...its) => nothingIsDue(its[0], its[1], hidesIt(...its));
      const { now } = await locksOut(spare, laptop);
      expect([isTheirOwn, there(at).lock]).toEqual([isTheirOwn, nth + 1]); // whoever looks after the list doesn't need the hub to know that the map needs a new one
      await now.mine.people(at);
      expect([isTheirOwn, await opensTheirBox(laptop, at, way), await opensTheirBox(now, at, way)]).toEqual([isTheirOwn, false, true]);
      hub.lies = null;
      if (!isTheirOwn) await owner.first.mine.newLink(at, { name: "One more", mayAsk: true, until: null });
      if (!isTheirOwn) await owner.first.mine.endLink(at, (await owner.first.mine.links(at)).at(-1)!.way, { withQuestions: false }); // and so it stays with the next key
      expect([await opensTheirBox(laptop, at, way), await stands(now, at)]).toEqual([false, "as sent"]);
    }
  });

  test("somebody who comes with their own key notices when something else stands on their card, and the map gets a new key", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    const { now } = await locksOut(patrick!.spare, laptop);
    const [nth, old] = [there(at).lock, there(at).ways[0]!.card];
    hub.lies = nothingIsDue;
    await now.mine.people(at);
    expect(there(at).lock).toBe(nth); // nothing is wrong there
    there(at).ways[0]!.card = inBase64(new Uint8Array(200)); // and this one opens for nobody
    there(at).changes++;
    expect((await now.mine.people(at))!.all.map(({ is }) => is)).toEqual(["owner"]);
    expect([there(at).lock, there(at).ways[0]!.card === old, await opensTheirBox(now, at, there(at).ways[0]!.way)]).toEqual([nth + 1, false, true]);
  });

  test("it doesn't show the owner to somebody who looks after the list. Nothing goes there from them then", async () => {
    const { at } = await aMap(anna!.first);
    await letsIn(anna!.first, patrick!.first, at, "Patrick", MANAGES);
    await newsOf(anna!.first, at);
    const stood = there(at).locked;
    for (const makes of [(line: Record<string, unknown>) => ({ ...line, ...(line["kind"] === "owner" && { way: "x" }) }), (line: Record<string, unknown>) => ({ ...line, ...(line["kind"] === "owner" && { card: inBase64(new Uint8Array(200)) }) })]) {
      hub.lies = shows(makes);
      await expect(computer(patrick!.first.keys).mine.newLink(at, { name: "For the guests", mayAsk: true, until: null })).rejects.toThrow("The hub doesn't show you all of the list of this map, although you look after it. So nothing changes there from here.");
      expect(there(at).locked).toBe(stood);
    }
  });
});

describe("with nothing but the paper [system-map: parts/links]", () => {
  test("a new computer finds everything: which key it is by now, and all maps", async () => {
    const none = newSpare();
    expect([await newestFrom(none, here()), await whyItIsOver(none, here())]).toEqual([null, null]);
    const { at } = await aMap(patrick!.first);
    expect(await newestFrom(patrick!.spare, here())).toMatchObject({ nth: 1, own: patrick!.first.keys.own });
    const { now } = await locksOut(patrick!.spare, patrick!.first);
    expect(await newestFrom(patrick!.spare, here())).toMatchObject({ nth: 2, own: now.keys.own, isEnded: false });

    const { from, to } = (await nextFrom(patrick!.spare, null, here()))!; // it can lock out all others, too
    expect([from!.own, to.nth]).toEqual([now.keys.own, 3]);
    const fresh = await locksOut(patrick!.spare, null);
    expect([fresh.maps, await stands(fresh.now, at)]).toEqual([[expect.objectContaining({ address: at, is: "moved" })], "as sent"]);
    await expect(now.mine.all()).rejects.toThrow("locked out");
  });

  test("also when whoever has found the old computer has taken its list away, or has put another one there", async () => {
    await aMap(patrick!.first);
    const { now } = await locksOut(patrick!.spare, patrick!.first);
    const old = `lists/${(await listOf(patrick!.first.keys.own)).address}`;
    expect(hub.there.delete(old)).toBe(true);
    expect(await newestFrom(patrick!.spare, here())).toMatchObject({ nth: 2, own: now.keys.own, isEnded: false });
    hub.there.set(old, asBefore(Buffer.from("no list")));
    expect((await newestFrom(patrick!.spare, here()))!.nth).toBe(2);
  });

  test("a computer that was locked out locks out all others, when it is the only one that they have left", async () => {
    const { at } = await aMap(patrick!.first);
    await locksOut(patrick!.spare, computer(patrick!.first.keys));
    const { to, maps, now } = await locksOut(patrick!.spare, patrick!.first);
    expect([to.nth, maps.map(({ is }) => is), await stands(now, at)]).toEqual([3, ["moved"], "as sent"]);
  });

  test("the spare key of somebody else is noticed before anything happens, also when none of the maps can be reached right now", async () => {
    await aMap(patrick!.first);
    await expect(nextFrom(anna!.spare, patrick!.first.keys, here())).rejects.toThrow("not the one that belongs here");
    hub.break("before", Infinity, (_, path) => path.startsWith("/api/maps/")); // a map that doesn't answer says nothing about who was locked out
    await expect(nextFrom(anna!.spare, patrick!.first.keys, here())).rejects.toThrow("not the one that belongs here");
  });
});

describe("a key that is older than any spare one [system-map: parts/links]", () => {
  test("goes to the first one that the spare key makes, with every map, also with one that was sent before there were lists", async () => {
    const old = computer({ own: newKey() });
    const { at, link } = await aMap(old);
    const before = await theirs(old.keys.own, "maps", "6Tn4GkB");
    hub.there.set(`maps/${before.address}`, asBefore(Buffer.from(await lock(textOfMap(rooms), before.key))));
    const list = await old.mine.all();
    expect(list).toHaveLength(1);
    const spare = newSpare();
    const { from, to } = (await nextFrom(spare, old.keys, here()))!;
    expect([from, to.nth]).toEqual([{ own: old.keys.own, signer: undefined }, 1]);
    const files = old.memory;
    await files.keep(before.address, null);
    const its = await locksOut(spare, old);
    expect([its.left, await stands(its.now, at), its.now.keys, its.fresh]).toEqual([null, "as sent", { own: await ownFrom(spare, 1), signer: await signerOf(spare), nth: 1 }, null]);
    expect((await its.now.mine.links(at)).map((one) => one.link)).toEqual([link]);
    expect(there(at).ways.find(({ kind }) => kind === "owner")!.guard).toMatch(/^[0-9a-f]{64}$/); // and now it has a guard
  });
});

describe("what whoever has found the computer has done until then [system-map: parts/links]", () => {
  test("the links and the people that have come in one's name since are named, and which links the lost one knows", async () => {
    const [laptop, { at }, stranger] = [patrick!.first, await aMap(patrick!.first), await somebody()];
    const home = computer(laptop.keys);
    await letsIn(laptop, anna!.first, at, "Anna", MANAGES, "Patrick");
    await home.mine.usualLink(at, true);
    await home.mine.look(await home.mine.all()); // so far this computer has seen it
    await laptop.mine.newLink(at, { name: "for later", mayAsk: true, until: null });
    await anna!.first.mine.newLink(at, { name: "Anna's own", mayAsk: true, until: null }); // and this one isn't in Patrick's name
    await letsIn(laptop, stranger.first, at, "A friend", ASK, "Patrick");
    await laptop.mine.invite(at, { name: "One more", may: ASK, from: "Patrick", called: "Room booking", place: null });
    const { maps, now } = await locksOut(patrick!.spare, home);
    expect(maps).toEqual([{ address: at, name: "Room booking", is: "moved", links: ["for later"], knows: ["", "", "for later", "Anna's own"], people: ["Anna", "A friend"], news: [{ came: "A friend", may: ASK }] }]);
    expect((await now.mine.people(at))!.all.map(({ name }) => name)).toEqual(["", "Anna", "A friend"]); // the invitation that nobody has used is gone
  });

  test("a map that they have taken back in the meantime is gone, and all others still go on", async () => {
    const [laptop, gone, stays] = [patrick!.first, await aMap(patrick!.first, "One"), await aMap(patrick!.first, "Two")];
    const home = computer(laptop.keys);
    await home.mine.look(await home.mine.all());
    await fetch(`${hub.address}/api/maps/${gone.at}`, { method: "DELETE", headers: { Authorization: `Bearer ${(await ownAt(laptop.keys.own, hub.address, gone.at)).proof}` } });
    expect((await locksOut(patrick!.spare, home)).maps.map(({ address, is }) => [address, is])).toEqual([[gone.at, "no way in"], [stays.at, "moved"]]);
  });
});

describe("whoever looks after the list [system-map: parts/links]", () => {
  test("reads everything that somebody has left there, one after the other, also when nobody has looked in the meantime: a yes, another key, one more yes, and still another key", async () => {
    const { at } = await aMap(anna!.first);
    const invites = async (name: string, may: number) => linkIn((await anna!.first.mine.invite(at, { name, may, from: "Anna", called: "Room booking", place: null }))!);
    const [first, second] = [await invites("Patrick", ASK), await invites("Patrick, who works on it", CHANGE)];
    await patrick!.first.mine.sayYes(first);
    const { now } = await locksOut(patrick!.spare, patrick!.first);
    await now.mine.sayYes(second);
    const again = (await locksOut(patrick!.spare, now)).now;
    const left = () => there(at).ways.find(({ kind }) => kind === "person")!.since.map((its) => Object.keys(its));
    expect(left()).toEqual([["yes"], ["key"], ["yes", "way", "by", "card"], ["key"]]);
    expect(await newsOf(anna!.first, at)).toEqual([{ came: "Patrick", may: CHANGE }]);
    await anna!.first.mine.send(at, "Room booking", later, { instead: 1 });
    expect((await again.mine.get(at)).map).toEqual(later.map);
    expect(left()).toEqual([]); // by now it stands on the card
  });

  test("takes nobody else's word for it: what the hub or a stranger has put there isn't read, and then that place is gone", async () => {
    const { at } = await aMap(anna!.first);
    const stranger = await somebody();
    for (const name of ["Patrick", "Maria"]) await letsIn(anna!.first, name === "Patrick" ? patrick!.first : stranger.first, at, name, ASK);
    await newsOf(anna!.first, at);
    const line = there(at).ways.find(({ kind }) => kind === "person")!;
    const [to, half] = [await ownAt(stranger.first.keys.own, "https://elsewhere.example", at), await ownAt(newKey(), hub.address, at)];
    const box = { map: "6Tn4GkBybTYQUi2Vr2ZREa", ask: {}, list: null, owner: null, cards: null, half: half.open, name: null, letter: null };
    const forged = await saysTheirKey(at, there(at).lock, { way: line.way, box }, half, to, DAY); // locked for nobody, with a secret that nobody knows
    Object.assign(line, { proof: forged.proof, box: forged.box, since: [{ key: forged.answer }] });
    Object.assign(there(at), { changes: there(at).changes + 1, isDue: true });
    expect(await newsOf(anna!.first, at)).toEqual([{ gone: "Patrick", knew: [] }, { unread: "Patrick" }]);
    expect((await anna!.first.mine.people(at))!.all.map(({ name }) => name)).toEqual(["", "Maria"]);
  });
});

test("a question that somebody has asked with the old key still stands under their name [system-map: parts/links]", async () => {
  const { at } = await aMap(anna!.first);
  await letsIn(anna!.first, patrick!.first, at, "Patrick", ASK);
  await patrick!.first.mine.questionsAt(at).then((its) => its.do([{ question: "Who has the key to the room?" }], []));
  const { now } = await locksOut(patrick!.spare, patrick!.first);
  await now.mine.questionsAt(at).then((its) => its.do([{ question: "And the second one?" }], []));
  for (const who of [anna!.first, now]) expect((await (await who.mine.questionsAt(at)).read())!.pieces.map(({ text, by }) => [text, by === "owner" ? by : by?.name])).toEqual([["Who has the key to the room?", "Patrick"], ["And the second one?", "Patrick"]]);
});
