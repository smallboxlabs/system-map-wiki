// The commands, on a copy of an example. A few of them as real programs, and the others in here, because a program takes long to start.

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { command, copyFolder, copyOf, opened } from "../../tests/a-copy.ts";
import { askedIn, root, textsOf } from "../../tests/maps.ts";
import { run } from "./run.ts";

const copies: ReturnType<typeof copyOf>[] = [];
afterAll(() => copies.forEach((c) => c.throwAway()));
const copy = (from = "examples/room-booking") => {
  const c = copyOf(from);
  copies.push(c);
  return c.folder;
};
/** Puts something else into a page of the copy. */
function change(folder: string, page: string, old: string, now: string) {
  const file = path.join(folder, "system-map", `${page}.md`);
  writeFileSync(file, readFileSync(file, "utf8").replace(old, now));
}

/** A folder with nothing in it. */
const VERSION = (JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { version: string }).version;
const nowhere = () => {
  const folder = realpathSync.native(mkdtempSync(path.join(tmpdir(), "a new project ü ")));
  copies.push({ folder, throwAway: () => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }) });
  return folder;
};

/** "answers" is what somebody says when they are asked. Without it nobody is there. */
async function sayTo(answers: boolean | undefined, folder: string, ...args: string[]) {
  const [says, complains]: [string[], string[]] = [[], []];
  const ask = answers === undefined ? {} : { ask: async (question: string) => (says.push(question), answers) };
  const status = await run(args, { folder, home: folder, today: () => "2026-12-27", say: (t) => says.push(t), complain: (t) => complains.push(t), paste: async () => "", ...ask });
  return { status, says: says.join("\n"), complains: complains.join("\n") };
}
const say = (folder: string, ...args: string[]) => sayTo(undefined, folder, ...args);

describe("check [system-map: parts/commands]", () => {
  test("a map that is right, whatever has been asked in the wiki", async () => {
    const folder = copy();
    expect(await say(folder, "check")).toEqual({ status: 0, complains: "", says: "The map holds together: 6 parts, 4 arrows and 1 event." });
    writeFileSync(path.join(folder, ".system-map-wiki", "broken-1.json"), "{");
    expect((await say(folder, "check")).status).toBe(0);
  });

  test("where arrows lead back to where they began, because nobody has written that down [system-map: arrows/what-does-this-map-mean]", async () => {
    const folder = copy("tests/maps/canteen");
    expect(await say(folder, "check")).toEqual({
      status: 0,
      complains: "",
      says: `The map holds together: 14 parts, 15 arrows and 1 event.

Its arrows lead back to where they began in 2 circles:
Pace → Tiredness → Pace (balancing)
Guests → Queue → Waiting → Guests (balancing)
Balancing: more leads to less in the end, so it holds itself back.`,
    });
    change(folder, "arrows/slow-people-down", "sign: minus", "sign: minsu");
    const { says } = await say(folder, "check");
    expect([says.startsWith("1 mistake:\n"), says.includes("circle")]).toEqual([true, false]); // first somebody puts that right
    change(folder, "arrows/slow-people-down", "sign: minsu", "sign: plus");
    const BOTH = "Reinforcing: more leads to even more, and less to even less.\nBalancing: more leads to less in the end, so it holds itself back.";
    expect((await say(folder, "check")).says).toContain(` in 2 circles:\nPace → Tiredness → Pace (reinforcing)\nGuests → Queue → Waiting → Guests (balancing)\n${BOTH}`);

    // on a large map only the short ones have a line
    const write = (page: string, text: string) => writeFileSync(path.join(folder, "system-map", `${page}.md`), text);
    for (let i = 0; i < 12; i++) {
      write(`parts/p${i}`, `---\ninside: canteen\nwhat it is: how much\n---\n# P${i}\n`);
      for (const [from, to] of [[`p${i}`, "queue"], ["queue", `p${i}`]]) write(`arrows/${from}-to-${to}`, `---\nfrom: ${from}\nto: ${to}\nsign: plus\n---\n# Changes it\n\nSo it is.\n`);
    }
    const { says: many } = await say(folder, "check");
    expect(many).toContain(" in 14 circles:\n");
    expect(many.split("\n").filter((line) => line.includes("→"))).toHaveLength(12);
    expect(many).toContain("\nAnd 2 longer ones.\nReinforcing:");
  });

  test("a mistake: the file, the line, what to write instead, and a 1 that stops the build", async () => {
    const folder = copy();
    change(folder, "arrows/which-rooms-are-free", "to: calendar", "to: calender");
    const { status, says } = await say(folder, "check");
    expect([status, says]).toEqual([1, `1 mistake:\n${path.join("system-map", "arrows", "which-rooms-are-free.md")}:3  "to": "calender" names no part. Did you mean calendar?`]);
    expect((await say(path.join(folder, "system-map"), "check")).says).toContain(`\n${path.join("arrows", "which-rooms-are-free.md")}:3  `); // as seen from where somebody stands
  });

  test("what is only worth a look stops nothing", async () => {
    const folder = copy();
    change(folder, "arrows/can-they-have-this-room", "## What the page can count on", "## Notes");
    const { status, says } = await say(folder, "check");
    expect(status).toBe(0);
    expect(says).toMatch(/^The map holds together: .*\n\n1 thing worth a look, and no mistake:\n.*can-they-have-this-room\.md:1 {2}Nobody can read here/);
    writeFileSync(path.join(folder, ".system-map-wiki", "what-can-it-count-on.json"), JSON.stringify({ at: "arrows/can-they-have-this-room", who: "Anna", day: "2026-12-30", words: "What can the page count on here?", answers: [] }));
    expect((await say(folder, "check")).says).toMatch(/^The map holds together: [^\n]*$/); // now somebody has asked, and nothing more can be done for the moment
  });

  test("words that stand on something in a picture: which ones, on what, and what to do [system-map: arrows/where-does-it-all-stand]", async () => {
    const folder = copy();
    const places = path.join(folder, "system-map", "places.json");
    const all = JSON.parse(readFileSync(places, "utf8")) as Record<string, Record<string, [number, number]>>;
    for (const [i, box] of Object.keys(all.system!).entries()) all.system![box] = [i * 21, 0]; // side by side, and no room between them
    writeFileSync(places, JSON.stringify(all, null, 2));
    const { status, says } = await say(folder, "check");
    expect(status).toBe(0);
    expect(says).toMatch(/^The map holds together: .*\n\n\d+ things worth a look, and no mistake:\n/);
    expect(says).toMatch(/places\.json:2 {2}On the picture of ".*", ".*" stands on .*\. Move a box a little, or take fewer words\./);
  });

  test("a box from outside that stands on the frame of the open part, or in it, as if it belonged there [system-map: arrows/where-does-it-all-stand]", async () => {
    const folder = copy();
    const places = path.join(folder, "system-map", "places.json");
    const all = JSON.parse(readFileSync(places, "utf8")) as Record<string, Record<string, [number, number]>>;
    const says = async (colleague: [number, number], more = {}) => {
      writeFileSync(places, JSON.stringify({ ...all, system: { ...all.system, colleague, ...more } }, null, 2));
      return (await say(folder, "check")).says;
    };
    expect(await says(all.system!.colleague!)).not.toContain("the frame");
    const [left, top] = all.system!.page!;
    expect(await says([left, top - 9])).toContain(`On the picture of "Room booking", colleague stands on the line of the frame, and belongs outside of it. Move a box a little, or take fewer words.`);
    expect(await says([left + 40, top + 1], { bookings: [left + 90, top] })).toContain(`On the picture of "Room booking", colleague stands in the frame, and belongs outside of it.`);
    // an overview has no frame, so everything can stand anywhere there
    change(folder, "parts/system", "---\n", "---\noverview: yes\n");
    expect(await says([left, top - 9])).not.toContain("the frame");
  });

  test("signs that would do something to a terminal are taken out", async () => {
    const folder = copy();
    change(folder, "parts/desk", "inside: bookings", "inside: a\u001b[2Jb\u202Ec\u0007");
    expect((await say(folder, "check")).says).toContain(`"a[2Jbc" names no part.`);
  });
});

describe("what somebody types wrong", () => {
  test("comes back with how it goes, and a 2", async () => {
    const folder = copy();
    for (const args of [["chekc"], ["check", "x"], ["--port", "80"], ["read"], ["ask", "parts/page"], ["share", "x"], ["share", "99999"], ["share", "map.example:80"], ["share", "4747", "x"], ["4747"]]) {
      const { status, says, complains } = await say(folder, ...args);
      expect([args, status, says]).toEqual([args, 2, ""]);
      expect(complains).toContain(`"system-map-wiki ${args.join(" ")}" isn't anything it knows.`);
      expect(complains).toContain("npx system-map-wiki check   says");
    }
    for (const help of ["help", "--help", "-h"]) expect(await say(folder, help)).toEqual({ status: 0, complains: "", says: expect.stringMatching(new RegExp(`^System Map Wiki ${VERSION}\\. How it goes:\n[^]*npx system-map-wiki check   says`)) });
  });

  test("and it says which version it is, so somebody can name it when something doesn't work", async () => {
    for (const word of ["--version", "-v"]) expect(await say(nowhere(), word)).toEqual({ status: 0, complains: "", says: VERSION });
  });

  test("a project without a map: there is nothing to check or to share, and it says how to get one", async () => {
    for (const args of [["check"], ["share", "127.0.0.1:0"]]) expect(await say(nowhere(), ...args)).toEqual({ status: 1, says: "", complains: expect.stringMatching(/^There is no map in this folder, .*\n.*npx system-map-wiki init$/s) });
  });
});

describe("where there is no map yet [system-map: parts/commands, parts/files]", () => {
  test("it opens a copy of the app's own one, everything can be tried there, and it goes when the wiki is closed", async () => {
    const [folder, temporary] = [nowhere(), nowhere()];
    const questionsHere = () => (existsSync(path.join(root, ".system-map-wiki")) ? readdirSync(path.join(root, ".system-map-wiki")) : []);
    const before = questionsHere();
    const wiki = await opened(folder, [], undefined, undefined, { TMPDIR: temporary, TEMP: temporary, TMP: temporary });
    const get = async (what: string) => (await (await fetch(`${wiki.address}/api/${what}`)).json()) as { map: { name: string }; questions: { id: string; answers: unknown[] }[] };
    const send = (what: string, body: object) => fetch(`${wiki.address}/api/questions${what}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    try {
      expect(wiki.says()).toMatch(/^There is no map in this folder yet\. .*It is a copy.*what you write there is gone when you close it.*npx system-map-wiki init$/ms);
      expect((await get("map")).map.name).toBe("An example: System Map Wiki");
      expect((await get("questions")).questions).toEqual([]);
      await send("", { at: "parts/wiki", who: "Anna", words: "Who can see this?" });
      const [asked] = (await get("questions")).questions;
      await send(`/${asked!.id}/answers`, { who: "Ben", words: "Only you." });
      expect((await get("map")).questions).toEqual([expect.objectContaining({ id: asked!.id, answers: [expect.objectContaining({ who: "Ben" })] })]);
      expect([readdirSync(folder), questionsHere()]).toEqual([[], before]);
      await fetch(`${wiki.address}/api/questions/${asked!.id}?answers=1`, { method: "DELETE" });
      expect((await get("questions")).questions).toEqual([]);
    } finally {
      await wiki.close();
    }
    if (process.platform !== "win32") expect(readdirSync(temporary)).toEqual([]); // a test can't press Ctrl+C on Windows
  });
});

describe("init [system-map: parts/commands, parts/claude-code, parts/files]", () => {
  const SKILL = ".claude/skills/update-map";
  const ours = readdirSync(path.join(root, SKILL)).sort();
  const textOf = (folder: string, file: string) => readFileSync(path.join(folder, SKILL, file), "utf8");
  const all = (folder: string) => readdirSync(folder, { recursive: true, encoding: "utf8" }).map((f) => f.split(path.sep).join("/")).sort();

  test("shows the files, and writes them after a yes, letter for letter, and nothing else", async () => {
    const folder = nowhere();
    const { status, says, complains } = await sayTo(true, folder, "init");
    expect([status, complains]).toEqual([0, ""]);
    for (const file of ours) expect(says.split("Shall I write them?")[0]).toContain(path.join(folder, SKILL, file)); // before anybody has said yes
    expect(says).toMatch(/Shall I write them\?.*\n.*type \/update-map/s);
    expect(all(folder)).toEqual([".claude", ".claude/skills", SKILL, ...ours.map((f) => `${SKILL}/${f}`)]);
    for (const file of ours) expect(textOf(folder, file)).toBe(textOf(root, file));
  });

  test("after a no, nothing is there", async () => {
    const folder = nowhere();
    expect(await sayTo(false, folder, "init")).toEqual({ status: 0, complains: "", says: expect.stringMatching(/Shall I write them\?\nNothing is written\.$/) });
    expect(readdirSync(folder)).toEqual([]);
  });

  test("where nobody can say yes, it writes nothing, and says what to type. With --yes it doesn't ask", async () => {
    const folder = nowhere();
    const nobody = await command(folder, ["init"]);
    expect([nobody.status, nobody.complains]).toEqual([1, expect.stringContaining("npx system-map-wiki init --yes")]);
    expect(nobody.says).toContain(path.join(folder, SKILL, "SKILL.md"));
    expect(readdirSync(folder)).toEqual([]);
    const { status, says } = await command(folder, ["init", "--yes"]);
    expect([status, says]).toEqual([0, expect.not.stringContaining("Shall I")]);
    expect(ours.map((file) => textOf(folder, file))).toEqual(ours.map((file) => textOf(root, file)));
  });

  test("a file that somebody has changed stays as it is, and it says so", async () => {
    const folder = nowhere();
    mkdirSync(path.join(folder, SKILL), { recursive: true });
    writeFileSync(path.join(folder, SKILL, "SKILL.md"), "Ours is better.");
    const { status, says } = await sayTo(true, folder, "init");
    expect([status, textOf(folder, "SKILL.md"), textOf(folder, "format.md")]).toEqual([0, "Ours is better.", textOf(root, "format.md")]);
    expect(says).toMatch(/is there already, and says something else\. It stays as it is/);
  });

  test("when all of it is there, it asks nothing. The ends of the lines don't matter, because git changes them on Windows", async () => {
    const folder = nowhere();
    await sayTo(true, folder, "init");
    for (const file of ours) writeFileSync(path.join(folder, SKILL, file), textOf(folder, file).replace(/\r?\n/g, "\r\n"));
    const { status, says } = await sayTo(true, folder, "init");
    expect([status, says]).toEqual([0, expect.stringMatching(/^All of it is here already\..*type \/update-map/s)]);
    expect(says).not.toContain("Shall I");
  });

  test("with --codex the same files go to where Codex looks for them, and it says how somebody begins there", async () => {
    const [folder, its] = [nowhere(), ".agents/skills/update-map"];
    const { status, says, complains } = await sayTo(true, folder, "init", "--codex");
    expect([status, complains]).toEqual([0, ""]);
    for (const file of ours) expect(says.split("Shall I write them?")[0]).toContain(path.join(folder, its, file));
    expect(says).toMatch(/^To make a map of this project, Codex needs these files here:/);
    expect(says).toMatch(/Written\. Now open Codex in this folder, and type \$update-map$/);
    expect(all(folder)).toEqual([".agents", ".agents/skills", its, ...ours.map((f) => `${its}/${f}`)]);
    for (const file of ours) expect(readFileSync(path.join(folder, its, file), "utf8")).toBe(textOf(root, file));
    expect((await sayTo(true, folder, "init", "--codex")).says).toBe("All of it is here already. Now open Codex in this folder, and type $update-map");
    await sayTo(true, folder, "init"); // a team can have both
    expect(all(folder).filter((f) => f.endsWith("SKILL.md"))).toEqual([`${its}/SKILL.md`, `${SKILL}/SKILL.md`]);
    const nobody = await command(nowhere(), ["init", "--codex"]);
    expect([nobody.status, nobody.complains]).toEqual([1, expect.stringContaining("npx system-map-wiki init --codex --yes")]);
  });

  test("a yes belongs to init, and to nothing else", async () => {
    for (const args of [["--yes"], ["check", "--yes"], ["share", "127.0.0.1:0", "--yes"], ["init", "x"], ["init", "--names-from", "X-User"], ["check", "--codex"], ["--codex"]]) expect([args, (await say(copy(), ...args)).status]).toEqual([args, 2]);
  });
});

describe("share [system-map: parts/commands, parts/server]", () => {
  const settings = (folder: string, wiki: string) => {
    const file = path.join(folder, "system-map", "map.json");
    writeFileSync(file, readFileSync(file, "utf8").replace(`"format": 1,`, `"format": 1, "wiki": "${wiki}",`));
  };

  test("behind something of the team's own: it says that only this computer can reach it, and what to write into the map", async () => {
    const wiki = await opened(copy(), ["share", "127.0.0.1:0"]);
    try {
      expect(wiki.says()).toContain("Only what runs on this computer can reach it");
      expect(wiki.says()).toContain(`Write the address that people open into system-map/map.json, such as "wiki": "https://map.our-team.example". Claude gets the questions from there, and the wiki doesn't open at an address that it doesn't know.`);
      expect((await (await fetch(`${wiki.address}/api/map`)).json()) as object).toMatchObject({ shared: true });
    } finally {
      await wiki.close();
    }
  });

  test("whoever shares it hears that what has been asked before is open to everybody now", async () => {
    const [two, none] = [copy(), copy()];
    rmSync(path.join(none, ".system-map-wiki"), { recursive: true });
    for (const [folder, before] of [[two, /\n2 questions from before are open to everybody who gets in\.\n/], [none, /^(?![^]*from before)/]] as const) {
      const wiki = await opened(folder, ["share", "127.0.0.1:0"]);
      await wiki.close();
      expect(wiki.says()).toMatch(before);
    }
  });

  test("when the map has the address, that is the one it gives", async () => {
    const folder = copy();
    settings(folder, "https://map.our-team.example");
    const wiki = await opened(folder, ["share", "127.0.0.1:0"]);
    try {
      expect(wiki.says()).toMatch(/^An example: booking a meeting room\n\n {2}https:\/\/map\.our-team\.example\n\nIt listens at http:\/\/127\.0\.0\.1:\d+\. Only what runs/m);
      expect(wiki.says()).not.toContain("Write the address");
    } finally {
      await wiki.close();
    }
  });

  test("a team's build brings it a new map only when check finds nothing wrong, and no question is touched [system-map: parts/map, parts/wiki]", async () => {
    const [project, server] = [copy(), copy()];
    const [mine, theirs] = [project, server].map((folder) => path.join(folder, "system-map")) as [string, string];
    const wiki = await opened(server, ["share", "127.0.0.1:0"]);
    const shown = async () => (await (await fetch(`${wiki.address}/api/map`)).json()) as { map: { parts: { name: string; responsibleFor: string }[] } };
    const desk = async () => (await shown()).map.parts.find((p) => p.name === "desk")?.responsibleFor;
    /** What a build does, whenever the main branch is different. */
    const build = async () => {
      const { status, says } = await say(project, "check");
      if (status === 0) {
        rmSync(theirs, { recursive: true });
        copyFolder(mine, theirs);
      }
      return says;
    };
    try {
      const [before, asked] = [await desk(), askedIn(server)];
      change(project, "parts/desk", `responsible for: ${before}`, "responsible for: the last word about a room");
      change(project, "parts/desk", "inside: bookings", "inside: booking");
      expect(await build()).toMatch(/^1 mistake:\n.*desk\.md:2 /);
      expect(await desk()).toBe(before);

      change(project, "parts/desk", "inside: booking", "inside: bookings");
      rmSync(path.join(mine, "events"), { recursive: true });
      expect(await build()).toContain("The map holds together");
      expect(await desk()).toBe("the last word about a room");
      expect(existsSync(path.join(theirs, "events"))).toBe(false); // what is gone from the map is gone there too
      expect(askedIn(server)).toEqual(asked);
    } finally {
      await wiki.close();
    }
  });

  test("names from the team's login: it says what the login has to do, and lets nobody in without a name", async () => {
    for (const args of [["127.0.0.1:0", "--names-from", "X-Forwarded-User"], ["--names-from=X-Forwarded-User", "127.0.0.1:0"]]) {
      const wiki = await opened(copy(), ["share", ...args]);
      try {
        expect(wiki.says()).toContain("Names come from that login, in X-Forwarded-User, and nothing gets in without one.");
        const [anna, nobody] = [await fetch(`${wiki.address}/api/map`, { headers: { "X-Forwarded-User": "Anna" } }), await fetch(`${wiki.address}/api/map`)];
        expect([await anna.json(), nobody.status]).toEqual([expect.objectContaining({ you: "Anna", shared: true }), 403]);
      } finally {
        await wiki.close();
      }
    }
  });

  test("names from a login that somebody could go around: it doesn't open", async () => {
    // the first one is nobody's address: if it did open there, it would fail at once, and never stand open to somebody's network
    for (const [place, port] of [[["203.0.113.7:0"], 0], [["0.0.0.0:0"], 0], [["8080"], 8080], [[], 4747]] as const)
      expect(await say(copy(), "share", ...place, "--names-from", "X-User")).toEqual({ status: 2, says: "", complains: `Names from a login count only when nobody in the network can go around it. So the wiki has to stand behind it on the same computer:\n\n  npx system-map-wiki share 127.0.0.1:${port} --names-from X-User` });
  });

  test("a name never comes from where a password or a key stands", async () => {
    for (const header of ["Authorization", "cookie", "Proxy-Authorization", "", "two words", "X-User:"])
      expect(await say(copy(), "share", "127.0.0.1:0", "--names-from", header)).toEqual({ status: 2, says: "", complains: `"${header}" is no place for a name. Take the header in which your login says who has signed in, such as X-Forwarded-User.` });
  });

  test("whoever shares it hears that there is a choice, and whoever asks for help hears what to type for each", async () => {
    const wiki = await opened(copy(), ["share", "127.0.0.1:0"]);
    try {
      expect(wiki.says()).toContain("Names are typed, and nobody checks them. When your team has a login, they can come from there: npx system-map-wiki help says how.");
      expect(wiki.says()).not.toContain("Names come from");
    } finally {
      await wiki.close();
    }
    const mine = await opened(copy());
    expect(mine.says()).toContain("Only this computer can open it. How to share it with your team, with a login or without one: npx system-map-wiki help");
    await mine.close();
    const both = ["npx system-map-wiki share", "npx system-map-wiki share 127.0.0.1:4747 --names-from X-Forwarded-User"];
    for (const args of [["help"], ["--help"], ["-h"], ["share", "--help"]]) {
      const { status, says } = await say(copy(), ...args);
      expect([args, status, says.split("you choose where the names come from:")[1]?.match(/^ {2}npx system-map-wiki .*$/gm)]).toEqual([args, 0, both.map((line) => `  ${line}`)]);
      expect(says).toContain("can read, ask, answer and delete. They type a name, and nobody checks it."); // that is what somebody has to know to choose
    }
    expect(readFileSync(path.join(root, "README.md"), "utf8").match(/^npx system-map-wiki share.*$/gm)).toEqual(both);
  });

  test("it belongs to share, and to nothing else", async () => {
    for (const args of [["--names-from", "X-User"], ["check", "--names-from", "X-User"], ["share", "127.0.0.1:0", "--names-from"], ["share", "127.0.0.1:0", "--names", "X-User"], ["share", "127.0.0.1:0", "--names-from", "X-User", "Anna"]]) {
      const { status, complains } = await say(copy(), ...args);
      expect([args, status, complains]).toEqual([args, 2, expect.stringContaining("How it goes:")]);
    }
  });

  test("a port that somebody else has: it doesn't open somewhere else, and stops", async () => {
    const first = await opened(copy(), ["share", "127.0.0.1:0"]);
    try {
      const port = new URL(first.address).port;
      expect(await say(copy(), "share", `127.0.0.1:${port}`)).toEqual({ status: 1, says: "", complains: `Port ${port} isn't free on this computer. Close what stands there, or take another one.` });
    } finally {
      await first.close();
    }
  });

  // On GitHub's computers only: on somebody's own one it would ask the firewall, and stand open to their network for a moment.
  test.runIf(process.env.CI)("for the whole network: it says who can open it and what they can do, and gives the address that others use", async () => {
    const wiki = await opened(copy(), ["share", "0"], undefined, /http:\/\/[\d.]+:\d+/);
    try {
      expect(wiki.says()).toContain("Everybody who can reach this computer can open it, and read, ask, answer and delete. It asks nobody for a login.");
      expect(wiki.says()).toContain(`"wiki": "${wiki.address}"`);
      expect(wiki.address).not.toContain("127.0.0.1");
      expect((await fetch(`${wiki.address}/api/questions`)).status).toBe(200);
    } finally {
      await wiki.close();
    }
  });
});

// These run where nobody finds git, or any other program.
describe.concurrent("as a real program", () => {
  test("check", async () => {
    expect(await command(copy(), ["check"])).toEqual({ status: 0, complains: "", says: "The map holds together: 6 parts, 4 arrows and 1 event.\n" });
    const wrong = await command(copy(), ["chekc"]);
    expect([wrong.status, wrong.says]).toEqual([2, ""]);
  });

  test("each map keeps its address, whatever else is open, so a browser still knows what somebody has seen there [system-map: arrows/open-the-wiki]", async () => {
    const [home, one, two, third] = [nowhere(), copy(), copy(), copy()];
    const ports = path.join(home, ".system-map-wiki-ports");
    const open = (folder: string, args: string[] = []) => opened(folder, args, undefined, undefined, { HOME: home, USERPROFILE: home });
    mkdirSync(ports);
    for (const [port, folder] of [["47601", one], ["47602", two]] as const) writeFileSync(path.join(ports, port), `${folder}\n`);
    const second = await open(two); // in another order than before
    const first = await open(one);
    const again = await open(one); // and the same one once more, beside it
    expect([first, second].map(({ address }) => address)).toEqual(["http://127.0.0.1:47601", "http://127.0.0.1:47602"]);
    expect(Number(new URL(again.address).port)).toBeGreaterThan(47602);
    await Promise.all([first, second, again].map(({ close }) => close()));
    expect(readdirSync(ports).filter((name) => /^\d/.test(name))).toEqual(["47601", "47602"]); // what was only for that time isn't kept

    const anew = await open(third);
    const { port } = new URL(anew.address);
    await anew.close();
    expect(["47601", "47602"]).not.toContain(port);
    expect(readFileSync(path.join(ports, port), "utf8").trim()).toBe(third);
    const empty = nowhere();
    const ours = await open(empty); // our own map has none, and takes nobody's
    await ours.close();
    expect(readdirSync(ports).filter((name) => /^\d/.test(name)).sort()).toEqual([port, "47601", "47602"].sort());
  });

  test("without anything behind it, it gives the address when the wiki can be opened, and what somebody asks has the day of this computer [system-map: arrows/open-the-wiki]", async () => {
    const folder = copy();
    const wiki = await opened(folder);
    try {
      expect(wiki.says()).toContain("An example: booking a meeting room");
      const asked = await fetch(`${wiki.address}/api/questions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ at: "parts/desk", who: "Ännä", words: "Größe 3?" }) });
      const now = new Date();
      const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
      expect(await asked.json()).toMatchObject({ question: { who: "Ännä", day: today, words: "Größe 3?" } });
      expect(Object.keys(askedIn(folder)).filter((f) => f.startsWith("grosse-3-"))).toHaveLength(1);
      expect(textsOf(folder)).toEqual(textsOf(path.join(root, "examples/room-booking")));
    } finally {
      await wiki.close();
    }
  });
});
