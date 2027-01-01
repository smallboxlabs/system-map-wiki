// A link stands in a document, in a chat or in a post for years, and nobody writes it anew when the app changes. So what was sent once is kept here as
// it was, letter by letter, and every version of the app has to open it.

import { createDecipheriv, createHash, createHmac, createPrivateKey, createPublicKey, diffieHellman, hkdfSync } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, test } from "vitest";
import { atALink, readSent } from "../src/core/index.ts";
import { atTheLink, comesBackTo, getReady, goOn, HUB, letIn, type Link, linkInside, lookAtEach, mineThere, myMaps, newestFrom, newKey, nextFrom, type Opened, openLink, ownList, readInvitation, readLink, signerOf, whatIsMine, whereItWaits, whoHasCome } from "../src/links/index.ts";
import { hidden, listName, secretAt, theirs } from "../src/links/keys.ts";
import { NO_MEMORY } from "../src/links/one-map.ts";
import { aHub, answersFor, type KeptThere, standsAgain } from "./a-hub.ts";
import { root } from "./maps.ts";

type Kept = KeptThere & {
  day: string;
  own: string;
  says: { name: string; parts: number; arrows: number; events: number; questions: number };
  links?: Record<"toRead" | "toAsk" | "Für die Gäste" | "ended" | "invitation", string>;
  person?: { own: string; name: string; may: number };
  asked?: string[];
  /** Since there are spare keys: what is theirs beside the map, and somebody who has only a browser. */
  spare?: string;
  another?: { spare: string; counts: number };
  phone?: { key: string; name: string; day: string };
  meeting?: { closed: string; open: string; comes: { key: string; number: string; name: string } };
  inABrowser?: { spare: string; name: string; may: number };
  /** Since a box can have a map of its own: the link that lies in it. */
  inside?: Record<string, string>;
};
const folder = path.join(root, "tests/sent");
const all = readdirSync(folder).filter((f) => f.endsWith(".json")).map((f): Kept => JSON.parse(readFileSync(path.join(folder, f), "utf8")));
const OLD_KEY = "4hA3gDjHv5HPTZp6xE1aLT";

const here = (link: string) => readLink(link) as Link;
/** Does this while a hub answers in which everything stands as it did on that day. */
async function onThatDay(kept: Kept, act: () => Promise<void>) {
  const hub = await aHub();
  standsAgain(hub, kept);
  const isOver = answersFor(hub, HUB);
  await act().finally(isOver);
  await hub.close();
}

describe.each(all)("what was sent on $day opens today [system-map: parts/links, arrows/what-stands-at-this-address]", (kept) => {
  const { day, own, address, says, links, asked, person, spare, another, phone, meeting, inABrowser, inside } = kept;
  const mine = whatIsMine(own, { address: HUB });
  const isMap = (sent: Opened["sent"]) => {
    const { map, questions } = readSent(sent);
    expect({ name: map.name, parts: map.parts.length, arrows: map.arrows.length, events: map.events.length, questions: questions.length }).toEqual(says);
  };

  test("the map with its questions, the list, and every link that leads there, also after whoever has sent it did something with it", () => onThatDay(kept, async () => {
    const [its] = await mine.all();
    expect(its).toMatchObject({ address, name: says.name, day });
    expect((await mine.look([its!])).get(address)).toEqual({ is: "as sent", number: 1, ...(asked && { may: 511 }), asked: asked ? { questions: 2, fresh: 1 } : null, ...(another && { waits: another.counts }) });
    const toRead = links?.toRead ?? `${HUB}/${address}#${OLD_KEY}`;
    const opens = async (link: string) => (await openLink(here(link))) as Opened;
    isMap((await opens(toRead)).sent);
    expect((await opens(toRead)).sent).toEqual(await mine.get(address));
    expect((await opens(toRead)).sent.number).toBe(1); // also when it was sent before there were numbers
    expect(readLink((await mine.usualLink(address, false))!)).toEqual(here(toRead));
    await mine.newLink(address, { name: "For a day", mayAsk: false, until: null });
    await mine.endLink(address, (await mine.links(address)).find(({ name }) => name === "For a day")!.way, { withQuestions: false });
    for (const link of [toRead, ...(links ? [links.toAsk, links["Für die Gäste"]] : [])]) isMap((await opens(link)).sent);
  }));

  test.skipIf(!links)("what people have said with it. A link that had ended opens nothing, and whoever has sent the map can delete there", () => onThatDay(kept, async () => {
    expect(await openLink(here(links!.ended))).toHaveProperty("cannot");
    expect((await mine.links(address)).map(({ name, link, mayAsk }) => [name, readLink(link), mayAsk])).toEqual([["", here(links!.toRead), false], ["", here(links!.toAsk), true], ["Für die Gäste", here(links!["Für die Gäste"]), true]]);
    const opened = (await openLink(here(links!.toAsk))) as Opened;
    const along = readSent(opened.sent);
    const { pieces } = (await atTheLink(here(links!["Für die Gäste"])).read())!;
    const { questions, unread } = atALink(along, pieces);
    expect(questions.filter((q) => !along.questions.some(({ id }) => id === q.id) || q.answers.length).flatMap((q) => [q, ...q.answers].map(({ who, words }) => `${who}: ${words}`))).toEqual(asked!);
    expect(unread).toEqual({ questions: [], answers: 0 });
    const ours = atTheLink(readLink((await mine.linkToOpen(address)).link) as Link);
    expect((await ours.read())!.seen).toBe(kept.whoGetsIn!.ways.find((way) => way.kind === "owner")!.seen);
    expect(await ours.do([{ remove: pieces[0]!.at, answers: 3 }], pieces)).toHaveLength(pieces.length - 4);
  }));

  test.skipIf(!inside)("a box of it has a map of its own, and the link that lies in there still opens that one", () => onThatDay(kept, async () => {
    const { sent } = (await openLink(here(links!.toRead))) as Opened;
    expect(sent.inside).toEqual(inside);
    const boxes = readSent(sent).map.parts.filter((p) => p.itsMap);
    expect(boxes.map((p) => p.page)).toEqual(Object.keys(inside!));
    for (const { page, itsMap } of boxes) {
      const other = (await openLink(linkInside(sent.inside, { box: page, at: itsMap!.at }, HUB)!)) as Opened;
      expect([readSent(other.sent).map.name, other.sent.number, other.canAsk]).toEqual(["An example: booking a meeting room", itsMap!.version, true]);
    }
  }));

  test.skipIf(!person)("whoever was on its list gets in with their own key, under their name, and an invitation says what it is for", () => onThatDay(kept, async () => {
    const theirs = whatIsMine(person!.own, { address: HUB });
    expect(await theirs.all()).toMatchObject([{ address, name: says.name, day, as: person!.name }]);
    isMap(await theirs.get(address));
    expect((await (await theirs.questionsAt(address)).read())!.pieces.at(-1)!.by).toEqual({ name: person!.name });
    expect((await mine.people(address))!.all.map(({ is, name, may }) => [is, name, may])).toEqual([["owner", "", 511], ["person", person!.name, person!.may], ...(inABrowser ? [["person", inABrowser.name, inABrowser.may]] : []), ["invitation", "Zoë", 1]]);
    expect(await theirs.newLink(address, { name: "One more", mayAsk: false, until: null })).toContain(`${HUB}/${address}#`);
    expect(await readInvitation(here(links!.invitation))).toMatchObject({ called: says.name, from: "Anna", name: "Zoë", may: 1, isTheirPlace: false });
    const zoe = whatIsMine(newKey(), { address: HUB });
    expect(await zoe.sayYes(here(links!.invitation))).toMatchObject({ name: "Zoë", may: 1 });
    isMap(await zoe.get(address));
  }));

  test.skipIf(!phone)("their phone still shows it, and so does the browser of somebody who has nothing else. One more is just being connected", () => onThatDay(kept, async () => {
    expect((await ownList(own, { address: HUB }).now()).browsers).toEqual([phone]);
    expect(await whoHasCome({ address: HUB }, meeting!)).toEqual(meeting!.comes);
    const [key, heard] = [await hidden(phone!.key), [] as unknown[]];
    const its = (await myMaps(key, { address: HUB }))!;
    expect(its).toMatchObject({ name: phone!.name, day, maps: [{ address, name: says.name, may: 3 }] });
    isMap(((await openLink(here(its.maps[0]!.link!))) as Opened).sent);
    await lookAtEach(key, { address: HUB }, its, (...said) => void heard.push(said));
    expect(heard).toEqual([[address, { number: 1, signIn: null, asked: { questions: 2, fresh: 1 }, waits: { guard: expect.any(String), counts: another!.counts } }]]); // so its page can say it, too
    const theirs = mineThere(await letIn(inABrowser!.spare, { address: HUB }), { address: HUB }, day);
    expect(await theirs.all()).toMatchObject([{ address, name: says.name, as: inABrowser!.name }]);
    isMap(await theirs.get(address));
  }));

  test.skipIf(!spare)("what is on paper is still good: their spare key locks out a computer, and another one waits for its day", () => onThatDay(kept, async () => {
    const [hub, signer] = [{ address: HUB }, await signerOf(spare!)];
    expect(await newestFrom(spare!, hub)).toMatchObject({ nth: 1, own, isEnded: false });
    expect(await whereItWaits(another!.spare, { hub, memory: NO_MEMORY })).toEqual({ now: { own, nth: 1, signer }, from: another!.counts });
    const goes = (await nextFrom(spare!, null, hub))!;
    const { from, to, fresh } = goes;
    expect([from, to.nth, to.signer, fresh]).toEqual([{ own, signer }, 2, signer, null]);
    const { left, maps } = await goOn(await getReady(goes, spare!, { hub, memory: NO_MEMORY }), to, { hub, memory: NO_MEMORY, day });
    expect([left, maps.map(({ is }) => is)]).toEqual([null, ["moved"]]);
    await expect(mine.all()).rejects.toThrow("This computer was locked out on");
    const next = whatIsMine(to.own, hub, { signer });
    isMap(await next.get(address));
    expect((await next.links(address)).map(({ link }) => readLink(link))).toEqual([links!.toRead, links!.toAsk, links!["Für die Gäste"]].map(here));
  }));
});

describe("docs/links.md says it as it is, so somebody else can open a map too [system-map: parts/links]", () => {
  // Here is a program that knows nothing but what stands on that page
  const page = readFileSync(path.join(root, "docs/links.md"), "utf8");
  const letters = /`(1[1-9A-Za-z]{57})`/.exec(page)![1]!;
  const bytes = (text: string, size: number) => {
    const hex = [...text].reduce((all, letter) => all * 58n + BigInt(letters.indexOf(letter)), 0n).toString(16);
    return Buffer.from(hex.padStart(size * 2, "0"), "hex");
  };
  const inLetters = (its: Buffer) => {
    let [left, text] = [BigInt(`0x${its.toString("hex")}`), ""];
    while (text.length < (its.length === 16 ? 22 : 44)) [left, text] = [left / 58n, letters[Number(left % 58n)] + text];
    return text;
  };
  const made = (from: Buffer, info: string, size: number) => {
    expect(page).toContain(info.replace(/ of [1-9A-Za-z]{22}$/, " of WmTqL8dZcY3vNfJr5XeKpB").replace(/ computers, \d+$/, " computers, 1").replace(/ lists\/\w{7}$/, " maps/6Tn4GkB").replace(/ at https:\S+$/, ` at ${HERE}`));
    return Buffer.from(hkdfSync("sha256", from, "", info, size));
  };
  /** The two halves of an X25519 key, from the closed one. */
  const halves = (closed: Buffer) => {
    const key = createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b656e04220420", "hex"), closed]), format: "der", type: "pkcs8" });
    return { key, open: createPublicKey(key).export({ format: "der", type: "spki" }).subarray(-32) };
  };
  /** What is locked for one person: RFC 9180, in the mode with a shared secret. */
  const opensForOne = (locked: string, { closed, knows }: { closed: Buffer; knows: Buffer }, place: string) => {
    const its = Buffer.from(locked, "base64");
    const [format, theirHalf, rest, { key, open }] = [its.subarray(0, 1), its.subarray(1, 33), its.subarray(33), halves(closed)];
    expect(format[0]).toBe(2);
    const hmac = (secret: Buffer, ...of: (Buffer | string)[]) => createHmac("sha256", secret).update(Buffer.concat(of.map((one) => Buffer.from(one)))).digest();
    const [ofTheHalves, ofAll] = [["KEM", 0, 32], ["HPKE", 0, 32, 0, 1, 0, 1]].map(([name, ...ids]) => Buffer.concat([Buffer.from(name as string), Buffer.from(ids as number[])])) as [Buffer, Buffer];
    const extract = (suite: Buffer, salt: Buffer, label: string, of: Buffer) => hmac(salt, "HPKE-v1", suite, label, of);
    const expand = (suite: Buffer, from: Buffer, label: string, info: Buffer, size: number) => hmac(from, Buffer.from([0, size]), "HPKE-v1", suite, label, info, Buffer.from([1])).subarray(0, size);
    const [none, us] = [Buffer.alloc(32), Buffer.from("system-map-wiki")];
    const both = diffieHellman({ privateKey: key, publicKey: createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b656e032100", "hex"), theirHalf]), format: "der", type: "spki" }) });
    const shared = expand(ofTheHalves, extract(ofTheHalves, none, "eae_prk", both), "shared_secret", Buffer.concat([theirHalf, open]), 32);
    const context = Buffer.concat([Buffer.from([1]), extract(ofAll, none, "psk_id_hash", us), extract(ofAll, none, "info_hash", us)]);
    const secret = extract(ofAll, shared, "secret", knows);
    const cipher = createDecipheriv("aes-128-gcm", expand(ofAll, secret, "key", context, 16), expand(ofAll, secret, "base_nonce", context, 12)).setAAD(Buffer.concat([format, Buffer.from(place)])).setAuthTag(rest.subarray(-16));
    return JSON.parse(gunzipSync(Buffer.concat([cipher.update(rest.subarray(0, -16)), cipher.final()])).toString("utf8"));
  };
  /** The open half for signing, from a spare key. */
  const signs = (spare: Buffer) =>
    createPublicKey(createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), made(spare, "system-map-wiki: signs", 32)]), format: "der", type: "pkcs8" })).export({ format: "der", type: "spki" }).subarray(-32).toString("base64");
  const textIn = (locked: string, key: Buffer, place = "") => {
    const its = Buffer.from(locked, "base64");
    const cipher = createDecipheriv("aes-128-gcm", key, its.subarray(1, 13)).setAAD(Buffer.concat([its.subarray(0, 1), Buffer.from(place)])).setAuthTag(its.subarray(-16));
    return gunzipSync(Buffer.concat([cipher.update(its.subarray(13, -16)), cipher.final()])).toString("utf8");
  };
  const opens = (locked: string, key: Buffer, place = "") => JSON.parse(textIn(locked, key, place));
  const own = "HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu";
  const HERE = `${HUB}/6Tn4GkBybTYQUi2Vr2ZREa`;

  test("the address to which a login leads people back, and the one that somebody types at Google", async () => {
    const back = (issuer: string) => `/back/${inLetters(createHash("sha256").update(issuer).digest().subarray(0, 16))}`;
    const [EXAMPLE, GOOGLE] = ["https://login.example.com/the-company", "https://accounts.google.com"];
    expect(page).toContain(`For \`${EXAMPLE}\` that is \`${back(EXAMPLE)}\`.`);
    expect(readFileSync(path.join(root, "docs/company-login.md"), "utf8")).toContain(`\`${HUB}${back(GOOGLE)}\``);
    for (const issuer of [EXAMPLE, GOOGLE]) expect(await comesBackTo(HUB, issuer)).toBe(HUB + back(issuer));
  });

  test("the numbers to try", async () => {
    const [{ address, key, proof }, list] = [await theirs(own, "maps", "6Tn4GkB"), await theirs(own, "lists", await listName(own))];
    for (const said of [own, address, key, proof, list.address]) expect(page).toContain(`\`${said}\``);
    for (const [what, size] of [["comes in", 32], ["opens the box", 16]] as const) expect(page).toContain(`\`${inLetters(made(bytes("PhNBmk2vAVNU3AbWKavfGF", 16), `system-map-wiki: ${what}`, size))}\``);
    const closed = made(bytes(own, 32), `system-map-wiki: opens my box at ${HERE}`, 32);
    for (const its of [closed, halves(closed).open, made(bytes(own, 32), `system-map-wiki: knows who fills my box at ${HERE}`, 32), made(bytes(own, 32), `system-map-wiki: comes in at ${HERE}`, 32)]) expect(page).toContain(`\`${inLetters(its)}\``);
    // a window has two halves in place of the key of a box
    const [opensIt, knowsIt] = ["opens my box", "knows who fills my box"].map((what) => made(bytes("PhNBmk2vAVNU3AbWKavfGF", 16), `system-map-wiki: ${what}`, 32)) as [Buffer, Buffer];
    for (const its of [opensIt, halves(opensIt).open, knowsIt]) expect(page).toContain(`\`${inLetters(its)}\``);
    // the spare key makes the own keys, a guard, and what is signed
    const [first, second] = ["the key of my computers, 1", "the key of my computers, 2"].map((what) => made(bytes("PhNBmk2vAVNU3AbWKavfGF", 16), `system-map-wiki: ${what}`, 32)) as [Buffer, Buffer];
    const signer = signs(bytes("PhNBmk2vAVNU3AbWKavfGF", 16));
    const salt = inLetters(made(first, `system-map-wiki: guards my place at ${HERE}`, 32));
    for (const its of [inLetters(first), inLetters(second), signer, salt, createHash("sha256").update(signer + salt).digest("hex")]) expect(page).toContain(`\`${its}\``);
    const paper = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    const all = (BigInt(`0x${bytes("PhNBmk2vAVNU3AbWKavfGF", 16).toString("hex")}`) << 10n) | (BigInt(`0x${createHash("sha256").update(bytes("PhNBmk2vAVNU3AbWKavfGF", 16)).digest("hex").slice(0, 4)}`) >> 6n);
    const typed = Array.from({ length: 28 }, (_, i) => paper[Number((all >> BigInt(5 * (27 - i))) & 31n)]).join("");
    expect(page).toContain(`\`${typed.match(/.{4}/g)!.join("-")}\``);
    // a connected browser has a secret for each map, and the letters of its link lead to a place where it meets a computer
    const secret = inLetters(made(bytes(own, 32), `system-map-wiki: a window at ${HERE}`, 16));
    expect([page.includes(`\`${secret}\``), await secretAt(own, HUB, HERE.slice(-22))]).toEqual([true, secret]);
    const letters = /my\.systemmapwiki\.me\/#([1-9A-Za-z]{44})/.exec(page)![1]!;
    expect(page).toContain(`\`${inLetters(made(bytes(letters, 32), "system-map-wiki: connects a browser", 32))}\``);
    expect(page).toContain(`\`${(await theirs(letters, "lists", await listName(letters))).address}\``);
    for (const what of ["another key", "a way in of mine"]) expect(page).toContain(`\`system-map-wiki: ${what}\``);
    for (const what of ["opens the cards of WmTqL8dZcY3vNfJr5XeKpB", "opens the cards of people"]) expect(page).toContain(`\`${inLetters(made(bytes("5QSgdDAhURi5RqonpkLMJG", 16), `system-map-wiki: ${what}`, 16))}\``);
  });

  test("a map from before there were lists", () => {
    const { standsAt, address } = all.find(({ whoGetsIn }) => !whoGetsIn)!;
    expect(opens(standsAt[`maps/${address}`]!, bytes(OLD_KEY, 16))).toMatchObject({ is: "map", day: "2026-12-30", map: { "map.json": expect.any(String) }, questions: {} });
  });

  test("a map with its list, from a link: the box, the map, and what was asked there. And from the own key every card", () => {
    const { standsAt, address, whoGetsIn, links, person } = all.find(({ whoGetsIn }) => whoGetsIn)!;
    const { ways, said, lock, names } = whoGetsIn!;
    const comes = (proof: Buffer) => ways.find((way) => way.proof === createHash("sha256").update(inLetters(proof)).digest("hex"))!;
    const secret = bytes(links!.toAsk.split("#")[1]!, 16);
    const way = comes(made(secret, "system-map-wiki: comes in", 32));
    const box = opens(way.box, made(secret, "system-map-wiki: opens the box", 16), `${address}/${way.way}/${lock}`);
    expect(Object.keys(box)).toEqual(["map", "ask"]);
    expect(opens(standsAt[`maps/${address}`]!, bytes(box.map, 16))).toMatchObject({ is: "map", number: 1, map: { "map.json": expect.any(String) } });
    expect(said.map((s) => opens(s.locked, bytes(box.ask[s.lock], 16), s.at).words)).toContain("How long do both of them run at the same time?");
    const itsOwn = (key: string) => ({ closed: made(bytes(key, 32), `system-map-wiki: opens my box at ${HERE}`, 32), knows: made(bytes(key, 32), `system-map-wiki: knows who fills my box at ${HERE}`, 32) });
    const mine = comes(made(bytes(own, 32), "system-map-wiki: changes maps/6Tn4GkB", 32));
    const { list, owner } = opensForOne(mine.box, itsOwn(own), `${address}/${mine.way}/${lock}`);
    expect(owner).toBe(mine.way);
    const isSomebody = (kind: string) => kind === "owner" || kind === "person";
    const cards = ways.map((w) => opens(w.card, made(bytes(list, 16), `system-map-wiki: opens the cards of ${isSomebody(w.kind) ? "people" : w.by}`, 16), `${address}/${w.way}`));
    expect(cards.map((card) => [card.kind, card.may, card.name])).toEqual([["owner", 511, undefined], ["link", 1, undefined], ["link", 3, undefined], ["link", 3, "Für die Gäste"], ["person", 11, "Marta"], ["invitation", 1, "Zoë"]]);
    expect(links!.toRead.endsWith(`#${cards[1].secret}`)).toBe(true);
    // somebody on the list comes with their own key, and with their name
    const marta = comes(made(bytes(person!.own, 32), `system-map-wiki: comes in at ${HERE}`, 32));
    const theirBox = opensForOne(marta.box, itsOwn(person!.own), `${address}/${marta.way}/${lock}`);
    expect([Object.keys(theirBox), theirBox.map]).toEqual([["map", "ask", "cards", "name"], box.map]);
    const { name, lock: nth } = names!.find((its) => its.way === marta.way)!;
    expect(textIn(name, bytes(box.ask[nth], 16), `names/${marta.way}`)).toBe("Marta");
    // and with the invitation somebody reads what it is for
    const invited = bytes(links!.invitation.split("#")[1]!, 32);
    const theirs = comes(made(invited, "system-map-wiki: comes in", 32));
    expect(opens(theirs.box, made(invited, "system-map-wiki: opens the box", 16), `${address}/${theirs.way}/${lock}`)).toMatchObject({ map: box.map, name: "Zoë", letter: { called: all.at(-1)!.says.name, from: "Anna" }, half: expect.any(String) });
  });

  test("a spare key alone: their own key, their list, their phone, and the map that it opens. And another one, which waits", () => {
    const { spare, another, phone, meeting, inABrowser, own, standsAt, address, whoGetsIn, says } = all.find((kept) => kept.spare)!;
    const [at, { ways, lock }] = [`${HUB}/${address}`, whoGetsIn!];
    const hash = (text: string) => createHash("sha256").update(text).digest();
    const [first, second] = [bytes(spare!, 16), bytes(another!.spare, 16)];
    const keyFrom = (its: Buffer, nth: number) => made(its, `system-map-wiki: the key of my computers, ${nth}`, 32);
    const addressOf = (key: Buffer) => {
      const short = inLetters(made(key, "system-map-wiki: the list", 16)).slice(-7);
      return short + inLetters(hash(short + inLetters(made(key, `system-map-wiki: changes lists/${short}`, 32)))).slice(-15);
    };
    const listOf = (key: Buffer) => opens(standsAt[`lists/${addressOf(key)}`]!, made(key, `system-map-wiki: opens lists/${addressOf(key).slice(0, 7)}`, 16));
    const mine = keyFrom(first, 1);
    expect(inLetters(mine)).toBe(own);
    expect(listOf(mine)).toMatchObject({ is: "list", spare: "on paper", maps: [{ address, name: says.name, number: 1 }], browsers: [phone], next: { signer: signs(second), from: another!.counts } });
    expect(listOf(keyFrom(second, 0))).toMatchObject({ is: "list", before: { key: own, nth: 1, signer: signs(first) } });
    const owner = ways.find(({ kind }) => kind === "owner")!;
    const guard = (its: Buffer) => hash(signs(its) + inLetters(made(mine, `system-map-wiki: guards my place at ${at}`, 32))).toString("hex");
    expect([owner.guard, owner.waits, owner.counts]).toEqual([guard(first), guard(second), another!.counts]);
    // the phone has a key of its own, and its list leads to the map
    const itsKey = bytes(phone!.key, 32);
    const secret = made(itsKey, `system-map-wiki: a window at ${at}`, 16);
    expect(listOf(itsKey)).toMatchObject({ is: "browser", name: phone!.name, came: expect.any(Number), maps: [{ address, name: says.name, may: 3, link: `${at}#~${inLetters(secret)}` }] });
    const way = ways.find((line) => line.proof === hash(inLetters(made(secret, "system-map-wiki: comes in", 32))).toString("hex"))!;
    const box = opensForOne(way.box, { closed: made(secret, "system-map-wiki: opens my box", 32), knows: made(secret, "system-map-wiki: knows who fills my box", 32) }, `${address}/${way.way}/${lock}`);
    expect(opens(standsAt[`maps/${address}`]!, bytes(box.map, 16))).toMatchObject({ is: "map", number: 1, map: { "map.json": expect.any(String) } });
    // one that is just being connected has left its key where it meets the computer
    const open = bytes(meeting!.open, 32);
    expect(opensForOne(standsAt[`lists/${addressOf(open)}`]!, { closed: bytes(meeting!.closed, 32), knows: made(open, "system-map-wiki: connects a browser", 32) }, addressOf(open))).toEqual({ is: "a browser", ...meeting!.comes });
    // whoever looks after the list reads on the cards whose phone it is, and who has only a browser
    const { list } = opensForOne(owner.box, { closed: made(mine, `system-map-wiki: opens my box at ${at}`, 32), knows: made(mine, `system-map-wiki: knows who fills my box at ${at}`, 32) }, `${address}/${owner.way}/${lock}`);
    const people = ways.filter(({ kind }) => kind === "owner" || kind === "person").map((line) => opens(line.card, made(bytes(list, 16), "system-map-wiki: opens the cards of people", 16), `${address}/${line.way}`));
    expect(people.map(({ name, may, key }) => [name, may, key])).toEqual([[undefined, 511, undefined], ["Marta", 11, undefined], [inABrowser!.name, 3, "in a browser"]]);
    expect(opensForOne(way.card, { closed: made(bytes(list, 16), "system-map-wiki: opens the answers", 32), knows: made(bytes(people[0].knows, 32), "system-map-wiki: a way in of mine", 32) }, `${address}/${way.way}`)).toMatchObject({ kind: "browser", may: 3, until: null });
    // on paper: 28 letters, and the last ten bits only notice a mistake
    const typed = [...inABrowser!.spare.replaceAll("-", "")].reduce((sum, letter) => sum * 32n + BigInt("0123456789ABCDEFGHJKMNPQRSTVWXYZ".indexOf(letter)), 0n) >> 10n;
    expect(listOf(keyFrom(Buffer.from(typed.toString(16).padStart(32, "0"), "hex"), 1))).toMatchObject({ is: "list", key: "in a browser", maps: [{ address, as: inABrowser!.name }] });
  });
});

test("there is at least the first day", () => expect(all.map((a) => a.day)).toContain("2026-12-30"));
