// What somebody can count on who asks at a link, and who has sent the map: tried with a hub that breaks off, is older, or belongs to a stranger.

import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { atTheLink, type Link, type Mine, newKey, openLink, readLink, type Sent, whatIsMine } from "./index.ts";
import { asksAt, listName, madeOf, theirs, ticketFor } from "./keys.ts";
import { byChance, inBytes, KEY, OWN } from "./letters.ts";
import { linkTo } from "./link.ts";
import { lock, unlock } from "./lock.ts";

const payments: Sent = { day: "2026-12-30", map: { "map.json": `{ "name": "Payments" }` }, questions: {} };
const [QUESTION, ANSWER, ANOTHER] = [`{"words":"Who has the last word?"}`, `{"words":"Marta has."}`, `{"words":"And at night?"}`];

let hub: Hub;
let own: string;
let mine: Mine;
beforeEach(async () => {
  hub = await aHub();
  own = newKey();
  mine = whatIsMine(own, { address: hub.address });
});
afterEach(() => hub.close());

const linkIn = (text: string): Link => {
  const link = readLink(text);
  if ("cannot" in link) throw new Error(link.cannot);
  return link;
};
/** Somebody sends a map, and lets people ask at it. */
async function sends(whose = mine) {
  const at = await whose.newAddress();
  const { link } = await whose.send(at, "Payments", payments, { isNew: true });
  const toAsk = (await whose.linkToAsk(at))!;
  return { at, link, toAsk, asks: atTheLink(linkIn(toAsk)), sender: atTheLink(linkIn((await whose.linkToOpen(at)).link)) };
}
/** Says one thing there, and gives the name at which it stands. */
const says = async (whoever: ReturnType<typeof atTheLink>, text: string, to?: string) => (await whoever.do([to ? { answer: text, to } : { question: text }], []))!.at(-1)!.at;
/** Deletes a question that has so many answers, and says whether it is gone. */
const deletes = async (whoever: ReturnType<typeof atTheLink>, question: string, answers: number) => (await whoever.do([{ remove: question, answers }], [])) !== null;
const textsOf = async (asks: ReturnType<typeof atTheLink>) => (await asks.read())?.pieces.map((p) => p.text);
const counts = async (at: string) => (await mine.look(await mine.all())).get(at)!.asked;
const isAbout = (_: string, path: string) => path.startsWith("/api/questions/");

describe("a link to read and ask [system-map: arrows/give-me-a-link, arrows/open-this-link, events/somebody-asks-at-a-link]", () => {
  test("opens the map, and whoever has it sees what all others have said with it, in the order in which it came", async () => {
    const { link, toAsk, asks } = await sends();
    expect(toAsk).toMatch(new RegExp(`^${link}-[1-9A-HJ-NP-Za-km-z]{22}$`));
    expect(await openLink(linkIn(toAsk))).toEqual(payments);
    expect(await asks.read()).toEqual({ pieces: [] });
    const question = await says(asks, QUESTION);
    const others = atTheLink(linkIn(toAsk));
    await says(others, ANOTHER);
    const answer = await says(others, ANSWER, question);
    expect(answer.startsWith(`${question}/`)).toBe(true);
    const { pieces } = (await asks.read())!;
    expect(pieces.map((p) => [p.nth, p.text])).toEqual([[1, QUESTION], [2, ANOTHER], [3, ANSWER]]);
    expect([pieces[0]!.at, pieces[2]!.at]).toEqual([question, answer]);
  });

  test("is always the same one, until it is thrown away. The next one is another, and the link to read stays", async () => {
    const { at, link, toAsk, asks } = await sends();
    await says(asks, QUESTION);
    await mine.send(at, "Payments, new", { ...payments, day: "2027-01-04" }, { isNew: false });
    expect([await mine.linkToAsk(at), await textsOf(asks)]).toEqual([toAsk, [QUESTION]]);
    await mine.throwAway(at);
    expect([await asks.read(), await counts(at)]).toEqual([null, null]);
    await expect(says(asks, QUESTION)).rejects.toThrow("Nobody can ask at this map with this link.");
    expect(await openLink(linkIn(toAsk))).toMatchObject({ day: "2027-01-04" }); // they can still read the map
    const next = (await mine.linkToAsk(at))!;
    expect([next === toAsk, next.startsWith(`${link}-`), await mine.linkTo(at)]).toEqual([false, true, link]);
    expect([await textsOf(atTheLink(linkIn(next))), await asks.read()]).toEqual([[], null]);
    await mine.throwAway(at);
    await mine.send(at, "Payments", payments, { isNew: false });
    expect([toAsk, next]).not.toContain(await mine.linkToAsk(at));
  });

  test("when throwing it away breaks off, nobody can ask with it as soon as there is a next one", async () => {
    const { at, asks } = await sends();
    hub.break("before", 3, (method, path) => method === "DELETE" && isAbout(method, path));
    await expect(mine.throwAway(at)).rejects.toThrow("The hub doesn't answer.");
    await mine.linkToAsk(at);
    expect(await asks.read()).toBeNull();
  });

  test("on another computer with the same key it is the same one", async () => {
    const { at, toAsk } = await sends();
    await mine.throwAway(at);
    const next = await mine.linkToAsk(at);
    expect(next).not.toBe(toAsk);
    expect(await whatIsMine(own, { address: hub.address }).linkToAsk(at)).toBe(next);
  });

  test("goes when the map is taken back", async () => {
    const { at, asks } = await sends();
    await says(asks, QUESTION);
    await mine.takeBack([at]);
    expect([await asks.read(), hub.asking.size]).toEqual([null, 0]);
    expect(await mine.linkToAsk(at)).toBeNull();
  });

  test("a hub that can't keep questions has none, and whoever opens their own map gets the one to read", async () => {
    const older = await aHub({ older: true });
    const whose = whatIsMine(own, { address: older.address });
    const at = await whose.newAddress();
    const { link } = await whose.send(at, "Payments", payments, { isNew: true });
    expect([await whose.linkToAsk(at), await whose.linkToOpen(at)]).toEqual([null, { link, canAsk: false }]);
    expect((await whose.look(await whose.all())).get(at)).toEqual({ is: "as sent", asked: null });
    await older.close();
  });

  test("a map that isn't on their list any more can't get one, because nobody knows whether one was thrown away", async () => {
    const { at, link } = await sends();
    hub.there.delete(`lists/${(await theirs(own, "lists", await listName(own))).address}`);
    expect([await mine.linkToAsk(at), await mine.linkToOpen(at)]).toEqual([null, { link, canAsk: false }]);
  });

  test("a hub that wants a pass gets it from whoever sends the map, and from nobody who asks", async () => {
    const its = await aHub({ pass: "only-for-us" });
    const whose = whatIsMine(own, { address: its.address, pass: "only-for-us" });
    const { asks } = await sends(whose);
    its.heard.length = 0;
    await says(asks, QUESTION);
    expect(await textsOf(asks)).toEqual([QUESTION]);
    for (const { headers } of its.heard) expect(headers).not.toHaveProperty("hub-pass");
    await its.close();
  });
});

describe("what people say at a link is locked [system-map: parts/links, parts/hub, arrows/keep-this-locked-map]", () => {
  test("the hub gets no key, no word of it, and no link", async () => {
    const { at, toAsk, asks, sender } = await sends();
    const question = await says(asks, QUESTION);
    await says(asks, ANSWER, question);
    await asks.read();
    await sender.read();
    await counts(at);
    const link = linkIn(toAsk);
    const { opens, proof } = await madeOf(link.asks!);
    const { deletes } = await asksAt(own, at.slice(0, 7), 0);
    for (const { method, path, url, headers, body } of hub.heard) {
      const all = `${method} ${path} ${url} ${JSON.stringify(headers)} ${body.toString("latin1")}`;
      for (const secret of [own, link.key, link.asks!, opens, "last word", "Marta"]) expect(all).not.toContain(secret);
      for (const bytes of [inBytes(own, OWN)!, inBytes(link.asks!, KEY)!, inBytes(opens, KEY)!]) expect(body.includes(Buffer.from(bytes))).toBe(false);
    }
    const hashOf = (text: string) => createHash("sha256").update(text).digest("hex");
    expect(hub.asking.get(`maps/${at}`)).toMatchObject({ asks: hashOf(proof), deletes: hashOf(deletes) });
  });

  test("with the link to read nobody can see it, or say something", async () => {
    const { link, asks } = await sends();
    await says(asks, QUESTION);
    expect(linkIn(link)).not.toHaveProperty("asks");
    expect(() => atTheLink(linkIn(link))).toThrow("With this link nobody can ask.");
  });

  test("an answer opens only under its question, and nothing opens in another place", async () => {
    const { at, asks } = await sends();
    const [one, two] = [await says(asks, QUESTION), await says(asks, ANOTHER)];
    await says(asks, ANSWER, one);
    const { said } = hub.asking.get(`maps/${at}`)!;
    said[2]!.at = said[2]!.at.replace(one, two); // a hub that wants somebody to seem to have said yes to something else
    expect(await textsOf(asks)).toEqual([QUESTION, ANOTHER, null]);
    [said[0]!.locked, said[1]!.locked] = [said[1]!.locked, said[0]!.locked];
    expect(await textsOf(asks)).toEqual([null, null, null]);
  });

  test("what can't be opened hides nothing, and keeps its place, so whoever has sent the map can delete it", async () => {
    const { at, toAsk, asks, sender } = await sends();
    await says(asks, QUESTION);
    const { opens } = await madeOf(linkIn(toAsk).asks!);
    const [none, huge] = [byChance(KEY), byChance(KEY)];
    const { said } = hub.asking.get(`maps/${at}`)!;
    said.push({ nth: 2, at: none, locked: Buffer.from("not locked at all") }, { nth: 3, at: huge, locked: Buffer.from(await lock("a".repeat(400_000), opens)) });
    said.push({ nth: 4, at: "../maps", locked: Buffer.from("x") }); // no name of a piece: a hub of a stranger can say anything
    hub.asking.get(`maps/${at}`)!.last = 4;
    expect((await asks.read())!.pieces.map((p) => [p.at === none || p.at === huge, p.text])).toEqual([[false, QUESTION], [true, null], [true, null]]);
    expect(await deletes(sender, none, 0)).toBe(true);
    expect((await asks.read())!.pieces.length).toBe(2);
  });

  test("several steps are done one after the other, and an answer can go to the question that has just gone there", async () => {
    const { asks } = await sends();
    const then = (await asks.do([{ question: QUESTION }, { answer: ANSWER }, { question: ANOTHER }], []))!;
    expect((await asks.read())!.pieces).toEqual(then);
    const [question, answer, another] = then;
    expect([answer!.at.startsWith(`${question!.at}/`), another!.at.includes("/")]).toEqual([true, false]);
    expect(then.map((p) => p.nth)).toEqual([1, 2, 3]);
  });

  test("when one of the steps is too long, none of them goes", async () => {
    const { asks } = await sends();
    await expect(asks.do([{ question: QUESTION }, { answer: `"${"a".repeat(40_000)}"` }], [])).rejects.toThrow("This is too long for a link.");
    expect(await textsOf(asks)).toEqual([]);
  });

  test("something that nobody could read isn't sent", async () => {
    const { asks } = await sends();
    hub.heard.length = 0;
    const noise = JSON.stringify({ words: Array.from({ length: 600 }, () => byChance(OWN)).join("") });
    for (const tooLong of [`"${"a".repeat(40_000)}"`, noise]) await expect(says(asks, tooLong)).rejects.toThrow("This is too long for a link. Say it shorter.");
    expect(hub.heard).toEqual([]);
    await says(asks, `"${"a".repeat(20_000)}"`); // as long as a question can be
  });

  test("it is written as docs/links.md says it, so somebody else can read it too", async () => {
    const { at, toAsk, asks } = await sends();
    const question = await says(asks, QUESTION);
    await says(asks, ANSWER, question);
    const { opens } = await madeOf(linkIn(toAsk).asks!);
    for (const { at: where, locked } of hub.asking.get(`maps/${at}`)!.said) {
      const bytes = new Uint8Array(locked);
      const key = await crypto.subtle.importKey("raw", inBytes(opens, KEY)!, "AES-GCM", false, ["decrypt"]);
      const packed = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(1, 13), additionalData: Buffer.concat([Buffer.of(1), Buffer.from(where)]) }, key, bytes.subarray(13));
      expect(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"))).text()).toBe(where === question ? QUESTION : ANSWER);
      expect(await unlock(bytes, opens)).toHaveProperty("cannot"); // it says itself where it belongs
    }
  });
});

describe("whoever has sent the map [system-map: arrows/this-is-on-the-map-now]", () => {
  test("hears how many questions there are, and how much has come since they have looked", async () => {
    const { at, asks, sender } = await sends();
    expect(await counts(at)).toEqual({ questions: 0, fresh: 0 });
    const question = await says(asks, QUESTION);
    await says(asks, ANSWER, question);
    expect(await counts(at)).toEqual({ questions: 1, fresh: 2 });
    expect([(await sender.read())!.seen, (await asks.read())!.seen]).toEqual([0, undefined]);
    await sender.saw(2);
    expect([await counts(at), (await sender.read())!.seen]).toEqual([{ questions: 1, fresh: 0 }, 2]);
    await says(sender, ANSWER, question); // their own is nothing new to them
    expect(await counts(at)).toEqual({ questions: 1, fresh: 0 });
    await says(asks, ANOTHER);
    expect(await counts(at)).toEqual({ questions: 2, fresh: 1 });
  });

  test("deletes a question that has as many answers as they have read, and nobody else can", async () => {
    const { asks, sender } = await sends();
    const question = await says(asks, QUESTION);
    await says(asks, ANSWER, question);
    await expect(deletes(asks, question, 1)).rejects.toThrow("Only whoever has sent this map, or has asked this question, can take it away.");
    expect(await deletes(sender, question, 0)).toBe(false); // somebody has answered since
    expect(await textsOf(asks)).toEqual([QUESTION, ANSWER]);
    expect(await deletes(sender, question, 1)).toBe(true);
    expect(await deletes(sender, question, 1)).toBe(true); // it is gone, also when it was gone before
    expect(await textsOf(asks)).toEqual([]);
  });

  test("hears what still stands there after they have deleted something", async () => {
    const { asks, sender } = await sends();
    const question = await says(asks, QUESTION);
    await says(asks, ANSWER, question);
    await says(asks, ANOTHER);
    const { pieces } = (await sender.read())!;
    expect((await sender.do([{ remove: question, answers: 1 }], pieces))!.map((p) => p.text)).toEqual([ANOTHER]);
  });

  test("what shows that a map is theirs stands only in the link with which they open it themselves", async () => {
    const { at, toAsk } = await sends();
    const { link, canAsk } = await mine.linkToOpen(at);
    const { deletes } = await asksAt(own, at.slice(0, 7), 0);
    expect([link, canAsk]).toEqual([`${toAsk}~${deletes}`, true]);
    expect(linkIn(link)).toEqual({ ...linkIn(toAsk), deletes });
    expect(linkTo(linkIn(link))).toBe(toAsk); // whoever writes the link down again leaves it out
  });

  test("the list says how many links were thrown away, and an older version leaves that as it is", async () => {
    const { at } = await sends();
    await mine.throwAway(at);
    const { address, key } = await theirs(own, "lists", await listName(own));
    const its = await unlock(new Uint8Array(hub.there.get(`lists/${address}`)!.locked), key);
    expect(JSON.parse("text" in its ? its.text : "")).toMatchObject({ maps: [{ address: at, thrownAway: 1 }] });
  });
});

describe("whoever has asked something [system-map: arrows/here-is-my-question, arrows/keep-this-locked-map, parts/links]", () => {
  const ONLY_THEY = "Only whoever has sent this map, or has asked this question, can take it away.";
  /** Two people with the same link, each with a key of their own. */
  async function twoPeople() {
    const { at, toAsk, asks, sender } = await sends();
    const [martas, bens] = [newKey(), newKey()];
    const comes = (key: string) => atTheLink(linkIn(toAsk), () => key);
    return { at, asks, sender, martas, marta: comes(martas), ben: comes(bens), again: () => comes(martas) };
  }

  test("can take it back, also when they come again, and nobody else can", async () => {
    const { asks, marta, ben, again } = await twoPeople();
    const [question, other] = [await says(marta, QUESTION), await says(ben, ANOTHER)];
    for (const [who, its] of [[ben, question], [asks, question], [marta, other]] as const) await expect(deletes(who, its, 0)).rejects.toThrow(ONLY_THEY);
    expect(await textsOf(asks)).toEqual([QUESTION, ANOTHER]);
    expect(await deletes(again(), question, 0)).toBe(true);
    expect(await textsOf(asks)).toEqual([ANOTHER]);
    expect(await deletes(again(), question, 0)).toBe(true); // it is gone, also when it was gone before
  });

  test("can't any more when somebody has answered, because that would go with it. Whoever has sent the map still can", async () => {
    const { asks, sender, marta, ben } = await twoPeople();
    const question = await says(marta, QUESTION);
    await says(ben, ANSWER, question);
    for (const answers of [0, 1]) expect([answers, await deletes(marta, question, answers)]).toEqual([answers, false]);
    expect(await textsOf(asks)).toEqual([QUESTION, ANSWER]);
    expect(await deletes(sender, question, 1)).toBe(true);
  });

  test("tells the hub nothing about who they are, and not that two questions are from the same person", async () => {
    const { at, marta, martas } = await twoPeople();
    const [one, two] = [await says(marta, QUESTION), await says(marta, ANOTHER)];
    await says(marta, ANSWER, two);
    const puts = hub.heard.filter((h) => h.method === "PUT" && h.path.startsWith(`/api/questions/${at}/`)).map((h) => h.headers["hub-takes-back"]);
    expect(puts).toEqual([expect.stringMatching(/^[0-9a-f]{64}$/), expect.stringMatching(/^[0-9a-f]{64}$/), undefined]); // an answer has none
    expect(puts[0]).not.toBe(puts[1]);
    const tickets = await Promise.all([one, two].map((question) => ticketFor(martas, at, question)));
    const all = () => JSON.stringify(hub.heard.map(({ url, headers, body }) => [url, headers, body.toString("latin1")]));
    for (const secret of [martas, ...tickets]) expect(all()).not.toContain(secret);
    await deletes(marta, one, 0);
    expect([martas, ...tickets].map((secret) => all().includes(secret))).toEqual([false, true, false]); // only the one that they have shown
  });

  test("needs no key to answer, and whoever has sent the map none to delete. Without one there is no ticket", async () => {
    const { at, toAsk, asks } = await sends();
    const never = () => Promise.reject(new Error("nobody needs a key for this"));
    const [sender, reader] = [(await mine.linkToOpen(at)).link, toAsk].map((link) => atTheLink(linkIn(link), never));
    const question = await says(asks, QUESTION);
    expect(hub.heard.at(-1)!.headers).not.toHaveProperty("hub-takes-back");
    await says(reader!, ANSWER, question);
    expect(await textsOf(reader!)).toEqual([QUESTION, ANSWER]);
    expect(await deletes(sender!, question, 1)).toBe(true);
    for (const who of [sender!, reader!]) await expect(says(who, QUESTION)).rejects.toThrow("nobody needs a key for this");
    expect(await textsOf(asks)).toEqual([]);
  });
});

describe("the line breaks", () => {
  test("wherever it does, what somebody says stands there once, and what goes is gone", async () => {
    for (const how of ["before", "after"] as const) {
      const { at, toAsk, asks, sender } = await sends();
      const once = () => hub.break(how, 1, isAbout);
      once();
      const question = await says(asks, QUESTION);
      once();
      await says(asks, ANSWER, question);
      once();
      expect([how, await textsOf(asks)]).toEqual([how, [QUESTION, ANSWER]]);
      once();
      expect([how, await deletes(sender, question, 1)]).toEqual([how, true]);
      const marta = atTheLink(linkIn(toAsk), () => own);
      once();
      const hers = await says(marta, ANOTHER);
      once();
      expect([how, await deletes(marta, hers, 0)]).toEqual([how, true]);
      expect([how, await textsOf(asks), hub.asking.get(`maps/${at}`)!.last]).toEqual([how, [], 3]);
    }
  });

  test("after three tries somebody hears it, and nothing stands there", async () => {
    const { asks } = await sends();
    hub.break("before", 3, isAbout);
    await expect(says(asks, QUESTION)).rejects.toThrow("The hub doesn't answer.");
    expect(await textsOf(asks)).toEqual([]);
  });

  test("whoever only wants to open their own map can do that, also when nobody can ask right now", async () => {
    const { at, link } = await sends();
    hub.answers = { status: 429, type: "application/json", body: `{"cannot":"That was a lot in a short time."}`, to: isAbout };
    expect(await mine.linkToOpen(at)).toEqual({ link, canAsk: false });
  });
});

describe("what the hub says no with is said on", () => {
  test("in its own words", async () => {
    const { asks } = await sends();
    hub.answers = { status: 409, type: "application/json", body: `{"cannot":"A hundred questions are open at this map."}`, to: isAbout };
    await expect(says(asks, QUESTION)).rejects.toThrow(`${new URL(hub.address).host} says: A hundred questions are open at this map.`);
  });
  test("and what isn't an answer of a hub is none", async () => {
    const { asks } = await sends();
    for (const [status, body, type] of [[200, "<h1>Please sign in</h1>", "text/html"], [200, "{}", "application/json"], [200, `{"said":7}`, "application/json"], [500, "", "text/plain"]] as const) {
      hub.answers = { status, body, type, to: isAbout };
      await expect(asks.read()).rejects.toThrow("Something else has answered");
    }
  });
  test("and in one, a piece that makes no sense hides no other", async () => {
    const { asks } = await sends();
    const [name, other] = [byChance(KEY), byChance(KEY)];
    const body = JSON.stringify({ said: [null, "x", { nth: 1, at: name }, { nth: "2", at: name, locked: "" }, { nth: 3, at: name, locked: "%%%" }, { nth: 4, at: other, locked: "" }] });
    hub.answers = { status: 200, body, type: "application/json", to: isAbout };
    expect(await asks.read()).toEqual({ pieces: [{ nth: 3, at: name, text: null }, { nth: 4, at: other, text: null }] });
  });
});

describe("a link to ask as somebody pastes it", () => {
  const [address, key, asks, deletes] = ["6Tn4GkBybTYQUi2Vr2ZREa", "4hA3gDjHv5HPTZp6xE1aLT", "PhNBmk2vAVNU3AbWKavfGF", "GZQ4TcnfgEUE7iwUsc1iCaQhLG83tAPahK27DEau4jcW"];
  const good = { hub: "https://systemmapwiki.me", address, key, asks };
  const its = linkTo(good);
  test("is understood, and as mails and chats change it on its way", () => {
    expect(its).toBe(`https://systemmapwiki.me/${address}#${key}-${asks}`);
    for (const pasted of [its, `${its}/arrows/save-this?inside=page`, `${its}.`, `(${its})`, its.replace("#", "/?from=chat#"), its.replace("#", "%23"), `Here: ${its}\r\n\r\nAnna`]) expect([pasted, readLink(pasted)]).toEqual([pasted, good]);
    expect(readLink(`${its}~${deletes}/arrows/save-this`)).toEqual({ ...good, deletes });
    expect(readLink(`${its}~${deletes.slice(1)}`)).toEqual(good);
  });
  test("without the last part it is the link to read, and with half of it, it isn't complete", () => {
    for (const read of [`https://systemmapwiki.me/${address}#${key}`, `https://systemmapwiki.me/${address}#${key}- the map`, `https://systemmapwiki.me/${address}#${key}-`]) expect([read, readLink(read)]).toEqual([read, { hub: good.hub, address, key }]);
    for (const half of [its.slice(0, -1), `${its}x`, `https://systemmapwiki.me/${address}#${key}-0${asks.slice(1)}`]) expect([half, readLink(half)]).toEqual([half, { cannot: "This link isn't complete. A part of what stands behind the - is missing. Ask for the whole link again." }]);
  });
});
