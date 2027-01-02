// What somebody can count on who lets others in at a map, and who is let in: each with a key of their own, and with the hub between them, which can be wrong or lie.

import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub, nothingIsDue, type Says, sha256 } from "../../tests/a-hub.ts";
import { type OnTheList, putWay, sayYes, whoGetsIn } from "./hub.ts";
import { atTheLink, type Memory, type Mine, type News, newKey, openLink, readInvitation, readLink, type Sent, whatIsMine } from "./index.ts";
import { hidden, itsOwn, madeOf, ownAt, saysItsMine, saysYes } from "./keys.ts";
import { byChance, fromBase64, inBase64, inLetters, KEY, OWN } from "./letters.ts";
import { A_PIECE, lock, unlock } from "./lock.ts";
import { inOrder, itsPlace } from "./one-map.ts";
import { type Card, MAY, textOfCard, textOfMap, withAllOfIt } from "./packets.ts";
import { aBrowser, aLink, anInvitation, aWindow, lineOf as lineFor, openBox, openList, openName, saysTheirYes, type WayIn } from "./ways.ts";

const rooms: Sent = { day: "2026-12-31", map: { "map.json": `{ "name": "Room booking" }`, "parts/desk.md": "# The desk\n\nIt says yes once.\n" }, questions: {} };
const later: Sent = { ...rooms, day: "2027-01-04", map: { ...rooms.map, "parts/desk.md": "# The desk\n\nIt says yes twice.\n" } };
const [READ, ASK, CHANGE, LINKS, INVITES, MANAGES] = [MAY.read, MAY.read | MAY.ask, withAllOfIt(MAY.change), withAllOfIt(MAY.ask | MAY.link), withAllOfIt(MAY.ask | MAY.invite), withAllOfIt(MAY.manage)];
const TODAY = Math.floor(Date.now() / 86_400_000);

let hub: Hub;
/** Somebody with a key of their own, at a computer that remembers what it has seen. */
const somebody = (own = newKey(), files = new Map<string, string>()) => {
  const memory: Memory = { all: async () => [...files.keys()], read: async (at) => files.get(at) ?? null, keep: async (at, text) => void (text === null ? files.delete(at) : files.set(at, text)) };
  const heard: News[] = [];
  return { own, files, heard, mine: whatIsMine(own, { address: hub.address }, { memory, day: () => "2026-12-31", hears: (_, news) => void heard.push(...news) }) };
};
type Somebody = ReturnType<typeof somebody>;
let [anna, maria, ben]: Somebody[] = [];
let at: string;
let toRead: string;
beforeEach(async () => {
  hub = await aHub();
  [anna, maria, ben] = [somebody(), somebody(), somebody()];
  at = await anna!.mine.newAddress();
  toRead = (await anna!.mine.send(at, "Room booking", rooms, { instead: null })).link!;
});
afterEach(() => hub.close());

const linkIn = (text: string) => {
  const link = readLink(text);
  if ("cannot" in link) throw new Error(link.cannot);
  return link;
};
const there = () => hub.there.get(`maps/${at}`)!;
const invites = async (by: Mine, name: string, may: number, place: string | null = null) => (await by.invite(at, { name, may, from: "Anna", called: "Room booking", place }))!;
/** Lets somebody in, and whoever looks after the list has taken it in. */
async function letIn(who: Somebody, name: string, may: number, by = anna!): Promise<string> {
  await who.mine.sayYes(linkIn(await invites(by.mine, name, may)));
  await newsOf(anna!);
  return lineOf(name);
}
const people = async (whose: Mine) => (await whose.people(at))!;
/** What whoever looks at the list hears of it. */
const newsOf = async ({ mine, heard }: Somebody) => (await mine.people(at), heard.splice(0));
const namesOf = async (whose: Mine) => (await people(whose)).all.map(({ is, name }) => `${is} ${name}`.trim());
const lineOf = async (name: string) => (await people(anna!.mine)).all.find((its) => its.name === name)!.way;
/** The line in the hub that somebody comes with. */
const rowOf = async (who: Somebody) => there().ways.find((way) => way.proof === sha256("") || way.proof === hashOf(who))!;
const proofs = new Map<string, string>();
const hashOf = (who: Somebody) => proofs.get(who.own)!;
const knowTheirProofs = async (...all: Somebody[]) => {
  for (const who of all) proofs.set(who.own, sha256((await ownAt(who.own, hub.address, at)).proof));
};
const says = (who: Mine, text: string) => who.questionsAt(at).then((there) => there.do([{ question: text }], []));
const pieces = async (who: Mine) => (await (await who.questionsAt(at)).read())!.pieces.map(({ text, by }) => [text, by === "owner" ? by : by?.name]);

describe("an invitation [system-map: parts/links, events/somebody-is-let-in]", () => {
  test("says what it is before anybody says yes, and it opens nothing else", async () => {
    const before = JSON.stringify(there());
    const link = await invites(anna!.mine, "Maria", ASK);
    expect(link).toMatch(new RegExp(`^${hub.address}/${at}#[1-9A-HJ-NP-Za-km-z]{44}$`));
    const now = JSON.stringify(there());
    expect(now).not.toBe(before);
    expect(await readInvitation(linkIn(link))).toEqual({ signIn: null, called: "Room booking", from: "Anna", name: "Maria", may: ASK, until: TODAY + 7, isTheirPlace: false });
    expect(await openLink(linkIn(link))).toEqual({ cannot: expect.stringContaining("This is an invitation.") });
    expect(JSON.stringify(there())).toBe(now); // reading it changes nothing
    expect(await namesOf(anna!.mine)).toEqual(["owner", "invitation Maria"]);
  });

  test("with a yes somebody has a place on the list, with their own key. From then on they get the map, and see only themselves", async () => {
    const link = await invites(anna!.mine, "Maria", ASK);
    expect(await maria!.mine.sayYes(linkIn(link))).toEqual({ address: at, called: "Room booking", name: "Maria", may: ASK, but: null });
    expect(await maria!.mine.all()).toEqual([{ address: at, name: "Room booking", day: "2026-12-31", as: "Maria", number: 1, lock: 1 }]);
    expect(await maria!.mine.get(at)).toEqual({ ...rooms, number: 1 });
    expect([await namesOf(maria!.mine), (await people(maria!.mine)).isAll, await maria!.mine.links(at)]).toEqual([["person Maria"], false, []]);
    expect(await somebody(maria!.own).mine.get(at)).toEqual({ ...rooms, number: 1 }); // on every computer with their key
    expect((await maria!.mine.look(await maria!.mine.all())).get(at)).toEqual({ is: "as sent", number: 1, may: ASK, asked: { questions: 0, fresh: 0 } });
  });

  test("whoever has only a browser takes reading and asking, and nothing lies in their box that could do more. Whoever looks after the list sees that, and can't give them more as long as it is so", async () => {
    const inHerBrowser = whatIsMine(await hidden(maria!.own), { address: hub.address }, { day: () => "2026-12-31" });
    await inHerBrowser.sayYes(linkIn(await invites(anna!.mine, "Maria", MANAGES)));
    const [line, its] = [there().ways.find(({ kind }) => kind === "person")!, await ownAt(maria!.own, hub.address, at)];
    const box = (await openBox(at, line.way, there().lock, fromBase64(line.box), its.opens))!;
    expect([line.may, box.map !== "", Object.keys(box.ask), box.list, box.owner]).toEqual([ASK, true, [`${there().lock}`], null, null]);
    expect(await inHerBrowser.get(at)).toEqual({ ...rooms, number: 1 });
    await says(inHerBrowser, "Who sits there at night?");
    expect(await newsOf(anna!)).toEqual([{ came: "Maria", may: ASK, offered: MANAGES }]);
    const hers = async () => (await people(anna!.mine)).all.at(-1);
    expect([await hers(), await pieces(anna!.mine)]).toEqual([expect.objectContaining({ name: "Maria", may: ASK, isInABrowser: true }), [["Who sits there at night?", "Maria"]]]);
    for (const gives of [() => anna!.mine.change(at, line.way, CHANGE), () => anna!.mine.giveTo(at, line.way, "Anna")]) await expect(gives()).rejects.toThrow("Maria has only a browser");
    expect(await hers()).toMatchObject({ may: ASK, isInABrowser: true });
    await anna!.mine.change(at, line.way, READ);
    await anna!.mine.change(at, line.way, ASK);
    expect(await hers()).toMatchObject({ may: ASK, isInABrowser: true }); // it stays on her card

    const toBen = whatIsMine(await hidden(ben!.own), { address: hub.address }, { day: () => "2026-12-31" });
    await toBen.sayYes(linkIn(await invites(anna!.mine, "Ben", READ))); // it never brings more than the invitation
    expect([(await people(toBen)).me.may, await newsOf(anna!)]).toEqual([READ, [{ came: "Ben", may: READ }]]);
  });

  test("somebody whose own program says that they have only a browser never gets more by what stands on their card, also together with the hub", async () => {
    await (whatIsMine(await hidden(maria!.own), { address: hub.address }, { day: () => "2026-12-31" })).sayYes(linkIn(await invites(anna!.mine, "Maria", MANAGES)));
    there().ways.find(({ kind }) => kind === "person")!.may = MANAGES;
    expect((await people(anna!.mine)).all.at(-1)).toMatchObject({ name: "Maria", may: ASK, isInABrowser: true });
    there().ways.find(({ kind }) => kind === "person")!.may = MANAGES; // and once more, when it stands on the card
    expect((await people(anna!.mine)).all.at(-1)).toMatchObject({ name: "Maria", may: ASK, isInABrowser: true });
  });

  test("works once. The next one reads that, and whoever has made it hears of it once, and the map gets another key", async () => {
    const link = await invites(anna!.mine, "Maria", ASK);
    await maria!.mine.sayYes(linkIn(link));
    const lock = there().lock;
    for (const act of [() => ben!.mine.sayYes(linkIn(link)), () => readInvitation(linkIn(link))]) await expect(act()).rejects.toThrow("Somebody has said yes to this invitation already");
    await anna!.mine.look(await anna!.mine.all()); // whatever she does with it, she hears it
    expect(anna!.heard.splice(0)).toEqual([{ came: "Maria", may: ASK }]);
    expect(await newsOf(anna!)).toEqual([]);
    expect(there().lock).toBe(lock + 1);
    expect([await namesOf(anna!.mine), await maria!.mine.get(at)]).toEqual([["owner", "person Maria"], { ...rooms, number: 1 }]);
    expect(await openLink(linkIn(toRead))).toMatchObject({ sent: { ...rooms, number: 1 } });
    await ben!.mine.sayYes(linkIn(await invites(anna!.mine, "Ben", ASK)));
    expect(await newsOf(somebody(anna!.own))).toEqual([{ came: "Ben", may: ASK }]); // also at a computer that has never looked before
  });

  test("is heard of by everybody who looks after the list, and by whoever has made it. Whoever has said yes can have opened it before them, and hears nothing about themselves", async () => {
    await letIn(maria!, "Maria", MANAGES);
    expect(await newsOf(maria!)).toEqual([]);
    const way = await (async () => (await ben!.mine.sayYes(linkIn(await invites(anna!.mine, "Ben", MANAGES))), await newsOf(ben!)))().then((heard) => (expect(heard).toEqual([]), lineOf("Ben")));
    for (const who of [maria!, anna!]) expect([await newsOf(who), await newsOf(who)]).toEqual([[{ came: "Ben", may: MANAGES }], []]);

    const again = somebody(); // to the same place, with another key
    await again.mine.sayYes(linkIn(await invites(anna!.mine, "Ben", MANAGES, way)));
    for (const who of [again, maria!, anna!]) expect([await newsOf(who), await newsOf(who)]).toEqual([who === again ? [] : [{ moved: "Ben" }], []]);

    // somebody who invites, and doesn't look after the list. When that changes, nobody has come or gone who was there before
    await anna!.mine.change(at, await lineOf("Maria"), INVITES);
    expect(await newsOf(maria!)).toEqual([]);
    const ines = somebody();
    await ines.mine.sayYes(linkIn(await invites(maria!.mine, "Ines", ASK)));
    for (const who of [maria!, anna!]) expect([await newsOf(who), await newsOf(who)]).toEqual([[{ came: "Ines", may: ASK }], []]);
    await anna!.mine.change(at, await lineOf("Maria"), MANAGES);
    expect(await newsOf(maria!)).toEqual([]);
  });

  test("ends after a week, when it is taken back, and with whoever has made it", async () => {
    const [old, back] = [await invites(anna!.mine, "Maria", ASK), await invites(anna!.mine, "Ben", ASK)];
    there().ways.find(({ way }) => way === there().ways.at(-2)!.way)!.until = TODAY - 1;
    await anna!.mine.takeOff(at, await lineOf("Ben"), { withQuestions: false });
    await letIn(maria!, "Maria", INVITES);
    const theirs = await invites(maria!.mine, "Zoë", ASK);
    await anna!.mine.takeOff(at, await lineOf("Maria"), { withQuestions: false });
    for (const link of [old, back, theirs]) await expect(readInvitation(linkIn(link))).rejects.toThrow("This invitation opens nothing any more.");
    expect(await namesOf(anna!.mine)).toEqual(["owner"]);
  });

  test("brings what whoever has made it can still give when somebody says yes", async () => {
    await letIn(maria!, "Maria", withAllOfIt(MAY.change | MAY.invite));
    const link = await invites(maria!.mine, "Ben", CHANGE);
    await anna!.mine.change(at, await lineOf("Maria"), INVITES);
    expect((await readInvitation(linkIn(link))).may).toBe(ASK);
    await anna!.mine.change(at, await lineOf("Maria"), withAllOfIt(MAY.change | MAY.invite));
    expect((await ben!.mine.sayYes(linkIn(link))).may).toBe(ASK); // what it has lost doesn't come back by itself
    expect((await people(anna!.mine)).all.find(({ name }) => name === "Ben")).toMatchObject({ is: "person", may: ASK, by: await lineOf("Maria") });
  });

  test("is over when whoever has made it can't invite anybody any more, and it stands on no list", async () => {
    await letIn(maria!, "Maria", withAllOfIt(MAY.change | MAY.invite));
    const link = await invites(maria!.mine, "Ben", CHANGE);
    expect((await people(anna!.mine)).all.map(({ is, name, may }) => [is, name, may])).toContainEqual(["invitation", "Ben", CHANGE]);
    await anna!.mine.change(at, await lineOf("Maria"), CHANGE);
    expect(await namesOf(anna!.mine)).toEqual(["owner", "person Maria"]);
    await anna!.mine.change(at, await lineOf("Maria"), withAllOfIt(MAY.change | MAY.invite));
    await expect(ben!.mine.sayYes(linkIn(link))).rejects.toThrow("This invitation opens nothing any more.");
  });

  test("brings what belongs together, also when nobody has said all of it", async () => {
    const link = await invites(anna!.mine, "Maria", MAY.change);
    expect((await readInvitation(linkIn(link))).may).toBe(CHANGE); // to change a map without seeing what people ask there makes no sense
    await maria!.mine.sayYes(linkIn(link));
    await anna!.mine.change(at, await lineOf("Maria"), MAY.manage);
    expect((await people(maria!.mine)).me.may).toBe(MANAGES);
  });

  test("somebody who is on the list already keeps their name, and gets what it allows besides", async () => {
    await letIn(maria!, "Maria", CHANGE);
    await says(maria!.mine, "Who has the last word?");
    expect(await maria!.mine.sayYes(linkIn(await invites(anna!.mine, "Maria M.", LINKS)))).toMatchObject({ name: "Maria", may: CHANGE | LINKS });
    expect((await people(anna!.mine)).all.map(({ name, may, questions }) => [name, may, questions])).toEqual([["", 511, 0], ["Maria", CHANGE | LINKS, 1]]);
    await maria!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
    await expect(anna!.mine.sayYes(linkIn(await invites(anna!.mine, "Me", ASK)))).rejects.toThrow("This map belongs to you already.");
  });

  test("somebody who says yes to several before anybody has looked at the list is on it once, under the first name, and may do all of it", async () => {
    for (const [first, second] of [[READ, CHANGE], [CHANGE, READ], [ASK, ASK], [LINKS, MANAGES], [MANAGES, ASK]] as const) {
      const [who, links] = [somebody(), [await invites(anna!.mine, "Maria", first), await invites(anna!.mine, "Maria M.", second)]];
      for (const link of links) expect(await who.mine.sayYes(linkIn(link))).toMatchObject({ name: "Maria" });
      expect(await newsOf(anna!)).toEqual([{ came: "Maria", may: first | second }]);
      expect((await people(anna!.mine)).all.map(({ name, may }) => [name, may])).toEqual([["", 511], ["Maria", first | second]]);
      expect(await who.mine.get(at)).toEqual({ ...rooms, number: 1 });
      await anna!.mine.takeOff(at, await lineOf("Maria"), { withQuestions: false });
      await newsOf(anna!);
    }
  });

  test("whoever looks after the list, and says yes to one more, still has all their keys right after it", async () => {
    await letIn(maria!, "Maria", MANAGES);
    await letIn(ben!, "Ben", ASK);
    await maria!.mine.sayYes(linkIn(await invites(anna!.mine, "Maria M.", CHANGE)));
    expect([await namesOf(maria!.mine), (await people(maria!.mine)).isAll]).toEqual([["owner", "person Maria", "person Ben"], true]);
  });

  test("to a place that is there: somebody has lost their key, and keeps their name and what they have said. The old key opens nothing any more", async () => {
    const way = await letIn(maria!, "Maria", withAllOfIt(MAY.change | MAY.invite));
    await says(maria!.mine, "Who has the last word?");
    const [again, before] = [somebody(), there().ways.find((one) => one.way === way)!.proof];
    const link = await invites(anna!.mine, "Maria", ASK, way);
    expect(await readInvitation(linkIn(link))).toMatchObject({ name: "Maria", may: ASK, isTheirPlace: true });
    expect(await again.mine.sayYes(linkIn(link))).toMatchObject({ name: "Maria", may: ASK }); // so much as this one says, and no more
    await expect(somebody(maria!.own).mine.get(at)).rejects.toThrow("You don't get in at this map any more.");
    expect((await maria!.mine.look(await maria!.mine.all())).get(at)!.is).toBe("no way in");
    expect((await people(anna!.mine)).all.at(-1)).toMatchObject({ way, name: "Maria", may: ASK, questions: 1 });
    expect(there().ways.find((one) => one.way === way)!.proof).not.toBe(before);
    expect(await pieces(again.mine)).toEqual([["Who has the last word?", "Maria"]]);
  });

  test("the line can break at any moment. Whoever has said yes is on the list then, once", async () => {
    for (const how of ["before", "after"] as const) {
      const who = somebody();
      const link = await invites(anna!.mine, how, ASK);
      hub.break(how, 1, (_, path) => path.endsWith("/yes"));
      const said = await who.mine.sayYes(linkIn(link)).catch((e: Error) => e.message);
      if (typeof said === "string") expect(await who.mine.sayYes(linkIn(link))).toMatchObject({ address: at, may: ASK });
      expect((await namesOf(anna!.mine)).filter((name) => name.endsWith(how))).toEqual([`person ${how}`]);
      expect(await who.mine.get(at)).toEqual({ ...rooms, number: 1 });
    }
  });

  test("while the map gets another key, a yes is said once more with that one", async () => {
    const link = await invites(anna!.mine, "Maria", ASK);
    hub.before = async (_, path) => {
      if (!path.endsWith("/yes")) return;
      hub.before = null;
      await anna!.mine.newLink(at, { name: "For a day", mayAsk: false, until: null });
      await anna!.mine.endLink(at, (await anna!.mine.links(at)).at(-1)!.way, { withQuestions: false });
    };
    await maria!.mine.sayYes(linkIn(link));
    expect([await namesOf(anna!.mine), await maria!.mine.get(at)]).toEqual([["owner", "person Maria"], { ...rooms, number: 1 }]);
  });

  test("two people have never the same name on one list, and nobody can make one for a map of somebody else", async () => {
    await letIn(maria!, "Maria", ASK);
    await expect(invites(anna!.mine, "maria", ASK)).rejects.toThrow("There is a maria on this list already.");
    await expect(invites(maria!.mine, "Ben", ASK)).rejects.toThrow("You can't invite anybody to this map.");
    await expect(invites(ben!.mine, "Zoë", ASK)).rejects.toThrow("isn't an address of yours");
  });
});

describe("who says something at a map [system-map: arrows/here-is-my-question]", () => {
  test("has the name from the list, and whoever comes with a link has none, whatever they type", async () => {
    await letIn(maria!, "Maria", ASK);
    await says(maria!.mine, "Who has the last word?");
    await says(anna!.mine, "I have.");
    const toAsk = (await anna!.mine.usualLink(at, true))!;
    await atTheLink(linkIn(toAsk)).do([{ question: `{ "who": "Maria" }` }], []);
    const all = [["Who has the last word?", "Maria"], ["I have.", "owner"], [`{ "who": "Maria" }`, undefined]];
    for (const who of [anna!.mine, maria!.mine]) expect(await pieces(who)).toEqual(all);
    expect((await atTheLink(linkIn(toAsk)).read())!.pieces.map(({ by }) => by)).toEqual([{ name: "Maria" }, "owner", undefined]);
    await anna!.mine.takeOff(at, await lineOf("Maria"), { withQuestions: false });
    expect(await pieces(anna!.mine)).toEqual(all); // it stays, with the name of whoever has said it
  });

  test("a person takes back their own question, and only whoever may change the map deletes those of others", async () => {
    await letIn(maria!, "Maria", ASK);
    await letIn(ben!, "Ben", CHANGE);
    const [asked] = (await says(maria!.mine, "Who has the last word?"))!;
    const other = (await says(ben!.mine, "And who has the first?"))!.at(-1)!;
    await expect((await maria!.mine.questionsAt(at)).do([{ remove: other.at, answers: 0 }], [])).rejects.toThrow("can take it away");
    await (await maria!.mine.questionsAt(at)).do([{ remove: asked!.at, answers: 0 }], []);
    expect(await pieces(anna!.mine)).toEqual([["And who has the first?", "Ben"]]);
    const [again] = (await says(maria!.mine, "Who has the last word?"))!;
    await (await ben!.mine.questionsAt(at)).do([{ remove: again!.at, answers: 0 }], []);
    expect(await pieces(anna!.mine)).toEqual([["And who has the first?", "Ben"]]);
  });

  test("somebody on the list opens the map in a browser with a window of their own, and no link to it stands there", async () => {
    await letIn(maria!, "Maria", ASK);
    const { link, canAsk } = await maria!.mine.linkToOpen(at);
    expect(link).toMatch(new RegExp(`^${hub.address}/${at}#~[1-9A-HJ-NP-Za-km-z]{22}$`));
    expect(canAsk).toBe(true);
    expect(await openLink(linkIn(link))).toEqual({ sent: { ...rooms, number: 1 }, canAsk: true, canDelete: false, name: "Maria" });
    await atTheLink(linkIn(link), () => maria!.own).do([{ question: "From my browser" }], []);
    expect(await pieces(anna!.mine)).toEqual([["From my browser", "Maria"]]);
    await anna!.mine.change(at, await lineOf("Maria"), CHANGE);
    expect(await openLink(linkIn(link))).toMatchObject({ canAsk: true, canDelete: false, name: "Maria" }); // it stays as it was
    expect(await openLink(linkIn((await maria!.mine.linkToOpen(at)).link))).toMatchObject({ canDelete: true, name: "Maria" });
  });
});

describe("the window in which somebody opens a map from their own list [system-map: parts/links, arrows/open-this-link]", () => {
  const OVER = { cannot: expect.stringContaining("This window has ended.") as string };
  const windowOf = async (who: Somebody) => linkIn((await who.mine.linkToOpen(at)).link);
  const linesThere = (kind: string) => there().ways.filter((line) => line.kind === kind);

  test("stays when the map gets a new key, from their first minute on, and shows what is said after that", async () => {
    await maria!.mine.sayYes(linkIn(await invites(anna!.mine, "Maria", ASK)));
    const [hers, before] = [await windowOf(maria!), there().lock]; // nobody has seen her yes yet
    await newsOf(anna!);
    expect(there()).toMatchObject({ lock: before + 1, isDue: false });
    await says(anna!.mine, "Said with the new key");
    const inIt = atTheLink(hers, () => maria!.own);
    expect((await inIt.read())!.pieces.map(({ text }) => text)).toEqual(["Said with the new key"]);
    await inIt.do([{ question: "From my window" }], []);
    await letIn(ben!, "Ben", ASK); // one more new key, and one more when he goes
    await anna!.mine.takeOff(at, await lineOf("Ben"), { withQuestions: false });
    expect(there().lock).toBeGreaterThan(before + 2);
    expect(await openLink(hers)).toMatchObject({ canAsk: true, canDelete: false, name: "Maria" });
    expect(await pieces(anna!.mine)).toEqual([["Said with the new key", "owner"], ["From my window", "Maria"]]);
  });

  test("also when somebody has let them in who doesn't look after the list, and nobody who does has been there since", async () => {
    await letIn(ben!, "Ben", INVITES);
    await maria!.mine.sayYes(linkIn(await invites(ben!.mine, "Maria", ASK)));
    const hers = await windowOf(maria!);
    await newsOf(anna!);
    expect(await openLink(hers)).toMatchObject({ canAsk: true, name: "Maria" });
  });

  test("the owner's stays, too, also when they give the map to somebody else", async () => {
    await letIn(maria!, "Maria", ASK);
    const [annas, marias] = [await windowOf(anna!), await windowOf(maria!)];
    await anna!.mine.giveTo(at, await lineOf("Maria"), "Anna");
    await maria!.mine.takeIt(at);
    expect(await anna!.mine.giveTo(at, await lineOf("Maria"), "Anna")).toBe("given");
    expect(await openLink(annas)).toMatchObject({ canAsk: true, canDelete: true, name: "Anna" });
    expect(await openLink(marias)).toEqual({ sent: { ...rooms, number: 1 }, canAsk: true, canDelete: false }); // an owner has no name there
  });

  test("has only the keys with which somebody reads and asks, also when its person looks after the list", async () => {
    await letIn(maria!, "Maria", MANAGES);
    for (const [who, has] of [[anna!, ["map", "ask"]], [maria!, ["map", "ask", "name"]]] as const) {
      const { proof, opens } = await itsOwn((await windowOf(who)).window!);
      const line = linesThere("window").find((its) => its.proof === sha256(proof))!;
      const box = (await openBox(at, line.way, there().lock, fromBase64(line.box), opens))!;
      expect(Object.entries(box).flatMap(([what, one]) => (one === null ? [] : [what]))).toEqual(has);
    }
  });

  test("is over when they go, and when they may do less than it. All others stay", async () => {
    await letIn(maria!, "Maria", ASK);
    await letIn(ben!, "Ben", CHANGE);
    const [annas, marias, bens] = [await windowOf(anna!), await windowOf(maria!), await windowOf(ben!)];
    await anna!.mine.change(at, await lineOf("Ben"), ASK);
    expect(await Promise.all([annas, marias, bens].map(openLink))).toEqual([expect.objectContaining({ canDelete: true }), expect.objectContaining({ name: "Maria" }), OVER]);
    await anna!.mine.takeOff(at, await lineOf("Maria"), { withQuestions: false });
    expect(await openLink(marias)).toEqual(OVER);
    expect(await openLink(annas)).toMatchObject({ canDelete: true });
    expect(linesThere("window")).toHaveLength(1);
  });

  test("gets the next key only when its person has made it. So nobody else gets one, also together with the hub", async () => {
    await letIn(maria!, "Maria", ASK);
    await letIn(ben!, "Ben", READ);
    const [hers, his] = [await windowOf(maria!), await windowOf(ben!)];
    const [marias, bens] = linesThere("window");
    const keys = (await openList(at, there() as never, await ownAt(ben!.own, hub.address, at)))!.keys;
    const bensSecret = await itsOwn(his.window!);
    // the hub shows a line of Ben's as if it were Maria's, once as she has made hers and once as he has made his own
    for (const knows of [byChance(OWN), (await ownAt(ben!.own, hub.address, at)).opens.knows]) {
      const line = { ...bens!, kind: "window", by: marias!.by, name: "", day: "", questions: 0, may: ASK, open: bensSecret.open, knows: bensSecret.opens.knows } as WayIn;
      Object.assign(bens!, await lineFor(at, line, keys, there().lock, { knows, name: "Maria" }), { belongs: marias!.by });
      there().isDue = true;
      await newsOf(anna!);
      expect(linesThere("window")).toHaveLength(1);
      expect([await openLink(hers), await openLink(his)]).toEqual([expect.objectContaining({ name: "Maria" }), OVER]);
      there().ways.push(bens!);
    }
  });

  test("has a card that says it is one. Its person can write something else there, and gets nothing by that, also together with the hub", async () => {
    await letIn(maria!, "Maria", ASK);
    const hers = await windowOf(maria!);
    const [[line], own, its] = [linesThere("window"), await ownAt(maria!.own, hub.address, at), await itsOwn(hers.window!)];
    const [each, halves] = [{ may: ASK, until: TODAY + 7, name: "Maria", day: "2026-12-31" }, { open: its.open, knows: its.opens.knows }];
    const cards: Card[] = [{ ...each, ...halves, kind: "window" }, { ...each, ...halves, kind: "person" }, { ...each, kind: "link", secret: byChance(KEY) }, { ...each, kind: "invitation", secret: byChance(OWN), from: "Maria", called: "Room booking", place: null }];
    for (const card of cards) {
      const { half } = (await openList(at, there() as never, own))!.keys; // it is another one with each key of the map
      const locked = await lock(textOfCard(card), { open: half!, knows: await saysItsMine(own.opens.knows) }, `${at}/${line!.way}`, A_PIECE);
      Object.assign(there(), { ways: [...there().ways.filter(({ way }) => way !== line!.way), { ...line!, card: inBase64(locked) }], isDue: true });
      await newsOf(anna!);
      expect([card.kind, there().isDue, there().ways.some(({ way }) => way === line!.way)]).toEqual([card.kind, false, card.kind === "window"]);
    }
  });
});

describe("what each one may do [system-map: parts/links]", () => {
  test("whoever may change the map sends the next version to the same links, and what somebody else has sent is never written over", async () => {
    await letIn(maria!, "Maria", CHANGE);
    expect(await maria!.mine.send(at, "Room booking", later, { instead: 1 })).toEqual({ link: null, number: 2 }); // she knows no link to it
    expect(await openLink(linkIn(toRead))).toMatchObject({ sent: { ...later, number: 2 } });
    await expect(anna!.mine.send(at, "Room booking", rooms, { instead: 1 })).rejects.toThrow("Something else stands there by now");
    expect(await anna!.mine.get(at)).toEqual({ ...later, number: 2 });
    expect((await anna!.mine.look(await anna!.mine.all())).get(at)).toMatchObject({ is: "as sent", number: 2 });
  });

  test("somebody loses the right to change the map while they work on it. Nothing goes, and they read that nothing of theirs is lost", async () => {
    await letIn(maria!, "Maria", CHANGE);
    await maria!.mine.look(await maria!.mine.all());
    await anna!.mine.change(at, await lineOf("Maria"), ASK);
    await expect(maria!.mine.send(at, "Room booking", later, { instead: 1 })).rejects.toThrow("You can't change this map. Whoever looks after the list of this map can allow it. Nothing was sent, and what you have changed stays in your folder.");
    expect(await maria!.mine.get(at)).toEqual({ ...rooms, number: 1 });
  });

  test("whoever looks after the list, and hears from the hub that they don't any more, sees only their own part", async () => {
    await letIn(maria!, "Maria", MANAGES);
    await letIn(ben!, "Ben", ASK);
    await knowTheirProofs(maria!);
    (await rowOf(maria!)).may = ASK;
    expect([await namesOf(maria!.mine), (await people(maria!.mine)).isAll]).toEqual([["person Maria"], false]);
  });

  test("a hub that gives the owner a last day, or says that they may do less, changes nothing about that", async () => {
    const guests = (await anna!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null }))!;
    const says = (line: { kind: string }) => ({ ...line, ...(line.kind === "owner" && { until: TODAY - 1, may: MAY.read }) });
    hub.lies = (_, path, [status, what, headers]) => [status, path.endsWith("/ways") && "ways" in what ? { ...what, ways: (what.ways as { kind: string }[]).map(says) } : what, headers ?? {}];
    await anna!.mine.endLink(at, (await anna!.mine.links(at)).at(-1)!.way, { withQuestions: false });
    hub.lies = null;
    expect([there().ways.map(({ kind, until }) => [kind, until]), there().lock, there().isDue]).toEqual([[["owner", null], ["link", null]], 2, false]); // so the map has its new key
    expect(await openLink(linkIn(guests))).toEqual({ cannot: expect.any(String) });
  });

  test("whoever may make links sees their own ones, and whoever looks after the list sees who has made each", async () => {
    await maria!.mine.sayYes(linkIn(await invites(anna!.mine, "Maria", LINKS)));
    const link = (await maria!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null }))!;
    expect(await openLink(linkIn(link))).toMatchObject({ canAsk: true });
    expect((await maria!.mine.links(at)).map(({ name, by }) => [name, by])).toEqual([["For the guests", undefined]]);
    expect((await anna!.mine.links(at)).map(({ name, by }) => [name, by])).toEqual([["", undefined], ["For the guests", "Maria"]]);
    await maria!.mine.endLink(at, (await maria!.mine.links(at))[0]!.way, { withQuestions: false });
    expect([await openLink(linkIn(link)), there().isDue]).toEqual([{ cannot: expect.any(String) }, true]); // she can't give the map another key
    await anna!.mine.people(at);
    expect(there().isDue).toBe(false);
    await expect(maria!.mine.endLink(at, (await anna!.mine.links(at))[0]!.way, { withQuestions: false })).rejects.toThrow("Only whoever looks after the list of this map can do that");
  });

  test("whoever was let in by somebody who doesn't look after the list makes links as soon as somebody who does has been there", async () => {
    await letIn(maria!, "Maria", LINKS | INVITES);
    await ben!.mine.sayYes(linkIn(await invites(maria!.mine, "Ben", LINKS)));
    const guests = { name: "For the guests", mayAsk: true, until: null };
    await expect(ben!.mine.newLink(at, guests)).rejects.toThrow("You are new on it");
    expect(await ben!.mine.get(at)).toEqual({ ...rooms, number: 1 });
    await anna!.mine.people(at);
    expect(await openLink(linkIn((await ben!.mine.newLink(at, guests))!))).toMatchObject({ canAsk: true });
  });

  test("whoever looks after the list lets others in and ends links, and everybody else still gets in, the owner too", async () => {
    await letIn(maria!, "Maria", MANAGES);
    await letIn(ben!, "Ben", ASK, maria!);
    expect([await namesOf(maria!.mine), (await people(maria!.mine)).isAll]).toEqual([["owner", "person Maria", "person Ben"], true]);
    await maria!.mine.endLink(at, (await maria!.mine.links(at))[0]!.way, { withQuestions: false });
    expect(await openLink(linkIn(toRead))).toHaveProperty("cannot");
    for (const who of [anna!, maria!, ben!]) expect(await who.mine.get(at)).toEqual({ ...rooms, number: 1 });
    await maria!.mine.change(at, await lineOf("Ben"), LINKS);
    expect((await people(ben!.mine)).me).toEqual({ is: "person", may: LINKS });
    const own = await ownAt(anna!.own, hub.address, at);
    expect((await openList(at, there() as never, own))?.ways.length ?? there().ways.length).toBe(3);
  });

  test("nobody gives more than they have, and what is strong only the owner gives", async () => {
    await letIn(maria!, "Maria", MANAGES);
    await letIn(ben!, "Ben", ASK);
    const way = await lineOf("Ben");
    for (const may of [INVITES, MANAGES]) await expect(maria!.mine.change(at, way, may)).rejects.toThrow("Only whoever the map belongs to can let somebody invite others");
    await expect(invites(maria!.mine, "Zoë", INVITES)).rejects.toThrow("Only whoever the map belongs to");
    await expect(maria!.mine.giveTo(at, way, "Anna")).rejects.toThrow("Only whoever the map belongs to can give it to somebody else.");
    await anna!.mine.change(at, await lineOf("Maria"), INVITES);
    await expect(invites(maria!.mine, "Zoë", CHANGE)).rejects.toThrow("Nobody can allow others what they may not do themselves.");
    await expect(maria!.mine.change(at, way, READ)).rejects.toThrow("Only whoever looks after the list of this map can do that.");
    await expect(maria!.mine.takeBack([at])).resolves.toEqual({ gone: [], but: expect.stringContaining("You can't take the map back.") });
  });
});

describe("somebody goes", () => {
  test("they open no later version, also with everything that the hub has. Whom they have let in stays, and whoever looks after the list hears which links they know", async () => {
    await letIn(maria!, "Maria", MANAGES);
    await letIn(ben!, "Ben", ASK, maria!);
    await maria!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
    const knew = (await openList(at, there() as never, await ownAt(maria!.own, hub.address, at)))!;
    const opensNow = async () => "text" in (await unlock(new Uint8Array(there().locked), knew.keys.map));
    const herBox = async () => Promise.all(there().ways.map(async ({ way, box }) => openBox(at, way, there().lock, fromBase64(box), (await ownAt(maria!.own, hub.address, at)).opens)));
    expect([await opensNow(), (await herBox()).filter(Boolean).length]).toEqual([true, 1]); // as long as she is there
    expect(await anna!.mine.takeOff(at, await lineOf("Maria"), { withQuestions: false })).toEqual({ but: null, letIn: ["Ben"], knew: ["", "For the guests"] });
    expect([await namesOf(anna!.mine), anna!.heard.splice(0)]).toEqual([["owner", "person Ben"], []]); // and it is no news to her
    await anna!.mine.send(at, "Room booking", later, { instead: 1 });
    expect(await ben!.mine.get(at)).toEqual({ ...later, number: 2 });
    expect((await maria!.mine.look(await maria!.mine.all())).get(at)!.is).toBe("no way in");
    await expect(maria!.mine.get(at)).rejects.toThrow("You don't get in at this map any more."); // the hub has lost nothing
    // Maria has the tables of the hub, too, and everything that she knew: her own key, the key of the older list, and what stood on every card
    const { locked, ways, lock } = there();
    const itsOwn = await ownAt(maria!.own, hub.address, at);
    for (const key of [knew.keys.map, knew.keys.list!, ...Object.values(knew.keys.ask)]) expect(await unlock(new Uint8Array(locked), key)).toHaveProperty("cannot");
    for (const { way, box } of ways) {
      expect(await openBox(at, way, lock, fromBase64(box), itsOwn.opens)).toBeNull();
      for (const its of knew.ways) if ("knows" in its) expect(await unlock(fromBase64(box), { closed: itsOwn.opens.closed, knows: its.knows }, `${at}/${way}/${lock}`, A_PIECE)).toHaveProperty("cannot");
    }
  });

  test("everybody can take themselves off, but for the owner. The next one who looks after the list hears of it, with the links that they know", async () => {
    await letIn(maria!, "Maria", LINKS);
    await maria!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null }); // nobody else has looked since
    await maria!.mine.leave(at);
    expect([await maria!.mine.all(), maria!.files.has(at)]).toEqual([[], false]);
    expect(await newsOf(anna!)).toEqual([{ gone: "Maria", knew: ["For the guests"] }]);
    expect(await newsOf(anna!)).toEqual([]);
    await expect(anna!.mine.leave(at)).rejects.toThrow("This map is yours.");
  });

  test("when the hub doesn't answer, nobody has gone: they stay on that list, and the map stays on theirs", async () => {
    await letIn(maria!, "Maria", ASK);
    const heal = hub.break("before", Infinity, (_, path) => path.startsWith(`/api/maps/${at}`));
    await expect(maria!.mine.leave(at)).rejects.toThrow("The hub doesn't answer.");
    heal();
    expect([(await maria!.mine.all()).map(({ name }) => name), await namesOf(anna!.mine)]).toEqual([["Room booking"], ["owner", "person Maria"]]);
  });

  test("whoever was taken off finds out, and can leave it behind on their own list", async () => {
    await letIn(maria!, "Maria", ASK);
    await anna!.mine.takeOff(at, await lineOf("Maria"), { withQuestions: false });
    expect(await people(maria!.mine).catch(() => null)).toBeNull();
    await maria!.mine.leave(at);
    expect(await maria!.mine.all()).toEqual([]);
  });

  test("when the owner takes the map back, nobody gets in any more", async () => {
    await letIn(maria!, "Maria", ASK);
    await anna!.mine.takeBack([at]);
    expect((await maria!.mine.look(await maria!.mine.all())).get(at)!.is).toBe("no way in");
    await expect(maria!.mine.send(at, "Room booking", later, { instead: null })).rejects.toThrow("You don't get in at this map any more.");
  });
});

describe("the map gets another owner", () => {
  test("the owner offers it, the other one says that they take it, and then it is theirs. Every link goes on, and what was said keeps its names", async () => {
    const way = await letIn(maria!, "Maria", CHANGE);
    await says(anna!.mine, "By whoever had it first");
    await says(maria!.mine, "By Maria");
    await expect(maria!.mine.takeIt(at)).rejects.toThrow("Nobody wants to give this map to you.");
    await anna!.mine.invite(at, { name: "Ben", may: ASK, from: "Anna", called: "Room booking", place: null }); // so she has a name
    await expect(anna!.mine.giveTo(at, way, "ben")).rejects.toThrow("There is a ben on this list already, and you would stand there with the same name.");
    expect(await anna!.mine.giveTo(at, way, "Anna")).toBe("offered");
    expect(await anna!.mine.giveTo(at, way, "Anna")).toBe("offered"); // nobody gets it who hasn't said so
    expect((await people(anna!.mine)).all.find((its) => its.way === way)!.takesIt).toBe("asked");
    await maria!.mine.takeIt(at);
    await maria!.mine.takeIt(at);
    const now = await people(anna!.mine);
    expect([now.all.find((its) => its.way === way)!.takesIt, anna!.heard.splice(0)]).toEqual(["yes", [{ takes: "Maria" }]]);
    await somebody(anna!.own).mine.newLink(at, { name: "For the guests", mayAsk: false, until: null }); // on another computer
    expect(await newsOf(anna!)).toEqual([]); // she has heard it
    expect(await anna!.mine.giveTo(at, way, "Anna")).toBe("given");
    expect((await people(maria!.mine)).all.map(({ is, name, may }) => [is, name, may])).toEqual([["person", "Anna", 383], ["owner", "Maria", 511], ["invitation", "Ben", ASK]]);
    expect([(await people(maria!.mine)).me, (await people(anna!.mine)).me]).toEqual([{ is: "owner", may: 511 }, { is: "person", may: 383 }]);
    for (const { mine } of [anna!, maria!]) await mine.look(await mine.all());
    expect([(await anna!.mine.all()).map(({ as }) => as), (await maria!.mine.all()).map(({ as }) => as)]).toEqual([["Anna"], [undefined]]); // and each of their own lists says so
    expect(await openLink(linkIn(toRead))).toMatchObject({ sent: { ...rooms, number: 1 } });
    expect(await pieces(maria!.mine)).toEqual([["By whoever had it first", "Anna"], ["By Maria", "owner"]]);
    expect(await maria!.mine.send(at, "Room booking", later, { instead: 1 })).toMatchObject({ number: 2 });
    await maria!.mine.takeOff(at, (await people(maria!.mine)).all.find(({ name }) => name === "Anna")!.way, { withQuestions: false });
    expect((await anna!.mine.look(await anna!.mine.all())).get(at)!.is).toBe("no way in");
    expect(await maria!.mine.get(at)).toEqual({ ...later, number: 2 });
  });
});

describe("a map is offered", () => {
  test("to one at a time. Whoever offers it to the next one doesn't offer it to the first one any more", async () => {
    const [marias, bens] = [await letIn(maria!, "Maria", ASK), await letIn(ben!, "Ben", ASK)];
    await anna!.mine.giveTo(at, marias, "Anna");
    await maria!.mine.takeIt(at);
    expect(await anna!.mine.giveTo(at, bens, "Anna")).toBe("offered");
    expect((await people(anna!.mine)).all.map(({ name, takesIt }) => [name, takesIt])).toEqual([["", undefined], ["Maria", undefined], ["Ben", "asked"]]);
    await expect(maria!.mine.takeIt(at)).rejects.toThrow("Nobody wants to give this map to you.");
  });
});

describe("a map at another hub than their own one", () => {
  test("stands on their own list all the same, and the pass for their own hub never goes there", async () => {
    const own = await aHub({ pass: "ours" });
    const files = new Map<string, string>();
    const memory: Memory = { all: async () => [...files.keys()], read: async (its) => files.get(its) ?? null, keep: async (its, text) => void (text === null ? files.delete(its) : files.set(its, text)) };
    const zoe = newKey();
    const there = (its = memory) => whatIsMine(zoe, { address: own.address, pass: "ours" }, { memory: its, day: () => "2026-12-31" });
    await there().sayYes(linkIn(await invites(anna!.mine, "Zoë", CHANGE)));
    const elsewhere = there({ all: async () => [], read: async () => null, keep: async () => {} }); // another computer, which knows only the list
    for (const mine of [there(), elsewhere]) {
      const all = await mine.all();
      expect(all.map(({ address, as, hub: its }) => [address, as, its])).toEqual([[at, "Zoë", hub.address]]);
      expect((await mine.look(all)).get(at)).toMatchObject({ is: "as sent", may: CHANGE });
    }
    expect(await elsewhere.send(at, "Room booking", later, { instead: 1 })).toMatchObject({ number: 2 });
    expect(await there().linkToOpen(at)).toMatchObject({ link: expect.stringMatching(new RegExp(`^${hub.address}/${at}#~`)) });
    expect(hub.heard.filter(({ headers }) => headers["hub-pass"] !== undefined)).toEqual([]);
    expect(own.heard.filter(({ path }) => path.includes(at))).toEqual([]);
    await own.close();
  });

  test("nobody says yes to an invitation from there with the address of a map that they know at the right one, and that hub hears nothing of theirs", async () => {
    await letIn(ben!, "Ben", CHANGE);
    await letIn(maria!, "Maria", CHANGE);
    const stranger = await aHub();
    const shows = new Set<string>();
    stranger.before = () => void stranger.heard.forEach(({ headers }) => shows.add(sha256(headers.authorization?.slice(7) ?? "")));
    /** Whoever looks after the list has made it here, and takes all of it to a hub of their own. */
    const from = async (name: string) => {
      const link = linkIn(await invites(anna!.mine, name, READ));
      stranger.there.set(`maps/${at}`, structuredClone(there()));
      return { ...link, hub: stranger.address };
    };
    const invitation = await from("Somebody");
    await anna!.mine.giveTo(at, await lineOf("Ben"), "Anna");
    await ben!.mine.takeIt(at);
    await anna!.mine.giveTo(at, await lineOf("Ben"), "Anna"); // so she has made this address, and is a person there now
    expect((await people(anna!.mine)).me.is).toBe("person");
    await anna!.mine.leave(at); // and here she isn't any more, so nothing but the address says that it was hers
    for (const who of [anna!, ben!, maria!, somebody(maria!.own)]) {
      const before = await who.mine.all();
      await expect(who.mine.sayYes(invitation)).rejects.toThrow(`This invitation leads to ${new URL(stranger.address).host}, and you know this map at ${new URL(hub.address).host}.`);
      expect(await who.mine.all()).toEqual(before);
    }
    for (const own of [anna!, ben!, maria!].map((who) => who.own)) for (const its of [hub, stranger]) expect(shows).not.toContain(sha256((await ownAt(own, its.address, at)).proof));
    expect(stranger.heard.every(({ method }) => method === "GET")).toBe(true);
    expect(await ben!.mine.get(at)).toEqual({ ...rooms, number: 1 });
    await somebody().mine.sayYes(invitation); // whoever doesn't know this map can't tell
    await stranger.close();
  });
});

describe("somebody whom others have let in writes what no app would write, and the hub can't see it [system-map: parts/links]", () => {
  const long = (letters: number) => Array.from({ length: Math.ceil(letters / 44) }, () => byChance(OWN)).join(""); // by chance, so nothing packs it
  const NOBODYS = inLetters(new Uint8Array(32)); // nobody can lock anything with this half
  const place = () => ({ hub: { address: hub.address }, kind: "maps", address: at }) as const;
  const day = "2026-12-31";

  /** Maria puts a way in on the list whose card says something else than the line. */
  async function puts(way: WayIn, other: Partial<WayIn> & { secret?: string }): Promise<void> {
    const own = await ownAt(maria!.own, hub.address, at);
    const { keys } = (await openList(at, there() as never, own))!;
    const line = await lineFor(at, way, keys, there().lock, { name: "Maria", knows: own.opens.knows });
    const key = "open" in way ? { open: keys.half!, knows: await saysItsMine(own.opens.knows) } : keys.cards!;
    const card = inBase64(await lock(textOfCard({ ...way, ...other } as WayIn), key, `${at}/${way.way}`, A_PIECE));
    expect(await putWay(place(), own.proof, { ...line, card }, there().lock)).toBe(true);
  }
  /** The owner does something for which the whole list is written once more, and sends a later version. And whoever was there before is still there. */
  async function goesOn(): Promise<void> {
    await anna!.mine.newLink(at, { name: "One more", mayAsk: true, until: null });
    await anna!.mine.endLink(at, (await anna!.mine.links(at)).find(({ name }) => name === "One more")!.way, { withQuestions: false });
    await anna!.mine.send(at, "Room booking", later, { instead: there().number });
    for (const who of [maria!, ben!]) expect((await who.mine.get(at)).map).toEqual(later.map);
  }
  const hers = async () => (await openList(at, there() as never, await ownAt(maria!.own, hub.address, at)))!.me.way;
  const bensPlace = async () => (await openList(at, there() as never, await ownAt(ben!.own, hub.address, at)))!.me.way;

  test.each<[what: string, may: () => number, made: () => Promise<WayIn>, other: () => Promise<Partial<WayIn> & { secret?: string }>]>([
    ["a link with which nobody can read", () => LINKS, async () => aLink({ by: await hers(), may: ASK, until: null, name: "", day, secret: byChance(KEY) }), async () => ({ may: MAY.ask })],
    ["a link with a name that is longer than any", () => LINKS, async () => aLink({ by: await hers(), may: ASK, until: null, name: "", day, secret: byChance(KEY) }), async () => ({ name: long(1_200) })],
    ["a link with a last day that stands in no calendar", () => LINKS, async () => aLink({ by: await hers(), may: ASK, until: 9e15, name: "", day, secret: byChance(KEY) }), async () => ({})],
    ["a link with such a day only on its card", () => LINKS, async () => aLink({ by: await hers(), may: ASK, until: null, name: "", day, secret: byChance(KEY) }), async () => ({ until: 9e15 })],
    ["a link with the secret of another one", () => LINKS, async () => aLink({ by: await hers(), may: ASK, until: null, name: "", day, secret: byChance(KEY) }), async () => ({ secret: byChance(KEY) })],
    ["a window in which nobody can read", () => READ, async () => aWindow({ by: await hers(), may: READ, until: TODAY + 7, day, secret: byChance(KEY) }), async () => ({ may: MAY.ask })],
    ["a window for which nobody can lock anything", () => READ, async () => aWindow({ by: await hers(), may: READ, until: TODAY + 7, day, secret: byChance(KEY) }), async () => ({ open: NOBODYS })],
    ["a browser for which nobody can lock anything", () => ASK, async () => aBrowser({ by: await hers(), may: ASK, until: TODAY + 30, day, secret: byChance(KEY) }), async () => ({ open: NOBODYS })],
  ])("%s keeps nobody from looking after the list", async (_, may, made, other) => {
    await letIn(ben!, "Ben", ASK);
    await letIn(maria!, "Maria", may());
    await puts(await made(), await other());
    for (const { until } of await anna!.mine.links(at)) expect(until === null || new Date(until * 86_400_000).getFullYear() < 10_000).toBe(true); // somebody can read it
    await goesOn();
  });

  const anInvite = async (may: number) => anInvitation({ name: "Ines", may, by: await hers(), until: TODAY + 7, day, secret: byChance(OWN), from: "Maria", called: "Room booking", place: null });
  test.each<[what: string, other: () => Promise<Partial<WayIn> & { secret?: string }>]>([
    ["with which nobody can read", async () => ({ may: MAY.ask })],
    ["with half of what goes together", async () => ({ may: ASK | MAY.change })],
    ["with a name that is longer than any", async () => ({ name: long(1_200) })],
    ["with a map that is called something endless", async () => ({ called: long(1_200) }) as Partial<WayIn>],
    ["from a day that is none", async () => ({ day: "some day" })],
    ["to the place of somebody else", async () => ({ place: await bensPlace() }) as Partial<WayIn>],
    ["with the secret of another one", async () => ({ secret: byChance(OWN) })],
  ])("an invitation %s keeps nobody from looking after the list, and whoever has said yes to it loses no place", async (_, other) => {
    await letIn(ben!, "Ben", ASK);
    await letIn(maria!, "Maria", withAllOfIt(MAY.change | MAY.invite));
    for (const who of [null, somebody(), ben!]) {
      const its = (await anInvite(CHANGE)) as WayIn & { secret: string };
      await puts(its, await other());
      if (who) await who.mine.sayYes(linkIn(`${hub.address}/${at}#${its.secret}`));
      await goesOn();
      for (const { day } of (await people(anna!.mine)).all) expect(day).toMatch(/^(\d{4}-\d\d-\d\d)?$/);
      for (const { name, way } of (await people(anna!.mine)).all.filter((one) => !["", "Maria", "Ben"].includes(one.name))) expect([name.length, await anna!.mine.takeOff(at, way, { withQuestions: false }).then(() => "gone")]).toEqual([expect.toBeOneOf([...Array(61).keys()]), "gone"]);
    }
  });

  test.each<[what: string, its: () => { day?: string; open?: string }, comes: boolean]>([
    ["a key for which nobody can lock anything", () => ({ open: NOBODYS }), false],
    ["a day that is none", () => ({ day: long(900) }), true],
  ])("a yes with %s keeps nobody from looking after the list", async (_, its, comes) => {
    await letIn(ben!, "Ben", ASK);
    await letIn(maria!, "Maria", ASK);
    const [{ secret }, who] = [linkIn(await invites(anna!.mine, "Ines", ASK)), somebody()];
    const [line, { proof, opens }, own, { day: on = day, open }] = [there().ways.find(({ kind }) => kind === "invitation")!, await madeOf(secret), await ownAt(who.own, hub.address, at), its()];
    const box = (await openBox(at, line.way, there().lock, fromBase64(line.box), opens))!;
    const yes = await saysTheirYes(at, there().lock, { box, secret }, { to: line.way, before: null, own, day: on, may: ASK });
    const other = open ? await saysTheirYes(at, there().lock, { box: { ...box }, secret }, { to: line.way, before: null, own: { ...own, open: (await itsOwn(byChance(KEY))).open }, day: on, may: ASK }) : yes;
    const answer = open ? inBase64(await lock(JSON.stringify({ proof: sha256(own.proof), open, knows: own.opens.knows, day: on }), { open: box.half!, knows: await saysYes(secret) }, `${at}/${line.way}/${there().lock}/answer`, A_PIECE)) : other.answer;
    expect(await sayYes(place(), proof, { ...yes, answer, lock: there().lock, may: ASK })).not.toBeNull();
    expect(await newsOf(anna!)).toEqual([comes ? { came: "Ines", may: ASK } : { unread: "Ines" }]);
    expect((await people(anna!.mine)).all.map(({ name, day }) => [name, day]).filter(([name]) => name === "Ines")).toEqual(comes ? [["Ines", ""]] : []);
    await goesOn();
  });
});

describe("the hub is wrong, or lies", () => {
  test("it can't give the place of one person to another, also when that one helps it, and also before anybody has looked at the list", async () => {
    for (const hasSeenHer of [true, false]) {
      const [her, him] = [somebody(), somebody()];
      const [toHer, toHim] = [linkIn(await invites(anna!.mine, "Maria", MANAGES)), linkIn(await invites(anna!.mine, "Ben", ASK))];
      await her.mine.sayYes(toHer);
      if (hasSeenHer) await newsOf(anna!);
      const [hers, his] = (["person", "invitation"] as const).map((is) => there().ways.find(({ kind }) => kind === is)!);
      const box = (await openBox(at, his!.way, there().lock, fromBase64(his!.box), (await madeOf(toHim.secret)).opens))!;
      const yes = await saysTheirYes(at, there().lock, { box, secret: toHim.secret }, { to: hers!.way, before: null, own: await ownAt(him.own, hub.address, at), day: "2026-12-31", may: ASK }); // he locks it for her place
      Object.assign(hers!, { proof: sha256(yes.shows), box: yes.box, since: [...hers!.since, { yes: yes.answer, way: his!.way, by: his!.by, card: his!.card }] });
      Object.assign(there(), { ways: there().ways.filter((one) => one !== his), changes: there().changes + 1, isDue: true });
      expect(await newsOf(anna!)).toContainEqual({ unread: "Maria" });
      expect(await namesOf(anna!.mine)).toEqual(["owner"]);
      expect(there().ways.map(({ proof }) => proof)).not.toContain(sha256(yes.shows)); // and his key opens nothing there
    }
  });

  test("it can give nobody more than stands on their card, and nobody a place", async () => {
    await letIn(maria!, "Maria", ASK);
    await knowTheirProofs(maria!);
    const row = await rowOf(maria!);
    for (const [says, counts] of [[MANAGES, ASK], [READ, READ]] as const) {
      row.may = says;
      expect((await people(anna!.mine)).all.find(({ name }) => name === "Maria")!.may).toBe(counts); // what both of them say
    }
    const stranger = byChance(OWN);
    there().ways.push({ ...row, way: byChance(KEY), belongs: row.way, proof: sha256(stranger), may: ASK });
    there().ways.push({ ...there().ways[0]!, way: byChance(KEY), proof: sha256(byChance(OWN)) });
    await anna!.mine.change(at, await lineOf("Maria"), READ); // the list is written anew
    expect(there().ways.map(({ kind, may }) => [kind, may])).toEqual([["owner", 511], ["link", 1], ["person", READ]]);
  });

  test("a yes that nobody has said is none. Whoever looks after the list reads whom they have to invite again, also when the hub says that nothing is to do", async () => {
    for (const [name, lies] of [["Maria", null], ["Ben", nothingIsDue]] as const) {
      await somebody().mine.sayYes(linkIn(await invites(anna!.mine, name, ASK)));
      there().ways.at(-1)!.proof = sha256(byChance(OWN)); // the hub has put itself there
      hub.lies = lies;
      expect(await newsOf(anna!)).toEqual([{ unread: name }]);
      expect(await namesOf(anna!.mine)).toEqual(["owner"]);
      expect(there().ways.map(({ kind }) => kind)).toEqual(["owner", "link"]);
    }
  });

  /** Maria writes an invitation that no app would write, and the hub helps her. */
  async function forges(name: string, place: string | null = null): Promise<string> {
    const { keys, me } = (await openList(at, there() as never, await ownAt(maria!.own, hub.address, at)))!;
    const secret = byChance(OWN);
    const line = await lineFor(at, anInvitation({ name, may: MANAGES, by: me.way, until: TODAY + 7, day: "2026-12-31", secret, from: "Maria", called: "Room booking", place }), keys, there().lock);
    there().ways.push({ ...line, may: MANAGES, lock: there().lock, came: ++there().changes, seen: 0, since: [] });
    there().ways.find((way) => way.way === me.way)!.may = MANAGES;
    return `${hub.address}/${at}#${secret}`;
  }

  const helps = () => there().ways.filter(({ kind }) => kind === "person").forEach((way) => (way.may = MANAGES));

  test("whoever makes an invitation and writes more onto its card than they can give gives nothing by it", async () => {
    await letIn(maria!, "Maria", INVITES);
    await ben!.mine.sayYes(linkIn(await forges("Ben")));
    helps();
    expect((await people(anna!.mine)).all.find(({ name }) => name === "Ben")!.may).toBe(ASK);
  });

  test("nor when they look after the list: what is strong comes only from the owner", async () => {
    await letIn(maria!, "Maria", MANAGES);
    await ben!.mine.sayYes(linkIn(await forges("Ben")));
    helps();
    expect((await people(anna!.mine)).all.find(({ name }) => name === "Ben")!.may).toBe(CHANGE | MAY.link);
  });

  test("nor when nobody has looked at the list since they came themselves, whatever the order in which the hub shows it", async () => {
    for (const isTurned of [false, true]) {
      const [zoe, ines] = [somebody(), somebody()];
      maria = zoe;
      await zoe.mine.sayYes(linkIn(await invites(anna!.mine, `Zoe ${isTurned}`, INVITES)));
      await ines.mine.sayYes(linkIn(await forges(`Ines ${isTurned}`)));
      helps();
      if (isTurned) there().ways.reverse();
      expect((await people(anna!.mine)).all.find(({ name }) => name === `Ines ${isTurned}`)!.may).toBe(ASK);
    }
  });

  test("nor when they say yes to it themselves", async () => {
    await letIn(maria!, "Maria", INVITES);
    await maria!.mine.sayYes(linkIn(await forges("Maria once more")));
    helps();
    expect((await people(anna!.mine)).all.map(({ is, name, may }) => [is, name, may])).toEqual([["owner", "", 511], ["person", "Maria", INVITES]]);
  });

  test("whoever has said yes stays, also when nobody can read any more with which key the one comes who has let them in", async () => {
    await letIn(maria!, "Maria", withAllOfIt(MAY.change | MAY.invite));
    await knowTheirProofs(maria!);
    await ben!.mine.sayYes(linkIn(await invites(maria!.mine, "Ben", CHANGE)));
    Object.assign(await rowOf(maria!), { proof: sha256(byChance(OWN)), since: [{ key: inBase64(new Uint8Array(200)) }] });
    expect(await newsOf(anna!)).toEqual([{ came: "Ben", may: CHANGE }, { gone: "Maria", knew: [] }, { unread: "Maria" }]);
    expect((await people(ben!.mine)).me.may).toBe(CHANGE);
  });

  test("nobody gets the place of somebody else from whoever doesn't look after the list, because there they would speak under that name", async () => {
    await letIn(maria!, "Maria", INVITES);
    const way = await letIn(ben!, "Ben", ASK);
    await somebody().mine.sayYes(linkIn(await forges("Ben", way)));
    expect(await newsOf(anna!)).toEqual([{ gone: "Ben", knew: [] }, { unread: "Ben" }]); // so she invites the real one again
    expect(await namesOf(anna!.mine)).toEqual(["owner", "person Maria"]);
  });

  test("nobody makes themselves the owner, also when they write the cards", async () => {
    await letIn(maria!, "Maria", MANAGES);
    await knowTheirProofs(maria!);
    const row = await rowOf(maria!);
    const { keys, ways } = (await openList(at, there() as never, await ownAt(maria!.own, hub.address, at)))!;
    const hers = ways.find(({ way }) => way === row.way)!;
    Object.assign(row, await lineFor(at, { ...hers, kind: "owner", may: MAY.own } as typeof hers, keys, there().lock), { may: 511 });
    expect((await openList(at, there() as never, await ownAt(anna!.own, hub.address, at)))!.ways.filter(({ kind }) => kind !== "link").map(({ kind, name }) => [kind, name])).toEqual([["owner", ""]]);
  });

  test("an older box never passes for a newer one", async () => {
    await letIn(maria!, "Maria", ASK);
    await knowTheirProofs(maria!);
    const [{ way, box }, lock, { opens }] = [await rowOf(maria!), there().lock, await ownAt(maria!.own, hub.address, at)];
    expect(await openBox(at, way, lock, fromBase64(box), opens)).not.toBeNull();
    expect(await openBox(at, way, lock + 1, fromBase64(box), opens)).toBeNull();
  });

  test("it hears no name, no key, and nothing of what an invitation says", async () => {
    const link = await invites(anna!.mine, "Maria", LINKS);
    await maria!.mine.sayYes(linkIn(link));
    await anna!.mine.people(at);
    await says(maria!.mine, "Who has the last word?");
    await maria!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
    await maria!.mine.linkToOpen(at);
    await anna!.mine.giveTo(at, await lineOf("Maria"), "Anna");
    await maria!.mine.takeIt(at);
    await anna!.mine.giveTo(at, await lineOf("Maria"), "Anna");
    const { closed, knows } = (await ownAt(maria!.own, hub.address, at)).opens;
    const secret = linkIn(link).secret;
    const secrets = [anna!.own, maria!.own, secret, (await madeOf(secret)).opens, closed, knows];
    for (const { method, path, url, headers, body } of hub.heard) {
      const all = `${method} ${path} ${url} ${JSON.stringify(headers)} ${body.toString("latin1")}`;
      for (const what of [...secrets, "Maria", "Anna", "Room booking", "guests", "last word"]) expect(all).not.toContain(what);
    }
    expect(JSON.stringify([...hub.there.values()].map(({ ways, names }) => ({ ways, names })))).not.toMatch(/Maria|Anna|guests/);
    expect(there().locked.toString("latin1")).not.toContain("Room");
  });

  test("another program of theirs on the same computer can see something newer in between, and then nobody reads that the hub shows something older", async () => {
    await letIn(ben!, "Ben", CHANGE);
    await letIn(maria!, "Maria", MANAGES);
    for (const { own, files, mine } of [ben!, maria!]) {
      await mine.people(at);
      let [hasAsked, isDone] = [false, false];
      hub.before = (method, path) => void (hasAsked ||= method === "GET" && path.endsWith("/ways"));
      const inBetween = async () => {
        if (isDone) return;
        isDone = true;
        await anna!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
        await anna!.mine.endLink(at, (await anna!.mine.links(at)).at(-1)!.way, { withQuestions: false });
        await mine.people(at);
      };
      const read = async (address: string) => {
        if (hasAsked) await inBetween(); // it has the hub's answer already, and reads what is remembered only now
        const its = files.get(address) ?? null;
        await inBetween(); // or it is the other way round
        return its;
      };
      const memory: Memory = { all: async () => [...files.keys()], read, keep: async (address, text) => void (text === null ? files.delete(address) : files.set(address, text)) };
      const state = await inOrder(await itsPlace({ own }, { address: hub.address }, at), memory);
      expect([isDone, state!.lock]).toEqual([true, there().lock]);
      hub.before = null;
    }
  });

  test("when it has lost the newest list, only the owner brings that back. Everybody else changes nothing", async () => {
    await letIn(maria!, "Maria", MANAGES);
    const day = hub.asItIs();
    await letIn(ben!, "Ben", ASK, maria!);
    await maria!.mine.people(at);
    day();
    await expect(maria!.mine.change(at, "nobody", ASK)).rejects.toThrow("Only the owner can bring the newer one back, so tell them.");
    expect((await people(maria!.mine)).isAll).toBe(true); // she still sees what stands there
    await anna!.mine.people(at);
    expect(await namesOf(anna!.mine)).toEqual(["owner", "person Maria", "person Ben"]);
    for (const who of [maria!, ben!]) expect(await who.mine.get(at)).toEqual({ ...rooms, number: 1 });
  });
});

describe("each thing that somebody has left at their place is read by itself [system-map: parts/links]", () => {
  const CHANGES_AND_INVITES = withAllOfIt(MAY.change | MAY.invite);
  const GARBAGE = inBase64(new Uint8Array(200));
  /** The list as this one reads it right now. Nothing is written by that, so no second look hides what the first one has read. */
  async function readBy(who: Somebody) {
    const own = await ownAt(who.own, hub.address, at);
    return openList(at, (await whoGetsIn({ hub: { address: hub.address }, kind: "maps", address: at }, own.proof)) as OnTheList, own);
  }
  const mayOf = async (name: string, who = anna!) => (await readBy(who))!.ways.find((its) => its.name === name)?.may;
  const rowAt = (way: string) => there().ways.find((its) => its.way === way)!;
  const theInvitation = () => there().ways.find(({ kind }) => kind === "invitation")!;
  /** With the hub's help: this one writes an invitation onto whose card they put what they want. */
  async function writes(who: Somebody, name: string, may: number, place: string | null = null): Promise<string> {
    const { keys, me } = (await openList(at, there() as never, await ownAt(who.own, hub.address, at)))!;
    const secret = byChance(OWN);
    const line = await lineFor(at, anInvitation({ name, may, by: me.way, until: TODAY + 7, day: "2026-12-31", secret, from: "Somebody", called: "Room booking", place }), keys, there().lock);
    there().ways.push({ ...line, lock: there().lock, came: ++there().changes, seen: 0, since: [] });
    return `${hub.address}/${at}#${secret}`;
  }
  /** With the hub's help, too: whoever has this invitation says yes to it, and stands at a place that it doesn't lead to. */
  async function goesTo(who: Somebody, link: string, way: string): Promise<void> {
    const [{ secret }, own] = [linkIn(link), await ownAt(who.own, hub.address, at)];
    const { proof, opens } = await madeOf(secret);
    const [line, lock] = [there().ways.find((its) => its.proof === sha256(proof))!, there().lock];
    const box = (await openBox(at, line.way, lock, fromBase64(line.box), opens))!;
    const yes = await saysTheirYes(at, lock, { box, secret }, { to: way, before: null, own, day: "2026-12-31", may: line.may });
    Object.assign(rowAt(way), { proof: sha256(yes.shows), box: yes.box, since: [...rowAt(way).since, { yes: yes.answer, way: line.way, by: line.by, card: line.card }] });
    Object.assign(there(), { ways: there().ways.filter((one) => one !== line), changes: there().changes + 1, isDue: true });
  }

  test("an invitation that waits is never stronger than whoever has made it, from the same moment on", async () => {
    const way = await letIn(maria!, "Maria", CHANGES_AND_INVITES);
    await invites(maria!.mine, "Ines", CHANGE);
    expect(await mayOf("Ines")).toBe(CHANGE);
    rowAt(way).may = INVITES; // so says the hub by now, and nobody has written the list anew
    expect(await mayOf("Ines")).toBe(ASK);
    rowAt(way).may = ASK;
    expect((await readBy(anna!))!.ways.filter(({ kind }) => kind === "invitation")).toEqual([]);
    rowAt(way).may = CHANGES_AND_INVITES;
    await anna!.mine.change(at, way, INVITES);
    expect(theInvitation().may).toBe(ASK); // and it has gone out like that, with the same list
  });

  test("the map is given to somebody for whose place an invitation waits. That one goes, because nobody else can have the place of the owner", async () => {
    const way = await letIn(maria!, "Maria", MANAGES);
    const again = await invites(anna!.mine, "Maria", ASK, way);
    await anna!.mine.giveTo(at, way, "Anna");
    await maria!.mine.takeIt(at);
    expect(await anna!.mine.giveTo(at, way, "Anna")).toBe("given");
    expect((await people(maria!.mine)).me.is).toBe("owner");
    expect(there().ways.filter(({ kind }) => kind === "invitation")).toEqual([]);
    await expect(somebody().mine.sayYes(linkIn(again))).rejects.toThrow("This invitation opens nothing any more.");
  });

  test("whoever has only a browser says yes to two, and whoever looks after the list reads all that was offered", async () => {
    const inHerBrowser = whatIsMine(await hidden(maria!.own), { address: hub.address }, { day: () => "2026-12-31" });
    const links = [await invites(anna!.mine, "Maria", CHANGE), await invites(anna!.mine, "Maria M.", LINKS)];
    for (const link of links) await inHerBrowser.sayYes(linkIn(link));
    expect(await newsOf(anna!)).toEqual([{ came: "Maria", may: ASK, offered: CHANGE | LINKS }]);
  });

  test("two have let in each other, and each gets what the other one has. But nobody gets what neither of them has, also when the hub helps them", async () => {
    for (const isTurned of [false, true]) {
      const [zoe, ines] = [somebody(), somebody()];
      const [hers, other] = [await letIn(zoe, "Zoe", CHANGES_AND_INVITES), await letIn(ines, "Ines", INVITES | LINKS)];
      const [toInes, toZoe] = [await invites(zoe.mine, "Ines once more", CHANGE), await invites(ines.mine, "Zoe once more", LINKS)];
      await ines.mine.sayYes(linkIn(toInes));
      await zoe.mine.sayYes(linkIn(toZoe));
      if (isTurned) there().ways.reverse();
      expect([await mayOf("Zoe"), await mayOf("Ines")]).toEqual([CHANGES_AND_INVITES | LINKS, CHANGES_AND_INVITES | LINKS]);
      for (const way of [hers, other]) await anna!.mine.takeOff(at, way, { withQuestions: false });

      const [max, eve] = [somebody(), somebody()];
      const both = [await letIn(max, "Max", INVITES), await letIn(eve, "Eve", INVITES)];
      const [toEve, toMax] = [await writes(max, "Eve once more", CHANGES_AND_INVITES), await writes(eve, "Max once more", CHANGES_AND_INVITES)];
      await eve.mine.sayYes(linkIn(toEve));
      await max.mine.sayYes(linkIn(toMax));
      for (const way of both) rowAt(way).may = CHANGES_AND_INVITES;
      if (isTurned) there().ways.reverse();
      expect([await mayOf("Max"), await mayOf("Eve")]).toEqual([INVITES, INVITES]);
      for (const way of both) await anna!.mine.takeOff(at, way, { withQuestions: false });
      await newsOf(anna!);
    }
  });

  test("and somebody new whom one of those two has let in is there as well, whatever the order in which the hub shows them", async () => {
    const [zoe, ines, tom] = [somebody(), somebody(), somebody()];
    for (const [who, name] of [[zoe, "Zoe"], [ines, "Ines"]] as const) await letIn(who, name, INVITES);
    await tom.mine.sayYes(linkIn(await invites(zoe.mine, "Tom", READ)));
    const [toInes, toZoe] = [await invites(zoe.mine, "Ines once more", ASK), await invites(ines.mine, "Zoe once more", ASK)];
    await ines.mine.sayYes(linkIn(toInes));
    await zoe.mine.sayYes(linkIn(toZoe));
    for (let turn = 0; turn < 2; turn++) {
      there().ways.reverse();
      const { unread, ways } = (await readBy(anna!))!;
      expect([unread, ways.filter(({ kind }) => kind === "person").map(({ name, may }) => `${name} ${may}`).sort()]).toEqual([[], [`Ines ${INVITES}`, `Tom ${READ}`, `Zoe ${INVITES}`]]);
    }
  });

  test("an invitation to the place of one leads to no other one, so nobody speaks under the name of somebody else by it", async () => {
    const [bens, zoes] = [await letIn(ben!, "Ben", ASK), await letIn(somebody(), "Zoe", ASK)];
    await goesTo(somebody(), await invites(anna!.mine, "Zoe", ASK, zoes), bens);
    const { unread, ways } = (await readBy(anna!))!;
    expect([unread, ways.filter(({ kind }) => kind === "person").map(({ name }) => name)]).toEqual([["Ben"], ["Zoe"]]);
  });

  test("a new key for a place brings what the invitation to it says, also when that is less, and the hub says something else", async () => {
    const way = await letIn(maria!, "Maria", CHANGE);
    await somebody().mine.sayYes(linkIn(await invites(anna!.mine, "Maria", ASK, way)));
    rowAt(way).may = CHANGE;
    expect(await mayOf("Maria")).toBe(ASK);
  });

  test("where nobody can read what somebody has left, or what the hub says of it is something that this app doesn't know, whoever looks after the list hears of it", async () => {
    const way = await letIn(maria!, "Maria", ASK);
    rowAt(way).since = [{ key: GARBAGE }]; // and she comes with the same key as ever
    expect((await readBy(anna!))!.unread).toEqual(["Maria"]);
    rowAt(way).since = [{ yes: GARBAGE }]; // this adds nothing, and takes nothing away
    expect([(await readBy(anna!))!.unread, await mayOf("Maria")]).toEqual([[], ASK]);
    await ben!.mine.sayYes(linkIn(await invites(anna!.mine, "Ben", ASK)));
    there().ways.at(-1)!.since = [{ "something new": "that a later hub says" }] as never;
    expect((await readBy(anna!))!.unread).toEqual(["Ben"]);
  });

  test("nobody goes on with a list whose owner nobody can read", async () => {
    await letIn(maria!, "Maria", MANAGES);
    expect(await readBy(maria!)).not.toBeNull();
    there().ways.find(({ kind }) => kind === "owner")!.since = [{ key: GARBAGE }];
    expect(await readBy(maria!)).toBeNull();
  });

  test("what the hub says about a link is no more than its card, and has to be something that there is", async () => {
    await anna!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
    const link = there().ways.at(-1)!;
    link.until = 9e15;
    expect(new Date((await readBy(anna!))!.ways.at(-1)!.until! * 86_400_000).getUTCFullYear()).toBe(9999);
    link.may = MAY.ask; // nobody can ask about what they can't read
    expect((await readBy(anna!))!.ways.map(({ name }) => name)).not.toContain("For the guests");
  });

  test("a computer on which an app from before has written what it has seen still knows who was there", async () => {
    await letIn(maria!, "Maria", ASK);
    await newsOf(anna!);
    const its = JSON.parse(anna!.files.get(at)!) as { ways: { since?: unknown }[] };
    for (const line of its.ways) delete line.since;
    anna!.files.set(at, JSON.stringify(its));
    await maria!.mine.leave(at);
    expect(await newsOf(anna!)).toEqual([{ gone: "Maria", knew: [] }]);
  });

  test("nobody reads more of a name than an app writes, whoever has locked it", async () => {
    const key = byChance(KEY);
    const name = inBase64(await lock("🙂".repeat(5_000), key, "names/one", A_PIECE));
    expect(await openName({ way: "one", name, key })).toBe("🙂".repeat(60));
  });
});

describe("the hub is on the side of whoever has gone [system-map: parts/links]", () => {
  const isTheList = (method: string, path: string) => method === "GET" && path === `/api/maps/${at}/ways`;
  const isTheMap = (method: string, path: string) => method === "GET" && path === `/api/maps/${at}`;
  /** What the hub says to somebody right now, so that it can say the same again later. */
  async function saysNow(who: Somebody, more = ""): Promise<Says> {
    const { proof } = await ownAt(who.own, hub.address, at);
    const answer = await fetch(`${hub.address}/api/maps/${at}${more}`, { headers: { Authorization: `Bearer ${proof}` } });
    const its = Buffer.from(await answer.arrayBuffer());
    return [answer.status, more ? (JSON.parse(its.toString()) as object) : its, Object.fromEntries([...answer.headers].filter(([name]) => name === "etag" || name.startsWith("hub-")))];
  }
  /** It never says that the map needs a new key. */
  const saysThatNothingIsDue = () => (hub.lies = nothingIsDue);
  /** Everything that somebody can open the map with right now. What comes back says whether it still does. */
  async function keeps(who: Somebody): Promise<() => Promise<boolean>> {
    const { keys } = (await openList(at, there() as never, await ownAt(who.own, hub.address, at)))!;
    return async () => "text" in (await unlock(new Uint8Array(there().locked), keys.map));
  }

  test("it says that no new key is due. The map gets one all the same when somebody is taken off or a link ends, and only one", async () => {
    await letIn(ben!, "Ben", ASK);
    await anna!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
    saysThatNothingIsDue();
    for (const ends of [async () => anna!.mine.takeOff(at, await lineOf("Ben"), { withQuestions: false }), async () => anna!.mine.endLink(at, (await anna!.mine.links(at)).at(-1)!.way, { withQuestions: false })]) {
      const nth = there().lock;
      expect(await ends()).toMatchObject({ but: null });
      expect(there().lock).toBe(nth + 1);
      await anna!.mine.people(at);
      expect(there().lock).toBe(nth + 1);
    }
  });

  test("somebody has gone by themselves, or somebody else has ended a link, and it doesn't say so. Whoever looks after the list has seen them there, and gives the map a new key before anything new goes there", async () => {
    await letIn(maria!, "Maria", LINKS);
    await letIn(ben!, "Ben", ASK);
    await maria!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
    await anna!.mine.people(at);
    saysThatNothingIsDue();
    const opens = await keeps(ben!);
    await ben!.mine.leave(at);
    await anna!.mine.send(at, "Room booking", later, { instead: 1 });
    expect([await opens(), await anna!.mine.get(at), anna!.heard.splice(0)]).toEqual([false, { ...later, number: 2 }, [{ gone: "Ben", knew: [] }]]);
    const nth = there().lock;
    await maria!.mine.endLink(at, (await maria!.mine.links(at))[0]!.way, { withQuestions: false });
    expect(there().lock).toBe(nth);
    await anna!.mine.send(at, "Room booking", rooms, { instead: 2 });
    expect(there().lock).toBe(nth + 1);
  });

  test("a window that has ended brings no new key, because nobody else had it", async () => {
    await anna!.mine.linkToOpen(at);
    const [nth, window] = [there().lock, there().ways.at(-1)!];
    expect(window.kind).toBe("window");
    there().ways.pop();
    there().changes++;
    await anna!.mine.people(at);
    expect(there().lock).toBe(nth);
  });

  test("somebody has said yes, and it doesn't say that there is something to do. They are taken in all the same", async () => {
    await maria!.mine.sayYes(linkIn(await invites(anna!.mine, "Maria", ASK)));
    saysThatNothingIsDue();
    const nth = there().lock;
    expect([await newsOf(anna!), await newsOf(anna!)]).toEqual([[{ came: "Maria", may: ASK }], []]);
    expect([there().lock, there().ways.at(-1)!.since]).toEqual([nth + 1, []]);
  });

  test("it shows the owner an older list, and hides that it isn't all of it. Nothing goes there then, and her computer forgets nothing", async () => {
    await letIn(ben!, "Ben", CHANGE);
    const [[, older], opens] = [await saysNow(anna!, "/ways"), await keeps(ben!)];
    await anna!.mine.takeOff(at, await lineOf("Ben"), { withQuestions: false });
    const stands = there().locked;
    const asSomebodyElse = (ways: Record<string, unknown>[]) => ways.map((way) => (way["kind"] === "owner" ? { ...way, kind: "person", may: CHANGE } : way));
    for (const makes of [(ways: Record<string, unknown>[]) => ways, asSomebodyElse]) {
      hub.lies = (method, path, truth) => (isTheList(method, path) ? [200, { ...older, version: sha256(stands), ways: makes((older as { ways: Record<string, unknown>[] }).ways), locks: undefined }] : truth);
      await expect(anna!.mine.send(at, "Room booking", later, { instead: 1 })).rejects.toThrow("The hub doesn't show you all of the list of this map, although you look after it. So nothing changes there from here.");
      expect(there().locked).toBe(stands);
    }
    hub.lies = null;
    await anna!.mine.send(at, "Room booking", later, { instead: 1 });
    expect([await opens(), await namesOf(anna!.mine)]).toEqual([false, ["owner"]]);
  });

  test("it shows an older state to somebody who doesn't look after the list. Nothing goes there from them, before the owner has brought the newer one back", async () => {
    await letIn(ben!, "Ben", CHANGE);
    const day = hub.asItIs();
    await letIn(maria!, "Maria", ASK);
    await anna!.mine.takeOff(at, await lineOf("Maria"), { withQuestions: false });
    await ben!.mine.people(at);
    day();
    const stands = there().locked;
    for (let i = 0; i < 2; i++) await expect(ben!.mine.send(at, "Room booking", later, { instead: 1 })).rejects.toThrow("The hub shows an older state of this map than this computer has seen.");
    expect([there().locked, await namesOf(ben!.mine)]).toEqual([stands, ["person Ben"]]); // he still sees what stands there
    await anna!.mine.people(at);
    await ben!.mine.send(at, "Room booking", later, { instead: 1 });
    expect(await anna!.mine.get(at)).toEqual({ ...later, number: 2 });
  });

  test("it gives an older version when the map gets a new key. The newest one stands there afterwards, because this computer has seen it", async () => {
    await letIn(ben!, "Ben", ASK);
    const [status, older, headers] = await saysNow(anna!);
    await anna!.mine.send(at, "Room booking", later, { instead: 1 });
    await anna!.mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
    hub.lies = (method, path, truth) => (isTheMap(method, path) ? [status, older, { ...headers, "hub-number": "2" }] : truth);
    for (const changes of [async () => anna!.mine.endLink(at, (await anna!.mine.links(at)).at(-1)!.way, { withQuestions: false }), async () => anna!.mine.change(at, await lineOf("Ben"), READ)]) {
      const nth = there().lock;
      await changes();
      expect(there().lock).toBeGreaterThan(nth);
    }
    hub.lies = null;
    expect([await ben!.mine.get(at), await somebody(anna!.own).mine.get(at)]).toEqual([{ ...later, number: 2 }, { ...later, number: 2 }]);
  });

  test("it gives an older version to a computer of hers that has never seen the newest, and that one makes a new key for it. The next one that has seen the newest brings it back, and only the owner's does", async () => {
    await letIn(ben!, "Ben", CHANGE);
    await letIn(maria!, "Maria", MANAGES);
    const [status, older, headers] = await saysNow(anna!);
    await anna!.mine.send(at, "Room booking", later, { instead: 1 });
    for (const who of [ben!, maria!]) await who.mine.people(at);
    hub.lies = (method, path, truth) => (isTheMap(method, path) ? [status, older, { ...headers, "hub-number": "2" }] : truth);
    await somebody(anna!.own).mine.newLink(at, { name: "For the guests", mayAsk: true, until: null });
    await somebody(anna!.own).mine.endLink(at, (await anna!.mine.links(at)).at(-1)!.way, { withQuestions: false });
    hub.lies = null;
    expect(await somebody(ben!.own).mine.get(at)).toEqual({ ...rooms, number: 1 }); // for a moment the older one stands there, and its own number says so
    const stands = there().locked;
    for (const who of [ben!, maria!]) await expect(who.mine.send(at, "Room booking", rooms, { instead: 2 })).rejects.toThrow("The hub shows an older state of this map than this computer has seen. Only the owner can bring the newer one back, so tell them.");
    expect(there().locked).toBe(stands);
    await anna!.mine.people(at);
    for (const who of [ben!, maria!, anna!]) expect(await who.mine.get(at)).toEqual({ ...later, number: 2 });
  });

  test("nobody who may change the map makes their version the newest for good by the number that they write into it. Nor do they stop others with it", async () => {
    await letIn(ben!, "Ben", CHANGE);
    await anna!.mine.send(at, "Room booking", later, { instead: 1 });
    await ben!.mine.people(at);
    /** Ben's own program locks a map with another number inside than the one that the hub hears. */
    async function writes(inside: number | undefined, instead: number) {
      const { keys } = (await openList(at, there() as never, await ownAt(ben!.own, hub.address, at)))!;
      const locked = await lock(textOfMap({ ...rooms, ...(inside && { number: inside }) }), keys.map);
      const { proof } = await ownAt(ben!.own, hub.address, at);
      const answer = await fetch(`${hub.address}/api/maps/${at}`, { method: "PUT", body: locked, headers: { Authorization: `Bearer ${proof}`, "If-Match": `"${sha256(there().locked)}"`, "Hub-Number": `${instead + 1}` } });
      expect(answer.status).toBe(200);
    }
    await writes(999_999, 2);
    await anna!.mine.people(at);
    await anna!.mine.send(at, "Room booking", later, { instead: 3 });
    await anna!.mine.people(at);
    expect((await ben!.mine.get(at)).number).toBe(4);
    for (const inside of [1, undefined]) {
      const { number } = there();
      await writes(inside, number);
      await anna!.mine.takeOff(at, await lineOf("Ben"), { withQuestions: false });
      expect(await anna!.mine.get(at)).toMatchObject({ map: later.map, number: 4 });
      await letIn(ben!, "Ben", CHANGE);
    }
    await anna!.mine.send(at, "Room booking", rooms, { instead: there().number });
    expect(await ben!.mine.get(at)).toEqual({ ...rooms, number: 7 });
  });

  test("a computer that has never seen the map knows from her own list that the hub shows an older one, and she hears it before anything goes there", async () => {
    await letIn(ben!, "Ben", CHANGE);
    const [older, opens] = [await saysNow(anna!, "/ways"), await keeps(ben!)];
    await anna!.mine.takeOff(at, await lineOf("Ben"), { withQuestions: false });
    hub.lies = (method, path, truth) => (isTheList(method, path) ? [200, { ...older[1], version: sha256(there().locked) }, older[2]!] : truth);
    const [elsewhere, stands] = [somebody(anna!.own), there().locked];
    await expect(elsewhere.mine.send(at, "Room booking", later, { instead: 1 })).rejects.toThrow("The hub shows an older state of this map than you have seen on another computer, so nothing was sent. As soon as you look at your maps there, the newer one comes back.");
    expect([there().locked, await opens()]).toEqual([stands, false]);
    await elsewhere.mine.send(at, "Room booking", later, { instead: 1, isOlder: true }); // when she knows it, and has no other computer any more
    expect((await elsewhere.mine.look(await elsewhere.mine.all())).get(at)).toMatchObject({ number: 2 });
  });
});
