// What somebody can count on whose map asks for the login of their company: nobody else gets in who hasn't signed in there, whoever has does once for all that is
// theirs, and a login that somebody runs themselves gets nothing that the one of the company has said.

import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aLogin, type ALogin, CLIENT, isOnline } from "../../tests/a-company-login.ts";
import { aHub, type Hub, sha256 } from "../../tests/a-hub.ts";
import { getReady, goOn, nextFrom } from "./another-key.ts";
import {
  atTheLink, comesBackTo, firstKey, type Link, type Login, lookAtEach, type Memory, mineThere, myMaps, newKey, newSpare, openLink, ownList, readInvitation, readLink, sayYesThere, type Sent, signerOf, signIn, wayToSignIn, whatIsMine, whatItSaid,
} from "./index.ts";
import { hidden } from "./keys.ts";
import { byChance, OWN } from "./letters.ts";
import { MAY, withAllOfIt } from "./packets.ts";
import { ownFrom } from "./spare.ts";

const DAY = "2026-12-31";
const WHERE = "login.example.com";
const rooms: Sent = { day: DAY, map: { "map.json": `{ "name": "Room booking" }`, "parts/desk.md": "# The desk\n\nIt says yes once.\n" }, questions: {} };
const later: Sent = { ...rooms, map: { ...rooms.map, "parts/desk.md": "# The desk\n\nIt says yes twice.\n" } };
const [ASK, MANAGES] = [MAY.read | MAY.ask, withAllOfIt(MAY.manage)];

let hub: Hub;
let company: ALogin;
let login: Login;
let ends: () => void;
const here = () => ({ address: hub.address });
/** Somebody at a computer of theirs. With the same key it is another computer of the same person. */
function somebody(own = newKey(), files = new Map<string, string>()) {
  const memory: Memory = { all: async () => [...files.keys()], read: async (at) => files.get(at) ?? null, keep: async (at, text) => void (text === null ? files.delete(at) : files.set(at, text)) };
  return { own, files, memory, mine: whatIsMine(own, here(), { memory, day: () => DAY }) };
}
type Somebody = ReturnType<typeof somebody>;
let [anna, maria]: Somebody[] = [];
let [at, toRead, toAsk] = ["", "", ""];
beforeEach(async () => {
  [hub, company] = [await aHub(), aLogin()];
  login = { issuer: company.issuer, client: CLIENT, scope: "openid", type: "code", only: {} };
  company.pages.push(await comesBackTo(hub.address, company.issuer));
  hub.logins.set(company.issuer, company);
  ends = isOnline(company);
  [anna, maria] = [somebody(), somebody()];
  at = await anna!.mine.newAddress();
  toRead = (await anna!.mine.send(at, "Room booking", rooms, { instead: null })).link!;
  toAsk = (await anna!.mine.usualLink(at, true))!;
});
afterEach(async () => {
  ends();
  await hub.close();
});

const linkIn = (text: string): Link => {
  const link = readLink(text);
  if ("cannot" in link) throw new Error(link.cannot);
  return link;
};
const there = () => hub.there.get(`maps/${at}`)!;
const askFor = (its: Login | null = login) => anna!.mine.askForLogin(at, its);
async function letIn(who: Somebody, name: string, may: number) {
  await who.mine.sayYes(linkIn((await anna!.mine.invite(at, { name, may, from: "Anna", called: "Room booking", place: null }))!));
  await anna!.mine.people(at); // and now the map has another key
}
/** A browser in which somebody has the link open. */
const inABrowser = (link: string): Link => ({ ...linkIn(link), browser: byChance(OWN) });
/** They go to the login, sign in there under this name, and come back. */
async function goes(link: Link, name?: string, withAnother = false) {
  const way = (await wayToSignIn(link, { withAnother }))!;
  return { way, back: company.signsIn(way.to, name) };
}
/** And the hub gets what the login has said. What comes back lets their computers in, too. */
async function signsIn(link: Link, name: string): Promise<string | null> {
  const { way, back } = await goes(link, name);
  const said = await whatItSaid(back, way.keeps);
  if ("cannot" in said) throw new Error(said.cannot);
  return signIn(link, said.token);
}
const aWindow = async (who: Somebody) => (await who.mine.linkToOpen(at)).link;
/** They sign in in a window that their computer has opened, and say there that it counts on that one, too. */
async function isIn(who: Somebody, name: string) {
  const forAll = await signsIn(inABrowser(await aWindow(who)), name);
  if (forAll) await who.mine.signedIn(at, forAll);
}
const isOpen = async (link: Link) => "sent" in (await openLink(link));
const FIRST = { cannot: `This map asks for the login of a company. Open its link in a browser, and sign in at ${WHERE} there.`, signIn: WHERE };

describe("a map that asks for the login of a company [system-map: parts/links, arrows/keep-this-locked-map, arrows/what-stands-at-this-address]", () => {
  test("opens for its owner as before, and everybody else hears where they sign in, and gets nothing of it", async () => {
    await letIn(maria!, "Maria", MANAGES);
    await askFor();
    for (const link of [toRead, toAsk]) expect(await openLink(linkIn(link))).toEqual(FIRST);
    expect([await anna!.mine.get(at), (await anna!.mine.people(at))!.login, (await anna!.mine.links(at)).length]).toEqual([{ ...rooms, number: 1 }, login, 2]);
    const [{ link, signIn }, before] = [await maria!.mine.linkToOpen(at), JSON.stringify(there())];
    expect([signIn, await openLink(linkIn(link))]).toEqual([WHERE, FIRST]);
    expect(await maria!.mine.look(await maria!.mine.all())).toEqual(new Map([[at, { is: "asks for login", number: null, asked: null, signIn: WHERE }]]));
    const how = `This map asks for the login of a company, and you haven't signed in there for this computer in the last twelve hours. This opens the map in your browser, and there you sign in at ${WHERE}: npx system-map-wiki links ${at.slice(0, 7)} --open\nAfter that, do this here once more.`;
    const theirs = await maria!.mine.questionsAt(at); // first, or the others could say no before anybody listens to them
    const wants = [maria!.mine.people(at), maria!.mine.links(at), maria!.mine.send(at, "Room booking", later, { instead: 1 }), maria!.mine.usualLink(at, false), maria!.mine.invite(at, { name: "Ben", may: ASK, from: "Maria", called: "Room booking", place: null }), maria!.mine.askForLogin(at, null), theirs.read(), maria!.mine.get(at), maria!.mine.asItStands(at)];
    for (const one of await Promise.allSettled(wants)) expect(one).toMatchObject({ status: "rejected", reason: { name: "Error", message: how, signIn: WHERE } });
    expect(JSON.stringify(there())).toBe(before);
  });

  test("with a link a sign-in counts for the one browser in which somebody has done it, for twelve hours, and for asking, too", async () => {
    await askFor();
    const [one, other] = [inABrowser(toAsk), inABrowser(toAsk)];
    expect(await openLink(one)).toEqual(FIRST);
    await signsIn(one, "Maria");
    expect([await isOpen(one), await isOpen(other), await isOpen(linkIn(toAsk)), await isOpen({ ...linkIn(toRead), browser: one.browser! })]).toEqual([true, false, false, false]);
    expect(await atTheLink(one, async () => newKey()).read()).toMatchObject({ pieces: [] });
    await expect(atTheLink(other, async () => newKey()).read()).rejects.toThrow("This map asks for the login of a company");
    hub.later(12);
    expect(await openLink(one)).toEqual(FIRST);
    await signsIn(one, "Ben"); // the next one sits down in front of it
    expect(await isOpen(one)).toBe(true);
  });

  test("in a window of somebody on the list it counts for that browser, too. So whoever gets a colleague to sign in there for them has nothing of it", async () => {
    await letIn(maria!, "Maria", MANAGES);
    await askFor();
    const window = await aWindow(maria!);
    const [bens, hers] = [inABrowser(window), inABrowser(window)];
    expect(await signsIn(bens, "Ben")).toMatch(/^[0-9a-f]{32}$/);
    expect([await isOpen(bens), await isOpen(hers), await isOpen(linkIn(window))]).toEqual([true, false, false]);
    await expect(maria!.mine.get(at)).rejects.toThrow("This map asks for the login of a company");
    await signsIn(hers, "Maria"); // and her place hasn't become Ben's
    expect([await isOpen(hers), await isOpen(bens)]).toEqual([true, true]);
  });

  test("whoever is on the list lets their computers in with it, once. From then on it counts for all that is theirs, and only for them", async () => {
    await letIn(maria!, "Maria", MANAGES);
    const phone = byChance(OWN);
    await maria!.mine.browsers.connect({ key: phone, name: "iPhone", day: DAY });
    await askFor();
    const [window, tablet] = [inABrowser(await aWindow(maria!)), somebody(maria!.own)];
    const theirs = async () => {
      const its = (await myMaps(await hidden(phone), here()))!;
      const heard: (string | null | undefined)[] = [];
      await lookAtEach(await hidden(phone), here(), its, (_, now) => void heard.push(now?.signIn));
      return [await isOpen(linkIn(its.maps[0]!.link!)), ...heard];
    };
    expect(await theirs()).toEqual([false, WHERE]);
    const forAll = (await signsIn(window, "Maria"))!;
    expect([await isOpen(window), await theirs(), (await maria!.mine.look(await maria!.mine.all())).get(at)!.is]).toEqual([true, [false, WHERE], "asks for login"]);
    await maria!.mine.signedIn(at, forAll);
    expect([await theirs(), (await maria!.mine.get(at)).number, (await tablet.mine.people(at))!.isAll]).toEqual([[true, null], 1, true]);
    expect((await maria!.mine.linkToOpen(at)).signIn).toBeUndefined();
    expect(await maria!.mine.send(at, "Room booking", later, { instead: 1 })).toMatchObject({ number: 2 });
    hub.later(12);
    await expect(maria!.mine.get(at)).rejects.toThrow("This map asks for the login of a company");
    expect([await theirs(), (await maria!.mine.look(await maria!.mine.all())).get(at)!.is]).toEqual([[false, WHERE], "asks for login"]);
    expect(await theirs()).toEqual([false, WHERE]); // and it still stands on their phone

    const another = inABrowser(await aWindow(maria!));
    await expect(signsIn(another, "Ben")).rejects.toThrow("Somebody else has signed in for this place on the list before, so it belongs to them.");
    expect(await signsIn(another, "Maria")).toBeNull(); // they have said yes to it before, and are asked only once
    expect([await theirs(), (await tablet.mine.get(at)).number]).toEqual([[true, null], 2]);
  });

  test("only what a hub makes for that is led on, whatever else one says", async () => {
    await letIn(maria!, "Maria", ASK);
    await askFor();
    const window = inABrowser(await aWindow(maria!));
    for (const odd of ["A".repeat(32), "0".repeat(31), "0".repeat(33), `${"0".repeat(32)}&x=y`, 7, null, undefined]) {
      hub.answers = { status: 200, type: "application/json", body: JSON.stringify({ until: "2026-12-31T12:00:00.000Z", forAll: odd }), to: (method, path) => method === "POST" && path.endsWith("/login") };
      expect([odd, await signsIn(window, "Maria")]).toEqual([odd, null]);
    }
    hub.answers = null;
    expect(await signsIn(window, "Maria")).toMatch(/^[0-9a-f]{32}$/);
  });

  test("nobody lets a computer in with a sign-in at another place, or with one that is over", async () => {
    const ben = somebody();
    for (const [who, name] of [[maria!, "Maria"], [ben, "Ben"]] as const) await letIn(who, name, ASK);
    await askFor();
    const forAll = (await signsIn(inABrowser(await aWindow(maria!)), "Maria"))!;
    const not = "That sign-in isn't one at your place, or it is over by now. Open the map from your computer once more, and sign in there.";
    await expect(ben.mine.signedIn(at, forAll)).rejects.toThrow(not);
    await expect(anna!.mine.signedIn(at, forAll)).rejects.toThrow("Whoever owns a map doesn't have to sign in there.");
    hub.later(12);
    await expect(maria!.mine.signedIn(at, forAll)).rejects.toThrow(not);
    await expect(maria!.mine.get(at)).rejects.toThrow("This map asks for the login of a company");
  });

  test("their own place they look after without it: a yes to an invitation, a browser more, a lost computer, and going", async () => {
    const spare = newSpare();
    const [own, signer, { files, memory }] = [await ownFrom(spare, 1), await signerOf(spare), somebody()];
    maria = { own, files, memory, mine: whatIsMine(own, here(), { signer, memory, day: () => DAY }) };
    await ownList(own, here()).onPaper();
    await askFor();
    const invited = (await anna!.mine.invite(at, { name: "Maria", may: ASK, from: "Anna", called: "Room booking", place: null }))!;
    expect(await readInvitation(linkIn(invited))).toMatchObject({ name: "Maria", signIn: WHERE });
    expect(await maria!.mine.sayYes(linkIn(invited))).toMatchObject({ address: at, but: null });
    await anna!.mine.people(at);
    expect(await maria!.mine.browsers.connect({ key: byChance(OWN), name: "iPhone", day: DAY })).toBeUndefined();
    expect(there().ways.filter(({ kind }) => kind === "browser")).toHaveLength(1);

    const next = (await nextFrom(spare, { own, nth: 1, signer }, here(), { memory }))!;
    const { left, maps } = await goOn(await getReady(next, spare, { hub: here(), memory }), next.to, { hub: here(), memory, day: DAY });
    expect([left, maps.map(({ is }) => is)]).toEqual([null, ["moved"]]);
    const again = { mine: whatIsMine(next.to.own, here(), { signer, memory, day: () => DAY }) };
    expect([(await again.mine.look(await again.mine.all())).get(at)!.is, (await anna!.mine.people(at))!.all.map(({ name }) => name)]).toEqual(["asks for login", ["", "Maria"]]);
    await again.mine.leave(at);
    expect([await again.mine.all(), (await anna!.mine.people(at))!.all.map(({ name }) => name)]).toEqual([[], [""]]);
  });

  test("whoever locks out a lost computer hears which links it knows, also when they haven't signed in", async () => {
    const spare = newSpare();
    const [own, signer, { files, memory }] = [await ownFrom(spare, 1), await signerOf(spare), somebody()];
    maria = { own, files, memory, mine: whatIsMine(own, here(), { signer, memory, day: () => DAY }) };
    await ownList(own, here()).onPaper();
    await letIn(maria, "Maria", MANAGES);
    await maria.mine.newLink(at, { name: "For the accountant", mayAsk: false, until: null });
    await maria.mine.people(at);
    await askFor();
    const next = (await nextFrom(spare, { own, nth: 1, signer }, here(), { memory }))!;
    const { maps } = await goOn(await getReady(next, spare, { hub: here(), memory }), next.to, { hub: here(), memory, day: DAY });
    expect(maps).toMatchObject([{ is: "moved", knows: ["", "", "For the accountant"] }]);
  });

  test("a window that is over says so beside it, so the page can go on with the link", async () => {
    await letIn(maria!, "Maria", MANAGES);
    const window = linkIn((await maria!.mine.linkToOpen(at)).link);
    await askFor();
    const line = there().ways.find(({ kind }) => kind === "window")!;
    there().ways.splice(there().ways.indexOf(line), 1);
    expect(await openLink(window)).toEqual({ ...FIRST, isOver: true });
  });

  test("somebody who has only a browser says yes there, and then signs in there", async () => {
    await askFor();
    const key = await firstKey();
    const its = mineThere(key, here(), DAY);
    await sayYesThere(linkIn((await anna!.mine.invite(at, { name: "Ben", may: ASK, from: "Anna", called: "Room booking", place: null }))!), key, here(), DAY);
    await anna!.mine.people(at);
    const { link, signIn } = await its.linkToOpen(at);
    expect(signIn).toBe(WHERE);
    const window = inABrowser(link);
    await signsIn(window, "Ben");
    expect([await isOpen(window), (await its.look(await its.all())).get(at)!.is]).toEqual([true, "asks for login"]); // what shows them their maps stands at another address, and doesn't know that
  });

  test("the login stays when the map changes, when it gets another key, and when a hub has lost it. Only its owner changes it", async () => {
    const before = hub.asItIs();
    await letIn(maria!, "Maria", MANAGES);
    await askFor();
    await isIn(maria!, "Maria");
    const [ben] = (await maria!.mine.people(at))!.all.filter(({ name }) => name === "Maria");
    await expect(maria!.mine.askForLogin(at, null)).rejects.toThrow("Only whoever the map belongs to can say for which login it asks.");
    await anna!.mine.send(at, "Room booking", later, { instead: 1 });
    await maria!.mine.newLink(at, { name: "For the accountant", mayAsk: false, until: null });
    await maria!.mine.endLink(at, (await maria!.mine.links(at)).at(-1)!.way, { withQuestions: false });
    expect([there().login, there().lock > 3]).toEqual([login, true]);
    await anna!.mine.takeOff(at, ben!.way, { withQuestions: false });
    expect(there().login).toEqual(login);

    before(); // somebody brings back how it was before anybody has asked for a login
    expect(there().login).toBeUndefined();
    await anna!.mine.look(await anna!.mine.all());
    expect([there().login, await openLink(linkIn(toRead))]).toEqual([login, FIRST]);
    await askFor(null);
    expect([there().login, await isOpen(linkIn(toRead))]).toEqual([null, true]);
  });

  test.each<[string, () => Promise<Somebody>]>([
    ["has sent a new version", async () => (await anna!.mine.send(at, "Room booking", later, { instead: 1 }), anna!)],
    ["has ended a link", async () => (await anna!.mine.endLink(at, (await anna!.mine.links(at)).at(-1)!.way, { withQuestions: false }), anna!)],
    ["has only looked at the list", async () => {
      const laptop = somebody(anna!.own);
      await laptop.mine.people(at);
      return laptop;
    }],
  ])("a computer of the owner that %s remembers the login, so a map that a hub has lost never comes back without it", async (_, did) => {
    const before = hub.asItIs();
    await askFor();
    const who = await did();
    before();
    await who.mine.look(await who.mine.all());
    expect([there().login, await openLink(linkIn(toRead))]).toEqual([login, FIRST]);
    hub.there.delete(`maps/${at}`);
    await who.mine.send(at, "Room booking", later, { instead: null });
    expect([there().login, await openLink(linkIn(toRead))]).toEqual([login, FIRST]);
  });

  test("a login of a kind that this version doesn't know stays as it is, and the list doesn't say that there is none", async () => {
    await askFor();
    const its = { ...login, type: "something new" } as unknown as Login;
    there().login = its;
    expect((await anna!.mine.people(at))!.login).toBeUndefined();
    await anna!.mine.endLink(at, (await anna!.mine.links(at)).at(-1)!.way, { withQuestions: false });
    expect(there().login).toEqual(its);
  });

  test("a login that nobody can reach is none, and then nothing has changed", async () => {
    company.isSilent = true;
    await expect(askFor()).rejects.toThrow(`${WHERE} doesn't say right now how somebody signs in there.`);
    expect([there().login, await isOpen(linkIn(toRead))]).toEqual([undefined, true]);
  });
});

describe("the way to a login and back [system-map: parts/links, arrows/what-stands-at-this-address]", () => {
  let link: Link;
  beforeEach(async () => {
    await askFor();
    link = inABrowser(toRead);
  });
  const error = (says: string) => ({ cannot: `${WHERE} says: ${says}` });
  const ELSEWHERE = { cannot: "This answer comes from another login than the one that the map asks for. So nobody has got it, and you aren't signed in." };
  const NOT_BEGUN = { cannot: "This sign-in wasn't begun in this window, or it is over already. Open the map once more, and sign in there." };

  test("the login hears who wants to sign in for which page, and nothing about the map or its link", async () => {
    await signsIn(link, "Maria");
    const [went, redeemed] = company.heard;
    expect(Object.fromEntries(went!.url.searchParams)).toEqual({
      client_id: CLIENT, redirect_uri: `${hub.address}/back/XnSsDRmTpJ65RafmEvFUar`, response_type: "code", response_mode: "fragment", scope: "openid",
      state: expect.stringMatching(/^\w{22}$/), nonce: expect.stringMatching(/^[0-9a-f]{64}$/), code_challenge: expect.stringMatching(/^[\w-]{43}$/), code_challenge_method: "S256",
    });
    const heard = JSON.stringify([went, redeemed].map(({ url, body } = { method: "", url: new URL("about:blank"), body: "" }) => [url.href, body]));
    for (const secret of [link.address, link.secret, link.browser!, sha256(link.browser!)]) expect(heard).not.toContain(secret);
    expect(Object.keys(Object.fromEntries(new URLSearchParams(redeemed!.body)))).toEqual(["grant_type", "code", "client_id", "redirect_uri", "code_verifier"]);
    expect(went!.url.href).not.toContain(new URLSearchParams(redeemed!.body).get("code_verifier")!); // so whoever reads the address has nothing of it
  });

  test("each login has an address of its own to which it leads people back, and no name stands in it", async () => {
    const [COMPANY, back] = ["7c1e0f52-3b8a-4d6e-9f21-5a4b3c2d1e0f", (issuer: string) => comesBackTo("https://hub.example", issuer)];
    expect(await back(`https://login.microsoftonline.com/${COMPANY}/v2.0`)).toBe(`https://hub.example/back/${COMPANY}`); // whoever registers our page at Entra writes it down without asking anybody
    const others = [
      "https://login.example.com", "https://login.example.com/", "https://login.example.com/the-company", "https://accounts.google.com", `https://login.microsoftonline.us/${COMPANY}/v2.0`,
      `https://login.microsoftonline.com/${COMPANY}`, `https://login.microsoftonline.com/${COMPANY}/v2.0/`, `https://login.microsoftonline.com/${COMPANY.toUpperCase()}/v2.0`, "https://login.microsoftonline.com/common/v2.0",
      `https://login.microsoftonline.com.example.com/${COMPANY}/v2.0`, `https://login-microsoftonline.com/${COMPANY}/v2.0`, `https://example.com/https://login.microsoftonline.com/${COMPANY}/v2.0`, `http://login.microsoftonline.com/${COMPANY}/v2.0`,
    ];
    const theirs = await Promise.all(others.map(back)); // none of them can have the address of a company at Entra, whatever it calls itself
    for (const [i, its] of theirs.entries()) expect([others[i], its]).toEqual([others[i], expect.stringMatching(/^https:\/\/hub\.example\/back\/[1-9A-HJ-NP-Za-km-z]{22}$/)]);
    expect(new Set(theirs).size).toBe(others.length);
  });

  test("whoever wants another account gets asked which one, and a login that answers behind a question mark is understood, too", async () => {
    company.mode = "query";
    const { way, back } = await goes(link, "Maria", true);
    expect([new URL(way.to).searchParams.get("prompt"), new URL(way.to).searchParams.has("response_mode"), new URL(back).hash]).toEqual(["select_account", false, ""]);
    expect(await whatItSaid(back, way.keeps)).toEqual({ token: expect.any(String) });
  });

  test("a login that can't show all accounts is asked to let them sign in once more, and no other word of a hub goes there", async () => {
    for (const [says, asked] of [["login", "login"], ["create", "select_account"]] as const) {
      company.another = says;
      const { way } = await goes(link, "Maria", true);
      expect(new URL(way.to).searchParams.get("prompt")).toBe(asked);
    }
  });

  test("a login that answers at once is asked for that, and what it has to say about somebody, it has to say", async () => {
    await askFor({ ...login, type: "id_token", scope: "openid email", only: { hd: "example.com" } });
    company.people.set("Maria", { sub: "maria-7f3a", hd: "example.com" });
    const { way, back } = await goes(link, "Maria");
    const asked = new URL(way.to).searchParams;
    expect([asked.get("response_type"), asked.get("scope"), asked.has("code_challenge"), asked.has("response_mode")]).toEqual(["id_token", "openid email", false, false]);
    expect(await whatItSaid(back, way.keeps)).toEqual({ token: new URLSearchParams(new URL(back).hash.slice(1)).get("id_token") });
    await signsIn(link, "Maria");
    expect(await isOpen(link)).toBe(true);
    await expect(signsIn(inABrowser(toRead), "Ben")).rejects.toThrow(`This map is only for people of whom the login says hd = example.com, and it doesn't say that of you.`);
  });

  test("an answer counts only in the window that has begun, and only once", async () => {
    const { way, back } = await goes(link, "Maria");
    const other = await goes(link, "Ben");
    for (const kept of [null, other.way.keeps, { ...way.keeps, state: "" }]) expect(await whatItSaid(back, kept)).toEqual(NOT_BEGUN);
    expect(await whatItSaid(`${way.keeps.back}#code=1`, way.keeps)).toEqual(NOT_BEGUN);
    expect(company.heard.filter(({ method }) => method === "POST")).toEqual([]); // nobody has got a code that isn't for them
    expect(await whatItSaid(back, way.keeps)).toEqual({ token: expect.any(String) });
    expect(await whatItSaid(back, way.keeps)).toEqual(error("This code isn't good any more."));
  });

  test("whoever runs a login themselves can't get from people what the one of a company says", async () => {
    const theirs = aLogin({ issuer: "https://login.example.net/mine" });
    theirs.where = { ...company.where, token: `${theirs.issuer}/token` }; // it sends people on to the company, and wants the code for itself
    hub.logins.set(theirs.issuer, theirs);
    await askFor({ ...login, issuer: theirs.issuer });
    const way = (await wayToSignIn(link, { withAnother: false }))!;
    expect(() => company.signsIn(way.to, "Maria")).toThrow("This page isn't registered here."); // each login has an address of its own, and the company knows only the one of its own

    const honest = new URL(company.signsIn(way.to.replace(encodeURIComponent(way.keeps.back), encodeURIComponent(company.pages[0]!)), "Maria")); // or somebody changes that on the way
    expect(await whatItSaid(honest.href, way.keeps)).toEqual(ELSEWHERE);
    expect(await whatItSaid(`${way.keeps.back}${honest.hash}&iss=${encodeURIComponent(company.issuer)}`, way.keeps)).toEqual(ELSEWHERE);
    for (const near of [`${way.keeps.back}/`, way.keeps.back.toUpperCase().replace("HTTP", "http"), way.keeps.back.replace("/back/", "/%62ack/")]) expect([near, await whatItSaid(`${near}${honest.hash}`, way.keeps)]).toEqual([near, ELSEWHERE]);
    expect(company.heard.concat(theirs.heard).filter(({ method }) => method === "POST")).toEqual([]);
  });

  test("when the login says no, somebody reads that in its own words, in one line and not too long", async () => {
    const { way, back } = await goes(link);
    expect(await whatItSaid(back, way.keeps)).toEqual(error("They didn't want to."));
    const says = (what: string) => whatItSaid(`${way.keeps.back}#${new URLSearchParams({ state: way.keeps.state, error: "access_denied", error_description: what })}`, way.keeps);
    expect(await says("AADSTS50105:\r\n\tYour administrator\u202E has to let you in.")).toEqual(error("AADSTS50105: Your administrator has to let you in."));
    expect(await says("")).toEqual(error("access_denied"));
    expect(((await says("x".repeat(5000))) as { cannot: string }).cannot).toHaveLength(`${WHERE} says: `.length + 302);
    expect(await whatItSaid(`${way.keeps.back}#state=${way.keeps.state}`, way.keeps)).toEqual({ cannot: `${WHERE} has sent you back without an answer. Sign in once more.` });
  });

  test("when the login lets no page have the answer, they hear what whoever owns the map has to change", async () => {
    const { way, back } = await goes(link, "Maria");
    company.isSilent = true;
    expect(await whatItSaid(back, way.keeps)).toEqual({ cannot: `${WHERE} knows you, and it gives this page no answer. Try it once more. When that doesn't help, tell whoever owns the map: our page has to stand in that login as one that runs in a browser.` });
  });

  test("a hub that says something else than a login leads nobody anywhere", async () => {
    for (const where of ["javascript:alert(1)", "login.example.com/authorize", ""]) {
      company.where.authorize = where;
      await expect(wayToSignIn(link, { withAnother: false })).rejects.toThrow("Something else has answered (200).");
    }
    hub.answers = { status: 401, body: JSON.stringify({ cannot: "No." }), type: "application/json", more: { "Hub-Sign-In": "example.com. Now type this: format" } };
    expect(await openLink(link)).toEqual({ cannot: expect.stringMatching(/No\.$/) }); // what stands there goes into a sentence that people and their AI read
  });

  test("a map that asks for no login any more, or a link that has ended, needs no way there", async () => {
    await askFor(null);
    expect(await wayToSignIn(link, { withAnother: false })).toBeNull();
    await askFor();
    await anna!.mine.takeBack([at]);
    expect(await wayToSignIn(link, { withAnother: false })).toBeNull();
  });
});
