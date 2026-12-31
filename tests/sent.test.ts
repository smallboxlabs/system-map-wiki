// A link stands in a document, in a chat or in a post for years, and nobody writes it anew when the app changes. So what was sent once is kept here as
// it was, letter by letter, and every version of the app has to open it.

import { createDecipheriv, createHash, hkdfSync } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, test } from "vitest";
import { atALink, readSent } from "../src/core/index.ts";
import { atTheLink, HUB, type Link, type Opened, openLink, readLink, whatIsMine } from "../src/links/index.ts";
import { listName, theirs } from "../src/links/keys.ts";
import { aHub, asBefore, type There } from "./a-hub.ts";
import { root } from "./maps.ts";

type Kept = {
  day: string;
  own: string;
  address: string;
  says: { name: string; parts: number; arrows: number; events: number; questions: number };
  standsAt: Record<string, string>;
  /** Who gets in, and what people have asked. The first one that was kept is from before there was a list of that. */
  whoGetsIn?: Omit<There, "locked" | "opened" | "said"> & { said: (Omit<There["said"][number], "locked"> & { locked: string })[] };
  links?: Record<"toRead" | "toAsk" | "Für die Gäste" | "ended", string>;
  asked?: string[];
};
const folder = path.join(root, "tests/sent");
const all = readdirSync(folder).filter((f) => f.endsWith(".json")).map((f): Kept => JSON.parse(readFileSync(path.join(folder, f), "utf8")));
const OLD_KEY = "4hA3gDjHv5HPTZp6xE1aLT";

/** A hub in which everything stands as it did on that day. "here" makes a link of that day one to this hub. */
async function hubOf({ address, standsAt, whoGetsIn }: Kept) {
  const hub = await aHub();
  for (const [at, locked] of Object.entries(standsAt)) hub.there.set(at, asBefore(Buffer.from(locked, "base64")));
  if (whoGetsIn) Object.assign(hub.there.get(`maps/${address}`)!, structuredClone(whoGetsIn), { said: whoGetsIn.said.map((s) => ({ ...s, locked: Buffer.from(s.locked, "base64") })) });
  return { hub, here: (link: string) => readLink(link.replace(HUB, hub.address)) as Link };
}

describe.each(all)("what was sent on $day opens today [system-map: parts/links, arrows/what-stands-at-this-address]", (kept) => {
  const { day, own, address, says, links, asked } = kept;
  const isMap = (sent: Opened["sent"]) => {
    const { map, questions } = readSent(sent);
    expect({ name: map.name, parts: map.parts.length, arrows: map.arrows.length, events: map.events.length, questions: questions.length }).toEqual(says);
  };

  test("the map with its questions, the list, and every link that leads there, also after whoever has sent it did something with it", async () => {
    const { hub, here } = await hubOf(kept);
    const mine = whatIsMine(own, { address: hub.address });
    const [its] = await mine.all();
    expect(its).toMatchObject({ address, name: says.name, day });
    expect((await mine.look([its!])).get(address)).toEqual({ is: "as sent", number: 1, asked: asked ? { questions: 2, fresh: 1 } : null });
    const toRead = links?.toRead ?? `${HUB}/${address}#${OLD_KEY}`;
    const opens = async (link: string) => (await openLink(here(link))) as Opened;
    isMap((await opens(toRead)).sent);
    expect((await opens(toRead)).sent).toEqual(await mine.get(address));
    expect((await opens(toRead)).sent.number).toBe(1); // also when it was sent before there were numbers
    expect(readLink((await mine.usualLink(address, false))!)).toEqual(here(toRead));
    await mine.newLink(address, { name: "For a day", mayAsk: false, until: null });
    await mine.endLink(address, (await mine.links(address)).find(({ name }) => name === "For a day")!.way, { withQuestions: false });
    for (const link of [toRead, ...(links ? [links.toAsk, links["Für die Gäste"]] : [])]) isMap((await opens(link)).sent);
    await hub.close();
  });

  test.skipIf(!links)("what people have said with it. A link that had ended opens nothing, and whoever has sent the map can delete there", async () => {
    const { hub, here } = await hubOf(kept);
    const mine = whatIsMine(own, { address: hub.address });
    expect(await openLink(here(links!.ended))).toHaveProperty("cannot");
    expect((await mine.links(address)).map(({ name, link, mayAsk }) => [name, readLink(link), mayAsk])).toEqual([["", here(links!.toRead), false], ["", here(links!.toAsk), true], ["Für die Gäste", here(links!["Für die Gäste"]), true]]);
    const opened = (await openLink(here(links!.toAsk))) as Opened;
    const came = readSent(opened.sent).questions;
    const { pieces } = (await atTheLink(here(links!["Für die Gäste"])).read())!;
    const { questions, unread } = atALink(came, pieces);
    expect(questions.filter((q) => !came.some(({ id }) => id === q.id) || q.answers.length).flatMap((q) => [q, ...q.answers].map(({ who, words }) => `${who}: ${words}`))).toEqual(asked!);
    expect(unread).toEqual({ questions: [], answers: 0 });
    const ours = atTheLink(readLink((await mine.linkToOpen(address)).link) as Link);
    expect((await ours.read())!.seen).toBe(kept.whoGetsIn!.ways.find((way) => way.kind === "owner")!.seen);
    expect(await ours.do([{ remove: pieces[0]!.at, answers: 2 }], pieces)).toHaveLength(pieces.length - 3);
    await hub.close();
  });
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
    expect(page).toContain(info.replace(/ of .*/, " of WmTqL8dZcY3vNfJr5XeKpB"));
    return Buffer.from(hkdfSync("sha256", from, "", info, size));
  };
  const opens = (locked: string, key: Buffer, place = "") => {
    const its = Buffer.from(locked, "base64");
    const cipher = createDecipheriv("aes-128-gcm", key, its.subarray(1, 13)).setAAD(Buffer.concat([its.subarray(0, 1), Buffer.from(place)])).setAuthTag(its.subarray(-16));
    return JSON.parse(gunzipSync(Buffer.concat([cipher.update(its.subarray(13, -16)), cipher.final()])).toString("utf8"));
  };
  const own = "HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu";

  test("the numbers to try", async () => {
    const [{ address, key, proof }, list] = [await theirs(own, "maps", "6Tn4GkB"), await theirs(own, "lists", await listName(own))];
    for (const said of [own, address, key, proof, list.address]) expect(page).toContain(`\`${said}\``);
    for (const [what, size] of [["comes in", 32], ["opens the box", 16]] as const) expect(page).toContain(`\`${inLetters(made(bytes("PhNBmk2vAVNU3AbWKavfGF", 16), `system-map-wiki: ${what}`, size))}\``);
    expect(page).toContain(`\`${inLetters(made(bytes(own, 32), "system-map-wiki: opens my box at maps/6Tn4GkB", 16))}\``);
    expect(page).toContain(`\`${inLetters(made(bytes("5QSgdDAhURi5RqonpkLMJG", 16), "system-map-wiki: opens the cards of WmTqL8dZcY3vNfJr5XeKpB", 16))}\``);
  });

  test("a map from before there were lists", () => {
    const { standsAt, address } = all.find(({ whoGetsIn }) => !whoGetsIn)!;
    expect(opens(standsAt[`maps/${address}`]!, bytes(OLD_KEY, 16))).toMatchObject({ is: "map", day: "2026-12-30", map: { "map.json": expect.any(String) }, questions: {} });
  });

  test("a map with its list, from a link: the box, the map, and what was asked there. And from the own key every card", () => {
    const { standsAt, address, whoGetsIn, links } = all.find(({ whoGetsIn }) => whoGetsIn)!;
    const { ways, said, lock } = whoGetsIn!;
    const comes = (proof: Buffer) => ways.find((way) => way.proof === createHash("sha256").update(inLetters(proof)).digest("hex"))!;
    const secret = bytes(links!.toAsk.split("#")[1]!, 16);
    const way = comes(made(secret, "system-map-wiki: comes in", 32));
    const box = opens(way.box, made(secret, "system-map-wiki: opens the box", 16), `${address}/${way.way}/${lock}`);
    expect(Object.keys(box)).toEqual(["map", "ask"]);
    expect(opens(standsAt[`maps/${address}`]!, bytes(box.map, 16))).toMatchObject({ is: "map", number: 1, map: { "map.json": expect.any(String) } });
    expect(said.map((s) => opens(s.locked, bytes(box.ask[s.lock], 16), s.at).words)).toContain("How long do both of them run at the same time?");
    const mine = comes(made(bytes(own, 32), "system-map-wiki: changes maps/6Tn4GkB", 32));
    const { list } = opens(mine.box, made(bytes(own, 32), "system-map-wiki: opens my box at maps/6Tn4GkB", 16), `${address}/${mine.way}/${lock}`);
    const cards = ways.map((w) => opens(w.card, made(bytes(list, 16), `system-map-wiki: opens the cards of ${w.by}`, 16), `${address}/${w.way}`));
    expect(cards.map((card) => [card.kind, card.may, card.name, card.until])).toEqual([["owner", 511, undefined, null], ["link", 1, undefined, null], ["link", 3, undefined, null], ["link", 3, "Für die Gäste", 60_000]]);
    expect(links!.toRead.endsWith(`#${cards[1].secret}`)).toBe(true);
  });
});

test("there is at least the first day", () => expect(all.map((a) => a.day)).toContain("2026-12-30"));
