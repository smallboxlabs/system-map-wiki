// What stands on a card, in a box or in an answer comes from the hub, and there a program of somebody else can have written it. So what can't be is none.

import { describe, expect, test } from "vitest";
import { byChance, KEY, OWN } from "./letters.ts";
import { type Box, type Card, MAY, readAnswer, readBox, readCard, readList, textOfBox, textOfCard, thatHolds, withAllOfIt } from "./packets.ts";

const [secret, map, ask, list, way] = Array.from({ length: 5 }, () => byChance(KEY)) as [string, string, string, string, string];
const [open, knows, half, long] = Array.from({ length: 4 }, () => byChance(OWN)) as [string, string, string, string];
const each = { may: 3, until: 20_000, name: "For the guests", day: "2026-12-31" };
const link: Card = { ...each, kind: "link", secret };
const person: Card = { ...each, kind: "person", name: "Anna", open, knows };
const invitation: Card = { ...each, kind: "invitation", name: "Ben", secret: long, place: null, called: "Room booking", from: "Anna" };

describe("a card says what a way in is [system-map: parts/links]", () => {
  test("and is read as it was written", () => {
    const proof = "a".repeat(64); // who comes there. Older cards don't say it
    for (const its of [link, { ...link, until: null, name: "" }, { ...person, kind: "window", name: "" }, { ...person, kind: "window", name: "", proof }, person, { ...person, proof }, { ...person, kind: "owner", may: 511, name: "" }, invitation, { ...invitation, place: way }] as Card[])
      expect(readCard(textOfCard(its))).toEqual(JSON.parse(JSON.stringify(its)));
  });
  test("one with something on it that can't be is none", () => {
    const wrongs: [Card, object[]][] = [
      [link, [{ kind: "king" }, { may: 0 }, { may: 2 }, { may: "3" }, { may: 1.5 }, { until: "tomorrow" }, { until: undefined }, { name: 7 }, { day: undefined }, { secret: "too short" }, { secret: `${secret}x` }, { secret: null }]],
      [person, [{ open: secret }, { open: undefined }, { knows: 7 }, { knows: undefined }]],
      [{ ...person, kind: "window" }, [{ open: undefined }, { knows: undefined }, { may: 7 }]], // a window never changes the map
      [invitation, [{ secret }, { place: "somewhere" }, { called: 7 }, { from: undefined }]],
    ];
    for (const [card, all] of wrongs) for (const wrong of all) expect([wrong, readCard(JSON.stringify({ ...card, ...wrong }))]).toEqual([wrong, null]);
    for (const none of ["", "null", "[]", "{}", "a card"]) expect([none, readCard(none)]).toEqual([none, null]);
  });
  test("and nothing on it is longer than an app writes it, and no day is one that nobody can read", () => {
    const smiles = (most: number) => "🙂".repeat(most);
    expect(readCard(JSON.stringify({ ...invitation, name: smiles(5_000), from: smiles(5_000), called: smiles(5_000), day: "some day", until: 9e15 }))).toEqual({ ...invitation, name: smiles(60), from: smiles(60), called: smiles(100), day: "", until: 2_932_896 });
  });
});

describe("what somebody may do hangs together [system-map: parts/links]", () => {
  test("half of what goes together is none of it, and whoever can't read can do nothing", () => {
    const { read, ask, change, clear, link, invite, takeBack, manage } = MAY;
    for (const [may, holds] of [
      [0, 0], [ask, 0], [ask | change | clear, 0], [511 & ~read, 0],
      [read, read], [read | ask, read | ask], [read | change, read], [read | ask | change, read | ask], [read | ask | clear, read | ask], [read | change | clear, read], [read | ask | change | clear, read | ask | change | clear],
      [read | manage, read], [withAllOfIt(manage) & ~link, withAllOfIt(change)| invite], [withAllOfIt(manage) & ~change, read | ask | link | invite], [withAllOfIt(manage), withAllOfIt(manage)],
      [read | takeBack, read | takeBack], [511, 511],
    ] as const) expect([may, thatHolds(may)]).toEqual([may, holds]);
  });
});

describe("in a box lie the keys of a map", () => {
  const empty: Box = { map, ask: {}, list: null, owner: null, cards: null, half: null, name: null, letter: null };
  test("and it is read as it was written", () => {
    for (const box of [empty, { ...empty, ask: { 1: ask }, list, owner: way, half }, { ...empty, cards: secret, name: "Ben", letter: { called: "Room booking", from: "Anna" } }]) expect(readBox(textOfBox(box))).toEqual(box);
  });
  test("one without the key of the map is none, and what is no key in it isn't there", () => {
    for (const none of ["", "[]", "{}", `{"map":"too short"}`, JSON.stringify({ ask: { 1: ask } })]) expect([none, readBox(none)]).toEqual([none, null]);
    expect(readBox(JSON.stringify({ map, ask: { 1: ask, 2: "no key", 3: null }, list: 7, owner: "nobody", cards: long, half: secret, name: 7, letter: { called: "Room booking" } }))).toEqual({ ...empty, ask: { 1: ask } });
    expect(readBox(JSON.stringify({ map, ask: [ask, "x"] }))).toEqual(empty);
  });
});

describe("whoever says yes leaves an answer", () => {
  const answer = { proof: "a".repeat(64), open, knows, day: "2026-12-31" };
  test("and one with something in it that can't be is none", () => {
    expect(readAnswer(JSON.stringify(answer))).toEqual(answer);
    for (const wrong of [{ proof: undefined }, { open: secret }, { knows: 7 }, { day: 7 }]) expect([wrong, readAnswer(JSON.stringify({ ...answer, ...wrong }))]).toEqual([wrong, null]);
    expect(readAnswer(JSON.stringify({ ...answer, day: "some day" }))).toEqual({ ...answer, day: "" });
  });
});

describe("on somebody's own list whoever has found a computer of theirs can write what they want [system-map: parts/links]", () => {
  const kept = { address: byChance(KEY), name: "Room booking", day: "2026-12-31", number: 3, lock: 2, version: "a".repeat(64), as: "Anna", hub: "https://maps.our-team.example" };
  const browser = { key: byChance(OWN), name: "Safari on an iPhone", day: "2026-12-31" };
  const signer = `${"a".repeat(43)}=`;
  const read = (list: object) => readList(JSON.stringify({ is: "list", maps: [], ...list }))!;

  test("what an app has written there is read as it was, also what a newer one has written beside it", () => {
    const its = { maps: [{ ...kept, colour: "blue" }], browsers: [{ ...browser, colour: "red" }], me: "Anna", next: { signer, from: 20_848 }, before: { key: byChance(OWN), nth: 2, signer } };
    expect(read(its)).toMatchObject({ ...its, others: [] });
  });
  test("one long name doesn't take the room of everything else: of each thing stays as much as an app writes", () => {
    const long = "🙂".repeat(5_000);
    const [words, upTo] = [{ name: long, as: long, day: long, version: long, more: long }, (most: number) => "🙂".repeat(most)];
    const { maps, browsers, me } = read({ maps: [{ ...kept, ...words }], browsers: [{ ...browser, name: long, more: long }], me: long });
    expect(maps).toEqual([{ ...kept, name: upTo(100), as: upTo(100), day: upTo(10), version: upTo(64) }]);
    expect([browsers, me]).toEqual([[{ ...browser, name: upTo(100) }], upTo(100)]);
  });
  test("what can't be the address of a map or of a hub is no map, and what can't be half of a spare key is none", () => {
    for (const wrong of [{ address: "x" }, { address: "0".repeat(22) }, { address: 7 }, { hub: "https://maps.example/a/path" }, { hub: `https://${"a".repeat(300)}.example` }, { hub: "a hub" }, { name: 7 }, { number: "3" }])
      expect([wrong, read({ maps: [{ ...kept, ...wrong }] }).maps]).toEqual([wrong, []]);
    for (const wrong of ["short", `${"a".repeat(44)}=`, "a".repeat(44), 7]) {
      const { next, before } = read({ next: { signer: wrong, from: 20_848 }, before: { key: byChance(OWN), nth: 2, signer: wrong } });
      expect([wrong, next, before]).toEqual([wrong, undefined, undefined]);
    }
  });
  test("and nobody has hundreds of browsers", () => {
    expect(read({ browsers: Array.from({ length: 300 }, () => ({ ...browser, key: byChance(OWN) })) }).browsers).toHaveLength(20);
  });
});
