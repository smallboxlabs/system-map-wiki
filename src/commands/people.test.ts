// The people on the list of a map, in a terminal: inviting somebody, saying yes, what each of them can do, who goes, and giving the map to somebody else.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { dayIn, inDays } from "../../tests/days.ts";
import { aProject, type By, empty, linkIn, type, works } from "../../tests/a-terminal.ts";

const NAME = "An example: booking a meeting room";
const SENT_ON = `${NAME}, version 1, sent on 31 December 2026`;
const KEY = ".system-map-wiki-key.json";

let hub: Hub;
let [anna, marta, ben]: By[] = [];
beforeEach(async () => {
  hub = await aHub();
  [anna, marta, ben] = ["Anna", "Marta", "Ben"].map((name) => ({ home: empty(`${name}'s home`) })) as [By, By, By];
});
afterEach(() => hub.close());

const nowhere = () => empty("nowhere");
const change = (folder: string, file: string, how: (text: string) => string) => writeFileSync(path.join(folder, "system-map", file), how(readFileSync(path.join(folder, "system-map", file), "utf8")));
/** The line that somebody can type after the yes. What stands in quotes is one word there. */
const lineIn = (complains: string) => (/After somebody has read this and said yes: npx system-map-wiki (.+)$/.exec(complains)?.[1]?.match(/"[^"]*"|\S+/g) ?? []).map((word) => word.replace(/^"|"$/g, ""));
/** Anna has sent the map of her project. */
async function sent() {
  const folder = aProject();
  const toRead = linkIn(await works(folder, ["link", "--hub", hub.address, "--yes"], anna!));
  return { folder, toRead, short: new URL(toRead).pathname.slice(1, 8) };
}
const invites = async (short: string, name: string, ...more: string[]) => linkIn(await works(nowhere(), ["people", short, "--invite", name, ...more], anna!));
const saysYes = (link: string, by: By) => works(nowhere(), ["open", "--yes"], { ...by, pastes: link });
/** Somebody who is on the list, and Anna has seen it. */
async function letsIn(short: string, name: string, by: By, ...more: string[]) {
  await saysYes(await invites(short, name, ...more), by);
  await works(nowhere(), ["people", short], anna!);
}
type OfPeople = { me: { is: string; name: string; can: string[] }; isAll: boolean; news: string[]; people: { id: string; name: string; is: string; isMe: boolean; can: string[]; until: string | null; questions: number; takesIt: string | null }[] };
const peopleAt = async (short: string, by: By) => JSON.parse(await works(nowhere(), ["people", short, "--json"], by)) as OfPeople;
const complains = async (args: string[], by: By, folder = nowhere()) => (await type(folder, args, by)).complains;
/** After somebody has read what would happen, and has said yes. */
const withAYes = async (args: string[], by: By, folder = nowhere()) => works(folder, lineIn(await complains(args, by, folder)), by);
async function asks(short: string, who: string, words: string, by: By) {
  const folder = nowhere();
  writeFileSync(path.join(folder, "to-ask.json"), JSON.stringify([{ at: "parts/desk", who, words }]));
  return withAYes(["questions", "to-ask.json", "--of", short], by, folder);
}

describe("an invitation [system-map: parts/commands, arrows/give-me-a-link, events/somebody-is-let-in]", () => {
  test("is shown once with what it is for, and whoever has it reads that before they say yes. Then both see each other", async () => {
    const { short } = await sent();
    const says = await works(nowhere(), ["people", short, "--invite", "Marta", "--from", "Anna"], anna!);
    const link = linkIn(says);
    expect(says).toBe(
      `This invitation is for Marta alone. Whoever opens it first gets the place on the list, so send it in a way that only they can read:\n\n  ${link}\n\nIt works once, and for a week. With a yes they can read it and ask and answer. They say it in their browser, and need nothing else. They read that "Anna" invites them. When that should be another name: --from\nTo see who has said yes: npx system-map-wiki people ${short}\nWhen it isn't needed any more: npx system-map-wiki people ${short} --end "Marta"`,
    );
    expect(await works(nowhere(), ["people", short], anna!)).toContain(`  you: the map is yours\n  Marta: invited until ${inDays(7)}, and has said nothing yet. Then they can read it and ask and answer\n    ${link}\n`);

    const read = await type(nowhere(), ["open"], { ...marta!, pastes: link });
    expect(read.says).toContain(`Anna invites you to the map "${NAME}", as "Marta". Then you can read it and ask and answer, and nobody else there can use that name.\n\nThe map stands at ${new URL(hub.address).host}, locked. Anna has typed these names, and nobody has checked them.\n\nThere is no key of yours on this computer yet, so this would make one. It is for the hub at ${new URL(hub.address).host}, and maps that you send yourself would go there, too. Only with it do you get in at this map, and the invitation works only once. So do it on a computer that stays yours, and not on one that is gone afterwards, such as one in the cloud. When you have a key on another computer already, bring it here first: npx system-map-wiki me`);
    expect([read.status, read.complains]).toEqual([1, "Nobody is here to say yes. Nothing was sent, and the invitation still works. After somebody has read this and said yes: npx system-map-wiki open --yes"]);
    expect(() => readFileSync(path.join(marta!.home!, KEY))).toThrow(); // no key before a yes

    const yes = await saysYes(link, marta!);
    expect(yes).toContain(`\nYou are on the list of "${NAME}" now, as "Marta".\n\nTo open it in your browser: npx system-map-wiki links ${short} --open\nTo bring its files into a folder: npx system-map-wiki fetch ${short}\n`);
    expect(yes).toContain(`so you have a key of your own now: ${path.join(marta!.home!, KEY)}\nOnly with it do you get in. Write down your spare key, so you never lose that.`);
    const now = await works(nowhere(), ["people", short], anna!);
    expect(now).toContain(`${SENT_ON}. Marta has said yes, and is on the list now.\n\nWho gets in with a key of their own:\n\n  you: the map is yours\n  Marta: can read it and ask and answer\n`);
    expect(await works(nowhere(), ["people", short], anna!)).not.toContain("has said yes"); // it is said once
    expect(await works(nowhere(), ["links"], marta!)).toContain(`Others have let you in at 1 map:\n\n  ${short}  ${SENT_ON}. You are "Marta" there`);
    const theirs = await works(nowhere(), ["people", short], marta!);
    expect(theirs).toContain('You are on the list of this map. You see yourself there, and whom you have let in:\n\n  you, as "Marta": can read it and ask and answer\n');
    expect(theirs).not.toContain("--invite"); // they can't
  });

  test("whoever was let in sees the links that they have made themselves, and never hears that there are none [system-map: parts/commands]", async () => {
    const { short } = await sent();
    await letsIn(short, "Marta", marta!);
    await letsIn(short, "Ben", ben!, "--may", "ask, links");
    const at = (by: By, ...more: string[]) => works(nowhere(), ["links", short, ...more], by);
    expect(await at(marta!)).toBe(`${SENT_ON}. You have made no link to it. Whoever looks after its list sees all that there are.\n\nTo open it in your browser: npx system-map-wiki links ${short} --open`);
    expect(await at(ben!)).toMatch(new RegExp(`^${SENT_ON}\\. You have made no link to it\\. Whoever looks after its list sees all that there are\\.\n\nOne more, with a name of its own: .* --new `));
    const his = linkIn(await at(ben!, "--new", "For the guests"));
    expect(await at(ben!)).toContain(`${SENT_ON}. You have made these yourself, and whoever looks after its list sees all that there are. Whoever has one of these can open it:\n\n  For the guests: to read, made on 31 December 2026\n  ${his}\n\nOne more, with a name of its own: `);
    expect(await at(marta!)).toContain("You have made no link to it.");
    expect(await at(anna!)).toContain(`\n\n  For the guests: to read, made on 31 December 2026 by Ben\n  ${his}\n\n`);
    const forAProgram = async (by: By) => JSON.parse(await at(by, "--json")) as { isAll: boolean; links: { name: string; by?: string }[] };
    expect([await forAProgram(marta!), await forAProgram(ben!), await forAProgram(anna!)].map(({ isAll, links }) => [isAll, links.map(({ name, by }) => [name, by])])).toEqual([
      [false, []],
      [false, [["For the guests", undefined]]],
      [true, [["to read", undefined], ["For the guests", "Ben"]]],
    ]);
  });

  test("works once. Whoever has used it hears where they are, and everybody else that somebody has", async () => {
    const { short } = await sent();
    const link = await invites(short, "Marta", "--from", "Anna");
    await saysYes(link, marta!);
    expect(await works(nowhere(), ["open"], { ...marta!, pastes: link })).toContain('You are on the list of this map already, as "Marta": ');
    const late = await type(nowhere(), ["open", "--yes"], { ...ben!, pastes: link });
    expect([late.status, late.complains]).toEqual([1, expect.stringContaining("Somebody has said yes to this invitation already, so it opens nothing any more.\nWhen somebody has used it who isn't you, tell whoever has sent it to you.")]);
    expect(await works(nowhere(), ["open"], { ...anna!, pastes: await invites(short, "Zoë") })).toContain("This map is yours, so nobody has to let you in: ");
  });

  test("two come with it in the same moment, and whoever is later reads the same", async () => {
    const { short } = await sent();
    const link = await invites(short, "Marta");
    const both = await Promise.all([marta!, ben!].map((by) => type(nowhere(), ["open", "--yes"], { ...by, pastes: link })));
    const [first, late] = both.sort((a, b) => a.status - b.status);
    expect([first!.status, first!.complains, late!.status]).toEqual([0, "", 1]);
    expect(late!.complains).toContain("Somebody has said yes to this invitation already, so it opens nothing any more.\nWhen somebody has used it who isn't you, tell whoever has sent it to you. They can take that one off the list, and invite you again.");
  });

  test("says the name that the map calls responsible, until somebody types another one, and that one stays", async () => {
    const { short } = await sent();
    const from = async (...more: string[]) => /They read that "(.*?)" invites them/.exec(await works(nowhere(), ["people", short, "--invite", `Guest ${more.length} ${Math.random()}`, ...more], anna!))![1];
    const its = await from();
    expect(readFileSync(path.join(aProject(), "system-map/map.json"), "utf8")).toContain(`"${its}"`);
    expect([await from("--from", "Anna Berg"), await from()]).toEqual(["Anna Berg", "Anna Berg"]);
  });

  test("goes into the clipboard, now and later, and then nobody reads it here", async () => {
    const { short } = await sent();
    const copied: string[] = [];
    const by = { ...anna!, copy: async (text: string) => void copied.push(text) };
    const says = [await works(nowhere(), ["people", short, "--invite", "Marta", "--from", "Anna", "--may", "ask, change", "--copy"], by), await works(nowhere(), ["people", short, "--copy", "--called", "marta"], by)];
    expect(says[0]).toContain("The invitation for Marta is made and copied. It works once, and for a week, so send it in a way that only they can read. With a yes they can read it, ask and answer and change it. In their browser they only get to read and ask. For the rest they say yes on their computer: npx system-map-wiki open.");
    expect(says[1]).toBe(`The invitation for Marta is copied. It works once, and until ${inDays(7)}, so send it in a way that only they can read.`);
    expect([copied[0], says.some((text) => text.includes("http"))]).toEqual([copied[1], false]);
    await saysYes(copied[0]!, marta!);
    expect((await peopleAt(short, anna!)).people.map(({ name }) => name)).toEqual(["", "Marta"]);
  });

  test("whoever says yes is heard of once, by whatever comes next, also when that has another answer to give", async () => {
    const { folder, short } = await sent();
    const next: [args: string[], where: "says" | "complains"][] = [[["links"], "says"], [["people", short], "says"], [["links", short], "complains"], [["links", short, "--json"], "complains"], [["link", "--yes"], "complains"]];
    for (const [i, [args, where]] of next.entries()) {
      const by: By = { home: empty("a home") };
      await saysYes(await invites(short, `Guest ${i}`, "--from", "Anna"), by);
      const heard = `Guest ${i} has said yes, and is on the list now.`;
      const its = await type(folder, args, anna!);
      expect([args, its.status, its[where].includes(heard)]).toEqual([args, 0, true]);
      if (where === "complains") expect(its.complains).toBe(`New on the list of ${short}: ${heard}`);
      const later = await type(folder, args, anna!);
      expect([args, later.says.includes(heard), later.complains.includes(heard)]).toEqual([args, false, false]);
    }
    await saysYes(await invites(short, "Marta"), marta!);
    expect(JSON.parse(await works(nowhere(), ["links", "--json"], anna!)).maps[0].news).toEqual(["Marta has said yes, and is on the list now."]);
  });

  test("another program asks for the name as a line, and reads who is on the list without an invitation in it", async () => {
    const { short } = await sent();
    const link = linkIn(await works(nowhere(), ["people", short, "--invite", "-", "--from", "Anna", "--may", "ask, change, links"], { ...anna!, pastes: "Marta" }));
    const says = await works(nowhere(), ["people", short, "--json"], anna!);
    expect(JSON.parse(says)).toEqual({
      short, name: NAME, login: null, me: { is: "owner", name: "", can: ["read", "ask", "change", "links", "invite", "take back", "people"] }, isAll: true, from: "Anna", news: [],
      people: [
        { id: expect.any(String), name: "", is: "owner", isMe: true, can: expect.any(Array), says: expect.any(String), day: expect.any(String), until: null, questions: 0, isInABrowser: false, takesIt: null },
        { id: expect.any(String), name: "Marta", is: "invitation", isMe: false, can: ["read", "ask", "change", "links"], says: "can read it, ask and answer, change it and make links to it", day: "2026-12-31", until: dayIn(7), questions: 0, isInABrowser: false, takesIt: null },
      ],
    });
    expect([says.includes(link.split("#")[1]!), says.includes("http")]).toEqual([false, false]);
  });

  test("needs a name, one that isn't there yet, and rights that there are", async () => {
    const { short } = await sent();
    await invites(short, "Marta", "--from", "Anna");
    expect(await complains(["people", short, "--invite", " "], anna!)).toContain("Say for whom it is.");
    expect(await complains(["people", short, "--invite", "x".repeat(61)], anna!)).toBe("A name has 60 letters at most.");
    expect(await complains(["people", short, "--invite", "marta"], anna!)).toContain("There is a marta on this list already.");
    expect(await complains(["people", short, "--invite", "Ben", "--may", "read, fly"], anna!)).toBe('"fly" is nothing that somebody can be allowed. There are: read, ask, change, links, invite, take back, people. Several go together like this: --may "ask, change"');
    expect((await type(nowhere(), ["people", short, "--may", "ask"], anna!)).status).toBe(2);
    expect((await type(nowhere(), ["people"], anna!)).status).toBe(2);
    expect(await complains(["fetch"], { ...ben!, pastes: await invites(short, "Ben") })).toBe("This is an invitation, so you have to say yes to it first: npx system-map-wiki open");
  });
});

describe("somebody on the list [system-map: parts/commands]", () => {
  test("asks with their own name, whatever stands in the file, and can take that back. Others only when they may change the map", async () => {
    const { short } = await sent();
    await letsIn(short, "Marta", marta!, "--from", "Anna");
    await letsIn(short, "Ben", ben!, "--may", "ask, change");
    expect(await asks(short, "Anna", "And at night?", marta!)).toContain("Marta asks at parts/desk");
    await asks(short, "Claude", "Who sits there?", ben!);
    const read = async (by: By) => JSON.parse(await works(nowhere(), ["questions", "--of", short], by)) as { link: string; note: string; questions: { id: string; who: string; by?: string; words: string; answers: unknown[] }[] };
    const its = await read(marta!);
    expect(its.link).toBe('somebody else\'s, and you are on its list as "Marta". So you ask and answer here with that name, whatever stands in the file. You can take back what you have asked, as long as nobody has answered');
    expect(its.note).toContain('Where "by" is "list", the name stands on the list of this map');
    const [night, sits] = [its.questions.find(({ words }) => words === "And at night?")!, its.questions.find(({ words }) => words === "Who sits there?")!];
    expect([night.who, night.by, sits.who, sits.by]).toEqual(["Marta", "list", "Claude, for Ben", "list"]);
    const deletes = async (id: string, by: By) => {
      const folder = nowhere();
      writeFileSync(path.join(folder, "gone.json"), JSON.stringify([{ delete: id, answers: 0 }]));
      return type(folder, lineIn((await type(folder, ["questions", "gone.json", "--of", short], by)).complains), by);
    };
    expect((await deletes(sits.id, marta!)).status).toBe(1); // it isn't hers
    expect((await deletes(night.id, ben!)).status).toBe(0);
    expect((await read(ben!)).link).toContain('you are on its list as "Ben". So you ask and answer here with that name, whatever stands in the file, and you can also delete');
    expect((await peopleAt(short, anna!)).people.map(({ name, questions }) => [name, questions])).toEqual([["", 0], ["Marta", 0], ["Ben", 1]]);
  });

  test("sends a new version when they may, and never one that lacks what somebody else has sent in the meantime", async () => {
    const { folder, short } = await sent();
    await letsIn(short, "Marta", marta!, "--from", "Anna", "--may", "change");
    const theirs = nowhere();
    expect(await works(theirs, ["fetch", short], marta!)).toContain(`"${NAME}" stands in this folder now, in system-map, as it was sent on 31 December 2026.`);
    change(theirs, "parts/desk.md", (text) => `${text}\nIt has a bell now.\n`);
    const went = await works(theirs, ["link", "--yes"], marta!);
    expect(went).toContain(`This takes the place of what stands there now: ${SENT_ON}. Everybody who has a link to it sees this version from then on.`);
    expect(went).toContain("\nVersion 2 stands there now, for everybody who gets in at this map.");

    change(folder, "parts/desk.md", (text) => `${text}\nIt is red.\n`);
    const late = await type(folder, ["link", "--yes"], anna!);
    expect([late.status, late.complains]).toEqual([1, `Version 2 stands there by now, and this folder has version 1. So nothing was sent, because what is new in version 2 would be gone. To bring that one here, type this in an empty folder: npx system-map-wiki fetch ${short}\nAs soon as everything of it stands in this map, too: npx system-map-wiki link --after 2`]);
    expect(await complains(["link", "--after", "3"], anna!, folder)).toBe("Version 2 stands there, and no version 3.");
    expect((await type(folder, ["link", "--after", "two"], anna!)).status).toBe(2);
    change(folder, "parts/desk.md", (text) => `${text}\nIt has a bell now.\n`);
    expect(await withAYes(["link", "--after", "2"], anna!, folder)).toContain("\nVersion 3 stands at the same links now.");
    expect(await complains(["link", "--yes"], marta!, theirs)).toContain("Version 3 stands there by now, and this folder has version 2.");
    expect(await complains(["link", "--yes"], marta!, theirs)).toContain("npx system-map-wiki link --after 3");
  });

  test("whoever looks at their maps reads that somebody has sent a newer version, and how it comes to them when this folder hasn't got it", async () => {
    const { folder, short } = await sent();
    await letsIn(short, "Marta", marta!, "--from", "Anna", "--may", "change");
    const theirs = nowhere();
    await works(theirs, ["fetch", short], marta!);
    const numberOf = async (by: By) => (JSON.parse(await works(nowhere(), ["links", "--json"], by)) as { maps: { number: number; wrong: string }[] }).maps.map(({ number, wrong }) => [number, wrong]);
    const SINCE = "Somebody has sent version 2 since then.";
    for (const args of [["links"], ["links", short], ["people", short]]) expect(await works(folder, args, anna!)).not.toContain("since then");
    expect([await numberOf(anna!), await numberOf(marta!)]).toEqual([[[1, ""]], [[1, ""]]]);

    change(theirs, "parts/desk.md", (text) => `${text}\nIt has a bell now.\n`);
    await works(theirs, ["link", "--yes"], marta!);
    const getsIt = `${SINCE} This folder has an older one. To get the newest, type this in an empty folder: npx system-map-wiki fetch ${short}`;
    expect(await works(folder, ["links"], anna!)).toContain(`  ${short}  ${SENT_ON}, from this project\n           ${getsIt}\n`);
    for (const elsewhere of [nowhere(), (await sent()).folder]) expect(await works(elsewhere, ["links"], anna!)).toContain(`  ${short}  ${SENT_ON}\n           ${SINCE}\n`); // a folder with another map has none of this one
    expect(await works(nowhere(), ["links", short], anna!)).toContain(`${SENT_ON}. ${SINCE} Whoever has one of these can open it:`);
    expect(await works(nowhere(), ["people", short], anna!)).toContain(`${SENT_ON}. ${SINCE}\n`);
    expect([(await numberOf(anna!)).at(-1), await numberOf(marta!)]).toEqual([[2, ""], [[2, ""]]]);
    for (const args of [["links"], ["links", short]]) expect(await works(theirs, args, marta!)).not.toContain("since then"); // it is from her

    const now = nowhere();
    expect(await works(now, ["fetch", short], anna!)).toContain(`"${NAME}" stands in this folder now, in system-map, as it was sent on 31 December 2026.`);
    expect(await works(now, ["links"], anna!)).toContain(`${SENT_ON}, from this project\n           ${SINCE}\n`);
    await works(now, ["link", "--yes"], anna!);
    expect(await works(now, ["links"], anna!)).not.toContain("since then");
    const older = await works(theirs, ["links"], marta!);
    expect(older).toContain("Somebody has sent version 3 since then. This folder has an older one.");
  });

  test("can't do what nobody has allowed, reads who can, and keeps what they have changed", async () => {
    const { short } = await sent();
    await letsIn(short, "Marta", marta!, "--from", "Anna");
    const folder = nowhere();
    await works(folder, ["fetch", short], marta!);
    expect(await complains(["link", "--yes"], marta!, folder)).toContain("Nothing was sent, and what you have changed stays in your folder.");
    expect(await complains(["people", short, "--invite", "Ben"], marta!)).toContain("You can't invite anybody to this map.");
    expect(await complains(["people", short, "--change", "Marta", "--may", "change"], marta!)).not.toBe("");
    expect(await complains(["people", short, "--give-to", "Marta"], marta!)).toBe("This map isn't yours, so you can't give it to somebody else.");
    expect(await complains(["take-back", short, "--yes"], marta!)).not.toBe("");
    expect(await works(nowhere(), ["links"], anna!)).toContain(short);
  });
});

describe("what somebody can do, and who goes [system-map: parts/commands]", () => {
  test("what is new there is said before anything changes, and the line for a yes stays the last one", async () => {
    const { short } = await sent();
    await saysYes(await invites(short, "Marta", "--from", "Anna"), marta!);
    const said = await type(nowhere(), ["people", short, "--change", "Marta", "--may", "read"], anna!);
    expect(said.says).toMatch(/^Marta has said yes, and is on the list now\.\n\n/);
    expect(lineIn(said.complains)).toEqual(["people", short, "--change", expect.any(String), "--may", "read", "--yes"]);
  });

  test("changes after a yes, and counts at once", async () => {
    const { short } = await sent();
    await letsIn(short, "Marta", marta!, "--from", "Anna");
    const said = await type(nowhere(), ["people", short, "--change", "Marta", "--may", "read"], anna!);
    expect(said.says).toContain(`${SENT_ON}\n\n  Now Marta can read it and ask and answer.\n  Then Marta can read it.`);
    expect(await complains(["questions", "--of", short], marta!)).toBe(""); // not yet
    await works(nowhere(), lineIn(said.complains), anna!);
    expect(await complains(["questions", "--of", short], marta!)).toBe("You can read this map, but not ask at it. Whoever looks after its list can allow it.");
    expect((await peopleAt(short, marta!)).me).toEqual({ is: "person", name: "Marta", can: ["read"] });
  });

  test("whoever goes gets in no more, and one reads which links they still know. An invitation ends in the same way", async () => {
    const { short } = await sent();
    await letsIn(short, "Marta", marta!, "--from", "Anna", "--may", "ask, links");
    await works(nowhere(), ["links", short, "--new", "For the guests"], marta!);
    await asks(short, "", "And at night?", marta!);
    await invites(short, "Ben");
    const said = await type(nowhere(), ["people", short, "--end", "Marta"], anna!);
    expect(said.says).toContain("They would get in no more, and the map would get a new key. Everybody else gets in as before:");
    expect(said.says).toContain("What they have asked and answered stays, with their name. When that should go, too: --with-questions");
    expect(await works(nowhere(), lineIn(said.complains), anna!)).toContain(`\nMarta is off the list. What they have seen or copied by now, nobody can take back. They still know "For the guests", so whoever has it still gets in. To see and end links: npx system-map-wiki links ${short}`);
    expect(await works(nowhere(), ["links"], marta!)).toContain("You don't get in there any more.");
    expect(JSON.parse(await works(nowhere(), ["links", "--json"], marta!)).maps).toMatchObject([{ short, as: "Marta", can: [], wrong: expect.stringContaining("You don't get in there any more.") }]);
    expect(await withAYes(["people", short, "--leave"], marta!)).toContain("\nIt is gone from yours.");
    expect(await works(nowhere(), ["links"], marta!)).toBe("You have sent nothing, or you have taken all of it back.");
    expect(JSON.parse(await works(nowhere(), ["questions", "--of", short], anna!)).questions.map(({ who, by }: { who: string; by?: string }) => [who, by])).toContainEqual(["Marta", "list"]);
    expect(await withAYes(["people", short, "--end", "Ben"], anna!)).toContain("\nIt has ended.");
    expect((await peopleAt(short, anna!)).people.map(({ is }) => is)).toEqual(["owner"]);
  });

  test("somebody takes themselves off, and whoever has the map can't", async () => {
    const { short } = await sent();
    await letsIn(short, "Marta", marta!, "--from", "Anna");
    expect(await complains(["people", short, "--leave"], anna!)).toContain("This map is yours, so you can't leave its list.");
    expect(await complains(["people", short, "--end", "Marta"], marta!)).toBe(`That is you. To take yourself off the list: npx system-map-wiki people ${short} --leave`);
    expect(await withAYes(["people", short, "--leave"], marta!)).toContain("\nYou are off the list, and the map is gone from yours.");
    expect(await works(nowhere(), ["links"], marta!)).toBe("You have sent nothing, or you have taken all of it back.");
    expect(await works(nowhere(), ["people", short], anna!)).toContain("Marta has gone from the list.");
  });

  test("whoever has lost their key gets their own place back, and the old key opens nothing", async () => {
    const { short } = await sent();
    await letsIn(short, "Marta", marta!, "--from", "Anna");
    await asks(short, "", "And at night?", marta!);
    const says = await works(nowhere(), ["people", short, "--again", "Marta"], anna!);
    expect(says).toContain("Their old key opens nothing there from then on.");
    const again: By = { home: empty("Marta's new home") };
    const read = await type(nowhere(), ["open"], { ...again, pastes: linkIn(says) });
    expect(read.says).toContain(`gives you a new key for your place at the map "${NAME}". You stand there as "Marta", and can read it and ask and answer. Your old key opens nothing there from then on.`);
    await saysYes(linkIn(says), again);
    expect((await peopleAt(short, anna!)).people.map(({ name, questions }) => [name, questions])).toEqual([["", 0], ["Marta", 1]]);
    expect(await works(nowhere(), ["links"], marta!)).toContain("You don't get in there any more.");
    expect((await peopleAt(short, again)).me.name).toBe("Marta");
  });
});

describe("a map at another hub than their own one [system-map: parts/commands]", () => {
  test("that hub is shut down. It is said at this map alone, everything else goes on, and they can still take it off their list", async () => {
    const own = await aHub();
    const mine = new URL(linkIn(await works(aProject(), ["link", "--hub", own.address, "--yes"], marta!))).pathname.slice(1, 8);
    const { short } = await sent();
    await letsIn(short, "Marta", marta!);
    hub.break("before", Infinity);
    const isSilent = `It stands at ${new URL(hub.address).host}, and that hub doesn't answer now. When it never does, take the map off your list: npx system-map-wiki people ${short} --leave`;
    const all = await works(nowhere(), ["links"], marta!);
    expect([all.includes(`You have sent 1 map:\n\n  ${mine}  ${SENT_ON}`), all.includes(`You are "Marta" there\n           ${isSilent}`)]).toEqual([true, true]);
    for (const args of [["links", short], ["fetch", short], ["questions", "--of", short]]) expect([args, await complains(args, marta!)]).toEqual([args, expect.stringContaining(isSilent)]);
    const read = await type(nowhere(), ["people", short, "--leave"], marta!);
    expect(read.says).toContain(`${new URL(hub.address).host} doesn't answer now. So this only goes from your own list, and you still stand on the one of the map:\n\n  ${SENT_ON}`);
    expect(await works(nowhere(), lineIn(read.complains), marta!)).toContain("\nIt is gone from yours. What you have fetched stays in your folders. You still stand on the list of the map, because that couldn't be told.");
    expect(await works(nowhere(), ["links"], marta!)).not.toContain("Others have let you in");
    await own.close();
  }, 60_000);
});

describe("to whom a map belongs [system-map: parts/commands]", () => {
  test("whoever was offered it, and has lost their key, gets their place back without it", async () => {
    const { short } = await sent();
    await letsIn(short, "Marta", marta!, "--from", "Anna");
    await withAYes(["people", short, "--give-to", "Marta"], anna!);
    const again: By = { home: empty("Marta's new home") };
    await saysYes(linkIn(await works(nowhere(), ["people", short, "--again", "Marta"], anna!)), again);
    expect(await complains(["people", short, "--take"], again)).toBe("Nobody has offered you this map.");
    expect((await peopleAt(short, anna!)).people.at(-1)).toMatchObject({ name: "Marta", can: ["read", "ask"], takesIt: null });
  });

  test("changes only when both have said so, and every link stays good", async () => {
    const { short, toRead } = await sent();
    await letsIn(short, "Marta", marta!, "--from", "Anna");
    expect(await complains(["people", short, "--take"], marta!)).toBe("Nobody has offered you this map.");
    expect(await withAYes(["people", short, "--give-to", "Marta"], anna!)).toContain(`\nIt is offered. Marta takes it with this: npx system-map-wiki people ${short} --take\nAfter that, this command gives it to them.`);
    expect(await works(nowhere(), ["people", short, "--give-to", "Marta"], anna!)).toContain("You have offered this map to Marta already, and they haven't taken it yet.");
    expect((await peopleAt(short, anna!)).me.is).toBe("owner");
    expect(await withAYes(["people", short, "--take"], marta!)).toContain("\nYou have said that you take it.");
    expect(await works(nowhere(), ["people", short], anna!)).toContain(`Marta takes this map. To give it to them, say it once more: npx system-map-wiki people ${short} --give-to "Marta"`);
    expect(await withAYes(["people", short, "--give-to", "Marta"], anna!)).toContain('\nThe map belongs to Marta now. You are on its list, as "Anna".');
    expect([(await peopleAt(short, marta!)).me.is, (await peopleAt(short, anna!)).me]).toEqual(["owner", { is: "person", name: "Anna", can: ["read", "ask", "change", "links", "invite", "take back", "people"] }]);
    expect(await works(nowhere(), ["links"], anna!)).toContain('Others have let you in at 1 map:');
    expect(await works(nowhere(), ["links"], marta!)).toContain("You have sent 1 map:");
    expect((await type(nowhere(), ["open"], { ...ben!, pastes: toRead })).status).toBe(0);
  });
});
