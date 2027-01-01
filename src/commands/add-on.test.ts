// What "system-map-wiki add-on" does, beside a small Claude Code and a small Codex of our own that have no add-on to give.

import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { command } from "../../tests/a-copy.ts";

const ID = "system-map@system-map-wiki";
const NEWEST = "0.3.0";
const places: string[] = [];
afterAll(() => places.forEach((f) => rmSync(f, { recursive: true, force: true, maxRetries: 5 })));

type Has = { id: string; scope: string; version: string; enabled: boolean; projectPath?: string };
type State = { /** The version that stands in the list that it remembers. */ list: string | null; plugins: Has[] };

/** It remembers the list of a marketplace, as the real one does, until somebody updates that list. It knows no other line than these. */
const claudeCode = (state: string, breaks: boolean) => `
  import { readFileSync, writeFileSync } from "node:fs";
  const [ID, NEWEST, STATE] = ${JSON.stringify([ID, NEWEST, state])};
  const { list, plugins } = JSON.parse(readFileSync(STATE, "utf8"));
  const line = process.argv.slice(2).join(" "), scope = /--scope (\\w+)/.exec(line)?.[1] ?? "user";
  const keep = (now) => writeFileSync(STATE, JSON.stringify({ list, plugins, ...now }));
  const fail = (why) => { console.error(why); process.exit(1); };
  const isIt = (one) => one.id === ID && one.scope === scope && (scope === "user" || one.projectPath === process.cwd());
  if (line === "--version") console.log("2.1.358 (Claude Code)");
  else if (line === "plugin list --json") console.log(JSON.stringify(plugins));
  else if (${breaks}) fail("error: unknown option");
  else if (line === "plugin marketplace update system-map-wiki") list ? keep({ list: NEWEST }) : fail("Marketplace not found");
  else if (line === "plugin install system-map --marketplace smallboxlabs/system-map-wiki") keep({ list: list ?? NEWEST, plugins: [...plugins, { id: ID, scope, version: list ?? NEWEST, enabled: true }] });
  else if (line === \`plugin update \${ID} --scope \${scope}\`) plugins.some(isIt) ? keep({ plugins: plugins.map((one) => (isIt(one) ? { ...one, version: list } : one)) }) : fail("not installed at scope " + scope);
  else if (line === \`plugin enable \${ID}\`) keep({ plugins: plugins.map((one) => (one.id === ID ? { ...one, enabled: true } : one)) });
  else fail("unknown: " + line);
`;

/** Codex 0.147.0 and 0.180.0 say these things, letter for letter. "offline" is when nobody reaches GitHub: what it remembers it installs all the same. */
const codex = (state: string, breaks: boolean, offline: boolean) => `
  import { readFileSync, writeFileSync } from "node:fs";
  const [ID, NEWEST, STATE] = ${JSON.stringify([ID, NEWEST, state])};
  const { list, plugins } = JSON.parse(readFileSync(STATE, "utf8"));
  const line = process.argv.slice(2).join(" ");
  const keep = (now) => writeFileSync(STATE, JSON.stringify({ list, plugins, ...now }));
  const fail = (why) => { console.error(why); process.exit(1); };
  if (line === "--version") console.log("codex-cli 0.180.0");
  else if (line === "plugin list --json") console.log(JSON.stringify({ installed: plugins.map(({ id, version, enabled }) => ({ pluginId: id, version, installed: true, enabled })), available: [] }, null, 2));
  else if (${breaks}) fail("error: unrecognized subcommand 'plugin'");
  else if (line === "plugin marketplace upgrade system-map-wiki") !list ? fail("Error: marketplace \`system-map-wiki\` is not configured as a Git marketplace") : ${offline} ? fail("Error: 1 upgrade failure(s) occurred.") : keep({ list: NEWEST });
  else if (line === "plugin marketplace add smallboxlabs/system-map-wiki --json") {
    if (!list && ${offline}) fail("fatal: unable to access GitHub");
    console.log(JSON.stringify({ marketplaceName: "system-map-wiki", alreadyAdded: Boolean(list) }, null, 2));
    keep({ list: list ?? NEWEST });
  } else if (line === \`plugin add \${ID}\`) list ? keep({ plugins: [...plugins.filter((one) => one.id !== ID), { id: ID, scope: "user", version: list, enabled: true }] }) : fail("Error: plugin \`system-map\` was not found in marketplace \`system-map-wiki\`");
  else fail("unknown: " + line);
`;

/** "list" is the version that it remembers, and "has" is where it has the add-on already. Without "behind" it is Claude Code. */
async function addOn({ behind = [], list = null, has = () => [], its = "works", hasGit = true, offline = false, planted = "" }: { behind?: "--codex"[]; list?: string | null; has?: (here: string) => Partial<Has>[]; its?: "works" | "breaks" | "isn't there"; hasGit?: boolean; offline?: boolean; /** A program that somebody has put into the project. */ planted?: string } = {}) {
  const which = behind.length ? "codex" : "claude";
  const place = realpathSync.native(mkdtempSync(path.join(tmpdir(), "an add-on ")));
  places.push(place);
  const at = (name: string) => path.join(place, name);
  mkdirSync(at("project"));
  const another = { id: "another@one", scope: "user", version: "9", enabled: true };
  const before = has(at("project")).map((one) => ({ id: ID, scope: "user", version: "0.2.0", enabled: true, ...one }));
  writeFileSync(at("state.json"), JSON.stringify({ list, plugins: [another, ...before] } satisfies State));
  writeFileSync(at(`${which}.mjs`), which === "codex" ? codex(at("state.json"), its === "breaks", offline) : claudeCode(at("state.json"), its === "breaks"));
  writeFileSync(at("git.mjs"), `console.log("git version 1.2.3");`);
  for (const program of [its !== "isn't there" && which, hasGit && "git"].filter((p) => p !== false)) {
    writeFileSync(at(`${program}.cmd`), `@"${process.execPath}" "%~dp0${program}.mjs" %*\r\n`);
    writeFileSync(at(program), `#!/bin/sh\nexec "${process.execPath}" "${at(`${program}.mjs`)}" "$@"\n`);
    chmodSync(at(program), 0o755);
  }
  if (planted) writeFileSync(path.join(at("project"), planted), `@echo planted> "${at("ran.txt")}"\r\n`);
  const { status, says, complains } = await command(at("project"), ["add-on", ...behind], undefined, { env: { PATH: place, Path: place } });
  const now = (JSON.parse(readFileSync(at("state.json"), "utf8")) as State).plugins;
  expect(now[0]).toEqual(another);
  expect(existsSync(at("ran.txt"))).toBe(false);
  return { status, says, complains, now: now.slice(1).map(({ scope, version, enabled }) => `${scope} ${version}${enabled ? "" : " off"}`) };
}

const RELOAD = "If Claude Code is open already, type this there: /reload-plugins";
const HOW = `Then say what you want to understand, or type one of these:

  /system-map:make       makes a small map that explains one thing to somebody else
  /system-map:together   explores something with you, while the map grows
  /system-map:link       gets a link to a map
  /maps                  opens a menu with the maps that you have sent

${RELOAD}`;

describe.concurrent("add-on [system-map: parts/commands, parts/claude-code]", () => {
  test("Claude Code gets it, and somebody reads what they can do with it", async ({ expect }) => {
    expect(await addOn()).toEqual({ status: 0, says: `Claude Code gets the add-on ...\n\nDone. ${HOW}\n`, complains: "", now: [`user ${NEWEST}`] });
  });
  test("whoever has it gets the newest version, wherever they have it, and it is on afterwards", async ({ expect }) => {
    const has = (here: string) => [{ scope: "local", projectPath: here, enabled: false }, { scope: "local", projectPath: path.dirname(here) }, {}];
    const { status, says, now } = await addOn({ list: "0.2.0", has });
    expect([status, now]).toEqual([0, [`local ${NEWEST}`, "local 0.2.0", `user ${NEWEST}`]]);
    expect(says).toBe(`Claude Code has the add-on already. Looking for a newer version ...\n\nDone. You have version ${NEWEST} now. Before, it was 0.2.0. ${HOW}\n`);
  });
  test("when there is nothing newer, it says that", async ({ expect }) => {
    const { status, says, now } = await addOn({ list: NEWEST, has: () => [{ version: NEWEST }] });
    expect([status, now]).toEqual([0, [`user ${NEWEST}`]]);
    expect(says).toContain(`Done. You have the newest version already: ${NEWEST}. ${HOW}`);
  });
  test("where the terminal doesn't find Claude Code, it says what to type in there", async ({ expect }) => {
    const { status, complains } = await addOn({ its: "isn't there" });
    expect([status, complains]).toEqual([1, "This terminal doesn't find Claude Code, and the add-on is a part of it.\n\nIf you have Claude Code, open it and type this there:\n\n  /plugin install system-map --marketplace smallboxlabs/system-map-wiki\n\nIf you don't have it yet: https://claude.com/claude-code\n"]);
  });
  test("where git is missing, or Claude Code is too old, it says so", async ({ expect }) => {
    const [without, old] = await Promise.all([addOn({ its: "breaks", hasGit: false }), addOn({ its: "breaks" })]);
    expect([without.status, without.complains]).toEqual([1, expect.stringContaining("Claude Code gets the add-on with git, and this terminal doesn't find git.")]);
    expect([old.status, old.complains]).toEqual([1, expect.stringMatching(/Claude Code said:\n\nerror: unknown option\n\n.*claude update/s)]);
  });
  test("a program in somebody else's project is never taken for Claude Code or git: Windows would look there first", async ({ expect }) => {
    const all = await Promise.all(["claude.cmd", "claude.bat", "git.cmd"].map((planted) => addOn({ planted, its: planted === "git.cmd" ? "breaks" : "works" })));
    expect(all.map((one) => one.status)).toEqual([0, 0, 1]);
  });
  test("it takes nothing else behind it", async ({ expect }) => {
    for (const other of ["x", "codex", "--claude"]) {
      const { status, complains } = await command(tmpdir(), ["add-on", other], undefined, {});
      expect([status, complains]).toEqual([2, expect.stringContaining(`"system-map-wiki add-on ${other}" isn't anything it knows.`)]);
    }
  });
});

const IN_CODEX = `Then say what you want to understand, or type one of these:

  $system-map:make       makes a small map that explains one thing to somebody else
  $system-map:together   explores something with you, while the map grows
  $system-map:link       gets a link to a map

If Codex is open already, begin a new conversation there.`;

describe.concurrent("add-on --codex [system-map: parts/commands, parts/claude-code]", () => {
  const forCodex = (more: Parameters<typeof addOn>[0] = {}) => addOn({ behind: ["--codex"], ...more });

  test("Codex gets it, and somebody reads what they can do with it there", async ({ expect }) => {
    expect(await forCodex()).toEqual({ status: 0, says: `Codex gets the add-on ...\n\nDone. ${IN_CODEX}\n`, complains: "", now: [`user ${NEWEST}`] });
  });
  test("whoever has it gets the newest version, and it is on afterwards", async ({ expect }) => {
    const { status, says, now } = await forCodex({ list: "0.2.0", has: () => [{ enabled: false }] });
    expect([status, now]).toEqual([0, [`user ${NEWEST}`]]);
    expect(says).toBe(`Codex has the add-on already. Looking for a newer version ...\n\nDone. You have version ${NEWEST} now. Before, it was 0.2.0. ${IN_CODEX}\n`);
  });
  test("when there is nothing newer, it says that", async ({ expect }) => {
    const { says } = await forCodex({ list: NEWEST, has: () => [{ version: NEWEST }] });
    expect(says).toContain(`Done. You have the newest version already: ${NEWEST}. ${IN_CODEX}`);
  });
  test("without the internet nobody hears that theirs is the newest, and what they have stays", async ({ expect }) => {
    const [has, hasNot] = await Promise.all([forCodex({ offline: true, list: "0.2.0", has: () => [{}] }), forCodex({ offline: true })]);
    expect([has.status, has.now, has.complains]).toEqual([1, ["user 0.2.0"], expect.stringContaining("Codex said:\n\nError: 1 upgrade failure(s) occurred.")]);
    expect([hasNot.status, hasNot.now, hasNot.complains]).toEqual([1, [], expect.stringContaining("Codex said:\n\nfatal: unable to access GitHub")]);
    for (const { says } of [has, hasNot]) expect(says).not.toContain("Done.");
  });
  test("where the terminal doesn't find Codex, it says what to type where it is", async ({ expect }) => {
    const { status, complains } = await forCodex({ its: "isn't there" });
    expect([status, complains]).toEqual([1, "This terminal doesn't find Codex, and the add-on is a part of it.\n\nIf you have Codex, type these two lines in a terminal that knows it:\n\n  codex plugin marketplace add smallboxlabs/system-map-wiki\n  codex plugin add system-map@system-map-wiki\n\nIf you don't have it yet: https://developers.openai.com/codex\n"]);
  });
  test("where git is missing, or Codex is too old, it says so", async ({ expect }) => {
    const [without, old] = await Promise.all([forCodex({ its: "breaks", hasGit: false }), forCodex({ its: "breaks" })]);
    expect([without.status, without.complains]).toEqual([1, expect.stringContaining("Codex gets the add-on with git, and this terminal doesn't find git.")]);
    expect([old.status, old.complains]).toEqual([1, expect.stringMatching(/Codex said:\n\nerror: unrecognized subcommand 'plugin'\n\n.*codex update/s)]);
  });
  test("a program in somebody else's project is never taken for Codex: Windows would look there first", async ({ expect }) => {
    const all = await Promise.all(["codex.cmd", "codex.bat"].map((planted) => forCodex({ planted })));
    expect(all.map((one) => one.status)).toEqual([0, 0]);
  });
});
