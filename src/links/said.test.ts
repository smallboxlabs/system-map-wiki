// What somebody can count on who asks at a link, and who has sent the map: tried with a hub that breaks off, is older, or belongs to a stranger.

import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub, sha256 } from "../../tests/a-hub.ts";
import { atTheLink, type Link, type Mine, newKey, openLink, readLink, type Sent, whatIsMine } from "./index.ts";
import { madeOf, ownAt, ticketFor } from "./keys.ts";
import { byChance, fromBase64, inBytes, KEY, OWN } from "./letters.ts";
import { linkTo } from "./link.ts";
import { lock, unlock } from "./lock.ts";
import { MAY } from "./packets.ts";
import { openBox } from "./ways.ts";

const payments: Sent = { day: "2026-12-30", map: { "map.json": `{ "name": "Payments" }` }, questions: {} };
const [QUESTION, ANSWER, ANOTHER] = [`{"words":"Who has the last word?"}`, `{"words":"Marta has."}`, `{"words":"And at night?"}`];
const NOTHING_HERE = "This link opens nothing any more.";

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
/** Somebody sends a map, and lets people ask at it. "sender" is whoever has sent it, in the window in which they have opened it. */
async function sends(whose = mine) {
  const at = await whose.newAddress();
  const { link } = await whose.send(at, "Payments", payments, { instead: null });
  const toAsk = (await whose.usualLink(at, true))!;
  return { at, link: link!, toAsk, asks: atTheLink(linkIn(toAsk)), sender: atTheLink(linkIn((await whose.linkToOpen(at)).link)) };
}
/** Says one thing there, and gives the name at which it stands. */
const says = async (whoever: ReturnType<typeof atTheLink>, text: string, to?: string) => (await whoever.do([to ? { answer: text, to } : { question: text }], []))!.at(-1)!.at;
/** Deletes a question that has so many answers, and says whether it is gone. */
const deletes = async (whoever: ReturnType<typeof atTheLink>, question: string, answers: number) => (await whoever.do([{ remove: question, answers }], [])) !== null;
const textsOf = async (asks: ReturnType<typeof atTheLink>) => (await asks.read())?.pieces.map((p) => p.text);
const counts = async (at: string) => (await mine.look(await mine.all())).get(at)!.asked;
const isAbout = (_: string, path: string) => path.startsWith("/api/questions/");
const there = (at: string) => hub.there.get(`maps/${at}`)!;
/** The key for asking of whoever comes with this link, as they find it in their box. */
async function keyFor(at: string, link: string) {
  const { proof, opens } = await madeOf(linkIn(link).secret);
  const line = there(at).ways.find((way) => way.proof === sha256(proof))!;
  return (await openBox(at, line.way, line.lock, fromBase64(line.box), opens))!.ask[line.lock]!;
}

describe("a link to read and ask [system-map: arrows/give-me-a-link, arrows/open-this-link, events/somebody-asks-at-a-link]", () => {
  test("opens the map, and whoever has it sees what all others have said, in the order in which it came", async () => {
    const { at, link, toAsk, asks } = await sends();
    expect(toAsk).toMatch(new RegExp(`^${hub.address}/${at}#[1-9A-HJ-NP-Za-km-z]{22}$`)); // it looks like the one to read, and is another one
    expect(toAsk).not.toBe(link);
    expect(await openLink(linkIn(toAsk))).toEqual({ sent: { ...payments, number: 1 }, canAsk: true, canDelete: false });
    expect(await asks.read()).toEqual({ pieces: [], number: 1 });
    const question = await says(asks, QUESTION);
    const others = atTheLink(linkIn(toAsk));
    await says(others, ANOTHER);
    const answer = await says(others, ANSWER, question);
    expect(answer.startsWith(`${question}/`)).toBe(true);
    const { pieces } = (await asks.read())!;
    expect(pieces.map((p) => [p.nth, p.text])).toEqual([[1, QUESTION], [2, ANOTHER], [3, ANSWER]]);
    expect([pieces[0]!.at, pieces[2]!.at]).toEqual([question, answer]);
  });

  test("everybody who may ask at a map sees the same, by whichever link they have come", async () => {
    const { at, asks } = await sends();
    const guests = atTheLink(linkIn((await mine.newLink(at, { name: "For the guests", mayAsk: true, until: null }))!));
    const question = await says(asks, QUESTION);
    await says(guests, ANSWER, question);
    for (const who of [asks, guests]) expect(await textsOf(who)).toEqual([QUESTION, ANSWER]);
  });

  test("hears with the questions when a newer version of the map stands there", async () => {
    const { at, asks } = await sends();
    await says(asks, QUESTION);
    await mine.send(at, "Payments, new", { ...payments, day: "2027-01-04" }, { instead: 1 });
    expect(await asks.read()).toMatchObject({ number: 2, pieces: [{ text: QUESTION }] });
  });

  test("with a link to read nobody can see it, or say something", async () => {
    const { link, asks } = await sends();
    await says(asks, QUESTION);
    expect(await openLink(linkIn(link))).toMatchObject({ canAsk: false, canDelete: false });
    const reader = atTheLink(linkIn(link));
    await expect(reader.read()).rejects.toThrow("With this link nobody can see what was asked at this map.");
    await expect(says(reader, ANOTHER)).rejects.toThrow("With this link nobody can see what was asked at this map.");
    expect(await textsOf(asks)).toEqual([QUESTION]);
  });

  test("when it has ended, nobody gets in with it, also in the middle of writing", async () => {
    const { at, toAsk, asks } = await sends();
    await says(asks, QUESTION);
    const { way } = (await mine.links(at)).find((one) => one.link === toAsk)!;
    await mine.endLink(at, way, { withQuestions: false });
    expect(await asks.read()).toBeNull();
    await expect(says(asks, ANOTHER)).rejects.toThrow(NOTHING_HERE);
    expect(await openLink(linkIn(toAsk))).toEqual({ cannot: expect.stringContaining(NOTHING_HERE) });
  });

  test("when the map gets another key while somebody writes, what they say gets there all the same, and everybody can read it", async () => {
    const { at, toAsk, asks } = await sends();
    const before = await says(asks, QUESTION);
    await mine.newLink(at, { name: "For a day", mayAsk: true, until: null });
    const { way } = (await mine.links(at)).find(({ name }) => name === "For a day")!;
    hub.before = async (method, path) => {
      if (method !== "PUT" || !isAbout(method, path)) return;
      hub.before = null;
      await mine.endLink(at, way, { withQuestions: false });
    };
    await says(asks, ANSWER, before);
    expect([there(at).lock, there(at).said.map((s) => s.lock)]).toEqual([2, [1, 2]]);
    for (const who of [asks, atTheLink(linkIn(toAsk))]) expect(await textsOf(who)).toEqual([QUESTION, ANSWER]);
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

describe("whoever looks again [system-map: arrows/what-stands-at-this-address]", () => {
  const answered = () => hub.heard.filter(({ method, path }) => method === "GET" && isAbout(method, path)).map(({ said }) => said);

  test("gets nothing twice: the hub says that nothing is new, and it is all still there", async () => {
    const { asks } = await sends();
    await says(asks, QUESTION);
    const all = await asks.read();
    hub.heard.length = 0;
    for (let i = 0; i < 3; i++) expect(await asks.read()).toEqual(all);
    expect(answered()).toEqual([304, 304, 304]);
  });

  test("sees the same as somebody who comes right now, whatever has happened since", async () => {
    const { at, toAsk, asks, sender } = await sends();
    const others = atTheLink(linkIn(toAsk));
    let question = "";
    const steps: [what: string, does: () => Promise<unknown>][] = [
      ["a question", async () => (question = await says(others, QUESTION))],
      ["an answer", () => says(sender, ANSWER, question)],
      ["one of their own", () => says(asks, ANOTHER)],
      ["a newer version", () => mine.send(at, "Payments, new", { ...payments, day: "2027-01-04" }, { instead: 1 })],
      ["another key", async () => {
        await mine.newLink(at, { name: "For a day", mayAsk: true, until: null });
        await mine.endLink(at, (await mine.links(at)).find(({ name }) => name === "For a day")!.way, { withQuestions: false });
      }],
      ["a question goes", () => deletes(sender, question, 1)],
    ];
    await asks.read();
    for (const [what, does] of steps) {
      await does();
      hub.heard.length = 0;
      expect([what, await asks.read()]).toEqual([what, await atTheLink(linkIn(toAsk)).read()]);
      expect([what, answered()]).toEqual([what, [200, 200]]);
      await asks.read();
      expect([what, answered().at(-1)]).toEqual([what, 304]);
    }
    await mine.endLink(at, (await mine.links(at)).find((one) => one.link === toAsk)!.way, { withQuestions: false });
    expect(await asks.read()).toBeNull();
  });

  test("can still say something when the hub has refused it once, and nothing else is new there", async () => {
    const { asks } = await sends();
    const question = await says(asks, QUESTION);
    await asks.read();
    let times = 1;
    hub.answers = { status: 412, type: "application/json", body: `{"cannot":"The map has another key by now. Read it again."}`, to: (method) => method === "PUT" && times-- > 0 };
    await says(asks, ANSWER, question);
    expect(await textsOf(asks)).toEqual([QUESTION, ANSWER]);
  });

  test("gets all of it each time from a hub that doesn't know this yet", async () => {
    const { asks } = await sends();
    hub.answers = { status: 200, body: JSON.stringify({ said: [], number: 7, lock: 1, way: byChance(KEY), box: "" }), type: "application/json", to: isAbout };
    for (let i = 0; i < 2; i++) expect(await asks.read()).toEqual({ number: 7, pieces: [] });
    expect(hub.heard.filter(({ method, path }) => method === "GET" && isAbout(method, path)).map(({ headers }) => headers["if-none-match"])).toEqual([undefined, undefined]);
  });
});

describe("what people say at a link is locked [system-map: parts/links, parts/hub, arrows/keep-this-locked-map]", () => {
  test("the hub gets no key, no word of it, and no link", async () => {
    const { at, link, toAsk, asks, sender } = await sends();
    const question = await says(asks, QUESTION);
    await says(asks, ANSWER, question);
    await asks.read();
    await sender.read();
    await counts(at);
    const secrets = [linkIn(link).secret, linkIn(toAsk).secret, linkIn((await mine.linkToOpen(at)).link).window!];
    const [all16, itsOwn] = [[...secrets, await keyFor(at, toAsk), (await madeOf(secrets[1]!)).opens], await ownAt(own, hub.address, at)];
    const all32 = [own, itsOwn.opens.closed, itsOwn.opens.knows];
    for (const { method, path, url, headers, body } of hub.heard) {
      const all = `${method} ${path} ${url} ${JSON.stringify(headers)} ${body.toString("latin1")}`;
      for (const secret of [...all32, ...all16, "last word", "Marta"]) expect(all).not.toContain(secret);
      for (const bytes of [...all32.map((secret) => inBytes(secret, OWN)!), ...all16.map((secret) => inBytes(secret, KEY)!)]) expect(body.includes(Buffer.from(bytes))).toBe(false);
    }
    const proofs = [(await madeOf(secrets[0]!)).proof, (await madeOf(secrets[1]!)).proof, itsOwn.proof];
    expect(there(at).ways.map((way) => way.proof)).toEqual(expect.arrayContaining(proofs.map(sha256))); // it keeps only a hash of what they show
    expect(JSON.stringify(there(at).ways)).not.toContain(proofs[0]);
  });

  test("an answer opens only under its question, and nothing opens in another place", async () => {
    const { at, asks } = await sends();
    const [one, two] = [await says(asks, QUESTION), await says(asks, ANOTHER)];
    await says(asks, ANSWER, one);
    const { said } = there(at);
    said[2]!.at = said[2]!.at.replace(one, two); // a hub that wants somebody to seem to have said yes to something else
    expect(await textsOf(asks)).toEqual([QUESTION, ANOTHER, null]);
    [said[0]!.locked, said[1]!.locked] = [said[1]!.locked, said[0]!.locked];
    expect(await textsOf(asks)).toEqual([null, null, null]);
  });

  test("what can't be opened hides nothing, and keeps its place, so whoever has sent the map can delete it", async () => {
    const { at, toAsk, asks, sender } = await sends();
    await says(asks, QUESTION);
    const [none, huge, old] = [byChance(KEY), byChance(KEY), byChance(KEY)];
    const its = there(at);
    const { way } = its.said[0]!;
    its.said.push({ nth: 2, at: none, way, lock: 1, locked: Buffer.from("not locked at all") }, { nth: 3, at: huge, way, lock: 1, locked: Buffer.from(await lock("a".repeat(400_000), await keyFor(at, toAsk), huge)) });
    its.said.push({ nth: 4, at: old, way, lock: 99, locked: Buffer.from("with a key that nobody has") }, { nth: 5, at: "../maps", way, lock: 1, locked: Buffer.from("x") }); // no name of a piece: a hub of a stranger can say anything
    its.last = 5;
    expect((await asks.read())!.pieces.map((p) => [[none, huge, old].includes(p.at), p.text])).toEqual([[false, QUESTION], [true, null], [true, null], [true, null]]);
    expect(await deletes(sender, none, 0)).toBe(true);
    expect((await asks.read())!.pieces.length).toBe(3);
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
    const opens = await keyFor(at, toAsk);
    for (const { at: where, locked } of there(at).said) {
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

  test("opens it with a way in of their own, which stands only in the address for their browser, and ends after a week", async () => {
    const { at, link } = await sends();
    const { link: opens, canAsk } = await mine.linkToOpen(at);
    expect(canAsk).toBe(true);
    const { window, ...usual } = linkIn(opens);
    expect([linkTo(usual), opens]).toEqual([link, `${link}~${window}`]); // so whoever copies the address afterwards has the link to read
    expect(await openLink(linkIn(opens))).toEqual({ sent: { ...payments, number: 1 }, canAsk: true, canDelete: true });
    const today = Math.floor(Date.now() / 86_400_000);
    const line = there(at).ways.at(-1)!;
    expect(line).toMatchObject({ kind: "window", may: MAY.read + MAY.ask + MAY.clear, until: today + 7 });
    line.until = today - 1;
    expect(await openLink(linkIn(opens))).toEqual({ sent: { ...payments, number: 1 }, canAsk: false, canDelete: false, isOver: true });
    line.until = today;
    await mine.endLink(at, (await mine.links(at))[1]!.way, { withQuestions: false }); // the map gets a new key, and the window stays
    expect(await openLink(linkIn(opens))).toEqual({ sent: { ...payments, number: 1 }, canAsk: true, canDelete: true });
  });

  test("what they say in such a window is said by them, and isn't new to them", async () => {
    const { at, sender } = await sends();
    await says(sender, QUESTION);
    expect(await counts(at)).toEqual({ questions: 1, fresh: 0 });
    expect(there(at).said[0]!.way).toBe(there(at).ways.find((way) => way.kind === "owner")!.way);
  });

  test("can do the same with their own key, without a window", async () => {
    const { at, asks } = await sends();
    const question = await says(asks, QUESTION);
    hub.heard.length = 0;
    const theirs = await mine.questionsAt(at);
    await says(theirs, ANSWER, question);
    expect(await theirs.read()).toMatchObject({ seen: 0, pieces: [{ text: QUESTION }, { text: ANSWER }] });
    expect(await deletes(theirs, question, 1)).toBe(true);
    expect(hub.heard.every(({ path }) => path.startsWith("/api/questions/"))).toBe(true);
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

  test("whoever has sent the map and asks there takes it back with a link that everybody has, too, from the same computer", async () => {
    const { at, asks, toAsk } = await sends();
    const own = newKey();
    const window = atTheLink(linkIn((await mine.linkToOpen(at)).link), () => own);
    const question = await says(window, QUESTION);
    await expect(deletes(asks, question, 0)).rejects.toThrow("Only whoever has sent this map, or has asked this question, can take it away.");
    expect(await deletes(atTheLink(linkIn(toAsk), () => own), question, 0)).toBe(true);
    expect(await textsOf(asks)).toEqual([]);
  });

  test("needs no key to answer, and whoever has sent the map none to delete. Without one there is no ticket", async () => {
    const { at, toAsk, asks } = await sends();
    const never = () => Promise.reject(new Error("nobody needs a key for this"));
    const [sender, reader] = [(await mine.linkToOpen(at)).link, toAsk].map((link, i) => atTheLink(linkIn(link), never, () => i === 0));
    const question = await says(asks, QUESTION);
    expect(hub.heard.at(-1)!.headers).not.toHaveProperty("hub-takes-back");
    await says(reader!, ANSWER, question);
    expect(await textsOf(reader!)).toEqual([QUESTION, ANSWER]);
    expect(await deletes(sender!, question, 1)).toBe(true);
    for (const whoever of [reader!, sender!]) await expect(says(whoever, QUESTION)).rejects.toThrow("nobody needs a key for this");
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
      expect([how, await textsOf(asks), there(at).last]).toEqual([how, [], 3]);
    }
  });

  test("after three tries somebody hears it, and nothing stands there", async () => {
    const { asks } = await sends();
    hub.break("before", 3, isAbout);
    await expect(says(asks, QUESTION)).rejects.toThrow("The hub doesn't answer.");
    expect(await textsOf(asks)).toEqual([]);
  });

  test("whoever only wants to open their own map can do that, also when the hub takes nothing right now", async () => {
    const { at, link } = await sends();
    hub.answers = { status: 503, type: "application/json", body: `{"cannot":"The hub takes nothing for now."}`, to: (method) => method === "PUT" };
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
    for (const [status, body, type] of [[200, "<h1>Please sign in</h1>", "text/html"], [200, "{}", "application/json"], [200, `{"said":7}`, "application/json"], [304, "", "text/plain"], [500, "", "text/plain"]] as const) {
      hub.answers = { status, body, type, to: isAbout };
      await expect(asks.read()).rejects.toThrow("Something else has answered");
    }
  });
  test("and in one, a piece that makes no sense hides no other", async () => {
    const { asks } = await sends();
    const [name, other] = [byChance(KEY), byChance(KEY)];
    const said = [null, "x", { nth: 1, at: name }, { nth: "2", at: name, lock: 1, locked: "" }, { nth: 3, at: name, lock: 1, locked: "%%%" }, { nth: 4, at: other, lock: 1, locked: "" }, { nth: 5, at: other, locked: "" }];
    hub.answers = { status: 200, body: JSON.stringify({ said, number: 1, lock: 1, way: name, box: "%%%" }), type: "application/json", to: isAbout };
    expect(await asks.read()).toEqual({ number: 1, pieces: [{ nth: 3, at: name, text: null }, { nth: 4, at: other, text: null }] });
  });
});
