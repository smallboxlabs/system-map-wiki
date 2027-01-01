// Somebody loses a computer. With their spare key they lock it out: every place of theirs gets another key. Whoever has found that computer knows this app, too.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { aHub, asBefore, type Hub, nothingIsDue } from "../../tests/a-hub.ts";
import { getReady, goOn, type KeysHere, isGoodHere, isOnPaper as isWrittenDown, letItWait, type Moving, newestFrom, nextFrom, whereItWaits, whyItIsOver } from "./another-key.ts";
import { type Memory, type News, newKey, openLink, ownList, readLink, type Sent, whatIsMine } from "./index.ts";
import { listName, ownAt, theirs } from "./keys.ts";
import { lock } from "./lock.ts";
import { MAY, textOfMap, withAllOfIt } from "./packets.ts";
import { ownFrom, newSpare, signerOf } from "./spare.ts";
import { saysTheirKey } from "./ways.ts";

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
async function locksOut(spare: string, at: Computer | null, { isAnother = false, ...how }: { breaks?: () => void; isAnother?: boolean } = {}) {
  const memory = at?.memory ?? computer({ own: "" }).memory;
  const { from, to, fresh } = await nextFrom(spare, at?.keys ?? null, here(), { isAnother, memory });
  const moving = await getReady(from!, to, spare, { hub: here(), memory });
  how.breaks?.();
  const its = await goOn(moving, to, { hub: here(), memory, day: DAY });
  return { ...its, now: computer(to, at?.files), moving, to, fresh };
}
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

  test("the map gets a new key with that, also when the hub says that it needs none, and on a computer that has never seen it", async () => {
    const { at } = await aMap(patrick!.first);
    hub.lies = nothingIsDue;
    for (const sits of [patrick!.first, null]) {
      const nth = there(at).lock;
      await locksOut(patrick!.spare, sits);
      expect(there(at).lock).toBe(nth + 1);
    }
  });

  test("the finder is faster, and can't lock anybody out without the spare key. Not at a map, and not by giving it away", async () => {
    const [laptop, { at }] = [patrick!.first, await aMap(patrick!.first)];
    const [finder, accomplice, before] = [await somebody(), await somebody(), JSON.stringify(there(at).ways)];
    const moving = await getReady(laptop.keys, finder.first.keys, finder.spare, { hub: here(), memory: laptop.memory }); // their own spare key has signed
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
    const { left, maps, to, now } = await locksOut(patrick!.spare, home);
    expect(maps.map(({ name, is }) => [name, is])).toEqual([["One", "moved"], ["Two", "not yet"], ["Three", "moved"]]);
    expect(Object.keys(left!.signs)).toEqual([wrong]);
    expect(JSON.stringify(left)).not.toContain(patrick!.spare);
    heal();
    const finder = computer(laptop.keys, laptop.files);
    expect(await stands(finder, wrong)).toBe("as sent"); // it still gets in there
    const kept = JSON.parse(JSON.stringify(left)) as Moving; // as it stands in a file
    expect(await goOn(kept, to, { hub: here(), memory: home.memory, day: DAY })).toEqual({ left: null, maps: [{ address: wrong, name: "Two", is: "moved", since: { links: [], people: [] }, knows: [""] }] });
    await expect(finder.mine.all()).rejects.toThrow("locked out");
    expect(await Promise.all(all.map(({ at }) => stands(now, at)))).toEqual(["as sent", "as sent", "as sent"]);
  });

  test("an answer that gets lost on its way changes nothing about it", async () => {
    const { at } = await aMap(patrick!.first);
    hub.break("after", 1, (_, path) => path.endsWith("/keys"));
    expect((await locksOut(patrick!.spare, patrick!.first)).maps).toMatchObject([{ is: "moved" }]);
    expect(there(at).ways.filter(({ kind }) => kind === "owner")).toHaveLength(1);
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
    expect([c.to.nth, d.to.nth, d.maps.map(({ is }) => is)]).toEqual([3, 3, ["moved", "moved"]]);
  });

  test("a second time, it is the third key. And a computer that comes back later reads what has happened, and on which day", async () => {
    await aMap(patrick!.first);
    const { now } = await locksOut(patrick!.spare, patrick!.first);
    const again = await locksOut(patrick!.spare, now);
    expect([now.keys.nth, again.now.keys.nth, again.now.keys.own]).toEqual([2, 3, await ownFrom(patrick!.spare, 3)]);
    for (const old of [patrick!.first, now]) {
      const list = ownList(old.keys.own, here());
      expect(await list.whole()).toEqual({ over: DAY, maps: [], me: "", browsers: [], others: [], more: {} }); // and no name of any map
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
    expect([await newestFrom(spare, here()), (await nextFrom(spare, null, here())).from, await whyItIsOver(spare, here())]).toEqual([null, null, REPLACED]);
    expect(JSON.stringify(there(at).ways)).toBe(before);

    expect(await newestFrom(fresh!, here())).toEqual({ nth: 1, own: to.own }); // the new one finds everything
    expect((await now.mine.send(at, "Room booking", later, { instead: 1 })).link).toBe(link);
    expect((await locksOut(fresh!, now)).maps).toMatchObject([{ is: "moved" }]);
  });

  test("stays the same one when it has gone from there: they have written it down, and said so", async () => {
    const { spare, first: laptop } = await somebody({ isOnPaper: false });
    await aMap(laptop);
    await ownList(laptop.keys.own, here()).onPaper();
    const once = await locksOut(spare, computer(laptop.keys));
    const twice = await locksOut(spare, null); // also at a new computer, and also the next time
    expect([once.fresh, once.to.nth, twice.fresh, twice.to.nth]).toEqual([null, 2, null, 3]);
    // where it still lies on the one in front of them, it can lie on others, too. And nobody has written down the new one yet
    const third = await locksOut(spare, { ...twice.now, keys: { ...twice.to, hasSpare: true } });
    expect(third.fresh).not.toBeNull();
    expect((await locksOut(third.fresh!, null)).fresh).not.toBeNull();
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
    expect(await ownList(to.own, here()).whole()).toEqual({ me: "Patrick", isOnPaper: true, maps: [], browsers: [], others, more: { colour: "blue" } });
    const empty = await locksOut(anna!.spare, anna!.first); // she has sent nothing yet, but her spare key is on paper
    expect([await now.mine.theirName(), (await nextFrom(anna!.spare, empty.now.keys, here())).fresh]).toEqual(["Patrick", null]);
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
      expect((await nextFrom(over, null, here())).from).toBeNull();
      await expect(locksOut(over, now)).rejects.toThrow("not the one that belongs here");
    }
    expect(await stands(now, at)).toBe("as sent");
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
    expect([fresh === next, (await nextFrom(next, null, here())).from]).toEqual([false, null]);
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
    expect([(await nextFrom(theirs, null, here())).from, await stands(now, at)]).toEqual([null, "as sent"]);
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

describe("with nothing but the paper [system-map: parts/links]", () => {
  test("a new computer finds everything: which key it is by now, and all maps", async () => {
    const none = newSpare();
    expect([await newestFrom(none, here()), await whyItIsOver(none, here())]).toEqual([null, null]);
    const { at } = await aMap(patrick!.first);
    expect(await newestFrom(patrick!.spare, here())).toEqual({ nth: 1, own: patrick!.first.keys.own });
    const { now } = await locksOut(patrick!.spare, patrick!.first);
    expect(await newestFrom(patrick!.spare, here())).toEqual({ nth: 2, own: now.keys.own });

    const { from, to } = await nextFrom(patrick!.spare, null, here()); // it can lock out all others, too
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
    expect(await newestFrom(patrick!.spare, here())).toEqual({ nth: 2, own: now.keys.own });
    hub.there.set(old, asBefore(Buffer.from("no list")));
    expect((await newestFrom(patrick!.spare, here()))!.nth).toBe(2);
  });

  test("a computer that was locked out locks out all others, when it is the only one that they have left", async () => {
    const { at } = await aMap(patrick!.first);
    await locksOut(patrick!.spare, computer(patrick!.first.keys));
    const { to, maps, now } = await locksOut(patrick!.spare, patrick!.first);
    expect([to.nth, maps.map(({ is }) => is), await stands(now, at)]).toEqual([3, ["moved"], "as sent"]);
  });

  test("the spare key of somebody else is noticed before anything happens", async () => {
    await aMap(patrick!.first);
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
    const { from, to } = await nextFrom(patrick!.spare, old.keys, here());
    expect([from, to.nth]).toEqual([{ own: old.keys.own, signer: undefined }, 1]);
    const files = old.memory;
    await files.keep(before.address, null);
    const its = await locksOut(patrick!.spare, old);
    expect([its.left, await stands(its.now, at), its.now.keys]).toEqual([null, "as sent", { own: patrick!.first.keys.own, signer: patrick!.first.keys.signer, nth: 1 }]);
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
    expect(maps).toEqual([{ address: at, name: "Room booking", is: "moved", since: { links: ["for later"], people: ["A friend"] }, knows: ["", "", "for later", "Anna's own"] }]);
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
  test("reads a yes and every other key after it, one after the other, also when nobody has looked in the meantime", async () => {
    const { at } = await aMap(anna!.first);
    await letsIn(anna!.first, patrick!.first, at, "Patrick", ASK);
    const { now } = await locksOut(patrick!.spare, patrick!.first);
    const again = (await locksOut(patrick!.spare, now)).now;
    expect(there(at).ways.find(({ kind }) => kind === "person")).toMatchObject({ answer: expect.any(String), moved: [expect.any(String), expect.any(String)] });
    expect(await newsOf(anna!.first, at)).toEqual([{ came: "Patrick", may: ASK }]);
    await anna!.first.mine.send(at, "Room booking", later, { instead: 1 });
    expect((await again.mine.get(at)).map).toEqual(later.map);
    const { answer = null, moved = null } = there(at).ways.find(({ kind }) => kind === "person")!;
    expect([answer, moved]).toEqual([null, null]); // by now it stands on the card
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
    Object.assign(line, { proof: forged.proof, box: forged.box, moved: [forged.answer] });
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
