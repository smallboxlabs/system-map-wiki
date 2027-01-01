// A box can have a map of its own, and a link to that one can lie in the box. Anybody can have sent such a map, with anything in its boxes.

import { afterEach, beforeEach, expect, test } from "vitest";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { amongYourMaps, goAlong, type Leads, type Link, linkInside, linkTo, newKey, openLink, readLink, type Sent, wantedThere, whatIsMine } from "./index.ts";
import { byChance, KEY, OWN } from "./letters.ts";
import { asSent, readMap, textOfMap } from "./packets.ts";

const HUB = "https://systemmapwiki.me";
const [address, secret, window] = ["6Tn4GkBybTYQUi2Vr2ZREa", byChance(KEY), byChance(KEY)];
const box: Leads = { box: "parts/payments", at: `${HUB}/${address}` };
const its = (link: unknown) => linkInside({ "parts/payments": link as string }, box, HUB);

let hub: Hub;
beforeEach(async () => {
  hub = await aHub();
});
afterEach(() => hub.close());

test("a link in a box opens the map that the box names, and nothing else [system-map: arrows/open-this-link]", () => {
  expect(its(`${HUB}/${address}#${secret}`)).toEqual({ hub: HUB, address, secret });
  const wrongs = {
    "another map": `${HUB}/${byChance(KEY)}#${secret}`,
    "another hub": `https://a-stranger.example/${address}#${secret}`,
    "an invitation": `${HUB}/${address}#${byChance(OWN)}`,
    "a window, which is for one person": `${HUB}/${address}#${secret}~${window}`,
    "a window alone": `${HUB}/${address}#~${window}`,
    "a link without its key": `${HUB}/${address}`,
    "no link": "javascript:alert(1)",
    "nothing": "",
  };
  for (const [what, link] of Object.entries(wrongs)) expect([what, its(link)]).toEqual([what, null]);
});

test("the box can name a map in another hub, and there no link counts, because nobody knows who has put it there", () => {
  const other = { ...box, at: `https://a-stranger.example/${address}` };
  expect(linkInside({ "parts/payments": `${other.at}#${secret}` }, other, HUB)).toBeNull();
  expect(linkInside(undefined, box, HUB)).toBeNull();
  expect(linkInside({}, { ...box, box: "constructor" }, HUB)).toBeNull();
});

test("the page with somebody's own maps hears which one they want, and with which link it opens when it isn't among them. It can lead nowhere else [system-map: arrows/open-this-link]", () => {
  const link: Link = { hub: HUB, address, secret };
  const behind = (to: string) => wantedThere(new URL(to).hash, HUB);
  expect(new URL(amongYourMaps(box.at)).origin).toBe("https://my.systemmapwiki.me");
  expect(behind(amongYourMaps(box.at))).toEqual({ address, link: null });
  expect(behind(amongYourMaps(box.at, link))).toEqual({ address, link });
  for (const other of ["", `${address}x`, `https://a-stranger.example/${address}#${secret}`, `${linkTo(link)}~${window}`, `${HUB}/${address}#${byChance(OWN)}`, "javascript:alert(1)"]) expect([other, wantedThere(`#${other}`, HUB)]).toEqual([other, null]);
});

test("with the next version goes along what still leads where its box says [system-map: arrows/give-me-a-link]", () => {
  const link = `${HUB}/${address}#${secret}`;
  const inside = { "parts/payments": link, "parts/gone": link, "parts/elsewhere": link };
  expect(goAlong(inside, [box, { box: "parts/elsewhere", at: `${HUB}/${byChance(KEY)}` }, { box: "parts/new", at: box.at }], HUB)).toEqual({ "parts/payments": link });
  expect(goAlong(undefined, [box], HUB)).toEqual({});
});

test("only words are links, and there aren't more of them than a map can have pages", () => {
  const sent: Sent = { day: "2027-01-02", map: {}, questions: {} };
  const read = (inside: unknown) => asSent({ ...sent, inside });
  expect(read({ "parts/a": "x", "parts/b": 5, "parts/c": null, "parts/d": "x".repeat(1_000) })).toEqual({ ...sent, inside: { "parts/a": "x" } });
  for (const none of [undefined, null, [], "x", {}, { "parts/b": 5 }]) expect([none, read(none)]).toEqual([none, sent]);
  expect(Object.keys(read(Object.fromEntries(Array.from({ length: 2_000 }, (_, i) => [`parts/p${i}`, "x"])))!.inside!)).toHaveLength(500);
});

test("it is locked together with the map, so everybody who can read that one has it, and the hub doesn't [system-map: parts/links]", async () => {
  const mine = whatIsMine(newKey(), { address: hub.address });
  const [inner, outer] = [await mine.newAddress(), await mine.newAddress()];
  const sent: Sent = { day: "2027-01-02", map: { "parts/payments.md": "# Payments" }, questions: {} };
  await mine.send(inner, "Payments", sent, { instead: null });
  const link = (await mine.newLink(inner, { name: `Inside "Payments" of "The shop"`, mayAsk: false, until: null }))!;
  const went = await mine.send(outer, "The shop", { ...sent, inside: { "parts/payments": link } }, { instead: null });

  const opened = await openLink(readLink(went.link!) as Exclude<ReturnType<typeof readLink>, { cannot: string }>);
  if ("cannot" in opened) throw new Error(opened.cannot);
  const there = linkInside(opened.sent.inside, { box: "parts/payments", at: `${hub.address}/${inner}` }, hub.address)!;
  expect(linkTo(there)).toBe(link);
  expect(await openLink(there)).toMatchObject({ canAsk: false, sent: { map: sent.map } });
  expect((await mine.get(outer)).inside).toEqual({ "parts/payments": link });

  const key = link.split("#")[1]!;
  expect([...hub.there.values()].some(({ locked }) => locked.includes(key))).toBe(false);
  expect(readMap(textOfMap({ ...sent, inside: { "parts/payments": link } }))!.inside).toEqual({ "parts/payments": link });
});
