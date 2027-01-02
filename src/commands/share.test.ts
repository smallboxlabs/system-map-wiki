// What happens behind the button Share in the wiki on somebody's own computer: a window for them alone shows what would go, sends it with a click, and gives
// the links. In these tests a program sits in front of it, in the place of their browser.

import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { answersFor, aHub, type Hub } from "../../tests/a-hub.ts";
import { aProject, type By, empty, linkIn, type, works } from "../../tests/a-terminal.ts";
import { openProject } from "../files/index.ts";
import { newKey, openLink, readLink, type Sent, textOfKey } from "../links/index.ts";
import type { Sharing } from "../server/index.ts";
import { sharing } from "./share.ts";

const NAME = "An example: booking a meeting room";
const KEY = ".system-map-wiki-key.json";

let hub: Hub;
let anna: By;
let leaves: (() => void)[];
beforeEach(async () => {
  [hub, anna, leaves] = [await aHub(), { home: empty("Anna's laptop") }, []];
});
afterEach(async () => {
  leaves.forEach((leave) => leave());
  await hub.close();
});

/** They have sent something before, or have copied their key from another computer. */
const hasAKey = ({ home }: By = anna) => writeFileSync(path.join(home, KEY), textOfKey(newKey(), hub.address));
const change = (folder: string, file: string, how: (text: string) => string) => {
  const at = path.join(folder, "system-map", file);
  const text = readFileSync(at, "utf8");
  if (how(text) === text) throw new Error(`nothing is different in ${file}`);
  writeFileSync(at, how(text));
};
/** What a colleague has written in the meantime. */
const isNewer = (folder: string, more = "once") => change(folder, "parts/desk.md", (text) => `${text}\nNew here: ${more}.\n`);

type No = { cannot: string };
type Does = <Its = Sharing>(deed: string, said?: object) => Promise<Its>;
/** The wiki of this folder is open, and somebody presses Share. What comes back does what its page does in the window. "said" is what stood in the terminal. */
function theWikiOf(folder: string, { home } = anna) {
  const said: string[] = [];
  let does!: Does;
  const isThere: { is: () => Promise<boolean> }[] = [];
  const browse = async (address: string) => {
    const to = (await fetch(address, { redirect: "manual" })).headers.get("location")!;
    const headers = { Authorization: `Bearer ${new URL(to).hash.slice(1)}`, "Content-Type": "application/json" };
    const stays = new AbortController();
    leaves.push(() => stays.abort());
    const here = await fetch(new URL("/you/here", to), { headers, signal: stays.signal });
    await here.body!.getReader().read();
    does = (async (deed: string, its: object = {}) => (await fetch(new URL(`/you/${deed}`, to), { method: "POST", headers, body: JSON.stringify(its) })).json() as unknown) as Does;
    isThere.push({ is: async () => fetch(to).then(() => true, () => false) });
  };
  const press = sharing(openProject(folder), { folder, home, today: () => "2026-12-31", say: (t) => said.push(t), complain: (t) => said.push(t), paste: async () => "", browse, window: { grace: 30 } });
  return {
    said,
    isThere,
    presses: async (): Promise<Does> => {
      expect(await press()).toEqual({ isOpen: true });
      return does;
    },
  };
}
const presses = async (folder: string, by = anna) => theWikiOf(folder, by).presses();
/** It looks what would go, and sends exactly that. */
async function sends(does: Does, talk?: string): Promise<Sharing> {
  const { goes } = await does("look", talk ? { talk } : {});
  return does("send", { mark: goes!.mark, talk });
}
async function opens(link: string | null): Promise<Sent> {
  const its = await openLink(readLink(link!) as Parameters<typeof openLink>[0]);
  if ("cannot" in its) throw new Error(its.cannot);
  return its.sent;
}
const linkFile = (folder: string) => path.join(folder, ".system-map-wiki", ".link");
const mapsThere = () => [...hub.there.keys()].filter((k) => k.startsWith("maps/")).length;
const writes = () => hub.heard.filter(({ method }) => method !== "GET" && method !== "HEAD").map(({ method, path }) => `${method} ${path}`);

describe("the window behind Share [system-map: parts/commands, arrows/open-the-wiki, arrows/give-me-a-link]", () => {
  test("shows what would go, before anything goes. With one click the map stands there, and they have a link", async () => {
    hasAKey();
    const folder = aProject();
    const does = await presses(folder);
    const first = await does("look");
    expect(first).toMatchObject({ map: NAME, talk: "questions", why: "", links: null, news: [] });
    expect(Object.fromEntries(first.goes!.facts)).toEqual({
      "In it": "6 parts, 4 arrows, 1 event, 3 explained words and 2 questions",
      "Who is named": "the lead developer, Claude, the bookings developer, the office manager and the page's developer",
      "Places in the code": "src/bookings, src/bookings/calendar.ts, src/bookings/desk.ts and src/page",
      "What stays here": "the instructions for whoever keeps the map, who has asked and what people have answered",
    });
    expect(first.goes!.does).toBe("Send it, and get a link");
    expect(first.goes!.says.join("\n")).toContain("The words themselves can give away more, and only a person can tell.");
    expect([writes(), existsSync(linkFile(folder))]).toEqual([[], false]);

    const then = await does("send", { mark: first.goes!.mark, talk: first.talk });
    expect(then).toMatchObject({ map: NAME, goes: null, why: "", links: { read: expect.stringContaining(hub.address), ask: null, others: 0, canMake: true, canAsk: true } });
    expect(then.done![0]).toBe("The map stands there now.");
    expect((await opens(then.links!.read)).map["map.json"]).toContain(NAME);
    expect(mapsThere()).toBe(1);
    expect(readFileSync(linkFile(folder), "utf8").split("\n")[0]).toBe(new URL(then.links!.read!).pathname.slice(1));
  });

  test("when nothing is different, there is nothing to send, and the same link stands there again. It is the one that the command gives, too", async () => {
    const folder = aProject();
    const link = linkIn(await works(folder, ["link", "--hub", hub.address, "--yes"], anna));
    const before = writes();
    const its = await (await presses(folder))("look");
    expect(its).toMatchObject({ goes: null, why: "", stands: "Everybody who has a link to it sees the map as it is here: version 1, sent on 31 December 2026.", links: { read: link, ask: null, others: 0 } });
    expect(writes()).toEqual(before);
  });

  test("when something is different here, it says so, and the new version goes to the same link", async () => {
    hasAKey();
    const folder = aProject();
    const does = await presses(folder);
    const { links } = await sends(does);
    isNewer(folder);
    const its = await does("look");
    expect(its).toMatchObject({ goes: { does: "Send the new version" }, links: { read: links!.read } });
    expect(its.goes!.replaces).toEqual([expect.stringContaining("This takes the place of what you have sent before")]);
    expect((await opens(links!.read)).map["parts/desk.md"]).not.toContain("New here"); // so far nobody sees it

    const then = await does("send", { mark: its.goes!.mark, talk: its.talk });
    expect([then.done![0], then.goes, then.links!.read]).toEqual(["Version 2 stands there now, for everybody who has a link to it.", null, links!.read]);
    expect((await opens(links!.read)).map["parts/desk.md"]).toContain("New here");
  });

  test("a click counts for what they have seen, and for nothing that came later", async () => {
    hasAKey();
    const folder = aProject();
    const does = await presses(folder);
    const { goes } = await does("look");
    isNewer(folder);
    for (const mark of [goes!.mark, "", undefined, 7]) {
      const no = await does("send", { mark, talk: "questions" });
      expect([mark, no.done]).toEqual([mark, ["Something is different than what you have seen here. So nothing was sent, and this is how it would go now."]]);
      expect(no.goes!.mark).not.toBe(goes!.mark); // and a click on that one is good
    }
    expect([mapsThere(), existsSync(linkFile(folder))]).toEqual([0, false]);
    // also when only what people have asked should go in another way than they have seen
    const seen = await does("look", { talk: "none" });
    expect((await does("send", { mark: seen.goes!.mark, talk: "all" })).goes).not.toBeNull();
    expect(mapsThere()).toBe(0);
  });

  test("they choose whether the questions go along, and the next time it is as they have sent it", async () => {
    hasAKey();
    const folder = aProject();
    const does = await presses(folder);
    const all = await does("look", { talk: "all" });
    expect([all.talk, Object.fromEntries(all.goes!.facts)["What stays here"]]).toEqual(["all", "the instructions for whoever keeps the map"]);
    const none = await does("look", { talk: "none" });
    expect([none.talk, Object.fromEntries(none.goes!.facts)["In it"]]).toEqual(["none", "6 parts, 4 arrows, 1 event, 3 explained words and 0 questions"]);

    for (const [talk, has] of [["all", "the office manager"], ["none", ""], ["questions", "Somebody"]] as const) {
      const { links } = await sends(does, talk);
      const there = JSON.stringify((await opens(links!.read)).questions);
      expect([talk, has ? there.includes(has) : there === "{}"]).toEqual([talk, true]);
      expect(await does("look")).toMatchObject({ talk, goes: null }); // and nothing is different after that
      isNewer(folder, talk);
      expect(await does("look")).toMatchObject({ talk, goes: { does: "Send the new version" } });
    }
    const other = aProject();
    for (const file of readdirSync(path.join(other, ".system-map-wiki")).filter((name) => name.endsWith(".json"))) rmSync(path.join(other, ".system-map-wiki", file));
    expect((await (await presses(other))("look")).talk).toBeNull(); // where nobody has asked anything, there is nothing to choose
  });

  test("the link with which people can also ask is made only when they want it, and then it stays the same one", async () => {
    hasAKey();
    const folder = aProject();
    const does = await presses(folder);
    expect(await does<No>("link", { mayAsk: true })).toEqual({ cannot: "This map isn't there yet. Send it first." });
    const { links } = await sends(does);
    const before = writes();
    await does("look");
    expect([links!.ask, writes()]).toEqual([null, before]);

    const { link, news } = await does<{ link: string; news: string[] }>("link", { mayAsk: true });
    expect(news).toEqual([]);
    expect(link).not.toBe(links!.read);
    expect(await openLink(readLink(link) as Parameters<typeof openLink>[0])).toMatchObject({ canAsk: true });
    expect(await does("look")).toMatchObject({ links: { read: links!.read, ask: link, others: 0 } });
    expect(await does("link", { mayAsk: true })).toMatchObject({ link });
    expect(await does("link", { mayAsk: false })).toMatchObject({ link: links!.read });

    await works(folder, ["links", new URL(link).pathname.slice(1, 8), "--new", "For the accountant"], anna);
    expect((await does("look")).links).toMatchObject({ others: 1 }); // that one has its own way, in a terminal
  });

  test("whoever sends their first map gets a key of their own, and reads before the click what hangs on it", async () => {
    const end = answersFor(hub, "https://systemmapwiki.me");
    try {
      const does = await presses(aProject());
      const first = await does("look");
      expect(first.goes!.says.join("\n")).toContain("There is no key of yours on this computer yet, so this would make one.");
      expect([existsSync(path.join(anna.home, KEY)), hub.heard]).toEqual([false, []]);
      const then = await does("send", { mark: first.goes!.mark, talk: first.talk });
      expect([then.done![0], existsSync(path.join(anna.home, KEY)), mapsThere()]).toEqual(["The map stands there now.", true, 1]);
      expect(then.done!.join("\n")).toContain("Write down your spare key");
      expect(JSON.stringify(then)).not.toContain((JSON.parse(readFileSync(path.join(anna.home, KEY), "utf8")) as { key: string }).key);
      expect((await (await presses(aProject()))("look")).goes!.says.join("\n")).not.toContain("no key of yours");
    } finally {
      end();
    }
  });

  test("when this folder holds another map than the one that stands there, the button says what it would replace", async () => {
    hasAKey();
    const folder = aProject();
    const does = await presses(folder);
    await sends(does);
    change(folder, "map.json", (text) => text.replace(NAME, "Payments"));
    const its = await does("look");
    expect(its).toMatchObject({ map: "Payments", goes: { does: `Send it in the place of "${NAME}"` } });
    expect(its.goes!.replaces.join("\n")).toContain("When it is another map, it needs a link of its own");
  });

  test("when somebody has sent a newer version since this folder has it, nothing goes, and the links still stand there", async () => {
    hasAKey();
    const folder = aProject();
    const does = await presses(folder);
    const { links } = await sends(does);
    const theirs = empty("another folder");
    await works(theirs, ["fetch", new URL(links!.read!).pathname.slice(1, 8)], anna);
    isNewer(theirs);
    await works(theirs, ["link", "--yes"], anna);

    isNewer(folder, "here");
    const its = await does("look");
    expect(its).toMatchObject({ goes: null, links: { read: links!.read } });
    expect(its.why).toContain("Version 2 stands there by now, and this folder has version 1. So nothing was sent");
    expect((await does("send", { mark: "", talk: "questions" })).done).toBeUndefined();
    expect((await opens(links!.read)).number).toBe(2);
  });

  test("a map with a mistake isn't sent, and when the hub doesn't answer, that stands there in a sentence", async () => {
    hasAKey();
    const wrong = aProject();
    change(wrong, "parts/desk.md", (text) => text.replace("responsible", "nobody knows this"));
    expect(await (await presses(wrong))("look")).toMatchObject({ goes: null, links: null, why: expect.stringMatching(/^\d+ things? on this map (is|are) wrong, so it isn't sent\. What (it is|they are): npx system-map-wiki check$/) });

    const folder = aProject();
    const does = await presses(folder);
    await sends(does);
    await hub.close();
    const no = await does<No>("look");
    expect(no.cannot).toBe("The hub doesn't answer. Look whether you are online, and try it again in a moment.");
    hub = await aHub();
  });

  test("one that was reported can't come back, and the window gives no link that opens nothing", async () => {
    hasAKey();
    const folder = aProject();
    const does = await presses(folder);
    const { links } = await sends(does);
    hub.there.get(`maps/${new URL(links!.read!).pathname.slice(1)}`)!.why = "reported";
    const its = await does("look");
    expect(its).toMatchObject({ goes: null, links: null });
    expect(its.why).toContain("The hub has taken away what stood at the link to this map");
  });

  test("what came up on the lists of their maps stands in the window, and not in the terminal of the wiki", async () => {
    hasAKey();
    const folder = aProject();
    const wiki = theWikiOf(folder);
    const does = await wiki.presses();
    const { links } = await sends(does);
    const its = new URL(links!.read!).pathname.slice(1, 8);
    const invitation = linkIn(await works(empty("nowhere"), ["people", its, "--invite", "Marta", "--from", "Anna"], anna));
    expect((await type(empty("nowhere"), ["open", "--yes"], { home: empty("Marta's laptop"), pastes: invitation })).status).toBe(0);
    const { news } = await does("look");
    expect(news.join("\n")).toContain("Marta has said yes, and is on the list now.");
    expect((await does("look")).news).toEqual([]); // it is heard once
    expect(wiki.said).toEqual([]);
  });

  test("there is one window at a time, and without a browser it says what to type", async () => {
    hasAKey();
    const folder = aProject();
    const wiki = theWikiOf(folder);
    await wiki.presses();
    await wiki.presses();
    await expect.poll(() => wiki.isThere[0]!.is()).toBe(false);
    expect(await wiki.isThere[1]!.is()).toBe(true);

    const around = { folder, home: anna.home, today: () => "2026-12-31", say: () => {}, complain: () => {}, paste: async () => "" };
    const none = { cannot: expect.stringContaining("npx system-map-wiki link") as string };
    expect(await sharing(openProject(folder), around)()).toEqual(none);
    expect(await sharing(openProject(folder), { ...around, browse: () => Promise.reject(new Error("no such program")) })()).toEqual(none);
  });
});
