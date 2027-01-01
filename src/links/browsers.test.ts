// What somebody can count on who connects their phone, or another browser: it meets their computer once, and from then on all of their maps stand there. It can
// read and ask, and nothing else, and it is out again when they say so, when they go, or when it hasn't come for a month.

import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub, nothingIsDue, sha256 } from "../../tests/a-hub.ts";
import { type Comes, type Memory, newKey, openLink, ownList, readLink, type Sent, whatIsMine } from "./index.ts";
import { keep, takeAway } from "./hub.ts";
import { changeIts, forgetIts, itsList, lookAtEach, myMaps } from "./its-list.ts";
import { hidden, itsOwn, type Key, listName, madeFrom, secretAt, theirs } from "./keys.ts";
import { byChance, OWN } from "./letters.ts";
import { hubOfPage, linkTo as linkToMap, linkToConnect, linkToSayYes, toConnect, yourMapsAt } from "./link.ts";
import { A_PIECE, lock, unlock } from "./lock.ts";
import { aMeeting, aNewBrowser, aNumber, comeTo, isStillThere, nobodyWaits, whatItIs, whoHasCome } from "./meeting.ts";
import { type Its, MAY, withAllOfIt } from "./packets.ts";
import { atTheLink } from "./said.ts";

const DAY = "2026-12-31";
const rooms: Sent = { day: DAY, map: { "map.json": `{ "name": "Room booking" }`, "parts/desk.md": "# The desk\n\nIt says yes once.\n" }, questions: {} };
const later: Sent = { ...rooms, map: { ...rooms.map, "parts/desk.md": "# The desk\n\nIt says yes twice.\n" } };
const [READ, ASK, CHANGE, MANAGES] = [MAY.read, MAY.read | MAY.ask, withAllOfIt(MAY.change), withAllOfIt(MAY.manage)];
const TODAY = Math.floor(Date.now() / 86_400_000);

let hub: Hub;
let others: Hub;
const here = () => ({ address: hub.address });

/** Somebody at a computer of theirs. With the same key it is another computer of the same person. */
function somebody(own = newKey()) {
  const files = new Map<string, string>();
  const memory: Memory = { all: async () => [...files.keys()], read: async (at) => files.get(at) ?? null, keep: async (at, text) => void (text === null ? files.delete(at) : files.set(at, text)) };
  return { own, files, mine: whatIsMine(own, here(), { memory, day: () => DAY }) };
}
type Somebody = ReturnType<typeof somebody>;
let [anna, maria]: Somebody[] = [];
beforeEach(async () => {
  [hub, others] = [await aHub(), await aHub()];
  [anna, maria] = [somebody(), somebody()];
});
afterEach(async () => {
  await hub.close();
  await others.close();
});

const aMap = async ({ mine }: Somebody, name = "Room booking") => {
  const at = await mine.newAddress();
  await mine.send(at, name, rooms, { instead: null });
  return at;
};
const linkIn = (text: string | null) => {
  const link = readLink(text ?? "");
  if ("cannot" in link) throw new Error(link.cannot);
  return link;
};
const letsIn = async (by: Somebody, who: Somebody, at: string, name: string, may: number) => who.mine.sayYes(linkIn(await by.mine.invite(at, { name, may, from: "Anna", called: "Room booking", place: null })));
/** They connect a browser. What comes back is its key, as the browser keeps it. */
async function connects({ mine }: Somebody, name = "Safari on an iPhone"): Promise<{ key: Key; letters: string }> {
  const letters = byChance(OWN);
  await mine.browsers.connect({ key: letters, name, day: DAY });
  return { key: await hidden(letters), letters };
}
const looks = async ({ mine }: Somebody) => mine.look(await mine.all());
const shown = async ({ key }: { key: Key }) => (await itsList(key, here()))?.maps ?? null;
const names = async (its: { key: Key }) => (await shown(its))?.map(({ name }) => name) ?? null;
const linkTo = async (its: { key: Key }, at: string) => (await shown(its))?.find(({ address }) => address === at)?.link ?? null;
const opens = async (its: { key: Key }, at: string) => openLink(linkIn(await linkTo(its, at)));
const linesAt = (at: string, of = hub) => (of.there.get(`maps/${at}`)?.ways ?? []).filter(({ kind }) => kind === "browser");
/** What the page of this browser finds when it looks at all of its maps. */
async function visits({ key }: { key: Key }): Promise<Record<string, string>> {
  const its = await myMaps(key, here());
  const found: Record<string, string> = {};
  if (its) await lookAtEach(key, here(), its, (address, there) => void (found[address] = there ? `version ${there.number}, ${there.asked?.questions ?? 0} questions` : "out"));
  return found;
}
/** As if this browser had been there last so many days ago. */
const cameDaysAgo = ({ key }: { key: Key }, days: number) => changeIts(key, here(), (its) => its && { ...its, came: TODAY - days });

describe("the place where a browser and a computer meet [system-map: parts/links, arrows/keep-this-locked-map]", () => {
  test("the computer gets the key, the number and the name, and then nothing stands there any more", async () => {
    const meeting = await aMeeting();
    expect(await whoHasCome(here(), meeting)).toBeNull();
    const its = { key: byChance(OWN), number: aNumber(), name: "Safari on an iPhone" };
    expect(await comeTo(here(), meeting.open, its)).toBe(true);
    expect([await isStillThere(here(), meeting.open), await whoHasCome(here(), meeting)]).toEqual([true, its]);
    await nobodyWaits(here(), meeting.open);
    expect([await isStillThere(here(), meeting.open), await whoHasCome(here(), meeting)]).toEqual([false, null]);
    expect(hub.there.size).toBe(0);
  });

  test("only the first one gets in there, and whoever has seen the code can't read what it has left", async () => {
    const meeting = await aMeeting();
    const mine = { key: byChance(OWN), number: "123456", name: "Safari on an iPhone" };
    await comeTo(here(), meeting.open, mine);
    expect(await comeTo(here(), meeting.open, { key: byChance(OWN), number: "654321", name: "Somebody else" })).toBe(false);
    expect(await whoHasCome(here(), meeting)).toEqual(mine);
    const { address } = await theirs(meeting.open, "lists", await listName(meeting.open));
    const locked = new Uint8Array(hub.there.get(`lists/${address}`)!.locked);
    const knows = await madeFrom(meeting.open, "connects a browser", OWN);
    for (const closed of [meeting.open, byChance(OWN)]) expect(await unlock(locked, { closed, knows }, address, A_PIECE)).toEqual({ cannot: expect.any(String) });
    expect(await unlock(locked, { closed: meeting.closed, knows }, address, A_PIECE)).toEqual({ text: expect.stringContaining(mine.key) });
  });

  test("whatever else somebody puts there is no browser", async () => {
    const meeting = await aMeeting();
    const { address, proof } = await theirs(meeting.open, "lists", await listName(meeting.open));
    const place = { hub: here(), kind: "lists", address } as const;
    const knows = await madeFrom(meeting.open, "connects a browser", OWN);
    for (const its of [{ key: "short", number: "123456", name: "x" }, { key: byChance(OWN), number: "12345", name: "x" }, { key: byChance(OWN), number: "123456" }, "no object"]) {
      await keep(place, proof, await lock(JSON.stringify(its), { open: meeting.open, knows }, address, A_PIECE), null);
      expect(await whoHasCome(here(), meeting)).toBe("no browser");
      await takeAway(place, proof);
    }
    await comeTo(here(), meeting.open, { key: byChance(OWN), number: "123456", name: `  A phone\n\u0007 ${"x".repeat(200)}` });
    expect(await whoHasCome(here(), meeting)).toMatchObject({ name: expect.stringMatching(/^A phone x{52}$/) });
  });

  test("a new browser makes its key itself, shows a number, and nothing goes before it says so", async () => {
    const meeting = await aMeeting();
    const { key, number, comes } = await aNewBrowser(here(), meeting.open, "Safari on an iPhone");
    expect([number, hub.heard.length]).toEqual([expect.stringMatching(/^\d{6}$/), 0]);
    expect(await comes()).toBe(true);
    const came = await whoHasCome(here(), meeting);
    expect(came).toMatchObject({ number, name: "Safari on an iPhone" });
    expect(await listName((came as { key: string }).key)).toBe(await listName(key));
    expect(await (await aNewBrowser(here(), meeting.open, "Somebody else")).comes()).toBe(false);
  });

  test.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1", true, "Safari on an iPhone"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/137.0.7151.79 Mobile/15E148 Safari/604.1", true, "Chrome on an iPhone"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/139.0 Mobile/15E148 Safari/605.1.15", true, "Firefox on an iPhone"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15", true, "Safari on an iPad"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15", false, "Safari on a Mac"],
    ["Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36", true, "Chrome on an Android phone"],
    ["Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36", true, "Samsung Internet on an Android phone"],
    ["Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36", true, "Chrome on an Android tablet"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36 Edg/137.0.0.0", false, "Edge on Windows"],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:139.0) Gecko/20100101 Firefox/139.0", false, "Firefox on Linux"],
    ["something else", false, "A browser on some computer"],
  ])("somebody reads what has come: %s", (says, canBeTouched, name) => expect(whatItIs(says, canBeTouched)).toBe(name));

  test("a number has six digits, also when it is small", () => {
    const all = Array.from({ length: 400 }, aNumber);
    expect(all.every((one) => /^\d{6}$/.test(one))).toBe(true);
    expect(new Set(all).size).toBeGreaterThan(390);
  });

  test("the link for it is no link to a map, and says what it is", () => {
    const open = byChance(OWN);
    expect(yourMapsAt("https://systemmapwiki.me")).toBe("https://my.systemmapwiki.me/");
    expect(yourMapsAt("https://maps.example.org")).toBe("https://maps.example.org/my");
    const link = linkToConnect("https://systemmapwiki.me", open);
    expect(link).toBe(`https://my.systemmapwiki.me/#${open}`);
    for (const pasted of [link, ` ${link}\n`, link.replace("#", "%23"), `#${open}`, open, linkToConnect("http://127.0.0.1:8787", open)]) expect(toConnect(pasted)).toBe(open);
    const invitation = `https://systemmapwiki.me/${open.slice(0, 22)}#${open}`;
    for (const pasted of [invitation, open.slice(1), `${open}1`, "https://my.systemmapwiki.me/", ""]) expect(toConnect(pasted)).toBeNull();
    expect(readLink(link)).toEqual({ cannot: expect.stringContaining("This link opens no map. It connects a browser") });
    expect(readLink(invitation)).toMatchObject({ address: open.slice(0, 22), secret: open });
  });

  test("an invitation opens on the same page, with all of it behind the #. So whoever copies that address has the invitation, too", () => {
    for (const hub of ["https://systemmapwiki.me", "http://127.0.0.1:8787"]) {
      const link = { hub, address: byChance(OWN).slice(0, 22), secret: byChance(OWN) };
      const page = linkToSayYes(link);
      expect(page).toBe(`${yourMapsAt(hub)}#${linkToMap(link)}`);
      for (const pasted of [page, page.replace(/#(?=[^#]*$)/, "%23"), new URL(page).hash.slice(1)]) expect([pasted, readLink(pasted), toConnect(pasted)]).toEqual([pasted, link, null]);
    }
  });

  test("the page knows from its own address which hub it belongs to, and asks only there", () => {
    expect(hubOfPage("https://my.systemmapwiki.me")).toEqual({ address: "https://systemmapwiki.me", door: "https://my.systemmapwiki.me" });
    for (const other of ["https://maps.example.org", "http://127.0.0.1:8787"]) expect(hubOfPage(other)).toEqual({ address: other });
  });
});

describe("the key of a browser [system-map: parts/links]", () => {
  test("is as good when nobody can take it out", async () => {
    const letters = byChance(OWN);
    const key = await hidden(letters);
    expect(key.extractable).toBe(false);
    await expect(crypto.subtle.exportKey("raw", key)).rejects.toThrow();
    expect(await listName(key)).toBe(await listName(letters));
    expect(await theirs(key, "lists", "x")).toEqual(await theirs(letters, "lists", "x"));
    expect(await secretAt(key, "https://systemmapwiki.me/", "a".repeat(22))).toBe(await secretAt(letters, "https://systemmapwiki.me", "a".repeat(22)));
    const secrets = await Promise.all([secretAt(key, "https://systemmapwiki.me", "a".repeat(22)), secretAt(key, "https://systemmapwiki.me", "b".repeat(22)), secretAt(key, "https://maps.example.org", "a".repeat(22))]);
    expect(new Set(secrets).size).toBe(3);
    await expect(hidden("short")).rejects.toThrow("This is no key of System Map Wiki.");
  });
});

describe("a connected browser [system-map: parts/links, events/somebody-is-let-in]", () => {
  test("shows all of their maps, the last one that was sent first, and opens each of them", async () => {
    const [first, second] = [await aMap(anna!), await aMap(anna!, "The newspaper")];
    await letsIn(anna!, maria!, first, "Maria", CHANGE);
    const own = await aMap(maria!, "Maria's own");
    const phone = await connects(maria!);
    expect(await itsList(phone.key, here())).toMatchObject({ name: "Safari on an iPhone", day: DAY, came: TODAY });
    expect(await shown(phone)).toEqual([{ address: own, name: "Maria's own", may: ASK, link: expect.any(String) }, { address: first, name: "Room booking", may: ASK, link: expect.any(String) }]);
    expect(await opens(phone, first)).toMatchObject({ sent: { map: rooms.map }, canAsk: true, canDelete: false, name: "Maria" });
    expect(await opens(phone, own)).toMatchObject({ sent: { map: rooms.map }, canAsk: true, canDelete: false });
    expect(await linkTo(phone, second)).toBeNull();
    expect(await linkTo(phone, first)).toBe(`${hub.address}/${first}#~${await secretAt(phone.key, hub.address, first)}`);
  });

  test("asks under the name of its person, and can change and take away nothing", async () => {
    const at = await aMap(anna!);
    await letsIn(anna!, maria!, at, "Maria", MANAGES);
    const phone = await connects(maria!);
    const link = linkIn(await linkTo(phone, at));
    await atTheLink(link).do([{ question: "Who says yes?" }], []);
    expect((await (await anna!.mine.questionsAt(at)).read())!.pieces).toMatchObject([{ text: "Who says yes?", by: { name: "Maria" } }]);
    const { proof } = await itsOwn(link.window!);
    const does = async (method: string, more = "", kind = "maps", body?: string) => (await fetch(`${hub.address}/api/${kind}/${at}${more}`, { method, headers: { Authorization: `Bearer ${proof}`, "If-Match": '"1"', "Hub-Number": "9" }, ...(body && { body }) })).status;
    const [question] = hub.there.get(`maps/${at}`)!.said;
    const line = JSON.stringify({ ...linesAt(at)[0], way: byChance(16), lock: 2 });
    expect([await does("PUT", "", "maps", "x"), await does("DELETE"), await does("GET", "/ways"), await does("PUT", `/ways/${(JSON.parse(line) as { way: string }).way}`, "maps", line), await does("DELETE", `/ways/${linesAt(at)[0]!.way}`), await does("DELETE", `/${question!.at}`, "questions")]).toEqual(Array(6).fill(403));
  });

  test("the hub never gets its key, and hears neither what it is called nor what the maps are", async () => {
    const meeting = await aMeeting();
    const at = await aMap(anna!, "Quite Secret Rooms");
    const letters = byChance(OWN);
    await comeTo(here(), meeting.open, { key: letters, number: "123456", name: "Safari on a Secret Phone" });
    const { key, name } = (await whoHasCome(here(), meeting)) as Comes;
    await anna!.mine.browsers.connect({ key, name, day: DAY });
    await visits({ key: await hidden(letters) });
    const secret = await secretAt(letters, hub.address, at);
    const said = hub.heard.map(({ url, headers, body }) => `${url} ${JSON.stringify(headers)} ${body.toString("latin1")}`).join("\n");
    for (const never of [letters, secret, meeting.open, meeting.closed, "123456", "Secret", (await theirs(letters, "lists", await listName(letters))).key]) expect(said).not.toContain(never);
    expect(linesAt(at)).toHaveLength(1);
    expect(linesAt(at)[0]!.proof).toBe(sha256((await itsOwn(secret)).proof));
  });

  test("follows whatever they do on a computer: send, call it differently, take back, say yes and leave", async () => {
    const rooms1 = await aMap(anna!);
    const phone = await connects(maria!);
    expect(await names(phone)).toEqual([]);
    const own = await aMap(maria!, "Mine");
    expect([await names(phone), "sent" in (await opens(phone, own))]).toEqual([["Mine"], true]);
    await letsIn(anna!, maria!, rooms1, "Maria", ASK);
    expect([await names(phone), "sent" in (await opens(phone, rooms1))]).toEqual([["Room booking", "Mine"], true]);
    await maria!.mine.send(own, "Still mine", later, { instead: 1 });
    expect([await names(phone), await opens(phone, own)]).toMatchObject([["Still mine", "Room booking"], { sent: { map: later.map, number: 2 } }]);
    await maria!.mine.leave(rooms1);
    expect([await names(phone), linesAt(rooms1)]).toEqual([["Still mine"], []]);
    await maria!.mine.takeBack([own]);
    expect(await names(phone)).toEqual([]);
  });

  test("costs whoever has none a single question more, and with one there is nothing to write when nothing is new", async () => {
    const at = await aMap(anna!);
    await looks(anna!);
    const asked = async () => {
      hub.heard.length = 0;
      await looks(anna!);
      return hub.heard.map(({ method, path }) => `${method} ${path.split("/")[2]}`);
    };
    const without = await asked();
    await connects(anna!);
    await looks(anna!);
    expect(await asked()).toEqual([...without, "GET lists"]);
    expect(linesAt(at)).toHaveLength(1);
  });

  test("does as much as its person, and never more than ask", async () => {
    const at = await aMap(anna!);
    await letsIn(anna!, maria!, at, "Maria", READ);
    const phone = await connects(maria!);
    const [link, may] = [await linkTo(phone, at), async () => [(await shown(phone))![0]!.may, linesAt(at)[0]!.may]];
    expect([await may(), await opens(phone, at)]).toMatchObject([[READ, READ], { canAsk: false }]);
    const way = (await anna!.mine.people(at))!.all.find(({ name }) => name === "Maria")!.way;
    await anna!.mine.change(at, way, CHANGE);
    await looks(maria!);
    expect([await may(), await opens(phone, at), await linkTo(phone, at)]).toMatchObject([[ASK, ASK], { canAsk: true }, link]);
    await anna!.mine.change(at, way, READ);
    expect(await opens(phone, at)).toMatchObject({ canAsk: false }); // at once, and without any computer of hers
    await looks(maria!);
    expect(await may()).toEqual([READ, READ]);
  });

  test("gets in nowhere any more when its person has gone, and gets in again when they come back", async () => {
    const at = await aMap(anna!);
    await letsIn(anna!, maria!, at, "Maria", ASK);
    const phone = await connects(maria!);
    const its = linkIn(await linkTo(phone, at));
    await anna!.mine.takeOff(at, (await anna!.mine.people(at))!.all.find(({ name }) => name === "Maria")!.way, { withQuestions: false });
    expect([await openLink(its), linesAt(at)]).toEqual([{ cannot: expect.stringContaining("This window has ended.") }, []]);
    await letsIn(anna!, maria!, at, "Maria", ASK); // no computer of hers has looked in the meantime, and its list still says that it gets in
    expect(await openLink(its)).toMatchObject({ canAsk: true, name: "Maria" });
    await anna!.mine.takeOff(at, (await anna!.mine.people(at))!.all.find(({ name }) => name === "Maria")!.way, { withQuestions: false });
    expect(await visits(phone)).toEqual({ [at]: "out" });
    expect(await linkTo(phone, at)).toBeNull();
    await looks(maria!);
    expect(await names(phone)).toEqual([]);
  });

  test("says so on its list when it has lost its line somewhere, and the next look lets it in again", async () => {
    const [at, other] = [await aMap(anna!), await aMap(anna!, "The newspaper")];
    const phone = await connects(anna!);
    const map = hub.there.get(`maps/${at}`)!;
    map.ways = map.ways.filter(({ kind }) => kind !== "browser");
    expect(await visits(phone)).toEqual({ [at]: "out", [other]: "version 1, 0 questions" });
    expect([await linkTo(phone, at), await names(phone)]).toEqual([null, ["The newspaper", "Room booking"]]);
    await looks(anna!);
    expect(await visits(phone)).toEqual({ [at]: "version 1, 0 questions", [other]: "version 1, 0 questions" });
    expect(await opens(phone, at)).toMatchObject({ canAsk: true });
  });

  test("hears what is new at each map, and doesn't take a silent hub for a no", async () => {
    const at = await aMap(anna!);
    const phone = await connects(anna!);
    await atTheLink(linkIn(await anna!.mine.usualLink(at, true))).do([{ question: "Who says yes?" }, { answer: "The desk." }], []);
    expect(await visits(phone)).toEqual({ [at]: "version 1, 1 questions" });
    const before = await shown(phone);
    hub.answers = { status: 500, body: "", type: "text/plain", to: (method) => method === "HEAD" };
    expect(await visits(phone)).toEqual({});
    hub.answers = null;
    expect(await shown(phone)).toEqual(before);
  });

  test("writes down once in a week that it is still used, and the hub moves its last day at every map", async () => {
    const at = await aMap(anna!);
    const phone = await connects(anna!);
    const came = async () => (await itsList(phone.key, here()))!.came;
    for (const [days, then] of [[3, TODAY - 3], [7, TODAY - 7], [8, TODAY]] as const) {
      await cameDaysAgo(phone, days);
      await visits(phone);
      expect(await came()).toBe(then);
    }
    expect(linesAt(at)[0]!.until).toBe(TODAY + 30);
    linesAt(at)[0]!.until = TODAY + 5;
    await visits(phone);
    expect(linesAt(at)[0]!.until).toBe(TODAY + 30);
  });
});

describe("a browser goes [system-map: parts/links]", () => {
  test("when they end it at a computer: at every map, with a new key there, and nothing stands on its page", async () => {
    const [at, own] = [await aMap(anna!), await aMap(maria!, "Mine")];
    await letsIn(anna!, maria!, at, "Maria", ASK);
    const [phone, tablet] = [await connects(maria!), await connects(maria!, "Chrome on a tablet")];
    const all = await maria!.mine.browsers.all();
    expect(all).toEqual([{ id: await listName(phone.letters), name: "Safari on an iPhone", day: DAY, came: TODAY }, { id: await listName(tablet.letters), name: "Chrome on a tablet", day: DAY, came: TODAY }]);
    expect(JSON.stringify(all)).not.toContain(phone.letters);
    const [links, nth] = [[linkIn(await linkTo(phone, at)), linkIn(await linkTo(phone, own))], hub.there.get(`maps/${own}`)!.lock];
    expect(await maria!.mine.browsers.disconnect(all[0]!.id)).toEqual({ but: null });
    for (const link of links) expect(await openLink(link)).toEqual({ cannot: expect.stringContaining("This window has ended.") });
    expect([await itsList(phone.key, here()), await visits(phone)]).toEqual([null, {}]);
    expect(hub.there.get(`maps/${own}`)!.lock).toBeGreaterThan(nth);
    expect(hub.there.get(`maps/${at}`)!.isDue).toBe(true); // she doesn't look after that list, so the next one who does gives it a new key
    expect((await maria!.mine.browsers.all()).map(({ name }) => name)).toEqual(["Chrome on a tablet"]);
    for (const address of [at, own]) expect(await opens(tablet, address)).toMatchObject({ canAsk: true });
    expect(await maria!.mine.browsers.disconnect("nobody")).toEqual({ but: null });
  });

  test("the map gets a new key with that, also when the hub says that it needs none, or that this browser was never there", async () => {
    const at = await aMap(anna!);
    const { lock } = hub.there.get(`maps/${at}`)!;
    const [first, second] = [await connects(anna!), await connects(anna!, "Chrome on a tablet")];
    for (const [nth, its] of [first, second].entries()) {
      const { proof } = linesAt(at)[0]!;
      hub.lies = (method, path, says) => {
        const [status, what, headers = {}] = nothingIsDue(method, path, says);
        return [status, nth === 1 && "ways" in what ? { ...what, ways: (what.ways as { proof: string }[]).filter((line) => line.proof !== proof) } : what, headers];
      };
      expect(await anna!.mine.browsers.disconnect(await listName(its.letters))).toEqual({ but: null });
      expect(hub.there.get(`maps/${at}`)!.lock).toBe(lock + 1 + nth);
      expect(linesAt(at).map((line) => line.proof)).not.toContain(proof);
    }
  });

  test("when somebody disconnects it there, or it hasn't come for a month: the next look at their maps ends it everywhere", async () => {
    const at = await aMap(anna!);
    const [phone, tablet] = [await connects(anna!), await connects(anna!, "Chrome on a tablet")];
    await forgetIts(phone.key, here());
    await cameDaysAgo(tablet, 30);
    await looks(anna!);
    expect([(await anna!.mine.browsers.all()).map(({ name }) => name), linesAt(at)]).toMatchObject([["Chrome on a tablet"], [{}]]);
    await cameDaysAgo(tablet, 31);
    await looks(anna!);
    expect([await anna!.mine.browsers.all(), linesAt(at), await itsList(tablet.key, here())]).toEqual([[], [], null]);
  });

  test("also when the line breaks in the middle: it stays on their list until it is out everywhere", async () => {
    const [first, second] = [await aMap(anna!), await aMap(anna!, "The newspaper")];
    const phone = await connects(anna!);
    const { id } = (await anna!.mine.browsers.all())[0]!;
    const mend = hub.break("before", Infinity, (method, path) => method === "DELETE" && path.startsWith(`/api/maps/${first}/`));
    expect(await anna!.mine.browsers.disconnect(id)).toEqual({ but: expect.stringMatching(/^It still gets in at "Room booking"\. The hub doesn't answer\./) });
    expect([linesAt(first).length, linesAt(second).length, await itsList(phone.key, here()), await anna!.mine.browsers.all()]).toEqual([1, 0, null, [{ id, name: "Safari on an iPhone", day: DAY, came: null }]]);
    mend();
    await looks(anna!);
    expect([linesAt(first), await anna!.mine.browsers.all()]).toEqual([[], []]);
  });

  /** All lists as they stand in the hub now. What comes back puts them there again, as a hub could do that is on the side of whoever has the browser. */
  const listsOfNow = () => {
    const now = [...hub.there].filter(([name]) => name.startsWith("lists/")).map(([name, its]) => [name, { ...its }] as const);
    return () => now.forEach(([name, its]) => hub.there.set(name, { ...its }));
  };

  test("and it doesn't come in again when the hub shows their list from before. This computer remembers the newest one that it has seen, and puts it there", async () => {
    const at = await aMap(anna!);
    const phone = await connects(anna!);
    const before = listsOfNow();
    expect(await anna!.mine.browsers.disconnect(await listName(phone.letters))).toEqual({ but: null });
    before();
    await looks(anna!);
    expect([linesAt(at), await anna!.mine.browsers.all()]).toEqual([[], []]);
    before();
    expect([await anna!.mine.browsers.all(), (await somebody(anna!.own).mine.all()).length]).toEqual([[], 1]); // so another computer of theirs reads the newer one, too
  });

  test("when it broke off in the middle, the next look goes on with it, also when the hub says that the browser was never ended", async () => {
    const at = await aMap(anna!);
    const phone = await connects(anna!);
    const before = listsOfNow();
    const mend = hub.break("before", Infinity, (method, path) => method === "DELETE" && path.startsWith(`/api/maps/${at}/`));
    expect((await anna!.mine.browsers.disconnect(await listName(phone.letters))).but).toContain("It still gets in");
    mend();
    before();
    expect(linesAt(at)).toHaveLength(1);
    await looks(anna!);
    expect([linesAt(at), await anna!.mine.browsers.all()]).toEqual([[], []]);
  });

  test("when only the page of that browser is there again, it stays on its way out", async () => {
    const at = await aMap(anna!);
    const phone = await connects(anna!);
    const [page, before] = [`lists/${(await theirs(phone.letters, "lists", await listName(phone.letters))).address}`, listsOfNow()];
    const mend = hub.break("before", Infinity, (method, path) => method === "DELETE" && path.startsWith(`/api/maps/${at}/`));
    await anna!.mine.browsers.disconnect(await listName(phone.letters));
    const theList = new Map([...hub.there].filter(([name]) => name.startsWith("lists/") && name !== page));
    before();
    const itsPage = hub.there.get(page)!;
    for (const [name, its] of theList) hub.there.set(name, its);
    hub.before = (method, path) => void (method === "GET" && path === `/api/${page}` && hub.there.set(page, { ...itsPage })); // whoever asks for it gets it, however often it was taken away
    expect([(await anna!.mine.browsers.all())[0], hub.there.has(page)]).toEqual([expect.objectContaining({ came: null }), false]);
    expect(await itsList(phone.key, here())).not.toBeNull();
    hub.before = null;
    mend();
    await looks(somebody(anna!.own)); // another computer of theirs
    expect([linesAt(at), await anna!.mine.browsers.all()]).toEqual([[], []]);
  });
});

describe("when something goes wrong on the way", () => {
  test("a map that can't be reached stands there without a link, and the next look mends it", async () => {
    const at = await aMap(anna!);
    const [far, own] = [whatIsMine(newKey(), { address: others.address }, { day: () => DAY }), await aMap(maria!, "Mine")];
    const theirs = await far.newAddress();
    await far.send(theirs, "Far away", rooms, { instead: null });
    await letsIn(anna!, maria!, at, "Maria", ASK);
    await maria!.mine.sayYes(linkIn(await far.invite(theirs, { name: "Maria", may: ASK, from: "Ben", called: "Far away", place: null })));
    const mend = others.break("before", Infinity);
    const phone = await connects(maria!);
    expect((await shown(phone))!.map(({ name, link }) => [name, link !== null])).toEqual([["Far away", false], ["Room booking", true], ["Mine", true]]);
    mend();
    await looks(maria!);
    expect([await opens(phone, theirs), await opens(phone, own)]).toMatchObject([{ canAsk: true, name: "Maria" }, { canAsk: true }]);
    expect(await linkTo(phone, theirs)).toMatch(new RegExp(`^${others.address}/`));
    linesAt(theirs, others)[0]!.until = TODAY - 1; // its page can't ask another hub, so nothing there moves its last day
    expect(Object.keys(await visits(phone)).sort()).toEqual([own, at].sort());
    await looks(maria!);
    expect(await opens(phone, theirs)).toMatchObject({ canAsk: true });
    const again = others.break("before", Infinity);
    expect([(await looks(maria!)).get(theirs)!.is, await linkTo(phone, theirs)]).toEqual(["silent", expect.stringContaining(theirs)]); // nobody has taken them off, so it stays there
    again();
  });

  test("two computers of theirs do the same at once, and each lets in what the other has connected", async () => {
    const at = await aMap(anna!);
    const other = somebody(anna!.own);
    await looks(other);
    const [phone, tablet] = await Promise.all([connects(anna!), connects(other, "Chrome on a tablet")]);
    await Promise.all([looks(anna!), looks(other), looks(anna!), looks(other)]);
    expect((await anna!.mine.browsers.all()).map(({ name }) => name).sort()).toEqual(["Chrome on a tablet", "Safari on an iPhone"]);
    expect(linesAt(at)).toHaveLength(2);
    for (const its of [phone!, tablet!]) expect(await opens(its, at)).toMatchObject({ canAsk: true });
  });

  test("at whatever moment another computer of theirs disconnects it, while this one lets it in at a new map, it gets in nowhere afterwards", async () => {
    for (let [nth, isThere] = [0, true]; isThere; nth++) {
      const home = somebody();
      const [phone, office] = [await connects(home), somebody(home.own)];
      let heard = 0;
      hub.before = async () => void (heard++ === nth && (await office.mine.browsers.disconnect((await office.mine.browsers.all())[0]!.id)));
      const at = await aMap(home);
      hub.before = null;
      isThere = heard > nth; // after the last request there is nothing left in which it can come
      if (isThere) expect([nth, linesAt(at), await shown(phone), await home.mine.browsers.all()]).toEqual([nth, [], null, []]);
      else expect(nth).toBeGreaterThan(5);
    }
  });

  test("when it breaks off right after it is connected, the next look brings its maps", async () => {
    const at = await aMap(anna!);
    const letters = byChance(OWN);
    const mend = hub.break("before", Infinity, (_, path) => path.startsWith("/api/maps/"));
    await anna!.mine.browsers.connect({ key: letters, name: "Safari on an iPhone", day: DAY }).catch(() => {});
    mend();
    await looks(anna!);
    expect(await opens({ key: letters }, at)).toMatchObject({ canAsk: true });
  });

  test("there are never more than five", async () => {
    await aMap(anna!);
    for (const nth of [1, 2, 3, 4, 5]) await connects(anna!, `Browser ${nth}`);
    await expect(connects(anna!, "One more")).rejects.toThrow("Five browsers are connected already.");
    expect(await anna!.mine.browsers.all()).toHaveLength(5);
  });

  test("when it breaks off in the middle, the same number connects it with a second try, also the fifth one", async () => {
    const at = await aMap(anna!);
    for (const nth of [1, 2, 3, 4]) await connects(anna!, `Browser ${nth}`);
    const fifth = { key: byChance(OWN), name: "Browser 5", day: DAY };
    let lists = 0;
    const mend = hub.break("before", Infinity, (method, path) => method === "PUT" && path.startsWith("/api/lists/") && ++lists > 1); // it stands on their own list, and has none itself
    await expect(anna!.mine.browsers.connect(fifth)).rejects.toThrow("The hub doesn't answer.");
    mend();
    await anna!.mine.browsers.connect(fifth);
    expect(await opens(fifth, at)).toMatchObject({ canAsk: true });
    expect(await anna!.mine.browsers.all()).toHaveLength(5);
  });

  test("a newer version has written on its list, and that stays", async () => {
    await aMap(anna!);
    const phone = await connects(anna!);
    await changeIts(phone.key, here(), (its): Its => ({ ...its!, more: { colour: "blue" } }));
    await aMap(anna!, "The newspaper");
    expect(await itsList(phone.key, here())).toMatchObject({ more: { colour: "blue" }, maps: [{ name: "The newspaper" }, { name: "Room booking" }] });
    const list = ownList(anna!.own, here());
    expect((await list.whole())!.browsers).toEqual([{ key: phone.letters, name: "Safari on an iPhone", day: DAY }]);
  });
});
