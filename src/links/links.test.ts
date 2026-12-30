// What somebody can count on who sends a map, takes it back or opens a link, tried with a hub that breaks off, answers late and says no.

import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { type Mine, newAddress, newKey, openLink, readKey, readLink, type Sent, textOfKey, wasOpened, whatIsMine } from "./index.ts";
import { byChance, inBytes, KEY } from "./letters.ts";
import { HUB, linkTo } from "./link.ts";
import { keyTo, listOf, lock } from "./lock.ts";

const payments: Sent = { day: "2026-12-30", map: { "map.json": `{ "name": "Payments" }`, "parts/desk.md": "# The desk\n\nIt says yes once.\n" }, questions: { "why-7f3a.json": `{ "who": "Anna" }` } };
const later: Sent = { ...payments, day: "2027-01-04", questions: {} };

let hub: Hub;
let own: string;
let mine: Mine;
beforeEach(async () => {
  hub = await aHub();
  own = newKey();
  mine = whatIsMine(own, { address: hub.address });
});
afterEach(() => hub.close());

const linkIn = (text: string) => {
  const link = readLink(text);
  if ("cannot" in link) throw new Error(link.cannot);
  return link;
};
const opens = async (link: string) => openLink(linkIn(link));
const isAMap = (_: string, path: string) => path.startsWith("/api/maps/");
const isTheList = (_: string, path: string) => path.startsWith("/api/lists/");
const names = async (whose = mine) => (await whose.all()).map((m) => m.name);

describe("somebody sends a map [system-map: arrows/give-me-a-link, events/somebody-gets-a-link]", () => {
  test("whoever has the link gets the map as it was sent, with its questions and the day", async () => {
    const at = newAddress();
    const link = await mine.send(at, "Payments", payments);
    expect(link).toMatch(new RegExp(`^${hub.address}/${at}#[1-9A-HJ-NP-Za-km-z]{22}$`));
    expect(await opens(link)).toEqual(payments);
    expect(await mine.all()).toEqual([{ address: at, name: "Payments", day: "2026-12-30", link }]);
    expect(await mine.get(at)).toEqual(payments);
  });

  test("the hub never gets a key, and nothing that says what it is about [system-map: parts/links, parts/hub, arrows/keep-this-locked-map]", async () => {
    const at = newAddress();
    const { key } = linkIn(await mine.send(at, "Payments", payments));
    await mine.all();
    await opens(linkTo({ hub: hub.address, address: at, key }));
    await mine.takeBack(at);
    expect(hub.heard.length).toBeGreaterThan(5);
    const list = await listOf(own);
    for (const { method, path, headers, body } of hub.heard) {
      const all = `${method} ${path} ${JSON.stringify(headers)} ${body.toString("latin1")}`;
      for (const secret of [own, key, await keyTo(own, list), "Payments", "Anna", "desk", "2026-12-30"]) expect(all).not.toContain(secret);
      for (const bytes of [inBytes(own, 32)!, inBytes(key, KEY)!]) expect(body.includes(Buffer.from(bytes))).toBe(false);
    }
  });

  test("a new version keeps the link, and whoever has it sees the new one", async () => {
    const at = newAddress();
    const link = await mine.send(at, "Payments", payments);
    await mine.send(newAddress(), "Rooms", payments);
    expect(await mine.send(at, "Payments, new", later)).toBe(link);
    expect(await opens(link)).toEqual(later);
    expect((await mine.all()).map((m) => [m.name, m.day])).toEqual([["Payments, new", "2027-01-04"], ["Rooms", "2026-12-30"]]);
  });

  test("on another computer the same key is enough", async () => {
    const link = await mine.send(newAddress(), "Payments", payments);
    const there = whatIsMine(own, { address: hub.address });
    expect((await there.all()).map((m) => m.link)).toEqual([link]);
    expect(await names(whatIsMine(newKey(), { address: hub.address }))).toEqual([]);
  });

  test("when several computers send something in the same moment, the list has all of it", async () => {
    const all = Array.from({ length: 8 }, (_, i) => `Map ${i}`);
    await Promise.all(all.map((name) => whatIsMine(own, { address: hub.address }).send(newAddress(), name, payments)));
    expect((await names()).sort()).toEqual(all);
  });

  test("a map that is too large isn't sent, and stands on no list", async () => {
    const noise = Array.from({ length: 12_000 }, () => newKey()).join("");
    await expect(mine.send(newAddress(), "Too much", { ...payments, map: { "map.json": noise } })).rejects.toThrow("This is too large for a link");
    await expect(mine.send(newAddress(), "Too many", { ...payments, map: Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [`parts/p${i}.md`, ""])) })).rejects.toThrow("This is too large for a link");
    expect(hub.heard).toEqual([]);
  });
});

describe("the line breaks", () => {
  test("wherever it does, the map and the list are there once, and there is never a map that the list doesn't have", async () => {
    await Promise.all(
      (["before", "after"] as const).flatMap((how) => [isTheList, isAMap].flatMap((which) => ["GET", "PUT"].map(async (what) => {
        const its = await aHub();
        const whose = whatIsMine(own, { address: its.address });
        const at = newAddress();
        its.before = async (method, path) => {
          if (method === "PUT" && path.startsWith("/api/maps/")) expect((await whatIsMine(own, { address: its.address }).all()).map((m) => m.address)).toContain(at);
        };
        its.break(how, 1, (method, path) => method === what && which(method, path));
        const link = await whose.send(at, "Payments", payments);
        expect([how, what, await names(whose)]).toEqual([how, what, ["Payments"]]);
        expect(await opens(link)).toEqual(payments);
        expect([...its.there.keys()].filter((k) => k.startsWith("maps/"))).toEqual([`maps/${at}`]);
        await its.close();
      }))),
    );
  });

  test("after three tries somebody hears it, and can go on later at the same address", async () => {
    const at = newAddress();
    hub.break("before", 3, isAMap);
    await expect(mine.send(at, "Payments", payments)).rejects.toThrow("The hub doesn't answer.");
    expect(hub.heard.filter((h) => isAMap(h.method, h.path))).toHaveLength(3);
    expect(await names()).toEqual(["Payments"]);
    expect(await mine.stillThere(await mine.all())).toEqual(new Set());
    const link = await mine.send(at, "Payments", payments);
    expect(await opens(link)).toEqual(payments);
    expect(await names()).toEqual(["Payments"]);
  });

  test("when nobody is there, it says so", async () => {
    const { address } = hub;
    await hub.close();
    const link = { hub: address, address: newAddress(), key: byChance(KEY) };
    await Promise.all([
      expect(whatIsMine(own, { address }).all()).rejects.toThrow("The hub doesn't answer. Look whether you are online"),
      expect(openLink(link)).resolves.toEqual({ cannot: expect.stringContaining("The hub doesn't answer") }),
      expect(wasOpened(link)).resolves.toBeUndefined(), // nobody has to hear this
    ]);
    hub = await aHub();
  });
});

describe("somebody takes a map back", () => {
  test("its link opens nothing any more, and the others stay", async () => {
    const [at, other] = [newAddress(), newAddress()];
    const link = await mine.send(at, "Payments", payments);
    await mine.send(other, "Rooms", payments);
    await mine.takeBack(at);
    expect(await opens(link)).toEqual({ cannot: expect.stringContaining("There is no map here any more") });
    expect(await names()).toEqual(["Rooms"]);
    await expect(mine.get(at)).rejects.toThrow("This map isn't in the hub any more.");
    await mine.takeBack(at); // twice is no trouble
    expect([...hub.there.keys()].filter((k) => k.startsWith("maps/"))).toEqual([`maps/${other}`]);
  });

  test("when that breaks off in between, the list still has it, so it can be done again", async () => {
    const at = newAddress();
    await mine.send(at, "Payments", payments);
    hub.break("before", 3, (method, path) => method === "PUT" && isTheList(method, path));
    await expect(mine.takeBack(at)).rejects.toThrow("The hub doesn't answer.");
    expect(await names()).toEqual(["Payments"]);
    expect(hub.there.has(`maps/${at}`)).toBe(false);
    await mine.takeBack(at);
    expect(await names()).toEqual([]);
  });

  test("nobody else can, and nobody else can put something at its address, also when it is gone [system-map: arrows/keep-this-locked-map]", async () => {
    const at = newAddress();
    const link = await mine.send(at, "Payments", payments);
    const other = whatIsMine(newKey(), { address: hub.address });
    const NOT_THEIRS = "Somebody else has put something here, so only they can change it.";
    await expect(other.takeBack(at)).rejects.toThrow(NOT_THEIRS);
    await expect(other.send(at, "Mine now", later)).rejects.toThrow(NOT_THEIRS);
    expect(await opens(link)).toEqual(payments);
    await mine.takeBack(at);
    await expect(other.send(at, "Mine now", later)).rejects.toThrow(NOT_THEIRS);
    expect(await opens(link)).toEqual({ cannot: expect.stringContaining("There is no map here any more.") });
  });
});

describe("what the hub says no with is said on", () => {
  const says = (status: number, body: string, type = "application/json") => (hub.answers = { status, body, type });
  test("in its own words", async () => {
    says(429, `{"cannot":"That was a lot in a short time. Try it again in a minute."}`);
    await expect(mine.send(newAddress(), "Payments", payments)).rejects.toThrow("That was a lot in a short time. Try it again in a minute.");
    says(429, "<h1>Error 1015</h1>", "text/html"); // what stands in front of the hub has no sentence for people
    await expect(mine.all()).rejects.toThrow("That was a lot in a short time. Try it again in a minute.");
    says(507, `{"cannot":"The hub is full for today."}`);
    await expect(mine.all()).rejects.toThrow("The hub is full for today.");
    says(410, `{"cannot":"We have taken this map away, because somebody has reported it."}`);
    expect(await openLink({ hub: hub.address, address: newAddress(), key: byChance(KEY) })).toEqual({ cannot: "We have taken this map away, because somebody has reported it." });
  });
  test("and when something else answers in its place, such as a network that wants a password, nobody takes that for a map", async () => {
    for (const [status, body, type] of [[200, "<h1>Please sign in</h1>", "text/html"], [200, "{}", "application/json"], [403, "no", "text/plain"], [404, "", "text/plain"]] as const) {
      says(status, body, type);
      const said = await openLink({ hub: hub.address, address: newAddress(), key: byChance(KEY) });
      expect([status, said]).toEqual([status, { cannot: expect.stringMatching(status === 404 ? /There is no map here any more/ : /Something else has answered \(\d+\)/) }]);
    }
  });
  test("a hub that asks for a pass gets it, and nobody else does", async () => {
    const its = await aHub({ pass: "only-for-us" });
    await expect(whatIsMine(own, { address: its.address }).send(newAddress(), "Payments", payments)).rejects.toThrow("only from people who have its pass");
    const link = await whatIsMine(own, { address: its.address, pass: "only-for-us" }).send(newAddress(), "Payments", payments);
    expect(await opens(link)).toEqual(payments);
    expect(its.heard.at(-1)!.headers).not.toHaveProperty("hub-pass");
    await its.close();
  });
});

describe("somebody opens a link [system-map: arrows/open-this-link, arrows/what-stands-at-this-address]", () => {
  const putThere = async (text: string) => {
    const link = { hub: hub.address, address: newAddress(), key: byChance(KEY) };
    hub.there.set(`maps/${link.address}`, { hash: "", locked: Buffer.from(await lock(text, link.key)), version: `"1"`, opened: 0 });
    return link;
  };
  test("with another key it doesn't open, and says what may have happened", async () => {
    const link = linkIn(await mine.send(newAddress(), "Payments", payments));
    expect(await openLink({ ...link, key: byChance(KEY) })).toEqual({ cannot: expect.stringContaining("Perhaps a letter of the link got lost") });
  });
  test("what is locked well and isn't a map isn't shown as one", async () => {
    for (const none of ["", "[]", "null", "{}", `{"is":"list","maps":[]}`, `{"is":"map","day":"2026-12-30","map":{"map.json":1},"questions":{}}`, `{"is":"map","day":"today","map":{},"questions":{}}`, `{"is":"map","day":"2026-12-30","map":[],"questions":{}}`, `{"is":"map","map":{},"questions":{}}`])
      expect([none, await openLink(await putThere(none))]).toEqual([none, { cannot: "What stands here isn't a map." }]);
    expect(await openLink(await putThere(`{"is":"map","day":"2026-12-30","map":{},"questions":{},"more":"from a later version"}`))).toEqual({ day: "2026-12-30", map: {}, questions: {} });
  });
  test("a visit counts when the page says that the map is open, and looking whether it's there doesn't", async () => {
    const at = newAddress();
    const link = linkIn(await mine.send(at, "Payments", payments));
    await openLink(link);
    expect(await mine.stillThere(await mine.all())).toEqual(new Set([at]));
    expect(hub.there.get(`maps/${at}`)!.opened).toBe(0);
    await wasOpened(link);
    expect(hub.there.get(`maps/${at}`)!.opened).toBe(1);
  });
});

describe("a link as somebody pastes it", () => {
  const [address, key] = ["6Tn4GkB2eHcSVRSQ5zbmNZ", "BQciwU3iSS9Pna4Bf952B6"];
  const good = { hub: HUB, address, key };
  test("is understood, also with a place on the map behind it, or as some programs change it", () => {
    for (const pasted of [linkTo(good), `  ${linkTo(good)}\n`, `<${linkTo(good)}>`, `${linkTo(good)}/arrows/save-this?inside=page`, `${linkTo(good)}?inside=page`, `${HUB}/${address}%23${key}`]) expect([pasted, readLink(pasted)]).toEqual([pasted, good]);
    expect(readLink(`http://127.0.0.1:8787/${address}#${key}`)).toEqual({ ...good, hub: "http://127.0.0.1:8787" });
  });
  test("and when a part of it is missing, it says which", () => {
    for (const half of [`${HUB}/${address}`, `${HUB}/${address}#`, `${HUB}/${address}#${key.slice(1)}`, `${HUB}/${address}#${key}x`]) expect([half, readLink(half)]).toEqual([half, { cannot: expect.stringContaining("The key is missing") }]);
    for (const none of ["", "hello", HUB, `${HUB}/${address.slice(1)}#${key}`, `http://systemmapwiki.me/${address}#${key}`, `ftp://systemmapwiki.me/${address}#${key}`, `${HUB}/questions#${key}`, `javascript:alert(1)//${address}#${key}`]) expect([none, readLink(none)]).toEqual([none, { cannot: expect.stringContaining("This is no link to a map.") }]);
  });
});

describe("the file with somebody's own key [system-map: arrows/where-is-my-key]", () => {
  test("says what it is, and gives the key again", () => {
    const key = newKey();
    const text = textOfKey(key);
    expect(text).toContain("This is your own key for System Map Wiki.");
    expect(readKey(text)).toEqual({ key, hub: { address: HUB, pass: undefined } });
    expect(readKey(`\uFEFF${text.replaceAll("\n", "\r\n")}`)).toHaveProperty("key", key); // as an editor on Windows can save it
  });
  test("can name a hub of somebody's own, and the pass for it", () => {
    const key = newKey();
    const says = (more: object) => readKey(JSON.stringify({ key, ...more }));
    expect(says({ hub: "https://maps.our-team.example/", pass: "only-for-us" })).toEqual({ key, hub: { address: "https://maps.our-team.example", pass: "only-for-us" } });
    expect(says({ hub: "http://127.0.0.1:8787" })).toHaveProperty("hub.address", "http://127.0.0.1:8787");
    for (const hub of ["http://maps.our-team.example", "https://maps.our-team.example/maps", "maps.our-team.example", 7]) expect([hub, says({ hub })]).toEqual([hub, { cannot: expect.stringContaining(`"hub" is the address`) }]);
    for (const pass of ["two words", "", 7, "new\nline"]) expect([pass, says({ pass })]).toEqual([pass, { cannot: expect.stringContaining(`"pass" is what your hub asks for`) }]);
  });
  test("a file without a key says so, and nothing of what stands in it", () => {
    for (const none of ["", "{", "[]", "null", "{}", `{"key":"secret but wrong"}`]) expect([none, readKey(none)]).toEqual([none, { cannot: "There is no key in it that System Map Wiki could have made." }]);
  });
});
