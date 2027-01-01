// The window for what no terminal may show: somebody's spare key, the browsers that they connect, and what they do when they have lost a computer. In these
// tests a program sits in front of it, in the place of their browser.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { writesOnTheList } from "../../tests/a-list.ts";
import { aProject, type By, empty, linkIn, type, works } from "../../tests/a-terminal.ts";
import { dayIn, inDays } from "../../tests/days.ts";
import { aNewBrowser, changedKey, firstKey, forgetIts, isStillThere, type Link, myMaps, newKey, newSpare, onPaper, openLink, type OwnKey, ownList, readKey, readLink, sayYesThere, textOfKey, toConnect, whenOver } from "../links/index.ts";
import { takeAway } from "../links/hub.ts";
import { listName, theirs } from "../links/keys.ts";
import type { HowItWent, You } from "../server/index.ts";
import { howItWent } from "./news.ts";

const NAME = "An example: booking a meeting room";
const KEY = ".system-map-wiki-key.json";
const LOCKED_OUT = "This computer was locked out on 2026-12-31, with your spare key, and gets in nowhere any more.";
const REPLACED = "This spare key opens nothing any more. Another one has taken its place on 2026-12-31, so look for that one.";
const NOT_THIS_ONE = "This is a spare key, and not the one that belongs here.";
const NEW_LINKS = (names: string) => `Links that are new in your name since this computer has looked last: ${names}. To see and end links:`;
const ON_PAPER = /(?:[0-9A-Z]{4}-){6}[0-9A-Z]{4}/;

let hub: Hub;
let patrick: By;
beforeEach(async () => {
  [hub, patrick] = [await aHub(), { home: empty("Patrick's laptop") }];
});
afterEach(() => hub.close());

const nowhere = () => empty("nowhere");
const fileOf = ({ home }: By) => path.join(home, KEY);
const textAt = (by: By) => readFileSync(fileOf(by), "utf8");
const keyAt = (by: By) => readKey(textAt(by)) as OwnKey;
/** Another computer with the same key. */
const sameOn = (what: string, by: By): By => {
  const home = empty(what);
  writeFileSync(path.join(home, KEY), textAt(by));
  return { home };
};
/** They send the map of their project. */
async function sends(by: By, at = hub) {
  const link = linkIn(await works(aProject(), ["link", "--hub", at.address, "--yes"], by));
  return { link, address: new URL(link).pathname.slice(1), short: new URL(link).pathname.slice(1, 8) };
}
const complains = async (args: string[], by: By) => (await type(nowhere(), args, by)).complains;

type No = { cannot: string };
type Does = <Its = You>(deed: string, said?: object) => Promise<Its>;
const itsOwn = () => ({ args: ["me", "--hub", hub.address] }); // this one isn't ours, so a computer without a key has to be told
/** They type this, and a window opens in their browser. "inIt" is what they do there, and then they close it. When it "stays", they leave it open. */
async function inTheWindow<T>(by: By, inIt: (does: Does) => Promise<T>, { args = ["me"], stays = false } = {}) {
  let its!: Promise<T>;
  const browse = async (address: string) => {
    const to = (await fetch(address, { redirect: "manual" })).headers.get("location")!;
    const headers = { Authorization: `Bearer ${new URL(to).hash.slice(1)}`, "Content-Type": "application/json" };
    const leaves = new AbortController();
    const here = await fetch(new URL("/you/here", to), { headers, signal: leaves.signal });
    await here.body!.getReader().read(); // an answer that nobody reads is thrown away at some moment, and then the window believes that they have left
    const does = async (deed: string, said: object = {}) => (await fetch(new URL(`/you/${deed}`, to), { method: "POST", headers, body: JSON.stringify(said) })).json() as unknown;
    its = inIt(does as Does).finally(() => stays || leaves.abort());
    its.catch(() => {}); // it is awaited at the end
  };
  const { status, ...said } = await type(nowhere(), args, { ...by, browse, window: { grace: 30 } });
  const got = await its;
  expect(`${said.says}\n${said.complains}`).not.toMatch(ON_PAPER); // no terminal ever shows it
  return { status, ...said, got };
}
/** They have copied it from the window, and it isn't on their computer any more. That is long ago, or so many "days". */
const writesItDown = async (by: By, { days = 31 } = {}) => {
  const { got } = await inTheWindow(by, async (does) => {
    const { spare } = await does<{ spare: string }>("show");
    expect(await does("written", { last: spare.slice(-4) })).toMatchObject({ is: "paper" });
    return spare;
  });
  hub.listsAreOlder(days);
  return got;
};

describe("the window with somebody's spare key [system-map: parts/commands, arrows/where-is-my-key]", () => {
  test("shows it for as long as it lies on this computer. When they have written it down, it goes, and no terminal has ever shown it", async () => {
    await sends(patrick);
    const { status, says, got } = await inTheWindow(patrick, async (does) => {
      expect(await does("look")).toEqual({ is: "here", waits: [], browsers: [] });
      const { spare } = await does<{ spare: string }>("show");
      expect(await does("show")).toEqual({ spare, hub: hub.address }); // whoever has a hub of their own needs that on another computer, too
      for (const last of ["0000", "", undefined, 7]) expect([last, await does<No>("written", { last })]).toEqual([last, { cannot: "That isn't how it ends. Look at it once more, where you have written it down." }]);
      expect(keyAt(patrick).spare).toBe(spare);
      expect(await does("written", { last: ` ${spare.slice(-4).toLowerCase()} ` })).toEqual({ is: "paper", waits: [], browsers: [] });
      expect(await does<No>("show")).toEqual({ cannot: "It isn't on this computer any more." });
      return spare;
    });
    expect([status, got]).toEqual([0, expect.stringMatching(ON_PAPER)]);
    expect(says).toBe("A window for you alone is open in your browser. There you connect your phone, see your spare key, and lock out a computer that you have lost. Close it when you are done, and this command ends.");
    expect(textAt(patrick)).not.toContain(got);
    expect(await works(nowhere(), ["links"], patrick)).toContain("You have sent 1 map:"); // everything else goes on
  });

  test("needs a browser on this computer, and without one it says so and shows nothing", async () => {
    await sends(patrick);
    const spare = keyAt(patrick).spare!;
    const none = await type(nowhere(), ["me"], patrick);
    expect(none).toEqual({ status: 1, says: "", complains: "This needs a browser on this computer, and none came. A terminal is no place for a spare key." });
    const broken = await type(nowhere(), ["me"], { ...patrick, browse: async () => Promise.reject(new Error("no such program")) });
    expect([broken.status, broken.complains.includes(spare)]).toEqual([1, false]);
  });

  test("with --open the command is over at once, and the window stays", async () => {
    const started: (readonly string[])[] = [];
    const says = { says: "A window for you alone is open in your browser. There you connect your phone, and more." };
    const beside = async (args: readonly string[]) => (started.push(args), args.length > 1 ? { complains: "This needs a browser on this computer, and none came." } : says);
    expect(await type(nowhere(), ["me", "--open"], { ...patrick, beside })).toEqual({ status: 0, says: "A window for you alone is open in your browser.", complains: "" });
    expect(await type(nowhere(), ["me", "--open", "--hub", hub.address], { ...patrick, beside })).toEqual({ status: 1, says: "", complains: "This needs a browser on this computer, and none came." });
    expect(started).toEqual([["me"], ["me", "--hub", hub.address]]);
    expect((await type(nowhere(), ["me", "--open"], patrick)).status).toBe(1);
  });

  test("a key that is older than any spare one gets one there, and from then on it opens nothing any more", async () => {
    writeFileSync(fileOf(patrick), textOfKey(newKey(), hub.address));
    const { link, short } = await sends(patrick);
    const old = sameOn("a copy of the old key", patrick);
    await inTheWindow(patrick, async (does) => {
      expect(await does("look")).toEqual({ is: "none", waits: [], browsers: [] });
      expect(await does<HowItWent>("make")).toEqual({ you: { is: "here", waits: [], browsers: [] }, maps: [{ name: NAME, short, is: "moved", says: [], people: [], knows: 1 }], says: [] });
      expect(await does<HowItWent>("make")).toEqual({ you: { is: "here", waits: [], browsers: [] }, maps: [], says: [] }); // and only once
    });
    expect(keyAt(patrick)).toMatchObject({ nth: 1, spare: expect.stringMatching(ON_PAPER) });
    expect(await complains(["links"], old)).toContain(LOCKED_OUT);
    expect((await type(nowhere(), ["open"], { ...patrick, pastes: link })).status).toBe(0); // every link stays as it was
  });

  test("a hub that is older can't do that yet. Then it says so, and nothing has changed", async () => {
    const older = await aHub({ older: true });
    writeFileSync(fileOf(patrick), textOfKey(newKey(), older.address));
    await sends(patrick, older);
    const before = textAt(patrick);
    const { got } = await inTheWindow(patrick, (does) => does<No>("make"));
    expect(got).toEqual({ cannot: "This hub can't give a place another key yet. Nothing has changed." });
    expect(textAt(patrick)).toBe(before);
    expect(await works(nowhere(), ["links"], patrick)).toContain("You have sent 1 map:");
    await older.close();
  });
});

describe("somebody has lost a computer [system-map: parts/commands, arrows/where-is-my-key]", () => {
  test("they type their spare key at home, and it is locked out at once. Later they have it back, and let it in again", async () => {
    const { link, short } = await sends(patrick);
    const spare = await writesItDown(patrick);
    const laptop = sameOn("the laptop that is lost", patrick);
    const { got, status } = await inTheWindow(patrick, (does) => does<HowItWent>("lock-out", { spare: spare.toLowerCase().replaceAll("-", " ") }));
    expect([status, got]).toEqual([0, { you: { is: "paper", waits: [], browsers: [] }, maps: [{ name: NAME, short, is: "moved", says: [], people: [], knows: 1 }], says: [] }]);
    expect(await works(nowhere(), ["links"], patrick)).toContain("You have sent 1 map:");
    expect(await complains(["links"], laptop)).toContain(LOCKED_OUT);
    expect((await type(nowhere(), ["open"], { ...laptop, pastes: link })).status).toBe(0); // the link is everybody's, and still opens

    await inTheWindow(laptop, async (does) => {
      expect(await does("look")).toEqual({ is: "out", day: "31 December 2026", waits: [] });
      expect(await does<HowItWent>("let-in", { spare })).toEqual({ you: { is: "paper", waits: [], browsers: [] }, maps: [], says: [] });
    });
    expect(await works(nowhere(), ["links"], laptop)).toContain("You have sent 1 map:");
    expect(keyAt(laptop)).toEqual(keyAt(patrick));
  });

  test("while the spare key still lies on this computer, nobody has to type it. They get a new one, because it can lie on the lost one, too. And they read what has come there in their name", async () => {
    const { short } = await sends(patrick);
    await works(nowhere(), ["people", short, "--invite", "Marta", "--from", "Patrick"], patrick);
    const laptop = sameOn("the laptop that is lost", patrick);
    const before = (await works(nowhere(), ["links", short], patrick), keyAt(patrick).spare!); // this computer has seen the list as it is
    await works(nowhere(), ["links", short, "--new", "For a friend"], laptop);
    const { got } = await inTheWindow(patrick, (does) => does<HowItWent>("lock-out"));
    expect(got).toEqual({ you: { is: "here", waits: [], browsers: [] }, maps: [{ name: NAME, short, is: "moved", says: [{ says: NEW_LINKS('"For a friend"'), type: `links ${short}` }], people: [], knows: 2 }], says: [] });
    const spare = keyAt(patrick).spare!;
    expect([spare, spare === before, keyAt(patrick).nth]).toEqual([expect.stringMatching(ON_PAPER), false, 1]);
    // whoever has the laptop finds the old one in its file. And when Patrick has it back, they type the new one there
    await inTheWindow(laptop, async (does) => {
      expect(await does("look")).toEqual({ is: "out", day: "31 December 2026", waits: [] });
      for (const deed of ["let-in", "lock-out"]) expect([deed, await does<No>(deed, { spare: before })]).toEqual([deed, { cannot: REPLACED }]);
      expect(keyAt(laptop).spare).toBe(before);
      expect(await does<HowItWent>("let-in", { spare })).toEqual({ you: { is: "paper", waits: [], browsers: [] }, maps: [], says: [] });
    });
    expect([keyAt(laptop).key, keyAt(laptop).spare]).toEqual([keyAt(patrick).key, undefined]);
    expect(await works(nowhere(), ["links"], laptop)).toContain("You have sent 1 map:");
  });

  test("a computer that was locked out locks out all others, when they have nothing else left. Also with a spare key that is newer than what lies there", async () => {
    await sends(patrick);
    const laptop = sameOn("the laptop that is lost", patrick);
    await inTheWindow(patrick, (does) => does("lock-out"));
    const spare = await writesItDown(patrick);
    const { got } = await inTheWindow(laptop, (does) => does<HowItWent>("lock-out", { spare }));
    expect([got.you, got.maps.map(({ is }) => is)]).toEqual([{ is: "paper", waits: [], browsers: [] }, ["moved"]]);
    expect(await works(nowhere(), ["links"], laptop)).toContain("You have sent 1 map:");
    expect(await complains(["links"], patrick)).toContain(LOCKED_OUT);
  });

  test("what is on paper stays good only when their list has said for thirty days that it has gone from the computer. Whoever has found one can write that there, too", async () => {
    for (const days of [0, 30, 31]) {
      const by: By = { home: empty(`written down ${days} days ago`) };
      await sends(by);
      const spare = await writesItDown(by, { days });
      const { got } = await inTheWindow(by, (does) => does<HowItWent>("lock-out", { spare }));
      expect([days, got.you.is, keyAt(by).spare === undefined]).toEqual([days, days > 30 ? "paper" : "here", days > 30]);
    }
  });

  test("when their list couldn't even hear that it is on paper, they get a new one, too", async () => {
    await sends(patrick);
    const heal = hub.break("before", Infinity, (method, to) => method === "PUT" && to.startsWith("/api/lists/"));
    const spare = await writesItDown(patrick); // nobody has to wait for the hub with that
    heal();
    const { got } = await inTheWindow(patrick, (does) => does<HowItWent>("lock-out", { spare }));
    expect([got.you, keyAt(patrick).spare === spare]).toEqual([{ is: "here", waits: [], browsers: [] }, false]);
  });

  test("when somebody has seen their spare key, they get another one for it, and nobody gets in any more with the one that was seen", async () => {
    const { short } = await sends(patrick);
    const seen = await writesItDown(patrick);
    const [office, other] = [sameOn("the office", patrick), await onPaper(newSpare())];
    const { got } = await inTheWindow(patrick, async (does) => [await does<No>("another", { spare: other }), await does<HowItWent>("another", { spare: seen })] as const);
    expect(got).toEqual([{ cannot: "This is a spare key, and not the one that belongs here." }, { you: { is: "here", waits: [], browsers: [] }, maps: [{ name: NAME, short, is: "moved", says: [], people: [], knows: 1 }], says: [] }]);
    const spare = await writesItDown(patrick);
    expect(spare).not.toBe(seen);
    await inTheWindow(office, async (does) => {
      expect(await does("look")).toEqual({ is: "out", day: "31 December 2026", waits: [] });
      expect(await does<No>("let-in", { spare: seen })).toEqual({ cannot: REPLACED });
      expect((await does<HowItWent>("let-in", { spare })).you).toEqual({ is: "paper", waits: [], browsers: [] });
    });
    for (const by of [patrick, office]) expect(await works(nowhere(), ["links"], by)).toContain("You have sent 1 map:");
  });

  test("a spare key with a mistake in it, or the one of somebody else, changes nothing", async () => {
    await sends(patrick);
    const spare = await writesItDown(patrick);
    const [before, other] = [textAt(patrick), await onPaper(newSpare())];
    const wrong = `${spare.slice(0, -1)}${spare.endsWith("0") ? "1" : "0"}`;
    const heard = hub.heard.length;
    await inTheWindow(patrick, async (does) => {
      expect(await does<No>("lock-out", { spare: wrong })).toEqual({ cannot: "One of the letters isn't right. Compare it with your spare key once more." });
      expect(await does<No>("lock-out", { spare: other })).toEqual({ cannot: "This is a spare key, and not the one that belongs here." });
      for (const none of ["", "my spare key", undefined, 7]) expect((await does<No>("lock-out", { spare: none })).cannot).toContain("This is no spare key. It has 28 letters and digits");
    });
    expect([textAt(patrick), hub.heard.slice(heard).filter(({ method }) => method !== "GET" && method !== "HEAD")]).toEqual([before, []]);
  });

  test("whoever has found it takes their list away, or a map off it. Then the spare key lets nobody in at first, and it locks out the lost one at every map", async () => {
    const [one, two] = [await sends(patrick), await sends(patrick)];
    const spare = await writesItDown(patrick);
    const laptop = sameOn("the laptop that is lost", patrick);
    const { key } = keyAt(laptop);
    await ownList(key, { address: hub.address }).change((maps) => maps.filter(({ address }) => address === one.address));
    await ownList(key, { address: hub.address }).end("2026-12-30");
    const fresh: By = { home: empty("a new computer") };
    const heal = hub.break("before", Infinity, (_, to) => to.startsWith(`/api/maps/${two.address}`));
    const { got } = await inTheWindow(fresh, async (does) => [await does<No>("let-in", { spare }), existsSync(fileOf(fresh)), await does<HowItWent>("lock-out", { spare })] as const, itsOwn());
    expect(got.slice(0, 2)).toEqual([{ cannot: expect.stringMatching(/^The list of your maps was ended, although this spare key still gets in at them\..+So lock all others out with it, and everything is back\.$/) }, false]);
    expect([got[2].you.waits, got[2].maps.map(({ short, is }) => [short, is]), got[2].says]).toEqual([[NAME], [[one.short, "moved"], [two.short, "not yet"]], [expect.stringContaining("The hub doesn't answer.")]]);
    heal();
    const then = await inTheWindow(fresh, async (does) => [(await does("look")).waits, await does<HowItWent>("go-on")] as const);
    expect([then.got[0], then.got[1].you.waits, then.got[1].maps.map(({ short, is }) => [short, is])]).toEqual([[NAME], [], [[two.short, "moved"]]]);
    expect(then.got[1].says).toEqual([`Somebody has changed the list of your maps, and that needs a key of yours. This one is on it again as before: "${NAME}".`]);
    expect(await works(nowhere(), ["links"], fresh)).toContain("You have sent 2 maps");
    expect(await complains(["links", two.short], laptop)).toContain("This computer was locked out on");
  });

  test("a hub that they have written there, and that never answers, makes nobody wait for long", async () => {
    await sends(patrick);
    const [spare, strange] = [await writesItDown(patrick), await aHub()];
    await ownList(keyAt(patrick).key, { address: hub.address }).change((maps) => [...maps, { address: "x".repeat(22), name: "Nowhere", day: "2026-12-30", hub: strange.address }]);
    const goesOn = strange.break("before", Infinity);
    await inTheWindow(patrick, (does) => does("lock-out", { spare }));
    goesOn();
    strange.before = () => new Promise(() => {});
    const began = Date.now();
    expect(await complains(["links"], patrick)).toContain('The computer that you have locked out still gets in at "Nowhere". The next command tries it once more.');
    expect(Date.now() - began).toBeLessThan(20_000); // five seconds for that, ten to look at it, and no half a minute for each
    const its = JSON.parse(textAt(patrick)) as { moving: { since: number } };
    writeFileSync(fileOf(patrick), JSON.stringify({ ...its, moving: { ...its.moving, since: its.moving.since - 30 } }));
    expect(await complains(["links"], patrick)).toBe(`For thirty days "Nowhere" couldn't be given your new key, so it isn't on your list any more. Whoever has the lost computer can still get in there. The hub doesn't answer. Look whether you are online, and try it again in a moment.`);
    expect([keyAt(patrick).moving, await works(nowhere(), ["links"], patrick)]).toEqual([undefined, expect.stringMatching(/^You have sent 1 map:/)]);
    await strange.close();
  }, 60_000);

  test("where a map can't be reached, it says so, and the next command goes on without the spare key", async () => {
    const [one, two] = [await sends(patrick), await sends(patrick)];
    const spare = await writesItDown(patrick);
    const laptop = sameOn("the laptop that is lost", patrick);
    const heal = hub.break("before", Infinity, (_, to) => to.startsWith(`/api/maps/${two.address}`));
    const { got } = await inTheWindow(patrick, async (does) => [await does<HowItWent>("lock-out", { spare }), await does("look"), await does<HowItWent>("go-on")] as const);
    expect([got[0].maps.map(({ is }) => is), got[0].says]).toEqual([["moved", "not yet"], [expect.stringContaining("The hub doesn't answer.")]]);
    expect([got[0].you, got[1], got[2].you, got[2].maps.map(({ is }) => is)]).toEqual([...Array.from({ length: 3 }, () => ({ is: "paper", waits: [NAME], browsers: [] })), ["not yet"]]);
    expect(await complains(["links"], patrick)).toContain(`The computer that you have locked out still gets in at "${NAME}". The next command tries it once more.`);
    expect(textAt(patrick)).not.toContain(spare);
    heal();
    const then = await type(nowhere(), ["links"], patrick);
    expect([then.says, then.complains]).toEqual([expect.stringContaining("You have sent 2 maps"), `The computer that you have locked out doesn't get in any more at "${NAME}".`]);
    expect([keyAt(patrick).moving, (await complains(["links", one.short], laptop)).includes(LOCKED_OUT)]).toEqual([undefined, true]);
    await works(nowhere(), ["links"], patrick); // and it is said once
  });

  for (const isOnPaper of [true, false]) { // and when it isn't, each time there is another spare key, which can't make the keys before it
    test(`a second one is lost while a map still can't be reached, and the spare key ${isOnPaper ? "is on paper" : "still lies here"}. The next command leads that map from the first key to the last, and both are out`, async () => {
      const [, two] = [await sends(patrick), await sends(patrick)];
      const said = isOnPaper ? { spare: await writesItDown(patrick) } : {};
      const laptop = sameOn("the first that is lost", patrick);
      const heal = hub.break("before", Infinity, (_, to) => to.startsWith(`/api/maps/${two.address}`));
      await inTheWindow(patrick, (does) => does("lock-out", said));
      const office = sameOn("the second that is lost", patrick);
      hub.listsAreOlder(31);
      await inTheWindow(patrick, (does) => does("lock-out", said));
      const lies = JSON.parse(textAt(patrick)) as { nth: number; moving: { key: string; earlier: { key: string; signs: Record<string, string> }[] } };
      expect([lies.nth, lies.moving.key, lies.moving.earlier.map(({ key, signs }) => [key, Object.keys(signs)])]).toEqual([isOnPaper ? 3 : 1, keyAt(office).key, [[keyAt(laptop).key, [two.address]]]]);
      heal();
      const { says, complains: then } = await type(nowhere(), ["links"], patrick);
      expect([says, then]).toEqual([expect.stringContaining("You have sent 2 maps"), `The computer that you have locked out doesn't get in any more at "${NAME}".`]);
      expect(keyAt(patrick).moving).toBeUndefined();
      for (const lost of [laptop, office]) expect(await complains(["links"], lost)).toContain(LOCKED_OUT);
    });
  }

  test("whoever has found it has made a thousand links. They read the first ten, and how many more there are", () => {
    const links = Array.from({ length: 1_000 }, (_, i) => `Link ${i + 1}`);
    const { maps } = howItWent([{ address: "a".repeat(22), name: NAME, is: "moved", links, knows: links, people: [], news: [] }]);
    expect([maps[0]!.says[0]!.says, maps[0]!.knows]).toEqual([expect.stringMatching(/"Link 9", "Link 10" and 990 more\. To see and end links:$/), 1_000]);
  });

  test("whoever has found it breaks what lies at their place, lets somebody in, and takes a map back. They read all of that, and the map stands there again as this computer has seen it last", async () => {
    const [one, two] = [await sends(patrick), await sends(patrick)];
    const comes = async (name: string, by: By) => {
      const link = linkIn(await works(nowhere(), ["people", one.short, "--invite", name, "--from", "Patrick"], patrick));
      await works(nowhere(), ["open", "--yes"], { home: empty(`${name}'s home`), pastes: link });
      await works(nowhere(), ["people", one.short], by);
    };
    await comes("Marta", patrick); // and this is the last that the computer at home sees
    const laptop = sameOn("the laptop that is lost", patrick);
    await comes("A friend of the thief", laptop);
    await works(nowhere(), ["take-back", two.short, "--yes"], laptop);
    hub.there.get(`maps/${one.address}`)!.ways.find(({ kind }) => kind === "owner")!.box = "bm9ib2R5IGNhbiBvcGVuIHRoaXM=";
    const { got } = await inTheWindow(patrick, (does) => does<HowItWent>("lock-out"));
    expect(got.maps).toEqual([
      { name: NAME, short: one.short, is: "moved", says: [{ says: "Nobody could read any more what lay there for you. So the map stands there again as this computer has seen it last, with everybody who still gets in there in the same way." }], people: ["Marta"], knows: 1 },
      { name: NAME, short: two.short, is: "no way in", says: [], people: [], knows: 0 },
    ]);
    expect(got.says).toEqual([`You don't get in any more at "${NAME}", so it isn't on your list. When you haven't taken it back or left it yourself in the last thirty days, somebody has done that with a key of yours, or whoever looks after it has taken you off.`]);
  });

  test("what has come at a map that couldn't be reached then, the next command says, and which others get in there", async () => {
    const { short, address } = await sends(patrick);
    await works(nowhere(), ["links", short], patrick); // this computer has seen the list as it is
    const laptop = sameOn("the laptop that is lost", patrick);
    await works(nowhere(), ["links", short, "--new", "For a friend"], laptop);
    await works(nowhere(), ["open", "--yes"], { home: empty("somebody's home"), pastes: linkIn(await works(nowhere(), ["people", short, "--invite", "Somebody", "--from", "Patrick"], laptop)) });
    const heal = hub.break("before", Infinity, (_, to) => to.startsWith(`/api/maps/${address}`));
    await inTheWindow(patrick, (does) => does<HowItWent>("lock-out"));
    heal();
    expect((await complains(["links"], patrick)).split("\n")).toEqual([
      `The computer that you have locked out doesn't get in any more at "${NAME}".`,
      `At "${NAME}": ${NEW_LINKS('"For a friend"')} npx system-map-wiki links ${short} Somebody has said yes, and is on the list now.`,
      `Who else gets in at "${NAME}": "Somebody". When you don't know one of them, take them off: npx system-map-wiki people ${short}`,
    ]);
  });

  test("a laptop comes back from which somebody has taken away what says that it was locked out. The spare key of now lets it in all the same", async () => {
    await sends(patrick);
    const laptop = sameOn("the laptop that is lost", patrick);
    await inTheWindow(patrick, (does) => does("lock-out"));
    const spare = await writesItDown(patrick);
    const { address, proof } = await theirs(keyAt(laptop).key, "lists", await listName(keyAt(laptop).key));
    await takeAway({ hub: { address: hub.address }, kind: "lists", address }, proof);
    const { got } = await inTheWindow(laptop, async (does) => [await does<No>("let-in", { spare: await onPaper(newSpare()) }), await does<HowItWent>("let-in", { spare })] as const);
    expect(got).toEqual([{ cannot: NOT_THIS_ONE }, { you: { is: "paper", waits: [], browsers: [] }, maps: [], says: [] }]);
    expect(await works(nowhere(), ["links"], laptop)).toContain("You have sent 1 map:");
  });
});

describe("somebody can't find their spare key [system-map: parts/commands, arrows/where-is-my-key]", () => {
  const A_DAY = 86_400_000;
  /** The clock is only for the hub and for the key. What the commands call today stays the last day of the year. */
  const daysGoBy = (days: number) => {
    const then = Date.now() + days * A_DAY;
    vi.spyOn(Date, "now").mockReturnValue(then);
  };
  afterEach(() => void vi.restoreAllMocks());
  /** They make another one in the window, and write it down. */
  const asksForOne = async (by: By) => {
    await inTheWindow(by, (does) => does("another-that-waits"));
    return (await inTheWindow(by, async (does) => {
      const { spare } = await does<{ spare: string }>("show");
      await does("written", { last: spare.slice(-4) });
      return spare;
    })).got;
  };
  const notYou = "If you haven't asked for it, somebody else has your key. Then lock them out";

  test("so they make another one, which lies there until they have written it down. It counts after thirty days, and until then whoever looks at the maps reads that", async () => {
    await sends(patrick);
    const [first, office] = [await writesItDown(patrick), sameOn("the office", patrick)];
    const next = { from: inDays(30), counts: false };
    const { got } = await inTheWindow(patrick, async (does) => {
      expect(await does("look")).toEqual({ is: "paper", waits: [], browsers: [] });
      expect(await does("another-that-waits")).toEqual({ is: "paper", waits: [], browsers: [], next: { ...next, isHere: true } });
      const { spare } = await does<{ spare: string }>("show");
      expect((await does<No>("written", { last: first.slice(-4) })).cannot).toContain("That isn't how it ends.");
      expect(await does("written", { last: spare.slice(-4) })).toEqual({ is: "paper", waits: [], browsers: [], next: { ...next, isHere: false } });
      expect(await does<No>("show")).toEqual({ cannot: "It isn't on this computer any more." });
      for (const deed of ["lock-out", "another"]) expect((await does<No>(deed, { spare })).cannot).toMatch(/^This spare key counts from 2\d{3}-\d\d-\d\d\. Until then only the one from before can do that\.$/);
      return spare;
    });
    expect([got, got === first, textAt(patrick).includes(got)]).toEqual([expect.stringMatching(ON_PAPER), false, false]);
    for (const by of [patrick, office]) {
      expect(await works(nowhere(), ["links"], by)).toContain(`Another spare key of yours counts from ${next.from}. Until then only the one from before locks out a computer.\n${notYou} now, with the spare key that you have: npx system-map-wiki me`);
      expect(JSON.parse(await works(nowhere(), ["links", "--json"], by))).toMatchObject({ next: { from: dayIn(30), counts: false } });
    }
    expect((await inTheWindow(office, (does) => does("look"))).got.next).toEqual({ ...next, isHere: false });
    expect((await inTheWindow(office, (does) => does<HowItWent>("lock-out", { spare: first }))).got.maps).toHaveLength(1); // and the one from before is as good as ever
    const says = await works(nowhere(), ["links"], office);
    expect([says.includes("Another spare key"), JSON.parse(await works(nowhere(), ["links", "--json"], office)).next]).toEqual([false, null]);
  });

  test("when its day has come, they type it once. The one from before opens nothing any more, and their other computers come in again with the new one", async () => {
    const { short } = await sends(patrick);
    const [first, office] = [await writesItDown(patrick), sameOn("the office", patrick)];
    const [spare, day] = [await asksForOne(patrick), inDays(30)];
    daysGoBy(30);
    expect(await works(nowhere(), ["links"], patrick)).toContain(`Another spare key of yours counts since ${day}. Type it once, and the one from before opens nothing any more: npx system-map-wiki me\n${notYou} there, with the spare key that you have.`);
    const { got } = await inTheWindow(patrick, async (does) => {
      expect((await does("look")).next).toEqual({ from: day, counts: true, isHere: false });
      return does<HowItWent>("lock-out", { spare });
    });
    expect(got).toEqual({ you: { is: "paper", waits: [], browsers: [] }, maps: [{ name: NAME, short, is: "moved", says: [], people: [], knows: 1 }], says: [] });
    expect(await works(nowhere(), ["links"], patrick)).not.toContain("Another spare key");
    await inTheWindow(office, async (does) => {
      expect((await does("look")).is).toBe("out");
      expect(await does<No>("let-in", { spare: first })).toEqual({ cannot: REPLACED });
      expect((await does<HowItWent>("let-in", { spare })).you).toEqual({ is: "paper", waits: [], browsers: [] });
    });
    expect(keyAt(office)).toEqual(keyAt(patrick));
  });

  test("they find the one from before again. With that the new one goes, for as long as it doesn't count", async () => {
    await sends(patrick);
    const [first, office] = [await writesItDown(patrick), sameOn("the office", patrick)];
    await inTheWindow(patrick, (does) => does("another-that-waits"));
    const { got: spare } = await inTheWindow(patrick, async (does) => {
      const { spare } = await does<{ spare: string }>("show");
      expect(await does<No>("found", { spare })).toEqual({ cannot: NOT_THIS_ONE });
      expect(await does("found", { spare: first })).toEqual({ is: "paper", waits: [], browsers: [] });
      expect(await does<No>("show")).toEqual({ cannot: "It isn't on this computer any more." });
      return spare;
    });
    for (const by of [patrick, office]) expect(await works(nowhere(), ["links"], by)).not.toContain("Another spare key");
    expect((await inTheWindow({ home: empty("a new one") }, (does) => does<No>("let-in", { spare }), itsOwn())).got).toEqual({ cannot: "This spare key opens nothing any more. Another one has taken its place, so look for that one." });

    await asksForOne(patrick);
    const day = inDays(30);
    daysGoBy(30);
    expect((await inTheWindow(patrick, (does) => does<No>("found", { spare: first }))).got).toEqual({ cannot: `The new one counts since ${day}. When you don't want it, lock all others out with the one from before.` });
    expect((await inTheWindow(patrick, (does) => does<HowItWent>("lock-out", { spare: first }))).got.you).toEqual({ is: "paper", waits: [], browsers: [] });
  });

  test("the new one is lost, too, or another computer has asked for one as well. Then the days begin anew, and only the last one is good", async () => {
    await sends(patrick);
    await writesItDown(patrick);
    const [office, one] = [sameOn("the office", patrick), await asksForOne(patrick)];
    daysGoBy(10);
    await inTheWindow(office, (does) => does("another-that-waits"));
    expect((await inTheWindow(patrick, (does) => does("another-that-waits"))).got.next).toEqual({ from: inDays(30), counts: false, isHere: true });
    const { got } = await inTheWindow(office, async (does) => [(await does("look")).next, await does<{ spare: string }>("show")] as const); // what lies there isn't the last one
    expect(got).toEqual([{ from: inDays(30), counts: false, isHere: false }, { cannot: "It isn't on this computer any more." }]);
    expect((await inTheWindow({ home: empty("a new one") }, (does) => does<No>("let-in", { spare: one }), itsOwn())).got.cannot).toContain("This spare key opens nothing any more.");
  });

  test("what breaks off goes on with the same one, and nothing is asked for while the first one can still be shown", async () => {
    await sends(patrick);
    expect((await inTheWindow(patrick, (does) => does("another-that-waits"))).got).toEqual({ is: "here", waits: [], browsers: [] });
    await writesItDown(patrick);
    const heal = hub.break("before", Infinity, (method, to) => method === "PUT" && to.startsWith("/api/lists/"));
    expect((await inTheWindow(patrick, (does) => does<No>("another-that-waits"))).got.cannot).toContain("The hub doesn't answer.");
    const lies = keyAt(patrick).next;
    heal();
    expect((await inTheWindow(patrick, (does) => does("another-that-waits"))).got.next?.isHere).toBe(true);
    expect([lies, keyAt(patrick).next]).toEqual([expect.stringMatching(ON_PAPER), lies]);
  });

  test("the only computer breaks. A new one comes in with the one that waits, and knows that", async () => {
    await sends(patrick);
    await writesItDown(patrick);
    const [spare, key] = [await asksForOne(patrick), keyAt(patrick)];
    const bought: By = { home: empty("a new one") };
    const { got } = await inTheWindow(bought, (does) => does<HowItWent>("let-in", { spare }), itsOwn());
    expect(got).toEqual({ you: { is: "paper", waits: [], browsers: [], next: { from: inDays(30), counts: false, isHere: false } }, maps: [], says: [] });
    expect(keyAt(bought)).toEqual(key);
    expect(await works(nowhere(), ["links"], bought)).toContain("You have sent 1 map:");
  });
});

describe("a computer that is new [system-map: parts/commands, arrows/where-is-my-key]", () => {
  test("gets everything with the spare key, and nobody else goes out", async () => {
    await sends(patrick);
    const spare = await writesItDown(patrick);
    const fresh: By = { home: empty("a new computer") };
    await inTheWindow(fresh, async (does) => {
      expect(await does("look")).toEqual({ is: "new", waits: [] });
      expect(await does<No>("show")).toEqual({ cannot: "It isn't on this computer any more." });
      expect(await does<No>("let-in", { spare: await onPaper(newSpare()) })).toEqual({ cannot: "Nothing was ever sent with this spare key, and nobody has said yes to an invitation with it. So there is nothing to let this computer into." });
      expect(existsSync(fileOf(fresh))).toBe(false);
      expect(await does<HowItWent>("let-in", { spare })).toEqual({ you: { is: "paper", waits: [], browsers: [] }, maps: [], says: [] });
    }, itsOwn());
    expect(keyAt(fresh)).toEqual(keyAt(patrick));
    for (const by of [fresh, patrick]) expect(await works(nowhere(), ["links"], by)).toContain("You have sent 1 map:");
  });

  test("takes over from a browser, when somebody has had only that until now. A page from the hub had that key, so this computer gets the next one, and the browser is out", async () => {
    const { short } = await sends(patrick);
    const at = { address: hub.address };
    const link = readLink(linkIn(await works(nowhere(), ["people", short, "--invite", "Marta", "--from", "Patrick", "--may", "ask, change"], patrick))) as Link;
    const inHerBrowser = await firstKey();
    await sayYesThere(link, inHerBrowser, at, "2026-12-31");
    const more = ["people", short, "--change", "Marta", "--may", "ask, change", "--yes"];
    const heard = await works(nowhere(), ["people", short], patrick);
    expect(heard).toContain(`Marta has said yes in a browser, and is on the list now. There they can read it and ask and answer, and no more. When they have System Map Wiki on a computer, give them the rest: npx system-map-wiki people ${short} --change "Marta" --may "read, ask, change"`);
    expect(heard).toContain("  Marta: can read it and ask and answer. They have only a browser");
    expect(await complains(more, patrick)).toContain("Marta has only a browser");
    const marta: By = { home: empty("Marta's new computer") };
    const { got } = await inTheWindow(marta, async (does) => {
      const its = await does<HowItWent>("let-in", { spare: inHerBrowser.spare });
      return { ...its, spare: await does<{ spare: string }>("show") };
    }, itsOwn());
    // she hasn't said that she has it on paper, so it could still lie in that browser, and there is a new one
    expect(got).toEqual({ you: { is: "here", waits: [], browsers: [] }, maps: [{ name: NAME, short, is: "moved", says: [], people: [], knows: 0 }], says: [], tookOver: true, spare: { spare: expect.stringMatching(ON_PAPER), hub: hub.address } });
    expect(got.spare.spare).not.toBe(inHerBrowser.spare);
    expect(await whenOver(inHerBrowser, at)).toBe("2026-12-31");
    expect(await works(nowhere(), ["links"], marta)).toContain('You are "Marta" there');
    const then = await works(nowhere(), ["people", short], patrick);
    expect(then).toContain("Marta comes with another key now, and nobody gets in with the old one. That is what somebody does who has lost a computer, or who has System Map Wiki on one now and had only a browser before.");
    expect(then).toContain("  Marta: can read it and ask and answer\n");
    expect(await works(nowhere(), more, patrick)).toContain("It is changed");
    hub.listsAreOlder(31); // and nothing says any more that a browser has had it
    await inTheWindow(marta, async (does) => expect(await does<HowItWent>("let-in", { spare: got.spare.spare })).toEqual({ you: { is: "here", waits: [], browsers: [] }, maps: [], says: [] })); // from now on it is a computer like any other
  });
});

describe("somebody has found the phone of somebody who has only a browser [system-map: parts/commands, parts/links]", () => {
  test("and takes away from their list what says that the key lies in a browser. A computer that they let in with their spare key takes the next one all the same", async () => {
    const { short } = await sends(patrick);
    const [link, phone] = [readLink(linkIn(await works(nowhere(), ["people", short, "--invite", "Marta", "--from", "Patrick"], patrick))) as Link, await firstKey()];
    await sayYesThere(link, phone, { address: hub.address }, "2026-12-31");
    await writesOnTheList(hub, phone.own, ({ key: _, ...list }) => list);
    const marta: By = { home: empty("Marta's new computer") };
    const { got } = await inTheWindow(marta, (does) => does<HowItWent>("let-in", { spare: phone.spare }), itsOwn());
    expect([got.tookOver, got.maps.map(({ is }) => is), await whenOver(phone, { address: hub.address })]).toEqual([true, ["moved"], "2026-12-31"]);
  });
});

describe("the file with somebody's key [system-map: parts/links, arrows/where-is-my-key]", () => {
  test("gives back which keys their maps go away from. When one of these can't be read, the way from it on leads nowhere, and only the last one counts", () => {
    const [own, first, second, last] = [newKey(), newKey(), newKey(), newKey()];
    const sign = { ["x".repeat(22)]: "what their spare key has signed" };
    const step = (key: string) => ({ from: { own: key, signer: "half of a spare key" }, signs: sign });
    const text = changedKey(textOfKey(own, hub.address), { moving: { ...step(last), earlier: [step(first), step(second)], since: 20_818 } });
    expect((readKey(text) as OwnKey).moving).toEqual({ ...step(last), earlier: [step(first), step(second)], since: 20_818 });
    expect((readKey(text.replace(second, "no key")) as OwnKey).moving).toEqual({ ...step(last), since: 20_818 });
    expect((readKey(text.replace(last, "no key")) as OwnKey).moving).toBeUndefined();
  });
});

describe("a hub of one's own [system-map: parts/commands]", () => {
  test("stands beside the key, and nobody can take another one for it by mistake", async () => {
    await sends(patrick);
    expect(await complains(["me", "--hub", "https://maps.our-team.example"], patrick)).toBe(`The key on this computer is for ${hub.address}. Another hub needs a key of its own.`);
    expect(await complains(["me", "--hub", "maps.our-team.example"], { home: empty("a new computer") })).toContain('"hub" is the address of your own hub');
    expect((await type(nowhere(), ["me", "--yes"], patrick)).status).toBe(2);
  });

  test("is told once on a computer that has nothing but the paper, also when it locks out all others", async () => {
    await sends(patrick);
    const spare = await writesItDown(patrick);
    const fresh: By = { home: empty("a new computer") };
    const { got } = await inTheWindow(fresh, (does) => does<HowItWent>("lock-out", { spare }), itsOwn());
    expect([got.you, got.maps.map(({ is }) => is), keyAt(fresh).hub.address]).toEqual([{ is: "paper", waits: [], browsers: [] }, ["moved"], hub.address]);
    expect(await works(nowhere(), ["links"], fresh)).toContain("You have sent 1 map:");
    expect(await complains(["links"], patrick)).toContain(LOCKED_OUT);
  });
});

describe("something that needs the spare key once [system-map: parts/commands]", () => {
  test("such as giving a map away: the window asks for it alone, and is over by itself when that is done", async () => {
    const { short } = await sends(patrick);
    const spare = await writesItDown(patrick);
    const marta: By = { home: empty("Marta's home") };
    await works(nowhere(), ["open", "--yes"], { ...marta, pastes: linkIn(await works(nowhere(), ["people", short, "--invite", "Marta", "--from", "Patrick"], patrick)) });
    await works(nowhere(), ["people", short], patrick);
    const [give, take] = [["people", short, "--give-to", "Marta"], ["people", short, "--take", "--yes"]];
    const withAYes = async () => [...give.slice(0, 3), /--give-to (\S+)/.exec(await complains(give, patrick))![1]!, "--yes"];
    await works(nowhere(), await withAYes(), patrick);
    await works(nowhere(), take, marta);

    const args = await withAYes();
    const closed = await inTheWindow(patrick, async (does) => does<No>("only", { spare: await onPaper(newSpare()) }), { args });
    expect([closed.status, closed.got, closed.says.endsWith("Nothing has changed.")]).toEqual([1, { cannot: "This is a spare key, and not the one that belongs here." }, true]);

    const { status, says, got } = await inTheWindow(patrick, async (does) => [await does("look"), await does<No>("lock-out", { spare }), await does<object>("only", { spare })] as const, { args, stays: true });
    expect(got).toEqual([
      { is: "paper", waits: [], only: { title: `Give "${NAME}" to Marta`, says: "From then on only Marta can give this map to somebody else, or take you off its list. So it needs your spare key.", does: "Give it to them" } },
      { cannot: "There is nothing here." },
      { isOver: true },
    ]);
    expect([status, says]).toEqual([0, expect.stringContaining('The map belongs to Marta now. You are on its list, as "Patrick".')]);
  });
});

describe("a phone, or another browser [system-map: parts/commands, arrows/where-is-my-key]", () => {
  const PHONE = "Safari on an iPhone";
  const phoneIn = (its: You) => its.browsers?.map(({ name, since, isLeaving }) => [name, since, isLeaving]);
  type Code = { link: string };
  type Said = { is: string; name?: string; why?: string; you?: You };
  const here = () => ({ address: hub.address });
  /** Somebody opens the link in their phone, and that shows a number. */
  async function opensIt({ link }: Code, name = PHONE) {
    const open = toConnect(link)!;
    const its = await aNewBrowser(here(), open, name);
    return { ...its, open, isIn: await its.comes() };
  }

  test("scans the code and shows a number, and with that number all maps stand there. No terminal hears of it", async () => {
    const { address } = await sends(patrick);
    const { says, complains: cannot, got } = await inTheWindow(patrick, async (does) => {
      const code = await does<Code>("connect");
      expect(code.link).toMatch(new RegExp(`^${hub.address}/my#[1-9A-HJ-NP-Za-km-z]{44}$`));
      expect(await does<Said>("waits")).toEqual({ is: "nobody" });
      expect(await does<Said>("number", { number: "123456" })).toEqual({ is: "over" }); // nobody has come yet, so there is nothing to type
      const again = await does<Code>("connect");
      expect([again.link === code.link, await isStillThere(here(), toConnect(code.link)!)]).toEqual([false, false]);
      const phone = await opensIt(again);
      const seen = await does<Said>("waits");
      expect(seen).toEqual({ is: "here", name: PHONE }); // and not the number: they have to look at the phone
      const its = await does<Said>("number", { number: ` ${phone.number.slice(0, 3)} ${phone.number.slice(3)} ` });
      expect([its.is, its.name, phoneIn(its.you!)]).toEqual(["connected", PHONE, [[PHONE, "31 December 2026", false]]]);
      expect(await isStillThere(here(), phone.open)).toBe(false);
      expect(await does<Said>("waits")).toEqual({ is: "over" });
      return { ...phone, link: again.link };
    });
    const list = await myMaps(got.key, here());
    expect(list!.maps).toEqual([{ address, name: NAME, may: 3, link: expect.any(String) }]);
    expect(await openLink(readLink(list!.maps[0]!.link!) as never)).toMatchObject({ canAsk: true, canDelete: false });
    for (const never of [got.link, got.open, got.number]) expect(says + cannot).not.toContain(never);
    await sends(patrick); // and one that they send later stands there, too
    expect((await myMaps(got.key, here()))!.maps).toHaveLength(2);
  });

  test("whoever guesses the number has three tries, and then the code is over", async () => {
    await sends(patrick);
    await inTheWindow(patrick, async (does) => {
      const phone = await opensIt(await does<Code>("connect"));
      expect(phone.isIn).toBe(true);
      expect((await opensIt({ link: `#${phone.open}` }, "Somebody else")).isIn).toBe(false);
      await does("waits");
      const wrong = phone.number === "000000" ? "000001" : "000000";
      for (const typed of [wrong, undefined]) expect(await does<Said>("number", { number: typed })).toEqual({ is: "wrong" });
      expect(await does<Said>("number", { number: wrong })).toEqual({ is: "over", why: "That was three times another number, so this code isn't good any more." });
      expect(await does<Said>("number", { number: phone.number })).toEqual({ is: "over" });
      expect([await isStillThere(here(), phone.open), await myMaps(phone.key, here()), phoneIn(await does("look"))]).toEqual([false, null, []]);
    });
  });

  test("a code is good for ten minutes, and only as long as the window is open", async () => {
    await sends(patrick);
    const now = Date.now();
    const time = vi.spyOn(Date, "now");
    const { got: open } = await inTheWindow(patrick, async (does) => {
      const phone = await opensIt(await does<Code>("connect"));
      time.mockReturnValue(now + 9 * 60_000);
      expect(await does<Said>("waits")).toMatchObject({ is: "here" });
      time.mockReturnValue(now + 11 * 60_000);
      expect(await does<Said>("number", { number: phone.number })).toEqual({ is: "over" });
      expect(await isStillThere(here(), phone.open)).toBe(false);
      time.mockRestore();
      const next = await opensIt(await does<Code>("connect"));
      expect(await isStillThere(here(), next.open)).toBe(true);
      return next.open;
    }).finally(() => time.mockRestore());
    expect(await isStillThere(here(), open)).toBe(false);
  });

  test("they disconnect one here, or in that browser itself, and five are the most", async () => {
    const { address } = await sends(patrick);
    const connects = async (does: Does, name: string) => {
      const phone = await opensIt(await does<Code>("connect"), name);
      await does("waits");
      await does("number", { number: phone.number });
      return phone;
    };
    await inTheWindow(patrick, async (does) => {
      const all = [];
      for (const name of ["one", "two", "three", "four", "five"]) all.push(await connects(does, name));
      expect(await does<No>("connect")).toEqual({ cannot: expect.stringContaining("Five browsers are connected already.") });
      const lines = () => hub.there.get(`maps/${address}`)!.ways.filter(({ kind }) => kind === "browser").length;
      const { id } = (await does("look")).browsers![0]!;
      expect(await does<{ you: You; but: string | null }>("disconnect", { id })).toMatchObject({ but: null, you: { browsers: [{ name: "two" }, { name: "three" }, { name: "four" }, { name: "five" }] } });
      expect([await myMaps(all[0]!.key, here()), lines()]).toEqual([null, 4]);
      await forgetIts(all[1]!.key, here());
      expect([phoneIn(await does("look"))!.map(([name]) => name), lines()]).toEqual([["three", "four", "five"], 3]);
      const stop = hub.break("before", Infinity, (method, path) => method === "DELETE" && path.startsWith("/api/maps/"));
      const { you, but } = await does<{ you: You; but: string }>("disconnect", { id: (await does("look")).browsers![0]!.id });
      expect([but, phoneIn(you)![0]]).toEqual([expect.stringContaining(`It still gets in at "${NAME}".`), ["three", "31 December 2026", true]]);
      stop();
      expect([phoneIn(await does("look"))!.map(([name]) => name), lines()]).toEqual([["four", "five"], 2]);
    });
  });

  test("all of them go with a computer that is locked out, because their keys lie there, too", async () => {
    const { address } = await sends(patrick);
    await inTheWindow(patrick, async (does) => {
      const phone = await opensIt(await does<Code>("connect"));
      await does("waits");
      await does("number", { number: phone.number });
      const { you } = await does<HowItWent>("lock-out");
      expect([phoneIn(you), await myMaps(phone.key, here()), hub.there.get(`maps/${address}`)!.ways.filter(({ kind }) => kind === "browser")]).toEqual([[], null, []]);
    });
  });

  test("without the hub everything else goes on, and nobody has a phone who has no key here", async () => {
    await sends(patrick);
    const { spare } = keyAt(patrick);
    await inTheWindow(patrick, async (does) => {
      hub.answers = { status: 503, body: "", type: "text/plain" };
      expect(await does("look")).toEqual({ is: "here", waits: [], browsers: null });
      expect(await does("show")).toMatchObject({ spare });
      hub.answers = null;
    });
    await inTheWindow({ home: empty("a new computer") }, async (does) => {
      expect(await does<No>("connect")).toEqual({ cannot: "This computer has no key yet." });
    }, itsOwn());
  });
});
