// What somebody can count on who has only a browser: they say yes to an invitation there, and their own key lies there from then on. The page itself is tried in
// tests/browser/my.spec.ts.

import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub, sha256 } from "../../tests/a-hub.ts";
import { writesOnTheList } from "../../tests/a-list.ts";
import { firstKey, goOnThere, type InABrowser, isWrittenDown, letIn, lockOthersOut, mineThere, sayYesThere } from "./in-a-browser.ts";
import { atTheLink, fromPaper, type Memory, type Moved, type News, openLink, readLink, type Sent, signerOf, whatIsMine } from "./index.ts";
import { takeAway } from "./hub.ts";
import { listName, ownAt, theirs } from "./keys.ts";
import { MAY, withAllOfIt } from "./packets.ts";
import { ownList } from "./own-list.ts";
import { newSpare, onPaper, ownFrom } from "./spare.ts";

const DAY = "2026-12-31";
const rooms: Sent = { day: DAY, map: { "map.json": `{ "name": "Room booking" }`, "parts/desk.md": "# The desk\n\nIt says yes once.\n" }, questions: {} };
const [ASK, MANAGES] = [MAY.read | MAY.ask, withAllOfIt(MAY.manage)];

let hub: Hub;
const here = () => ({ address: hub.address });
/** Anna has the app on a computer, and a spare key on paper. */
let anna: { spare: string; mine: ReturnType<typeof whatIsMine>; heard: News[] };
let at: string;
beforeEach(async () => {
  hub = await aHub();
  const [spare, files, heard] = [newSpare(), new Map<string, string>(), [] as News[]];
  const memory: Memory = { all: async () => [...files.keys()], read: async (its) => files.get(its) ?? null, keep: async (its, text) => void (text === null ? files.delete(its) : files.set(its, text)) };
  const own = await ownFrom(spare, 1);
  anna = { spare, heard, mine: whatIsMine(own, here(), { signer: await signerOf(spare), memory, day: () => DAY, hears: (_, news) => void heard.push(...news) }) };
  at = await sends("Room booking");
  await ownList(own, here()).onPaper();
});
afterEach(() => hub.close());

const linkIn = (text: string) => {
  const link = readLink(text);
  if ("cannot" in link) throw new Error(link.cannot);
  return link;
};
async function sends(name: string): Promise<string> {
  const address = await anna.mine.newAddress();
  await anna.mine.send(address, name, rooms, { instead: null });
  return address;
}
const invites = async (name: string, may = ASK, to = at, place: string | null = null) => linkIn((await anna.mine.invite(to, { name, may, from: "Anna", called: "Room booking", place }))!);
/** Somebody opens an invitation in a browser and says yes. What lies there from then on comes back. */
async function saysYes(name: string, may = ASK, its?: InABrowser, to = at): Promise<InABrowser> {
  const key = its ?? (await firstKey());
  await sayYesThere(await invites(name, may, to), key, here(), DAY);
  return key;
}
const mapsOf = async (its: InABrowser) => {
  const mine = mineThere(its, here(), DAY);
  const all = await mine.all();
  const stands = await mine.look(all);
  return all.map(({ address, as }) => [address, as, stands.get(address)!.is]);
};
const waitsIn = (maps: readonly Moved[]) => maps.flatMap(({ is, name }) => (is === "not yet" ? [name] : []));
/** As they have it on paper, and type it somewhere else. */
const paperOf = (its: InABrowser) => its.spare!;
const linesOf = (name: string) => anna.mine.people(at).then((on) => on!.all.filter((one) => one.name === name));
const newsOfAnna = async () => (await anna.mine.people(at), anna.heard.splice(0));

describe("somebody who has only a browser [system-map: parts/links, parts/browser]", () => {
  test("says yes there, and reads and asks under their own name. It is never more than that, whatever the invitation allows", async () => {
    const marta = await saysYes("Marta", MANAGES);
    expect(await mapsOf(marta)).toEqual([[at, "Marta", "as sent"]]);
    expect(await newsOfAnna()).toEqual([{ came: "Marta", may: ASK, offered: MANAGES }]);
    const { link, canAsk } = await mineThere(marta, here(), DAY).linkToOpen(at);
    expect([canAsk, await openLink(linkIn(link))]).toMatchObject([true, { sent: { ...rooms, number: 1 } }]);
    await atTheLink(linkIn(link)).do([{ question: "Who sits there at night?" }], []);
    expect((await (await anna.mine.questionsAt(at)).read())!.pieces).toEqual([expect.objectContaining({ text: "Who sits there at night?", by: { name: "Marta" } })]);
  });

  test("has a key there that the page can use, and that nobody can take out. It is the one that their spare key makes", async () => {
    const marta = await saysYes("Marta");
    expect(marta.own).toBeInstanceOf(CryptoKey);
    await expect(crypto.subtle.exportKey("raw", marta.own)).rejects.toThrow();
    const spare = (await fromPaper(paperOf(marta))) as string;
    const { proof } = await ownAt(await ownFrom(spare, 1), hub.address, at);
    expect(hub.there.get(`maps/${at}`)!.ways.map((way) => way.proof)).toContain(sha256(proof));
  });

  test("a second invitation needs no other key, and stands beside the first", async () => {
    const marta = await saysYes("Marta");
    const other = await sends("The canteen");
    await saysYes("Marta P.", ASK, marta, other);
    expect(await mapsOf(marta)).toEqual([[other, "Marta P.", "as sent"], [at, "Marta", "as sent"]]);
  });

  test("their spare key stands there until they show with its last letters that they have it elsewhere", async () => {
    const marta = await saysYes("Marta");
    expect(marta.spare).toMatch(/^(?:[0-9A-Z]{4}-){6}[0-9A-Z]{4}$/);
    await expect(isWrittenDown(marta, "????", here())).rejects.toThrow("That isn't how it ends.");
    const { spare: _, ...rest } = marta;
    expect(await isWrittenDown(marta, ` ${paperOf(marta).slice(-4).toLowerCase()} `, here())).toEqual(rest);
    expect((await ownList(marta.own, here()).whole())!.isOnPaper).toBe(true);
    expect(await isWrittenDown(rest, "????", here())).toEqual(rest); // in another window of theirs it was done already
  });

  test("the browser has forgotten everything, or they have a second one. With the spare key they are in again, and nobody goes out by that", async () => {
    const marta = await saysYes("Marta");
    const again = await letIn(paperOf(marta).toLowerCase(), here());
    expect(again).toEqual({ own: expect.any(CryptoKey), nth: 1, signer: marta.signer }); // whoever types it has it, so it doesn't lie there
    for (const its of [again, marta]) expect(await mapsOf(its)).toEqual([[at, "Marta", "as sent"]]);
  });

  test("they have lost their phone. The spare key locks it out, together with every other browser of theirs, and all that they have said stays under their name", async () => {
    const phone = await saysYes("Marta");
    const laptop = await isWrittenDown(phone, paperOf(phone).slice(-4), here());
    hub.listsAreOlder(31);
    await newsOfAnna();
    const ready = await lockOthersOut(paperOf(phone), laptop, here());
    expect([ready.nth, ready.spare, Object.keys(ready.moving!.signs)]).toEqual([2, undefined, [at]]);
    const { its, maps } = await goOnThere(ready, here(), DAY);
    expect([its.moving, waitsIn(maps)]).toEqual([undefined, []]);
    expect(await linesOf("Marta")).toMatchObject([{ isInABrowser: true }]);
    expect(await mapsOf(its)).toEqual([[at, "Marta", "as sent"]]);
    await expect(mapsOf(phone)).rejects.toThrow("locked out");
    expect((await mineThere(phone, here(), DAY).get(at).catch((e: Error) => e.message))).toContain("locked out");
    expect(await newsOfAnna()).toEqual([{ moved: "Marta" }]);
    expect(await linesOf("Marta")).toHaveLength(1);
    expect(await mapsOf(await letIn(paperOf(phone), here()))).toEqual([[at, "Marta", "as sent"]]); // the paper stays good
    await saysYes("Marta", ASK, its, await sends("The canteen"));
    expect(await mapsOf(its)).toHaveLength(2);
  });

  test("when nobody has said that the spare key is on paper, whoever has the lost phone could know it. So there is a new one", async () => {
    const phone = await saysYes("Marta");
    const ready = await lockOthersOut(paperOf(phone), null, here()); // they sit at a browser that has nothing yet
    expect([ready.nth, ready.spare !== undefined, ready.spare !== phone.spare]).toEqual([1, true, true]);
    const { its } = await goOnThere(ready, here(), DAY);
    await expect(letIn(paperOf(phone), here())).rejects.toThrow("This spare key opens nothing any more.");
    expect(await mapsOf(await letIn(paperOf(its), here()))).toEqual([[at, "Marta", "as sent"]]);
  });

  test("it goes out also on a day on which the hub takes nothing else any more", async () => {
    const phone = await saysYes("Marta");
    hub.isFull = true;
    const { its, maps } = await goOnThere(await lockOthersOut(paperOf(phone), null, here()), here(), DAY);
    expect([its.moving, waitsIn(maps)]).toEqual([undefined, []]);
    await expect(mapsOf(phone)).rejects.toThrow("locked out");
    expect(await mapsOf(its)).toEqual([[at, "Marta", "as sent"]]);
  });

  test("locking out can break off in the middle. What lies there goes on with it, and needs the spare key no more", async () => {
    const other = await sends("The canteen");
    const phone = await saysYes("Marta");
    await saysYes("Marta", ASK, phone, other);
    const heal = hub.break("before", Infinity, (_, path) => path.startsWith(`/api/maps/${at}`));
    const { its, maps } = await goOnThere(await lockOthersOut(paperOf(phone), phone, here()), here(), DAY);
    expect([waitsIn(maps), Object.keys(its.moving!.signs)]).toEqual([["Room booking"], [at]]);
    heal();
    const then = await goOnThere(structuredClone(its), here(), DAY); // as a browser keeps it
    expect([waitsIn(then.maps), then.its.moving]).toEqual([[], undefined]);
    expect(await goOnThere(then.its, here(), DAY)).toEqual({ its: then.its, maps: [] });
    expect((await mapsOf(then.its)).map(([, , is]) => is)).toEqual(["as sent", "as sent"]);
  });

  test("whoever has the phone takes their list away, or writes another hub beside a map. The spare key locks it out all the same, and the page asks only its own hub", async () => {
    const phone = await saysYes("Marta");
    const { address, proof } = await theirs(phone.own, "lists", await listName(phone.own));
    await isWrittenDown(phone, paperOf(phone).slice(-4), here());
    await ownList(phone.own, here()).change((maps) => [...maps.map((one) => ({ ...one, hub: "https://strange.example" })), { address: "x".repeat(22), name: "Nowhere", day: DAY, hub: "https://strange.example" }]);
    await takeAway({ hub: here(), kind: "lists", address }, proof);
    await expect(letIn(paperOf(phone), here())).rejects.toThrow("The list of your maps was ended, although this spare key still gets in at them.");
    const ready = await lockOthersOut(paperOf(phone), null, here());
    expect(Object.keys(ready.moving!.signs).sort()).toEqual([at, "x".repeat(22)].sort());
    const { its, maps } = await goOnThere(ready, here(), DAY);
    expect([waitsIn(maps), its.moving, (await mapsOf(its))[0]]).toEqual([[], undefined, [at, "Marta", "as sent"]]);
    await expect(mapsOf(phone)).rejects.toThrow("locked out");
  });

  test("whoever has the phone takes away from their list what says that this key lies in a browser. For thirty days the page knows it all the same, and the spare key locks it out", async () => {
    const phone = await saysYes("Marta");
    await isWrittenDown(phone, paperOf(phone).slice(-4), here());
    await writesOnTheList(hub, phone.own, ({ key: _, ...list }) => list);
    for (const days of [0, 30]) {
      hub.listsAreOlder(days);
      expect([days, await mapsOf(await letIn(paperOf(phone), here()))]).toEqual([days, [[at, "Marta", "as sent"]]]);
    }
    const { its, maps } = await goOnThere(await lockOthersOut(paperOf(phone), null, here()), here(), DAY);
    expect([maps.map(({ is }) => is), its.moving, await mapsOf(its)]).toEqual([["moved"], undefined, [[at, "Marta", "as sent"]]]);
    await expect(mapsOf(phone)).rejects.toThrow("locked out");
  });

  test("two are lost, one after the other, and the map couldn't be reached in between. What lies in this browser leads from the first key to the last", async () => {
    const phone = await saysYes("Marta");
    await isWrittenDown(phone, paperOf(phone).slice(-4), here());
    hub.listsAreOlder(31);
    const heal = hub.break("before", Infinity, (_, path) => path.startsWith(`/api/maps/${at}`));
    const [first, second] = [await goOnThere(await lockOthersOut(paperOf(phone), null, here()), here(), DAY), paperOf(phone)];
    hub.listsAreOlder(31);
    const ready = structuredClone(await lockOthersOut(second, first.its, here())); // as a browser keeps it
    expect([ready.nth, ready.moving!.earlier!.map(({ from: { own } }) => own instanceof CryptoKey)]).toEqual([3, [true]]);
    expect(waitsIn((await goOnThere(ready, here(), DAY)).maps)).toEqual(["Room booking"]);
    heal();
    const { its, maps } = await goOnThere(ready, here(), DAY);
    expect([maps.map(({ is }) => is), its.moving, await mapsOf(its)]).toEqual([["moved"], undefined, [[at, "Marta", "as sent"]]]);
    for (const lost of [phone, first.its]) await expect(mapsOf(lost)).rejects.toThrow("locked out");
    const again = await lockOthersOut(second, its, here()); // nothing of before lies there any more, so the spare key makes the earlier keys anew
    expect(again.moving!.earlier!.map(({ from: { own } }) => own instanceof CryptoKey)).toEqual([true, true]);
  });

  test("a page on the internet is no place for the spare key of a computer, so it takes none", async () => {
    for (const does of [letIn, (typed: string) => lockOthersOut(typed, null, here())]) await expect(does(await onPaper(anna.spare), here())).rejects.toThrow("This spare key belongs to a computer with System Map Wiki.");
    expect(await stillGetsIn()).toBe("as sent");
  });
  const stillGetsIn = async () => (await anna.mine.look(await anna.mine.all())).get(at)!.is;

  test("one with which nobody has ever said yes, or that isn't one, brings nothing", async () => {
    await expect(letIn(await onPaper(newSpare()), here())).rejects.toThrow("Nobody has said yes to an invitation with this spare key.");
    await expect(letIn("5QSF-DR7K", here())).rejects.toThrow("This is no spare key.");
    const [marta, ben] = [await saysYes("Marta"), await saysYes("Ben")];
    await expect(lockOthersOut(paperOf(ben), marta, here())).rejects.toThrow("not the one that belongs here");
  });

  test("when their list can't be written, nobody says yes: nothing else would know the map", async () => {
    const [link, marta] = [await invites("Marta"), await firstKey()];
    let writes = 0; // the first one says where the key lies
    const heal = hub.break("before", Infinity, (method, path) => method === "PUT" && path.startsWith("/api/lists/") && ++writes > 1);
    await expect(saysYesAt(link, marta)).rejects.toThrow("The hub doesn't answer.");
    expect(hub.heard.some(({ path }) => path.endsWith("/yes"))).toBe(false);
    heal();
    await saysYesAt(link, marta);
    expect(await mapsOf(marta)).toEqual([[at, "Marta", "as sent"]]);
  });

  test("an invitation that opens nothing any more leaves nothing on their list", async () => {
    const link = await invites("Marta");
    await saysYesAt(link, await firstKey());
    const ben = await firstKey();
    await expect(saysYesAt(link, ben)).rejects.toThrow("Somebody has said yes to this invitation already");
    expect(await mapsOf(ben)).toEqual([]);
  });
  const saysYesAt = (link: ReturnType<typeof linkIn>, its: InABrowser) => sayYesThere(link, its, here(), DAY);
});
