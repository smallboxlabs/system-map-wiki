// A box with a map of its own, in a terminal: which version stands there now, who can look inside, and a link that goes into the box and out of it again.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { aLogin, CLIENT } from "../../tests/a-company-login.ts";
import { opened } from "../../tests/a-copy.ts";
import { aProject, type By, empty, lineIn, linkIn, type, works } from "../../tests/a-terminal.ts";
import { office, WITH_ITS_OWN as BOX } from "../../tests/inside.ts";
import { bringMap, keyFileIn, openProject } from "../files/index.ts";
import { atTheLink, type Link, openLink, readKey, readLink, whatIsMine } from "../links/index.ts";
import { boxesThere } from "./boxes.ts";
import { insideAWiki } from "./inside.ts";

const ROOMS = "An example: booking a meeting room";

let hub: Hub;
let [anna, ben]: By[] = [];
beforeEach(async () => {
  hub = await aHub();
  [anna, ben] = ["Anna", "Ben"].map((name) => ({ home: empty(`${name}'s home`) })) as [By, By];
});
afterEach(() => hub.close());

type Sent = { folder: string; link: string; /** Its address, as a box says it. */ at: string; short: string };
async function sends(folder: string, by: By): Promise<Sent> {
  const link = linkIn(await works(folder, ["link", "--hub", hub.address, "--yes"], by));
  const at = link.split("#")[0]!;
  return { folder, link, at, short: at.slice(-22).slice(0, 7) };
}
/** A project whose map has such a box. */
function anOffice(itsMap: string): string {
  const folder = empty("the office");
  bringMap(folder, { "system-map": office(itsMap), ".system-map-wiki": {} });
  return folder;
}
const change = (folder: string, file: string, how: (text: string) => string) => writeFileSync(path.join(folder, "system-map", file), how(readFileSync(path.join(folder, "system-map", file), "utf8")));
/** Somebody opens a map with a link, at the hub's page or with the app. */
async function opens(link: string) {
  const its = await openLink(readLink(link) as Exclude<ReturnType<typeof readLink>, { cannot: string }>);
  if ("cannot" in its) throw new Error(its.cannot);
  return its;
}
const doesntOpen = (link: string) => expect(opens(link)).rejects.toThrow("This link opens nothing");
const lies = async (link: string) => (await opens(link)).sent.inside?.[BOX];
/** They have read it, and then they say yes. */
async function withAYes(folder: string, args: string[], by: By) {
  const { says, complains } = await type(folder, args, by);
  const line = lineIn(complains);
  if (!line) throw new Error(`There is nothing to say yes to:\n${says}\n${complains}`);
  return { reads: says, after: await works(folder, line, by) };
}
/** Anna keeps both: the rooms, and the office with a box for them. */
async function both() {
  const rooms = await sends(aProject(), anna!);
  return { rooms, its: await sends(anOffice(`${rooms.at}, version 1`), anna!) };
}
/** Somebody gets a place at a map, and says yes. */
async function letsIn(short: string, by: By, whom: By, ...how: string[]) {
  const invitation = linkIn(await works(empty("nowhere"), ["people", short, "--invite", "Somebody", "--from", "Whoever keeps it", ...how], by));
  await works(empty("nowhere"), ["open", "--yes"], { ...whom, pastes: invitation });
}
const linksTo = async (short: string, by = anna!) => (JSON.parse(await works(empty("nowhere"), ["links", short, "--json"], by)) as { links: { id: string; name: string; mayAsk: boolean }[] }).links;
const JUST_THEM = "Only whoever has a place at that map can look inside.";

describe("which boxes have a map of their own [system-map: parts/commands]", () => {
  test("it says from which version each was drawn, which one stands there now, and who can look inside", async () => {
    expect(await works(aProject(), ["inside"], anna!)).toMatch(/^No box of this map has a map of its own\. .+ such as: map: https:\/\/systemmapwiki\.me\/\w{22}, version 4\n/);
    const rooms = await sends(aProject(), anna!);
    const folder = anOffice(`${rooms.at}, version 1`);
    const about = (says: string) => `1 box of this map has a map of its own:\n\n  ${BOX}, "The rooms"\n    ${says}\n    ${JUST_THEM}\n\n`;
    const NOWHERE = "This map doesn't stand in the hub, so nobody opens it with a link. To send it: npx system-map-wiki link";
    expect(await works(folder, ["inside"], anna!)).toBe(about(`"${ROOMS}", version 1. This box was drawn from version 1.`) + NOWHERE);
    expect(await works(folder, ["inside"], ben!)).toBe(about(`It stands at ${rooms.at}, and nobody here can tell what is there now. This box was drawn from version 1.`) + NOWHERE); // he has no place there, and no key at all

    await works(rooms.folder, ["link", "--yes"], anna!);
    const its = await sends(folder, anna!);
    const isNewer = about(`"${ROOMS}", version 2. This box was drawn from version 1, so something is new there. To see it: npx system-map-wiki links ${rooms.short} --open`);
    expect(await works(folder, ["inside"], anna!)).toBe(`${isNewer}To let everybody look inside who can open this map: npx system-map-wiki inside ${BOX} --to-read\nWith --to-ask they can also ask there, and with --with-a-link it asks for a link that somebody has given you. --without-a-link takes it out again.`);
    const forAProgram = await works(folder, ["inside", "--json"], anna!);
    expect(JSON.parse(forAProgram)).toEqual({ sent: { short: its.short, number: 1 }, boxes: [{ box: BOX, title: "The rooms", address: rooms.at, drawnFrom: 1, short: rooms.short, name: ROOMS, number: 2, link: null }] });
    change(folder, `${BOX}.md`, (text) => text.replace(", version 1", ""));
    expect(await works(folder, ["inside", "rooms"], anna!)).toContain(`version 2. This box doesn't say from which version it was drawn.\n    ${JUST_THEM}`);
  });

  test("a box that isn't there, or that has none, says so, and what doesn't go together is nothing", async () => {
    const { its: { folder } } = await both();
    expect(await type(folder, ["inside", "parts/kitchen"], anna!)).toEqual({ status: 1, says: "", complains: "There is no box parts/kitchen on this map.\nAll boxes that have one: npx system-map-wiki inside" });
    expect((await type(folder, ["inside", "reception", "--to-read"], anna!)).complains).toMatch(/^parts\/reception has no map of its own\. When it has one, its page says where that one stands, such as: map: /);
    for (const args of [["--to-read"], ["--without-a-link", "--yes"], [BOX, "--to-read", "--to-ask"], [BOX, "--json", "--yes"], [BOX, "--yes"], [BOX, "a7Kd9QxZ"]]) expect([args, (await type(folder, ["inside", ...args], anna!)).status]).toEqual([args, 2]);
  });
});

describe("a link in a box [system-map: parts/commands, arrows/give-me-a-link]", () => {
  test("goes in after a yes, and then everybody can look inside who can open the map, also with an older link", async () => {
    const { rooms, its } = await both();
    const { status, says, complains } = await type(its.folder, ["inside", BOX, "--to-read"], anna!);
    expect(says).toBe(
      `The office, version 1, sent on 31 December 2026\n\nEverybody who can open this map could then look inside "The rooms" and read what stands there: "${ROOMS}", version 1. Those are all who have a link to this map, also an older one, all who are on its list, and whoever gets in later.\n\nOn the list of that map the link is called: Inside "The rooms" of "The office"\nSo whoever looks after that one sees it, and can end it there.`,
    );
    expect([status, complains]).toEqual([1, expect.stringMatching(/^Nobody is here to say yes\. Nothing has changed\. After somebody has read this and said yes: npx system-map-wiki inside parts\/rooms --to-read --yes [1-9A-HJ-NP-Za-km-z]{8}$/)]);
    expect([await lies(its.link), (await linksTo(rooms.short)).length]).toEqual([undefined, 1]); // nothing has happened so far

    const line = lineIn(complains)!;
    const late = await type(its.folder, [...line.slice(0, -1), "11111111"], anna!);
    expect([late.status, late.says, await lies(its.link)]).toEqual([1, expect.stringContaining("This isn't what the yes was for: something is different since then. So nothing has changed."), undefined]);
    const after = await works(its.folder, line, anna!);
    expect(after).toContain(`The link lies in the box now, from version 2 of this map on. Whoever has the map open sees it when they load the page again.\nTo take it out again: npx system-map-wiki inside ${BOX} --without-a-link`);
    expect(after).not.toContain("#"); // the link itself is said nowhere

    const link = await lies(its.link);
    const inside = await opens(link!);
    expect([inside.sent.map["map.json"]!.includes(ROOMS), inside.canAsk]).toEqual([true, false]);
    expect(await linksTo(rooms.short)).toMatchObject([{ name: "to read" }, { name: 'Inside "The rooms" of "The office"', mayAsk: false }]);
    expect(await works(its.folder, ["inside"], anna!)).toContain(`\n    Everybody who can open this map can look inside and read.\n\nTo put another link in: npx system-map-wiki inside ${BOX} --to-read\n`);
    expect(JSON.parse(await works(its.folder, ["inside", BOX, "--json"], anna!))).toMatchObject({ sent: { number: 2 }, boxes: [{ link: "to read" }] });
    expect((await type(its.folder, ["link"], anna!)).says).toContain("version 2, sent on 31 December 2026. Everybody who has a link to it sees this version from then on."); // this folder isn't older than what stands there
  });

  test("the version with the link is from the day on which it went in, and a folder that was older stays older", async () => {
    const { its } = await both();
    const there = empty("another folder");
    await works(there, ["fetch", its.short], anna!);
    change(there, "parts/reception.md", (text) => `${text}\nIt opens at eight.\n`);
    await withAYes(there, ["link"], anna!);
    await withAYes(its.folder, ["inside", BOX, "--to-read"], { ...anna!, today: "2027-01-02" });
    const { sent } = await opens(its.link);
    expect([sent.number, sent.day, sent.map["parts/reception.md"]!.includes("It opens at eight.")]).toEqual([3, "2027-01-02", true]); // it was put into what stood there, and not into what this folder has
    expect((await type(its.folder, ["link"], anna!)).complains).toContain("Version 3 stands there by now, and this folder has version 1. So nothing was sent,");
  });

  test("when the line breaks after the link has gone into the box, this folder still has the version that stands there", async () => {
    const { its } = await both();
    const line = lineIn((await type(its.folder, ["inside", BOX, "--to-read"], anna!)).complains)!;
    const heal = hub.break("after", Infinity, (method, to) => method === "PUT" && to === `/api/maps/${new URL(its.link).pathname.slice(1)}`);
    expect((await type(its.folder, line, anna!)).status).toBe(1);
    heal();
    expect(await lies(its.link)).toBeDefined(); // it has arrived, and nobody here has heard that
    change(its.folder, "parts/reception.md", (text) => `${text}\nIt opens at eight.\n`);
    expect((await withAYes(its.folder, ["link"], anna!)).after).toContain("Version 3 stands at the same links now.");
  });

  test("a yes to reading is none to asking", async () => {
    const { its } = await both();
    const mark = lineIn((await type(its.folder, ["inside", BOX, "--to-read"], anna!)).complains)!.at(-1)!;
    const late = await type(its.folder, ["inside", BOX, "--to-ask", "--yes", mark], anna!);
    expect([late.status, late.says, await lies(its.link)]).toEqual([1, expect.stringContaining("This isn't what the yes was for"), undefined]);
  });

  test("its name on the list of the other map is short, also when both have a long one", async () => {
    const rooms = await sends(aProject(), anna!);
    const folder = anOffice(rooms.at);
    change(folder, `${BOX}.md`, (text) => text.replace("# The rooms", `# The rooms ${"and more ".repeat(9)}`));
    change(folder, "map.json", (text) => text.replace("The office", `The office ${"and more ".repeat(9)}`));
    await sends(folder, anna!);
    await withAYes(folder, ["inside", BOX, "--to-read"], anna!);
    const { name } = (await linksTo(rooms.short)).at(-1)!;
    expect(name).toMatch(/^Inside "The rooms [^"]+…" of "The office [^"]+…"$/);
    expect([...name].length).toBeLessThanOrEqual(60);
  });

  test("the links in the other boxes stay, when one goes in and when it goes out", async () => {
    const [rooms, front] = [await sends(aProject(), anna!), await sends(aProject("examples/old-and-new"), anna!)];
    const folder = anOffice(rooms.at);
    change(folder, "parts/reception.md", (text) => text.replace("\n---\n#", `\nmap: ${front.at}\n---\n#`));
    const its = await sends(folder, anna!);
    const inside = async () => (await opens(its.link)).sent.inside;
    await withAYes(folder, ["inside", "reception", "--to-read"], anna!);
    const first = await inside();
    expect(first).toEqual({ "parts/reception": expect.stringContaining(`${front.at}#`) });
    await withAYes(folder, ["inside", BOX, "--to-read"], anna!);
    expect(await inside()).toEqual({ ...first, [BOX]: expect.stringContaining(`${rooms.at}#`) });
    await withAYes(folder, ["inside", BOX, "--without-a-link"], anna!);
    expect(await inside()).toEqual(first);
  });

  test("with --to-ask they can also ask there, and the one from before opens nothing any more", async () => {
    const { rooms, its } = await both();
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    const before = await lies(its.link);
    const { reads, after } = await withAYes(its.folder, ["inside", BOX, "--to-ask"], anna!);
    expect(reads).toContain('look inside "The rooms", read what stands there, and ask and answer: "');
    expect(reads).toContain("\n\nIt takes the place of the link that lies in the box now.");
    expect(after).toContain("when they load the page again. The one that lay there opens nothing any more.\n");
    const now = await lies(its.link);
    expect([(await opens(now!)).canAsk, now === before]).toEqual([true, false]);
    await doesntOpen(before!);
    expect((await linksTo(rooms.short)).map(({ name, mayAsk }) => [name, mayAsk])).toEqual([["to read", false], ['Inside "The rooms" of "The office"', true]]);
    expect(await works(its.folder, ["inside"], anna!)).toContain("Everybody who can open this map can look inside, read, and ask and answer there.");
  });

  test("a new version takes it along, also from another computer, and says who can look inside before the yes", async () => {
    const { its } = await both();
    expect((await type(its.folder, ["link"], anna!)).says).toContain('\n"The rooms" has a map of its own, and only whoever has a place there can look inside.\n');
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    const link = await lies(its.link);
    const there = empty("another folder");
    await works(there, ["fetch", its.short], anna!);
    expect(readFileSync(path.join(there, "system-map", `${BOX}.md`), "utf8")).not.toContain(link!.split("#")[1]!); // it comes into no folder
    change(there, "parts/reception.md", (text) => `${text}\nIt opens at eight.\n`);
    const { reads } = await withAYes(there, ["link"], anna!);
    expect(reads).toContain('\nWhoever opens it can also look inside "The rooms", because a link lies there.\n');
    const now = await opens(its.link);
    expect([now.sent.number, now.sent.map["parts/reception.md"], now.sent.inside?.[BOX]]).toEqual([3, expect.stringContaining("It opens at eight."), link]);
  });

  test("link --look opens the page as others will see it, so only the link in the box counts, and not their own place [system-map: parts/server]", async () => {
    const { its } = await both();
    const looksThere = async () => {
      const page = await opened(its.folder, ["link", "--look"], undefined, undefined, { HOME: anna!.home, USERPROFILE: anna!.home });
      try {
        return await clicks(page.address);
      } finally {
        await page.close();
      }
    };
    expect(await looksThere()).toEqual({ cannot: "No link to it lies in this box. Whoever has a place at that map opens it from their own maps." });
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    expect(await looksThere()).toEqual({ name: ROOMS });
  });

  test("and so does the page that stands open until somebody has said yes or no", async () => {
    const { its } = await both();
    const seen: unknown[] = [];
    const answers = async (says: string) => (seen.push(await clicks(/until you have answered:\n\n {2}(\S+)/.exec(says)![1]!)), false);
    expect((await type(its.folder, ["link"], { ...anna!, answers })).says).toMatch(/Nothing was sent\.$/);
    expect(seen).toEqual([{ cannot: "No link to it lies in this box. Whoever has a place at that map opens it from their own maps." }]);
  });

  test("when nobody can find out which links lie there, nothing is sent, so none gets lost without a word", async () => {
    const { its } = await both();
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    const link = await lies(its.link);
    const heals = hub.break("before", 99, (method, at) => method === "GET" && at === `/api/maps/${its.at.slice(-22)}`);
    expect(await type(its.folder, ["link", "--yes"], anna!)).toMatchObject({ status: 1, complains: expect.stringContaining("The hub doesn't answer.") });
    heals();
    const { sent } = await opens(its.link);
    expect([sent.number, sent.inside]).toEqual([2, { [BOX]: link }]);
  });

  test("a yes to a new version doesn't count for a link that came into the box since then", async () => {
    const { its } = await both();
    const line = lineIn((await type(its.folder, ["link"], anna!)).complains)!;
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    const late = await type(its.folder, line, anna!);
    expect([late.status, late.says]).toEqual([1, expect.stringContaining("This isn't what the yes was for")]);
  });

  test("when the box leads somewhere else, or isn't there any more, its link doesn't go along, and ends", async () => {
    const { rooms, its } = await both();
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    const first = await lies(its.link);
    const other = await sends(aProject("examples/old-and-new"), anna!);
    change(its.folder, `${BOX}.md`, (text) => text.replace(rooms.at, other.at));
    const elsewhere = await withAYes(its.folder, ["link"], anna!);
    expect(elsewhere.reads).toContain('\nThe link in "The rooms" wouldn\'t go along, because that box leads somewhere else now.\n');
    expect(elsewhere.after).toContain('\nThe link that lay in "The rooms" opens nothing any more.');
    expect(await lies(its.link)).toBeUndefined();
    await doesntOpen(first!);

    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    change(its.folder, "map.json", (text) => text.replace('"format": 2', '"format": 1'));
    change(its.folder, `${BOX}.md`, (text) => text.replace(/^map: .+\n/m, ""));
    expect((await withAYes(its.folder, ["link"], anna!)).reads).toContain('\nThe link in "The rooms" wouldn\'t go along, because that box has no map of its own any more.\n');
    expect((await linksTo(other.short)).map(({ name }) => name)).toEqual(["to read"]);
  });

  test("goes out again after a yes, and ends there, too", async () => {
    const { rooms, its } = await both();
    expect(await works(its.folder, ["inside", BOX, "--without-a-link"], anna!)).toBe(`No link lies in "The rooms". ${JUST_THEM}`);
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    const link = await lies(its.link);
    const no = await type(its.folder, ["inside", BOX, "--without-a-link"], { ...anna!, answers: false });
    expect([no.status, no.says.endsWith("Nothing has changed."), await lies(its.link)]).toEqual([0, true, link]);
    const { reads, after } = await withAYes(its.folder, ["inside", BOX, "--without-a-link"], anna!);
    expect(reads).toBe('The office, version 2, sent on 31 December 2026\n\nThen only whoever has a place at the map inside "The rooms" could look inside there.');
    expect(after).toContain("\nNo link lies in the box any more, from version 3 of this map on. The one that lay there opens nothing any more.");
    expect([await lies(its.link), (await linksTo(rooms.short)).length]).toEqual([undefined, 1]);
    await doesntOpen(link!);
  });

  test("one that wasn't made for the box goes on, because others can have it, too", async () => {
    const { rooms, its } = await both();
    const forBen = linkIn(await works(empty("nowhere"), ["links", rooms.short, "--new", "For Ben"], anna!));
    await withAYes(its.folder, ["inside", BOX, "--with-a-link"], { ...anna!, pastes: forBen });
    const { after } = await withAYes(its.folder, ["inside", BOX, "--without-a-link"], anna!);
    expect(after).toContain(`The one that lay there goes on, because it wasn't made for the box, and others can have it, too. To end it: npx system-map-wiki links ${rooms.short} --end `);
    expect(await lies(its.link)).toBeUndefined();
    expect((await opens(forBen)).canAsk).toBe(false);
  });

  test("ends with the map in whose box it lies, when that one is taken back", async () => {
    const { rooms, its } = await both();
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    const { reads, after } = await withAYes(its.folder, ["take-back"], anna!);
    expect(reads).toContain('A link lies in "The rooms". It goes, too, when it was made for that box.');
    expect(after).toContain('\nThe link that lay in "The rooms" opens nothing any more.');
    expect((await linksTo(rooms.short)).map(({ name }) => name)).toEqual(["to read"]);
  });

  test("when somebody else has sent a version in that moment, nothing changes, and the new link ends", async () => {
    const { rooms, its } = await both();
    const line = lineIn((await type(its.folder, ["inside", BOX, "--to-read"], anna!)).complains)!;
    hub.answers = { status: 412, body: '{"cannot":"Something newer stands here."}', type: "application/json", to: (method, at) => method === "PUT" && at.endsWith(`/maps/${its.at.slice(-22)}`) };
    const late = await type(its.folder, line, anna!);
    hub.answers = null;
    expect([late.status, late.says.includes("lies in the box now"), late.complains]).toEqual([1, false, expect.stringContaining("Something else stands there by now")]);
    expect([await lies(its.link), (await linksTo(rooms.short)).map(({ name }) => name)]).toEqual([undefined, ["to read"]]);
  });
});

/** Somebody clicks on the box in a page of this computer. The map that opens says what it is called. */
async function clicks(address: string): Promise<unknown> {
  const its = await whatOpens(address);
  return "cannot" in its ? its : { name: (JSON.parse((await onThePage(its.to)).map["map.json"]!) as { name: string }).name };
}
const whatOpens = async (address: string) =>
  (await (await fetch(`${address}/api/inside`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ box: BOX }) })).json()) as { to: string } | { cannot: string };
const onThePage = async (address: string) => ((await (await fetch(`${address}/api/map`)).json()) as { theirs: { map: Record<string, string>; questions: Record<string, string> } }).theirs;

describe("a click on the box in the wiki at home [system-map: parts/server, arrows/is-there-anything-new, arrows/open-the-wiki]", () => {
  const NO_PLACE = { cannot: "You have no place at that map, and no link to it lies in this box. Whoever keeps it can let you in." };
  const NO_LINK = { cannot: "No link to it lies in this box. Whoever has a place at that map opens it from their own maps." };
  const HAS_ENDED = { cannot: "The link in this box opens nothing any more. Whoever keeps that map has ended it, or has taken the map back. Ask them." };
  const quiet = { today: () => "2026-12-31", say: () => {}, paste: async () => "" };
  const clicksIn = (folder: string, by: By, isShared = false, complains: string[] = []) => insideAWiki(openProject(folder), { ...quiet, folder, home: by.home, complain: (says) => void complains.push(says) }, { isShared })(BOX);
  const comesTo = async (its: { to: string } | { cannot: string }) => {
    if ("cannot" in its) throw new Error(its.cannot);
    const { canAsk, canDelete } = await opens(its.to);
    return { at: its.to.split("#")[0], isTheirWindow: its.to.includes("~"), canAsk, canDelete };
  };

  test("opens the other map with their own place there, and in a shared wiki only with the link in the box", async () => {
    const { rooms, its } = await both();
    expect(await comesTo(await clicksIn(its.folder, anna!))).toEqual({ at: rooms.at, isTheirWindow: true, canAsk: true, canDelete: true });
    expect(await clicksIn(its.folder, anna!, true)).toEqual(NO_LINK); // nobody gets in as her
    await withAYes(its.folder, ["inside", BOX, "--to-ask"], anna!);
    expect(await clicksIn(its.folder, anna!, true)).toEqual({ to: await lies(its.link) });
    expect(await comesTo(await clicksIn(its.folder, anna!))).toMatchObject({ isTheirWindow: true, canDelete: true });
  });

  test("their own place also counts when the hub has lost their last version, and shows what stands there", async () => {
    const { rooms, its } = await both();
    const [at, laptop] = [`maps/${rooms.at.slice(-22)}`, { home: empty("Anna's laptop") }];
    const { locked, ...rest } = hub.there.get(at)!;
    const older = { ...structuredClone(rest), locked };
    await works(rooms.folder, ["link", "--yes"], anna!);
    hub.there.set(at, older);
    writeFileSync(keyFileIn(laptop.home).place, readFileSync(keyFileIn(anna!.home).place)); // only the computer that has sent it could bring it back
    expect(await comesTo(await clicksIn(its.folder, laptop))).toEqual({ at: rooms.at, isTheirWindow: true, canAsk: true, canDelete: true });
  });

  test("and when the outer map was reported, because that says nothing about the other one", async () => {
    const { rooms, its } = await both();
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    hub.there.get(`maps/${its.at.slice(-22)}`)!.why = "Somebody has reported it.";
    expect(await comesTo(await clicksIn(its.folder, anna!))).toMatchObject({ at: rooms.at, isTheirWindow: true });
    expect(await clicksIn(its.folder, anna!, true)).toEqual(NO_LINK); // what has lain in the box went with it
  });

  test("whoever has no place there comes in with the link in the box, also when the outer map came with a link to ask", async () => {
    const rooms = await sends(aProject(), ben!);
    const its = await sends(anOffice(rooms.at), anna!);
    expect(await clicksIn(its.folder, anna!)).toEqual(NO_PLACE);
    expect(await clicksIn(anOffice(rooms.at), { home: empty("somebody without a key") })).toEqual(NO_PLACE);
    await withAYes(its.folder, ["inside", BOX, "--with-a-link"], { ...anna!, pastes: rooms.link });
    expect(await clicksIn(its.folder, anna!)).toEqual({ to: rooms.link });

    const [jo, there] = [{ home: empty("Jo's home") }, empty("Jo's folder")];
    const toAsk = linkIn(await works(empty("nowhere"), ["links", its.short, "--to-ask"], anna!));
    await works(there, ["fetch"], { ...jo, pastes: toAsk });
    expect(await clicksIn(there, jo)).toEqual({ to: rooms.link });

    await works(empty("nowhere"), ["links", rooms.short, "--end", "to read", "--yes"], ben!);
    expect(await clicksIn(its.folder, anna!)).toEqual(HAS_ENDED);
  });

  test("whoever was taken off the list of the other map still comes in with the link in the box", async () => {
    const rooms = await sends(aProject(), ben!);
    const its = await sends(anOffice(rooms.at), anna!);
    await letsIn(rooms.short, ben!, anna!);
    const asHerself = { at: rooms.at, isTheirWindow: true, canAsk: true, canDelete: false }; // what she may do there, and no more
    expect(await comesTo(await clicksIn(its.folder, anna!))).toEqual(asHerself);
    await works(empty("nowhere"), ["people", rooms.short], ben!);
    await works(rooms.folder, ["link", "--yes"], ben!); // the other map goes on without her
    expect(await comesTo(await clicksIn(its.folder, anna!))).toEqual(asHerself);
    await withAYes(its.folder, ["inside", BOX, "--with-a-link"], { ...anna!, pastes: rooms.link });
    await works(empty("nowhere"), ["people", rooms.short, "--end", "Somebody", "--yes"], ben!);
    expect(await clicksIn(its.folder, anna!)).toEqual({ to: rooms.link });
  });

  test("a map that asks for the login of a company opens in the browser, and says there where they sign in", async () => {
    const company = aLogin();
    hub.logins.set(company.issuer, company);
    const asksFor = (short: string) => works(empty("nowhere"), ["people", short, "--company-login", company.issuer, "--client", CLIENT, "--yes"], ben!);
    const rooms = await sends(aProject(), ben!);
    const its = await sends(anOffice(rooms.at), anna!);
    await withAYes(its.folder, ["inside", BOX, "--with-a-link"], { ...anna!, pastes: rooms.link });
    await asksFor(rooms.short);
    expect(await clicksIn(its.folder, anna!, true)).toEqual({ to: rooms.link });
    expect(await works(its.folder, ["inside"], anna!)).toContain("    That map asks for the login of a company. Everybody who can open this map can look inside when they have signed in there.\n");
    await letsIn(rooms.short, ben!, anna!);
    const hers = await clicksIn(its.folder, anna!);
    expect([await comesIn(hers), (hers as { to: string }).to.includes("~")]).toEqual([FIRST, true]); // with her own place it is the same
  });

  test("when only the outer map asks for a login, whoever has a place at the other one looks inside without it", async () => {
    const company = aLogin();
    hub.logins.set(company.issuer, company);
    const rooms = await sends(aProject(), anna!);
    const its = await sends(anOffice(rooms.at), ben!);
    await letsIn(its.short, ben!, anna!);
    await works(empty("nowhere"), ["people", its.short], ben!);
    const folder = empty("Anna's office");
    await works(folder, ["fetch", its.short], anna!);
    await works(empty("nowhere"), ["people", its.short, "--company-login", company.issuer, "--client", CLIENT, "--yes"], ben!);
    expect(await comesTo(await clicksIn(folder, anna!))).toMatchObject({ at: rooms.at, isTheirWindow: true });
    await expect(clicksIn(folder, { home: ben!.home })).resolves.toEqual(NO_PLACE); // he owns the outer one, and has no place at the other
  });
  const FIRST = { cannot: "This map asks for the login of a company. Open its link in a browser, and sign in at login.example.com there.", signIn: "login.example.com" };
  const comesIn = (its: { to: string } | { cannot: string }) => ("cannot" in its ? its : openLink(readLink(its.to) as Link));

  test("what is new on a list isn't lost with it, because nobody reads it there", async () => {
    const { rooms, its } = await both();
    await letsIn(rooms.short, anna!, ben!);
    await clicksIn(its.folder, anna!);
    expect(await works(empty("nowhere"), ["people", rooms.short], anna!)).toContain("Somebody has said yes, and is on the list now.");
  });

  test("when it doesn't work, whoever has started the wiki reads why, and in a shared one nobody else does", async () => {
    const { its } = await both();
    const NOT_NOW = { cannot: "What is inside can't be found out right now. Try it again in a moment. When that doesn't help, tell whoever has started this wiki: they can read why." };
    const [heals, complains]: [() => void, string[]] = [hub.break("before", 99), []];
    await expect(clicksIn(its.folder, anna!)).rejects.toThrow("The hub doesn't answer.");
    expect(await clicksIn(its.folder, anna!, true, complains)).toEqual(NOT_NOW);
    expect(complains).toEqual([`Somebody wanted to look inside ${BOX}, and it didn't work. The hub doesn't answer. Look whether you are online, and try it again in a moment.`]);
    heals();
    writeFileSync(keyFileIn(anna!.home).place, "no key"); // where that one is, stands in the reason
    const shared = await clicksIn(its.folder, anna!, true, complains);
    expect(shared).toEqual(NOT_NOW);
    expect(complains[1]).toContain(anna!.home);
  });

  test("a box that has none any more says so", async () => {
    const { its } = await both();
    change(its.folder, `${BOX}.md`, (text) => text.replace(/^map: .+\n/m, ""));
    expect(await clicksIn(its.folder, anna!)).toEqual({ cannot: "This box has no map of its own any more. Load the page again." });
  });

  test("a map that somebody has opened with the app opens the other one with it, too, with what people have asked there", async () => {
    const { rooms, its } = await both();
    await withAYes(its.folder, ["inside", BOX, "--to-ask"], anna!);
    const inside = (await lies(its.link))!;
    await atTheLink(readLink(inside) as Link).do([{ question: JSON.stringify({ id: "who-has-the-key-mxmzv340", at: "parts/desk", who: "Marta", day: "2026-12-31", words: "Who has the key?" }) }], []);
    const page = await opened(empty("nowhere"), ["open"], undefined, undefined, { HOME: ben!.home, USERPROFILE: ben!.home }, `${its.link}\n`);
    try {
      expect(JSON.stringify(await onThePage(page.address))).not.toContain(inside.split("#")[1]!); // it needs no link, because it asks here
      const to = (await whatOpens(page.address)) as { to: string };
      expect(Object.values((await onThePage(to.to)).questions).join()).toContain("Who has the key?");
      expect(await clicks(page.address)).toEqual({ name: ROOMS }); // as often as they like
      await works(empty("nowhere"), ["links", rooms.short, "--end", (await linksTo(rooms.short)).at(-1)!.id, "--yes"], anna!);
      expect(await clicks(page.address)).toEqual(HAS_ENDED);
    } finally {
      await page.close();
    }
  });
});

test("a map inside a map can have one inside it, too, and each of them opens the next", async () => {
  const { its } = await both();
  await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
  const street = anOffice(its.at);
  change(street, "map.json", (text) => text.replace("The office", "The street"));
  const outermost = await sends(street, anna!);
  await withAYes(street, ["inside", BOX, "--to-read"], anna!);
  const page = await opened(empty("nowhere"), ["open"], undefined, undefined, { HOME: ben!.home, USERPROFILE: ben!.home }, `${outermost.link}\n`);
  try {
    expect(await clicks(page.address)).toEqual({ name: "The office" });
    expect(await clicks(((await whatOpens(page.address)) as { to: string }).to)).toEqual({ name: ROOMS });
  } finally {
    await page.close();
  }
});

describe("a link that somebody else has given them [system-map: parts/commands]", () => {
  test("whoever has no place at that map gets one from those who have, and puts it in", async () => {
    const rooms = await sends(aProject(), ben!);
    const its = await sends(anOffice(`${rooms.at}, version 1`), anna!);
    const none = await type(its.folder, ["inside", BOX, "--to-read"], anna!);
    expect(none).toEqual({ status: 1, says: "", complains: `You have no place at that map, so you can't make a link to it. Whoever keeps it can give you one. Then type this, and it asks for the link: npx system-map-wiki inside ${BOX} --with-a-link` });
    const given = linkIn(await works(empty("nowhere"), ["links", rooms.short, "--new", "For the office", "--to-ask"], ben!));
    const { reads } = await withAYes(its.folder, ["inside", BOX, "--with-a-link"], { ...anna!, pastes: given });
    expect(reads).toContain(`look inside "The rooms", read what stands there, and ask and answer: "${ROOMS}", version 1.`);
    expect(reads).toContain("\n\nWhoever keeps that map can end this link at any time.");
    expect(reads).not.toContain("#");
    expect(await lies(its.link)).toBe(given);
    expect(await works(its.folder, ["inside"], anna!)).toContain(`"${ROOMS}", version 1. This box was drawn from version 1.\n    Everybody who can open this map can look inside, read, and ask and answer there.`); // the link says it, and she isn't on that list

    const { after } = await withAYes(its.folder, ["inside", BOX, "--without-a-link"], anna!);
    expect(after).toContain("The one that lay there still opens that map for whoever has kept it, and only whoever keeps that map can end it.");
    expect((await opens(given)).canAsk).toBe(true);
  });

  test("whoever has a place there, and may make no links, needs one from somebody who may", async () => {
    const rooms = await sends(aProject(), ben!);
    await letsIn(rooms.short, ben!, anna!);
    const { folder } = await sends(anOffice(rooms.at), anna!);
    expect(await type(folder, ["inside", BOX, "--to-read"], anna!)).toEqual({ status: 1, says: "", complains: `You can't make links to that map. Whoever keeps it can give you one. Then type this, and it asks for the link: npx system-map-wiki inside ${BOX} --with-a-link` });
  });

  test("the part that is for somebody's own browser never goes in, and what it can do counts for nobody else", async () => {
    const rooms = await sends(aProject(), ben!);
    const its = await sends(anOffice(rooms.at), anna!);
    const bens = whatIsMine((readKey(readFileSync(keyFileIn(ben!.home).place, "utf8")) as { key: string }).key, { address: hub.address });
    const { link: window } = await bens.linkToOpen(rooms.at.slice(-22));
    expect(window).toMatch(/~\w{22}$/); // with it he can ask there, and with the link in it others can only read
    const { reads } = await withAYes(its.folder, ["inside", BOX, "--with-a-link"], { ...anna!, pastes: window });
    expect(reads).toContain(`look inside "The rooms" and read what stands there: "${ROOMS}", version 1.`);
    expect(await lies(its.link)).toBe(rooms.link);
  });

  test("one that has ended says so", async () => {
    const rooms = await sends(aProject(), ben!);
    const its = await sends(anOffice(rooms.at), anna!);
    await withAYes(its.folder, ["inside", BOX, "--with-a-link"], { ...anna!, pastes: rooms.link });
    await works(empty("nowhere"), ["links", rooms.short, "--end", "to read", "--yes"], ben!);
    expect(await works(its.folder, ["inside"], anna!)).toContain("The link in this box opens nothing any more, so only whoever has a place at that map can look inside.");
    expect(JSON.parse(await works(its.folder, ["inside", "--json"], anna!))).toMatchObject({ boxes: [{ link: "ended", name: "", number: null, short: null }] });
  });

  test("what isn't a link for everybody to that very map doesn't go in", async () => {
    const [rooms, other] = [await sends(aProject(), ben!), await sends(aProject("examples/old-and-new"), ben!)];
    const its = await sends(anOffice(rooms.at), anna!);
    const pasted = async (pastes: string) => (await type(its.folder, ["inside", BOX, "--with-a-link"], { ...anna!, pastes })).complains;
    const invitation = linkIn(await works(empty("nowhere"), ["people", rooms.short, "--invite", "Anna", "--from", "Ben"], ben!));
    expect(await pasted(invitation)).toBe("This is an invitation, and it lets in one person. What lies in a box is for everybody who can open this map, so it has to be a link.");
    expect(await pasted(other.link)).toBe(`This link leads somewhere else than the page of "The rooms" says: ${rooms.at}`);
    const window = other.link.split("#")[1]!; // it looks like the part that is for one browser alone
    expect(await pasted(`${rooms.at}#~${window}`)).toContain("for themselves, so it is for them alone. Take a link that is there to be given away.");
    expect(await pasted(`${rooms.link}~${window}`)).toMatch(/^Nobody is here to say yes/); // and without that part the link is one for everybody
    expect(await pasted("hello")).not.toBe("");
    expect(await lies(its.link)).toBeUndefined();
  });
});

describe("who can do that [system-map: parts/commands]", () => {
  test("whoever may not change this map can't, and a map at another hub has no place in a box", async () => {
    const { its } = await both();
    const invitation = linkIn(await works(empty("nowhere"), ["people", its.short, "--invite", "Ben", "--from", "Anna"], anna!));
    await works(empty("nowhere"), ["open", "--yes"], { ...ben!, pastes: invitation });
    const there = empty("Ben's folder");
    await works(there, ["fetch", its.short], ben!);
    expect((await type(there, ["inside", BOX, "--to-read"], ben!)).complains).toBe("You can't change this map as it stands there, and what lies in its boxes belongs to it. Whoever looks after its list can allow it.");

    change(its.folder, `${BOX}.md`, (text) => text.replace(/^map: .+$/m, "map: https://maps.example/6Tn4GkBybTYQUi2Vr2ZREa"));
    await works(its.folder, ["people", its.short], anna!); // so nothing is new on the list
    expect((await type(its.folder, ["inside", BOX, "--to-read"], anna!)).complains).toBe('The version that stands there doesn\'t say yet that this map is inside "The rooms". So send yours first: npx system-map-wiki link');
    await works(its.folder, ["link", "--yes"], anna!);
    expect((await type(its.folder, ["inside", BOX, "--to-read"], anna!)).complains).toBe(`That map stands at maps.example, and this one at ${new URL(hub.address).host}. A page follows only links to its own hub, so none to that map can lie in the box.`);
  });

  test("whoever was let in at another hub than their own reads that this one doesn't answer, and not that the map isn't there", async () => {
    const own = await aHub();
    await works(aProject(), ["link", "--hub", own.address, "--yes"], ben!);
    const { its } = await both();
    await letsIn(its.short, anna!, ben!);
    const there = empty("Ben's folder");
    await works(there, ["fetch", its.short], ben!);
    const isThere = "1 box of this map has a map of its own";
    expect(await works(there, ["inside"], ben!)).toContain(isThere);
    hub.break("before", Infinity);
    const { status, says, complains } = await type(there, ["inside"], ben!);
    expect([status, says, complains]).toEqual([1, "", `It stands at ${new URL(hub.address).host}, and that hub doesn't answer now. When it never does, take the map off your list: npx system-map-wiki people ${its.short} --leave`]);
    await own.close();
  }, 60_000);

  test("a map that wasn't sent yet has nowhere to put it", async () => {
    const rooms = await sends(aProject(), anna!);
    expect(await type(anOffice(rooms.at), ["inside", BOX, "--to-read"], anna!)).toEqual({ status: 1, says: "", complains: "This map doesn't stand in the hub, so nobody opens it with a link. To send it: npx system-map-wiki link" });
  });
});

test("of the page of a box only the beginning is read, because a stranger can have made it so that this never ends", () => {
  const map = office("https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa");
  expect(boxesThere({ map }, [BOX])).toMatchObject([{ page: BOX, title: "The rooms" }]);
  const late = map[`${BOX}.md`]!.replace("\nmap:", `\nnote: ${"x".repeat(10_000)}\nmap:`);
  expect(boxesThere({ map: { ...map, [`${BOX}.md`]: late } }, [BOX])).toEqual([]);
});

describe("whoever lets somebody in at the outer map [system-map: parts/commands]", () => {
  const ALSO = 'They can also look inside "The rooms", because a link lies there.';
  test("reads that they can look inside, too, with every link and every invitation", async () => {
    const { its } = await both();
    const nowhere = empty("nowhere");
    const says = async (args: string[], by: By = anna!) => works(nowhere, args, by);
    const copy = async () => {};
    const all = [["links", its.short], ["links", its.short, "--to-ask"], ["links", its.short, "--new", "One"], ["people", its.short, "--invite", "Ben", "--from", "Anna"]];
    for (const args of all) expect(await says(args)).not.toContain("look inside");
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    for (const args of [["links", its.short], ["links", its.short, "--to-ask"], ["links", its.short, "--new", "Two"], ["people", its.short, "--invite", "Marta"]]) expect([args, await says(args)]).toEqual([args, expect.stringContaining(ALSO)]);
    for (const args of [["links", its.short], ["links", its.short, "--new", "Three"], ["people", its.short, "--invite", "Jo"]]) expect([args, await says([...args, "--copy"], { ...anna!, copy })]).toEqual([args, expect.stringContaining(ALSO)]);
  });

  test("a name in a map can come from somebody else, so it is said as one short line", async () => {
    const { its } = await both();
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    change(its.folder, `${BOX}.md`, (text) => text.replace("# The rooms", `# The rooms ${"and more ".repeat(40)}`));
    await works(its.folder, ["link", "--yes"], anna!);
    const says = await works(empty("nowhere"), ["links", its.short], anna!);
    expect(/look inside "([^"]*)"/.exec(says)?.[1]).toHaveLength(100);
  });

  test("and whoever lets nobody in any more reads that the link in the box may be in other hands", async () => {
    const { its } = await both();
    await works(empty("nowhere"), ["links", its.short, "--new", "For Ben"], anna!);
    await works(empty("nowhere"), ["people", its.short, "--invite", "Ben", "--from", "Anna"], anna!);
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    for (const args of [["links", its.short, "--end", "For Ben"], ["people", its.short, "--end", "Ben"]])
      expect((await type(empty("nowhere"), args, anna!)).says).toContain(`Whoever has kept the link in "The rooms" can still look inside there. In the folder of this map, this puts another one in: npx system-map-wiki inside ${BOX} --to-read`);
  });
});

describe("the map inside a box, for an AI [system-map: parts/commands]", () => {
  test("save --of a box writes it into a file, with their own place there, or with the link in the box", async () => {
    const rooms = await sends(aProject(), ben!);
    const its = await sends(anOffice(rooms.at), anna!);
    const none = await type(its.folder, ["save", "rooms.md", "--of", BOX], anna!);
    expect(none).toEqual({ status: 1, says: "", complains: "You have no place at that map, and no link to it lies in this box. Whoever keeps it can let you in." });
    await withAYes(its.folder, ["inside", BOX, "--with-a-link"], { ...anna!, pastes: rooms.link });
    expect(await works(its.folder, ["save", "rooms.md", "--of", BOX], anna!)).toContain("Version 1 of this map, as it was sent on 31 December 2026, stands in one file of plain text now.");
    expect(readFileSync(path.join(its.folder, "rooms.md"), "utf8")).toContain(ROOMS);

    const mine = anOffice(rooms.at);
    await works(mine, ["save", "rooms.md", "--of", "parts/rooms"], ben!);
    expect(readFileSync(path.join(mine, "rooms.md"), "utf8")).toContain(ROOMS);
  });

  test("and links --json says the address of each map, which is what a box needs", async () => {
    const { rooms } = await both();
    const { maps } = JSON.parse(await works(empty("nowhere"), ["links", "--json"], anna!)) as { maps: { short: string; address: string }[] };
    expect(maps.find(({ short }) => short === rooms.short)?.address).toBe(rooms.at);
  });
});
