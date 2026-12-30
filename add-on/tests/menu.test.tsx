// The menu, in the engine of Claude Code itself: claude plugin test add-on. No app is started here, and no browser.

import { describe, expect, test } from "claude-code/testing";
import type { CommandRunResult, On } from "claude-code";

const ROW = {
  plugin: "system-map",
  component: "AbovePrompt",
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 14, bodyColumns: 80, scroll: { offset: 0, bodyRows: 13 }, view: {} },
} as const;
const START = { cwd: "/", surface: "terminal", isInteractive: true } as const;
const FULL = { ...ROW, surface: "terminal", viewport: { columns: 80, rows: 24, isFullscreen: true } } as const;
const PLAIN = { ...ROW, surface: "terminal", viewport: { columns: 80, rows: 24, isFullscreen: false } } as const;

const BAKERY = { short: "7KpXw2R", name: "The bakery", day: "2026-12-30", wrong: "" };
const PAYMENTS = { short: "3wPaNDY", name: "How a payment arrives", day: "2027-01-04", wrong: "" };

/** A computer from which somebody has sent two maps. Each call of the app waits until the test lets it go on. */
function computer(on: On, { kept = {} }: { kept?: Record<string, unknown> } = {}) {
  const world = {
    maps: [PAYMENTS, BAKERY] as object[],
    ran: [] as { argv: readonly string[]; cwd: string | undefined }[],
    /** What the app complains about, when it does. */
    breaks: "",
    /** What Claude Code says when it can't start the app, or has stopped it. */
    refuses: "",
    waits: [] as (() => void)[],
    /** What is still there the next time somebody opens Claude Code. */
    kept: new Map<string, unknown>(Object.entries(kept)),
    isSlow: false,
    toasts: [] as string[],
    commands: [] as object[],
    goOn: async () => {
      world.waits.splice(0).forEach((go) => go());
      await Promise.resolve();
    },
  };
  on("store.get", (_, e) => ({ value: world.kept.get(e.key) }) as never);
  on("store.set", (_, e) => (world.kept.set(e.key, e.value), { value: undefined }));
  on("store.delete", (_, e) => (world.kept.delete(e.key), { value: undefined }) as never);
  on("session.start", (_, e) => ({ cwd: e.cwd }));
  on("prompt.submit", (_, e) => ({ text: e.text }) as never);
  on("command.register", (_, e) => (world.commands.push(e), { value: { command: "maps" } }) as never);
  on("ui.toast", (_, e) => (world.toasts.push(e.text ?? ""), { value: undefined }));
  on("process.run", async (_, e) => {
    world.ran.push({ argv: e.argv, cwd: e.init?.cwd });
    if (world.isSlow) await new Promise<void>((go) => world.waits.push(go));
    if (world.refuses) return { deny: world.refuses };
    const stdout = e.argv.includes("--json") ? JSON.stringify({ maps: world.maps }) : "It is open in your browser.\n";
    return { value: { exitCode: world.breaks ? 1 : 0, stdout: world.breaks ? "" : stdout, stderr: world.breaks, isStdoutTruncated: false, isStderrTruncated: false } };
  });
  return world;
}

type Drawn = { findAll: (query: { type: "Button" | "Text" }) => Promise<{ text: string; props: Record<string, unknown> }[]> };
const buttons = async (ui: Drawn) => (await ui.findAll({ type: "Button" })).map((b) => b.text);
const words = async (ui: Drawn) => (await ui.findAll({ type: "Text" })).map((t) => t.text).join(" | ");

type Engine = { command: { run: (typed: never) => Promise<CommandRunResult> } };
/** Somebody types it. The list comes a little later, because nobody has to wait for it. */
const type = ($: Engine) => $.command.run({ command: "maps" } as never);
async function until(ui: Drawn, isSo: (words: string) => boolean): Promise<void> {
  for (let left = 200; left > 0; left--) if (isSo(await words(ui))) return;
  throw new Error(`It never came. The last words were: ${await words(ui)}`);
}
/** And waits for the list. */
async function typeAndWait($: Engine, ui: Drawn): Promise<CommandRunResult> {
  const said = await type($);
  await until(ui, (now) => now !== "" && !now.includes("Looking"));
  return said;
}

describe("the menu", () => {
  test("nothing of it is there before somebody has typed /maps, and it asks for nothing", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    expect(await buttons(ui)).toEqual([]);
    expect(world.ran).toEqual([]);
    expect(world.commands).toEqual([expect.objectContaining({ name: "maps", immediate: true, isTerminalOnly: true })]);
  });

  test("/maps shows the maps, each with a digit, and says nothing in the talk", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    const said = await typeAndWait($, ui);
    expect(said.text).toBeUndefined();
    expect(await buttons(ui)).toEqual(["How a payment arrives  4 January 2027", "The bakery  30 December 2026", "Maps \u25bc", "Hide"]);
    expect((await ui.findAll({ type: "Button" })).map((b) => b.props.hotkey)).toEqual(["1", "2", undefined, undefined]);
    expect(await words(ui)).toContain("Click a map, or type its number");
    expect(world.ran.map(({ argv }) => argv.slice(-2))).toEqual([["links", "--json"]]);
  });

  test("a click on one opens it, and the menu becomes one button", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    world.isSlow = true;
    await ui.press({ key: "7KpXw2R" });
    expect(await buttons(ui)).toEqual(["Maps \u25b2"]);
    expect(await words(ui)).toContain('Opening "The bakery" in your browser ...');
    expect(world.ran.at(-1)!.argv.slice(-3)).toEqual(["links", "7KpXw2R", "--open"]);
    await world.goOn();
    await until(ui, (now) => now === "");
  });

  test("the button opens the list and closes it. The maps of the last time stand there at once", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    await ui.press({ key: "maps" });
    expect(await buttons(ui)).toEqual(["Maps \u25b2"]);
    world.isSlow = true;
    world.maps = [{ ...BAKERY, short: "9Qm4TzL", name: "A new one" }, ...world.maps];
    await ui.press({ key: "maps" });
    expect((await buttons(ui)).slice(0, 2)).toEqual(["How a payment arrives  4 January 2027", "The bakery  30 December 2026"]);
    await world.goOn();
    await until(ui, (now) => now.includes("30 December 2026 |  4 January") || now.split(" | ").length === 4);
    expect((await buttons(ui))[0]).toBe("A new one  30 December 2026");
  });

  test("what comes late changes nothing any more: somebody has closed the list since then", async ($, on) => {
    const world = computer(on);
    world.isSlow = true;
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await type($);
    expect(await words(ui)).toContain("Looking for your maps ...");
    await ui.press({ key: "maps" });
    world.breaks = "The hub can't be reached.";
    await world.goOn();
    expect([await buttons(ui), await words(ui)]).toEqual([["Maps \u25b2"], ""]);
  });

  test("an opening that goes wrong late says nothing any more: somebody is opening another map since then", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    await ui.press({ key: "maps" });
    await typeAndWait($, ui);
    world.isSlow = true;
    await ui.press({ key: "7KpXw2R" });
    await ui.press({ key: "maps" });
    await ui.press({ key: "3wPaNDY" });
    expect(world.waits).toHaveLength(3);
    world.breaks = "No browser came for it.";
    world.waits.shift()!(); // only the first one
    for (let i = 0; i < 30; i++) expect(await words(ui)).toBe('Opening "How a payment arrives" in your browser ...');
    await world.goOn();
    await until(ui, (now) => now === "No browser came for it.");
  });

  test("the list closes when somebody goes on talking with Claude", async ($, on) => {
    computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    await $.prompt.submit({ text: "2 more things" } as never);
    expect(await buttons(ui)).toEqual(["Maps \u25b2"]);
  });

  test("after Hide nothing is left, also the next time, and /maps brings it back", async ($, on) => {
    const world = computer(on, { kept: { hasButton: true } });
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    expect(await buttons(ui)).toEqual(["Maps \u25b2"]); // it was there the last time
    expect(world.ran).toEqual([]); // and it asks for nothing before a click
    await ui.press({ key: "maps" });
    await ui.press({ key: "hide" });
    expect([await buttons(ui), world.toasts, world.kept.get("hasButton")]).toEqual([[], ["Hidden. /maps brings it back."], undefined]);
    await $.session.start(START);
    expect(await buttons(ui)).toEqual([]);
    await typeAndWait($, ui);
    expect(await buttons(ui)).toHaveLength(4);
    expect(world.kept.get("hasButton")).toBe(true);
  });

  test("where Claude Code hears no clicks, a number opens a map, and no button stands there for nothing", async ($, on) => {
    computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(PLAIN);
    await typeAndWait($, ui);
    expect(await words(ui)).toContain("Type the number of a map. Esc closes this");
    await ui.press({ key: "maps" });
    expect(await buttons(ui)).toEqual([]);
  });

  test("it steps aside while Claude Code asks somebody something there", async ($, on) => {
    computer(on, { kept: { hasButton: true } });
    await $.session.start(START);
    expect(await buttons(await $.ui.mount({ ...FULL, props: { ...FULL.props, hasSurvey: true } }))).toEqual([]);
  });

  for (const surface of ["desktop", "vscode", "mobile"] as const) {
    test(`it stands only in the terminal, not here: ${surface}`, async ($, on) => {
      computer(on, { kept: { hasButton: true } });
      await $.session.start(START);
      expect(await buttons(await $.ui.mount({ ...ROW, surface }))).toEqual([]);
    });
  }
});

describe("whoever has sent many", () => {
  const MANY = Array.from({ length: 20 }, (_, i) => ({ short: `7KpXw2${"ABCDEFGHJKLMNPQRSTUV"[i]}`, name: `Map ${i + 1}`, day: "2026-12-30", wrong: "" }));
  const names = async (ui: Drawn) => (await buttons(ui)).filter((b) => b.startsWith("Map ")).map((b) => b.split("  ")[0]);

  test("sees nine at a time, and More shows the next ones, until the first come again", async ($, on) => {
    const world = computer(on);
    world.maps = MANY;
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    expect((await buttons(ui)).slice(-3)).toEqual(["Maps \u25bc", "More", "Hide"]);
    expect(await names(ui)).toEqual(MANY.slice(0, 9).map(({ name }) => name));
    await ui.press({ key: "more" });
    expect(await names(ui)).toEqual(MANY.slice(9, 18).map(({ name }) => name));
    expect((await ui.findAll({ type: "Button" }))[0]!.props.hotkey).toBe("1");
    await ui.press({ key: MANY[10]!.short });
    expect(world.ran.at(-1)!.argv.slice(-3)).toEqual(["links", MANY[10]!.short, "--open"]);
    await typeAndWait($, ui);
    expect((await names(ui))[0]).toBe("Map 1"); // it begins with the last ones that were sent, each time
    for (let i = 0; i < 2; i++) await ui.press({ key: "more" });
    expect(await names(ui)).toEqual(["Map 19", "Map 20"]);
    await ui.press({ key: "more" });
    expect((await names(ui))[0]).toBe("Map 1");
  });

  test("sees fewer at a time in a low window, so that the button stays there, and the row of another add-on too", async ($, on) => {
    const world = computer(on);
    world.maps = MANY;
    await $.session.start(START);
    const ui = await $.ui.mount({ ...FULL, props: { ...FULL.props, maxRows: 7 } });
    await typeAndWait($, ui);
    expect(await names(ui)).toEqual(["Map 1", "Map 2", "Map 3", "Map 4"]);
    await ui.press({ key: "more" });
    expect((await names(ui))[0]).toBe("Map 5");
  });
});

describe("when something is wrong", () => {
  test("whoever hasn't sent a map reads how that goes", async ($, on) => {
    const world = computer(on);
    world.maps = [];
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    expect([await buttons(ui), await words(ui)]).toEqual([["Maps \u25bc", "Hide"], "You haven't sent a map yet. /system-map:link sends one."]);
  });

  test("a map that is gone says so in place of its day", async ($, on) => {
    const world = computer(on);
    world.maps = [{ ...BAKERY, wrong: "It isn't there now. Either it never arrived, or nobody has opened it for two years." }];
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    expect((await buttons(ui))[0]).toBe("The bakery  It isn't there now");
  });

  test("what the app complains about stands beside the button, without what npm says around it", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    world.breaks = "npm warn something old\r\nnpm notice a new npm\r\n\r\nNo browser came for it. This shows its link.\r\n";
    await ui.press({ key: "3wPaNDY" });
    await until(ui, (now) => !now.includes("Opening"));
    expect([await buttons(ui), await words(ui)]).toEqual([["Maps \u25b2"], "No browser came for it. This shows its link."]);
    world.breaks = "";
    await ui.press({ key: "maps" });
    expect(await words(ui)).not.toContain("No browser");
  });

  for (const [how, says, plain] of [
    ["breaks", "npm error code ENOTFOUND\nnpm error network request to https://registry.npmjs.org/system-map-wiki failed", "npm couldn't bring the app. Is this computer online?"],
    ["refuses", "$.process.run(npx) failed to start: ENOENT: Command 'npx' not found or is in an unsafe location (current directory)", "This needs Node.js, and it isn't here. You find it at nodejs.org."],
    ["refuses", "$.process.run(npx) aborted: still running after 120000ms", "This took too long. Try it again."],
    ["breaks", "The hub at systemmapwiki.me can't be reached.\r\n", "The hub at systemmapwiki.me can't be reached."],
    ["breaks", " \n", "That didn't work, and nobody said why."],
  ] as const) {
    test(`it is said in plain words: ${plain}`, async ($, on) => {
      const world = computer(on);
      world[how] = says;
      await $.session.start(START);
      const ui = await $.ui.mount(FULL);
      await typeAndWait($, ui);
      expect(await words(ui)).toBe(plain);
    });
  }

  test("the maps of the last time stay there when the hub can't be reached", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    await ui.press({ key: "maps" });
    world.breaks = "The hub can't be reached.";
    await ui.press({ key: "maps" });
    await until(ui, (now) => now.includes("can't be reached"));
    expect(await buttons(ui)).toHaveLength(4);
  });
});

describe("the app that it runs", () => {
  test("is ours, in the version of this add-on, and no project can put another one there", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    await typeAndWait($, await $.ui.mount(FULL));
    expect(world.ran).toHaveLength(1);
    expect(world.ran[0]!.argv).toEqual(["npx", "-y", "--prefix", ".", expect.stringMatching(/^system-map-wiki@\d+\.\d+\.\d+$/), "links", "--json"]);
    expect(world.ran[0]!.cwd).toMatch(/add-on$/);
  });

  test("a short name that isn't one never gets into a command", async ($, on) => {
    const world = computer(on);
    world.maps = [{ ...BAKERY, short: "a&calc" }, { ...BAKERY, short: "" }, BAKERY];
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    expect(await buttons(ui)).toEqual(["The bakery  30 December 2026", "Maps \u25bc", "Hide"]);
  });
});
