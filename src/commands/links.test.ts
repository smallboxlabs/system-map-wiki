// Getting a link, seeing what was sent, taking it back, bringing it here again, and opening somebody else's. With a hub that isn't on the internet.

import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, test } from "vitest";
import { command, copyOf, opened } from "../../tests/a-copy.ts";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { askedIn, textsOf } from "../../tests/maps.ts";
import { newKey, openLink, readLink, type Sent, textOfKey } from "../links/index.ts";
import { run } from "./run.ts";

const made: string[] = [];
afterAll(() => made.forEach((f) => rmSync(f, { recursive: true, force: true, maxRetries: 5 })));
const empty = (what: string) => {
  const folder = realpathSync.native(mkdtempSync(path.join(tmpdir(), `${what} ü `)));
  made.push(folder);
  return folder;
};
const copy = () => {
  const { folder } = copyOf("examples/room-booking");
  made.push(folder);
  return folder;
};
const NAME = "An example: booking a meeting room";

let hub: Hub;
let home: string;
beforeEach(async () => {
  [hub, home] = [await aHub(), empty("a home")];
});
afterEach(() => hub.close());

const KEY_FILE = ".system-map-wiki-key.json";
const keyIn = (where: string) => (JSON.parse(readFileSync(path.join(where, KEY_FILE), "utf8")) as { key: string }).key;
/** Somebody who has sent something before, or has copied their key from another computer. */
const hasAKey = (where = home) => writeFileSync(path.join(where, KEY_FILE), textOfKey(newKey(), hub.address));

type By = { answers?: boolean | undefined; pastes?: string; at?: string; today?: string };
/** "answers" is what somebody says when they are asked. Without it nobody is there. */
async function sayTo({ answers, pastes = "", at = home, today = "2026-12-30" }: By, folder: string, ...args: string[]) {
  const [says, complains]: [string[], string[]] = [[], []];
  const ask = answers === undefined ? {} : { ask: async (question: string) => (says.push(question), answers) };
  const paste = async (question: string) => (says.push(question), pastes);
  const status = await run(args, { folder, home: at, today: () => today, say: (t) => says.push(t), complain: (t) => complains.push(t), paste, ...ask });
  return { status, says: says.join("\n"), complains: complains.join("\n") };
}
const ours = () => ["--hub", hub.address];
const linkIn = (says: string) => {
  const link = readLink(/^ {2}(http\S+#\S+)$/m.exec(says)?.[1] ?? "");
  if ("cannot" in link) throw new Error(`${link.cannot}\n${says}`);
  return link;
};
const opens = async (says: string) => (await openLink(linkIn(says))) as Sent;
const mapsThere = () => [...hub.there.keys()].filter((k) => k.startsWith("maps/")).map((k) => k.slice(5));

describe("link [system-map: parts/commands, arrows/give-me-a-link, events/somebody-gets-a-link]", () => {
  test("shows what would go, and nothing goes before somebody says yes", async () => {
    const folder = copy();
    for (const answers of [false, undefined]) {
      const { status, says, complains } = await sayTo({ answers }, folder, "link", ...ours());
      expect(says).toContain(`  ${NAME}\n  6 parts, 4 arrows, 1 event and 2 questions, with what people have answered. To leave the questions out: --without-questions`);
      expect(says).toContain("\nWho is named: the lead developer, Claude, the bookings developer, the office manager, the page's developer and a new colleague\n");
      expect(says).toContain(`It would stand at ${new URL(hub.address).host}. It is locked on this computer before it goes`);
      expect([answers, status]).toEqual([answers, answers === false ? 0 : 1]);
      expect(answers === false ? says : complains).toContain("Nothing was sent.");
      if (answers === undefined) expect(complains).toContain(`npx system-map-wiki link --hub ${hub.address} --yes`);
    }
    expect([hub.heard, readdirSync(home), existsSync(path.join(folder, ".system-map-wiki", ".link"))]).toEqual([[], [], false]);
  });

  test("after a yes it gives a link, and whoever has it gets the map and its questions", async () => {
    const folder = copy();
    const { status, says, complains } = await sayTo({ answers: true }, folder, "link", ...ours());
    expect([status, complains]).toEqual([0, ""]);
    expect(await opens(says)).toEqual({ day: "2026-12-30", map: textsOf(folder), questions: askedIn(folder) });
    expect(says).toContain(`This was the first map from this computer, so you have a key of your own now: ${path.join(home, KEY_FILE)}`);
    expect(says).not.toContain(keyIn(home));
    expect(mapsThere()).toEqual([linkIn(says).address]);
    expect(readFileSync(path.join(folder, ".system-map-wiki", ".link"), "utf8")).toBe(`${linkIn(says).address}\n`);
    expect(readdirSync(home)).toEqual([KEY_FILE]);
  });

  test("the next time, the same link has the new version, and it says so before anything goes", async () => {
    const folder = copy();
    const first = await sayTo({}, folder, "link", ...ours(), "--yes");
    const desk = path.join(folder, "system-map/parts/desk.md");
    writeFileSync(desk, `${readFileSync(desk, "utf8")}\nIt has a bell now.\n`);
    const no = await sayTo({ answers: false }, folder, "link");
    expect(no.says).toContain(`This takes the place of what you have sent before: ${NAME}, sent on 30 December 2026. Everybody who has that link sees this version from then on.`);
    expect((await opens(first.says)).map["parts/desk.md"]).not.toContain("a bell now");
    const key = keyIn(home);
    const second = await sayTo({ today: "2027-01-04" }, folder, "link", "--yes");
    expect(linkIn(second.says)).toEqual(linkIn(first.says));
    expect(second.says).toContain("The new version stands at the same link:");
    expect(second.says).not.toContain("a key of your own");
    expect(await opens(first.says)).toMatchObject({ day: "2027-01-04", map: { "parts/desk.md": expect.stringContaining("a bell now") } });
    expect([keyIn(home), mapsThere()]).toEqual([key, [linkIn(first.says).address]]);
  });

  test("two projects with the same name: the second gets a link of its own, and can also take the place of the first", async () => {
    const first = await sayTo({}, copy(), "link", ...ours(), "--yes");
    const address = linkIn(first.says).address;
    const second = await sayTo({}, copy(), "link", "--yes");
    expect(second.says).toContain(`You have sent a map with this name before: ${address.slice(0, 7)}, on 30 December 2026. This one gets a link of its own. To put it in the place of that one: npx system-map-wiki link --instead-of ${address.slice(0, 7)}`);
    expect(mapsThere()).toHaveLength(2);
    const third = copy();
    const instead = await sayTo({}, third, "link", "--instead-of", address.slice(0, 7), "--yes");
    expect(linkIn(instead.says)).toEqual(linkIn(first.says));
    expect(readFileSync(path.join(third, ".system-map-wiki", ".link"), "utf8")).toBe(`${address}\n`);
    expect(mapsThere()).toHaveLength(2);
    expect((await sayTo({}, copy(), "link", "--instead-of", newKey().slice(0, 7), "--yes")).complains).toContain("is no short name of a map that you have sent.");
  });

  test("a colleague who has the same project gets a link of their own, also when the address came along", async () => {
    const folder = copy();
    const mine = await sayTo({}, folder, "link", ...ours(), "--yes");
    const theirs = await sayTo({ at: empty("another home") }, folder, "link", ...ours(), "--yes");
    expect(linkIn(theirs.says).address).not.toBe(linkIn(mine.says).address);
    expect(await opens(mine.says)).toBeTruthy();
  });

  test("without the questions: nothing goes that somebody has asked, and nobody is named who has", async () => {
    const { says } = await sayTo({}, copy(), "link", ...ours(), "--without-questions", "--yes");
    expect(says).toContain("  6 parts, 4 arrows, 1 event and 0 questions\n");
    expect(says).not.toContain("--without-questions\n");
    expect((await opens(says)).questions).toEqual({});
  });

  test("what only the team should have stays here: where its wiki is, and files that are no question", async () => {
    const folder = copy();
    const settings = path.join(folder, "system-map/map.json");
    writeFileSync(settings, `\uFEFF${readFileSync(settings, "utf8").replace(`"format": 1,`, `"format": 1, "wiki": "https://map.our-team.example",`)}`);
    writeFileSync(path.join(folder, ".system-map-wiki/broken-1.json"), `{ "secret`);
    writeFileSync(path.join(folder, "system-map/parts/.notes.md"), "secret");
    const { status, says } = await sayTo({}, folder, "link", ...ours(), "--yes");
    expect([status, says]).toEqual([0, expect.not.stringContaining("our-team.example")]);
    const sent = await opens(says);
    expect(JSON.stringify(sent)).not.toMatch(/our-team|secret/);
    expect(JSON.parse(sent.map["map.json"]!)).toMatchObject({ format: 1, name: NAME });
    expect(Object.keys(sent.questions).sort()).toEqual(Object.keys(askedIn("examples/room-booking")).sort());
  });

  test("it names every address that stands in the map, so somebody can see it before it goes", async () => {
    const folder = copy();
    writeFileSync(path.join(folder, "system-map/words.md"), "- **board**: [here](http://10.0.0.7:8080/board), or write to anna@our-team.example.\n");
    expect((await sayTo({ answers: false }, folder, "link")).says).toContain("Addresses in it: http://10.0.0.7:8080/board and anna@our-team.example\n");
  });

  test("a map with a mistake isn't sent", async () => {
    const folder = copy();
    writeFileSync(path.join(folder, "system-map/parts/desk.md"), "# Desk\n");
    expect(await sayTo({ answers: true }, folder, "link", ...ours())).toEqual({ status: 1, says: "", complains: "1 thing on this map is wrong, so it isn't sent. What it is: npx system-map-wiki check" });
    expect(hub.heard).toEqual([]);
  });

  test("when the hub doesn't answer, the next try leads to the same address, and nothing is there twice", async () => {
    const folder = copy();
    hasAKey();
    hub.break("before", 3, (method, at) => method === "PUT" && at.startsWith("/api/maps/"));
    const first = await sayTo({}, folder, "link", "--yes");
    expect([first.status, first.complains]).toEqual([1, expect.stringContaining("The hub doesn't answer.")]);
    const address = readFileSync(path.join(folder, ".system-map-wiki", ".link"), "utf8").trim();
    const second = await sayTo({}, folder, "link", "--yes");
    expect([second.status, linkIn(second.says).address, mapsThere()]).toEqual([0, address, [address]]);
  });

  test("a hub of somebody's own is said once, and then stands beside their key", async () => {
    const folder = copy();
    await sayTo({}, folder, "link", "--hub", `${hub.address}/`, "--yes");
    expect((await sayTo({}, folder, "link", "--hub", hub.address, "--yes")).status).toBe(0);
    expect((await sayTo({}, folder, "link", "--hub", "https://maps.our-team.example", "--yes")).complains).toBe(`Your key is for ${hub.address}, so your maps go there. Another hub needs a key of its own. Yours stands in ${path.join(home, KEY_FILE)}`);
    const other = empty("another home");
    expect((await sayTo({ at: other }, folder, "link", "--hub", "maps.our-team.example", "--yes")).complains).toContain(`"hub" is the address of your own hub, such as "https://maps.our-team.example"`);
    expect(readdirSync(other)).toEqual([]);
  });

  test("a key file that somebody has broken is never written over, and nothing of it is said", async () => {
    writeFileSync(path.join(home, KEY_FILE), `{ "key": "half of a secr`);
    for (const args of [["link", "--yes"], ["links"], ["take-back", "--yes"], ["fetch", "6Tn4GkB"]]) expect([args, await sayTo({}, copy(), ...args)]).toEqual([args, { status: 1, says: "", complains: `${path.join(home, KEY_FILE)}: There is no key in it that System Map Wiki could have made.` }]);
    expect(readFileSync(path.join(home, KEY_FILE), "utf8")).toBe(`{ "key": "half of a secr`);
    expect(hub.heard).toEqual([]);
  });
});

describe("links, and take-back [system-map: arrows/where-is-my-key]", () => {
  test("they show what was sent, the last one first, and which one is this project's", async () => {
    const [folder, other] = [copy(), copy()];
    const [mine, theirs] = [await sayTo({}, folder, "link", ...ours(), "--yes"), await sayTo({ today: "2027-01-04" }, other, "link", "--yes")].map(({ says }) => linkIn(says));
    const { status, says } = await sayTo({}, folder, "links");
    expect([status, says]).toEqual([0, `You have sent 2 maps, the last one first:\n\n  ${theirs!.address.slice(0, 7)}  ${NAME}, sent on 4 January 2027\n           ${hub.address}/${theirs!.address}#${theirs!.key}\n\n  ${mine!.address.slice(0, 7)}  ${NAME}, sent on 30 December 2026, from this project\n           ${hub.address}/${mine!.address}#${mine!.key}\n\nIn front stands the short name of each. To take one back: npx system-map-wiki take-back ${theirs!.address.slice(0, 7)}`]);
    expect((await sayTo({}, empty("nowhere"), "links")).says).toBe(says.replace(", from this project", ""));
  });

  test("one that isn't there any more says so, and can be taken off the list", async () => {
    const folder = copy();
    const { address } = linkIn((await sayTo({}, folder, "link", ...ours(), "--yes")).says);
    hub.there.delete(`maps/${address}`);
    expect((await sayTo({}, folder, "links")).says).toContain("It isn't there any more: nobody has opened it for two years, or somebody has reported it.");
    expect((await sayTo({}, folder, "take-back", "--yes")).status).toBe(0);
    expect((await sayTo({}, folder, "links")).says).toBe("You have sent nothing, or you have taken all of it back.");
  });

  test("where nobody has sent anything, they say how, and ask nobody", async () => {
    expect(await sayTo({}, copy(), "links")).toEqual({ status: 0, complains: "", says: expect.stringContaining("Nobody has sent a map from this computer yet.") });
    expect((await sayTo({}, copy(), "take-back")).status).toBe(1);
    expect((await sayTo({}, empty("here"), "fetch", "6Tn4GkB")).complains).toContain(path.join(home, KEY_FILE)); // where the key from the other computer goes
    expect([hub.heard, readdirSync(home)]).toEqual([[], []]);
  });

  test("this project's map is taken back after a yes, and then its link opens nothing", async () => {
    const folder = copy();
    const sent = await sayTo({}, folder, "link", ...ours(), "--yes");
    const no = await sayTo({ answers: false }, folder, "take-back");
    expect([no.status, no.says]).toEqual([0, `The link to this map would open nothing any more, for nobody:\n\n  ${linkIn(sent.says).address.slice(0, 7)}  ${NAME}, sent on 30 December 2026\n\nTake it back?\nNothing has changed.`]);
    expect(mapsThere()).toHaveLength(1);
    const yes = await sayTo({ answers: true }, folder, "take-back");
    expect([yes.status, yes.says]).toEqual([0, expect.stringContaining("It is gone. What somebody has seen or copied by now, nobody can take back.")]);
    expect([mapsThere(), existsSync(path.join(folder, ".system-map-wiki", ".link"))]).toEqual([[], false]);
    expect(await openLink(linkIn(sent.says))).toEqual({ cannot: expect.stringContaining("There is no map here any more.") });
    const again = await sayTo({}, folder, "link", "--yes");
    expect(linkIn(again.says).address).not.toBe(linkIn(sent.says).address); // what was taken back never opens anything again
  });

  test("others by their short names, or by the whole link, in which the key counts for nothing", async () => {
    const all = await Promise.all([1, 2, 3].map(async () => (await sayTo({}, (hasAKeyOnce(), copy()), "link", "--yes")).says));
    const [one, two, three] = all.map(linkIn);
    const { status, says } = await sayTo({}, empty("nowhere"), "take-back", one!.address.slice(0, 7), `${hub.address}/${two!.address}#${two!.key}/arrows/x`, one!.address, "--yes");
    expect([status, says]).toEqual([0, expect.stringContaining("They are gone.")]);
    expect(mapsThere()).toEqual([three!.address]);
    for (const [wrong, why] of [["abc", `"abc" is no short name of a map that you have sent.`], [one!.address, `You haven't sent a map to ${one!.address}, or you have taken it back.`]] as const)
      expect((await sayTo({}, copy(), "take-back", wrong, "--yes")).complains).toBe(`${why} All of them: npx system-map-wiki links`);
  });
  const hasAKeyOnce = () => existsSync(path.join(home, KEY_FILE)) || hasAKey();
});

describe("fetch", () => {
  test("on another computer: with the same key, the map comes with its questions, and goes on at the same link", async () => {
    const folder = copy();
    const sent = await sayTo({}, folder, "link", ...ours(), "--yes");
    const { address } = linkIn(sent.says);
    const [there, project] = [empty("another home"), empty("a new project")];
    cpSync(path.join(home, KEY_FILE), path.join(there, KEY_FILE));
    const { status, says } = await sayTo({ at: there }, project, "fetch", address.slice(0, 7));
    expect([status, says]).toEqual([0, expect.stringContaining(`"${NAME}" stands in this folder now, in system-map, as you have sent it on 30 December 2026.`)]);
    expect([textsOf(project), askedIn(project)]).toEqual([textsOf(folder), askedIn(folder)]);
    expect(linkIn((await sayTo({ at: there }, project, "link", "--yes")).says)).toEqual(linkIn(sent.says));
    expect(mapsThere()).toEqual([address]);
  });
  test("where a map stands already, nothing is written over", async () => {
    const folder = copy();
    const { address } = linkIn((await sayTo({}, folder, "link", ...ours(), "--yes")).says);
    writeFileSync(path.join(folder, "system-map/parts/desk.md"), "# Mine\n");
    expect((await sayTo({}, folder, "fetch", address)).complains).toContain("There is a folder system-map here already, and nothing is written over it.");
    expect(readFileSync(path.join(folder, "system-map/parts/desk.md"), "utf8")).toBe("# Mine\n");
  });
});

describe("open [system-map: arrows/open-this-link, arrows/open-the-wiki]", () => {
  test("what can't be opened says why", async () => {
    for (const [pastes, why] of [["", "This is no link to a map."], [`${hub.address}/6Tn4GkB2eHcSVRSQ5zbmNZ`, "The key is missing"], [`${hub.address}/6Tn4GkB2eHcSVRSQ5zbmNZ#BQciwU3iSS9Pna4Bf952B6`, "There is no map here any more."]] as const) {
      const { status, says, complains } = await sayTo({ pastes }, copy(), "open");
      expect([pastes, status, complains]).toEqual([pastes, 1, expect.stringContaining(why)]);
      expect(says).toBe("Paste the link that somebody has sent you, and press Enter: ");
    }
  });
  test("a link behind the command isn't taken, and its key isn't said again", async () => {
    const { status, says, complains } = await sayTo({}, copy(), "open", `${hub.address}/6Tn4GkB2eHcSVRSQ5zbmNZ#BQciwU3iSS9Pna4Bf952B6`);
    expect([status, says, complains]).toEqual([2, "", expect.stringMatching(/^Don't type a link behind a command\..*npx system-map-wiki open$/)]);
    expect(complains).not.toContain("BQci");
    expect(hub.heard).toEqual([]);
  });
});

describe("what somebody types wrong around a link", () => {
  test("comes back with how it goes, and a 2", async () => {
    for (const args of [["link", "x"], ["link", "--instead-of"], ["links", "x"], ["links", "--yes"], ["fetch"], ["fetch", "a", "b"], ["open", "--yes"], ["take-back", "--hub", "x"], ["check", "--without-questions"], ["constructor"], ["__proto__"]])
      expect([args, await sayTo({}, copy(), ...args)]).toEqual([args, { status: 2, says: "", complains: expect.stringContaining("npx system-map-wiki link    gives you a link to the map") }]);
  });
});

// These run where nobody finds git, or any other program.
describe.concurrent("as a real program", () => {
  test("somebody sends a map, and somebody else opens the link on their own computer, without the page of the hub", async ({ expect }) => {
    const its = await aHub();
    const [folder, there] = [copy(), empty("a home")];
    const env = { HOME: there, USERPROFILE: there };
    try {
      const sent = await command(folder, ["link", "--hub", its.address, "--yes"], undefined, { env });
      expect([sent.status, sent.complains]).toEqual([0, ""]);
      expect(existsSync(path.join(there, KEY_FILE))).toBe(true);
      const link = /^ {2}(http\S+#\S+)$/m.exec(sent.says)![1]!;
      const elsewhere = empty("nowhere");
      const wiki = await opened(elsewhere, ["open"], undefined, undefined, env, `${link}\n`);
      try {
        expect(wiki.says()).toContain(`${NAME}, as it was sent on`);
        expect(wiki.says()).not.toContain(link.split("#")[1]!);
        const all = (await (await fetch(`${wiki.address}/api/map`)).json()) as { map: { name: string }; questions: unknown[]; sent: string };
        expect([all.map.name, all.questions.length, all.sent]).toEqual([NAME, 2, expect.stringMatching(/^\d{4}-\d\d-\d\d$/)]);
        const tries = [["POST", "", { at: "parts/desk", who: "Anna", words: "Why?" }], ["DELETE", "/why-1?answers=0", undefined]] as const;
        for (const [method, to, body] of tries) {
          const answer = await fetch(`${wiki.address}/api/questions${to}`, { method, ...(body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
          expect([method, answer.status, await answer.json()]).toEqual([method, 403, { cannot: "Somebody has sent this map to look at. Nothing can be changed here." }]);
        }
        expect(readdirSync(elsewhere)).toEqual([]);
        expect(its.there.get(`maps/${new URL(link).pathname.slice(1)}`)!.opened).toBe(1);
      } finally {
        await wiki.close();
      }
    } finally {
      await its.close();
    }
  });
});
