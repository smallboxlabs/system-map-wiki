// A box with a map of its own, in a terminal: which version stands there now, who can look inside, and a link that goes into the box and out of it again.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { opened } from "../../tests/a-copy.ts";
import { aProject, type By, empty, lineIn, linkIn, type, works } from "../../tests/a-terminal.ts";
import { office, WITH_ITS_OWN as BOX } from "../../tests/inside.ts";
import { bringMap } from "../files/index.ts";
import { openLink, readLink } from "../links/index.ts";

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

  test("link --look shows the page as others will see it, with what lies in the box", async () => {
    const { its } = await both();
    await withAYes(its.folder, ["inside", BOX, "--to-read"], anna!);
    const page = await opened(its.folder, ["link", "--look"], undefined, undefined, { HOME: anna!.home, USERPROFILE: anna!.home });
    try {
      const { theirs } = (await (await fetch(`${page.address}/api/map`)).json()) as { theirs: unknown };
      expect(theirs).toMatchObject({ inside: { [BOX]: await lies(its.link) } });
    } finally {
      await page.close();
    }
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

  test("a map that wasn't sent yet has nowhere to put it", async () => {
    const rooms = await sends(aProject(), anna!);
    expect(await type(anOffice(rooms.at), ["inside", BOX, "--to-read"], anna!)).toEqual({ status: 1, says: "", complains: "This map doesn't stand in the hub, so nobody opens it with a link. To send it: npx system-map-wiki link" });
  });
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
    expect(none).toEqual({ status: 1, says: "", complains: "No link lies in this box, and you have no place at that map. Whoever keeps it can let you in." });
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
