// A link stands in a document, in a chat or in a post for years, and nobody writes it anew when the app changes. So what was sent once is kept here as
// it was, letter by letter, and every version of the app has to open it.

import { createDecipheriv } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, test } from "vitest";
import { readSent } from "../src/core/index.ts";
import { HUB, openLink, readLink, type Sent, whatIsMine } from "../src/links/index.ts";
import { listName, theirs } from "../src/links/keys.ts";
import { linkTo } from "../src/links/link.ts";
import { aHub } from "./a-hub.ts";
import { root } from "./maps.ts";

type Kept = { day: string; own: string; address: string; says: { name: string; parts: number; arrows: number; events: number; questions: number }; standsAt: Record<string, string> };
const folder = path.join(root, "tests/sent");
const all = readdirSync(folder).filter((f) => f.endsWith(".json")).map((f): Kept => JSON.parse(readFileSync(path.join(folder, f), "utf8")));

describe.each(all)("what was sent on $day opens today [system-map: parts/links, arrows/what-stands-at-this-address]", ({ day, own, address, says, standsAt }) => {
  test("the map with its questions, the list, and the link that leads there", async () => {
    const hub = await aHub();
    for (const [at, locked] of Object.entries(standsAt)) hub.there.set(at, { locked: Buffer.from(locked, "base64"), opened: 0 });
    const mine = whatIsMine(own, { address: hub.address });
    const [its] = await mine.all();
    expect(its).toMatchObject({ address, name: says.name, day });
    expect(await mine.look([its!])).toEqual(new Map([[address, { is: "as sent", asked: null }]]));
    const link = readLink(await mine.linkTo(address));
    const sent = "cannot" in link ? link : ((await openLink(link)) as Sent);
    expect(sent).toEqual((await mine.get(address)).sent);
    const { map, questions } = readSent(sent as Sent);
    expect({ name: map.name, parts: map.parts.length, arrows: map.arrows.length, events: map.events.length, questions: questions.length }).toEqual(says);
    await hub.close();
  });
});

test("docs/links.md says it as it is, so somebody else can open a map too [system-map: parts/links]", async () => {
  const page = readFileSync(path.join(root, "docs/links.md"), "utf8");
  const own = "HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu";
  const { address, key, proof } = await theirs(own, "maps", "6Tn4GkB");
  const list = await theirs(own, "lists", await listName(own));
  for (const said of [own, address, key, proof, list.address, linkTo({ hub: HUB, address, key })]) expect(page).toContain(said);
  // and somebody opens the kept map with nothing but what stands on that page
  const letters = /`(1[1-9A-Za-z]{57})`/.exec(page)![1]!;
  const bytes = (text: string, size: number) => {
    const hex = [...text].reduce((all, letter) => all * 58n + BigInt(letters.indexOf(letter)), 0n).toString(16);
    return Buffer.from(hex.padStart(size * 2, "0"), "hex");
  };
  const locked = Buffer.from(all[0]!.standsAt[`maps/${address}`]!, "base64");
  const opens = createDecipheriv("aes-128-gcm", bytes(key, 16), locked.subarray(1, 13)).setAAD(locked.subarray(0, 1)).setAuthTag(locked.subarray(-16));
  const text = gunzipSync(Buffer.concat([opens.update(locked.subarray(13, -16)), opens.final()])).toString("utf8");
  expect(JSON.parse(text)).toMatchObject({ is: "map", day: "2026-12-30", map: { "map.json": expect.any(String) }, questions: {} });
});

test("there is at least the first day", () => expect(all.map((a) => a.day)).toContain("2026-12-30"));
