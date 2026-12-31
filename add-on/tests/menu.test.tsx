// The menu, in the engine of Claude Code itself: claude plugin test add-on. No app is started here, and no browser. Nobody can press a digit or Escape in here,
// so whoever changes something about those two has to try them in a terminal.

import { describe, expect, test } from "claude-code/testing";
import type { CommandRunResult, On, PaneOpenArgs, RenderElement } from "claude-code";

const ITS = { plugin: "system-map", component: "Pane", requestId: "maps" } as const;
const SEAT = { title: "Your maps", isFocused: true, bodyColumns: 100, placement: "inline", scroll: { offset: 0, bodyRows: 14 }, view: {} } as const;
const START = { cwd: "/", surface: "terminal", isInteractive: true } as const;
const FULL = { ...ITS, props: SEAT, surface: "terminal", viewport: { columns: 104, rows: 48, isFullscreen: true } } as const;
const PLAIN = { ...FULL, viewport: { ...FULL.viewport, isFullscreen: false } } as const;
const low = (bodyRows: number, bodyColumns = 100) => ({ ...FULL, props: { ...SEAT, bodyColumns, scroll: { offset: 0, bodyRows } } });

const BAKERY = { short: "7KpXw2R", name: "The bakery", day: "2026-12-30", wrong: "", asked: null };
const PAYMENTS = { short: "3wPaNDY", name: "How a payment arrives", day: "2027-01-04", wrong: "", asked: null };
/** With a link to ask. So many questions stand there, and so much is new. */
const asked = (questions: number, isNew = 0) => ({ ...BAKERY, asked: { questions, new: isNew } });

/** A computer from which somebody has sent two maps. Each call of the app waits until the test lets it go on. */
function computer(on: On) {
  const world = {
    maps: [PAYMENTS, BAKERY] as object[],
    ran: [] as { argv: readonly string[]; cwd: string | undefined }[],
    /** What the app complains about, when it does. */
    breaks: "",
    /** What Claude Code says when it can't start the app, or has stopped it. */
    refuses: "",
    waits: [] as (() => void)[],
    isSlow: false,
    commands: [] as object[],
    opened: [] as PaneOpenArgs[],
    closed: 0,
    /** The quiet lines above the prompt. Claude doesn't get them. */
    noted: [] as string[],
    goOn: async () => {
      world.waits.splice(0).forEach((go) => go());
      await Promise.resolve();
    },
  };
  on("session.start", (_, e) => ({ cwd: e.cwd }));
  on("prompt.submit", (_, e) => ({ text: e.text }) as never);
  on("command.register", (_, e) => (world.commands.push(e), { value: { command: "maps" } }) as never);
  on("ui.open", (_, e) => (world.opened.push(e), { value: { isPlaced: true } }));
  on("ui.close", () => ((world.closed += 1), { value: undefined }));
  on("ui.focus", { plugin: "*" }, () => ({}));
  on("ui.log", (_, e) => (world.noted.push(e.text), { value: undefined }));
  on("process.run", async (_, e) => {
    world.ran.push({ argv: e.argv, cwd: e.init?.cwd });
    if (world.isSlow) await new Promise<void>((go) => world.waits.push(go));
    if (world.refuses) return { deny: world.refuses };
    const stdout = e.argv.includes("--json") ? JSON.stringify({ maps: world.maps }) : "It is open in your browser.\n";
    return { value: { exitCode: world.breaks ? 1 : 0, stdout: world.breaks ? "" : stdout, stderr: world.breaks, isStdoutTruncated: false, isStderrTruncated: false } };
  });
  return world;
}

type Drawn = { drawn: () => Promise<RenderElement> };
type Node = string | { type?: string; props?: { width?: number; position?: string; label?: string }; children?: Node[] };
const wordsIn = (node: Node): string => {
  if (typeof node !== "object") return String(node ?? "");
  const words = node.children?.length ? node.children.map(wordsIn).join("") : (node.props?.label ?? "");
  return typeof node.props?.width === "number" ? words.slice(0, node.props.width).padEnd(node.props.width) : words;
};
/** What stands there, line by line. The first column of a map is the one of the arrow. */
async function lines(ui: Drawn): Promise<string[]> {
  return (((await ui.drawn()) as Node & object).children ?? []).map((row) => {
    if (typeof row !== "object" || !row.children?.some((part) => typeof part === "object" && part.type === "Button")) return wordsIn(row).trimEnd();
    const isArrow = (part: Node) => typeof part === "object" && part.props?.position === "absolute";
    const arrow = row.children.find(isArrow);
    return ((arrow ? wordsIn(arrow) : " ") + row.children.filter((part) => !isArrow(part)).map(wordsIn).join("")).trimEnd();
  });
}
const mapsIn = (all: string[]) => all.filter((line) => /^[> ] \d\. /.test(line));
/** The sign at the end of each map says that something is behind it. */
const withoutIt = (line: string) => line.replace(/ +\u25b8$/, "");

type Engine = { command: { run: (typed: never) => Promise<CommandRunResult> }; ui: { focus: (e: never) => Promise<object> } };
/** Somebody types it. The list comes a little later, because nobody has to wait for it. */
const type = ($: Engine) => $.command.run({ command: "maps" } as never);
const moveTo = ($: Engine, element: string) => $.ui.focus({ ...ITS, element, origin: { kind: "person" } } as never);
async function until(isSo: () => boolean | Promise<boolean>, what = () => "" as string | Promise<string>): Promise<void> {
  for (let left = 200; left > 0; left--) {
    if (await isSo()) return;
    await Promise.resolve();
  }
  throw new Error(`It never came. ${await what()}`);
}
/** What was only begun gets the time to go on. */
const ticks = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
const says = (ui: Drawn, words: string) => until(async () => (await lines(ui)).join("\n").includes(words), async () => `The last words were:\n${(await lines(ui)).join("\n")}`);
/** And waits for the list. */
async function typeAndWait($: Engine, ui: Drawn): Promise<CommandRunResult> {
  const said = await type($);
  await until(async () => !(await lines(ui)).join("\n").includes("Looking"));
  return said;
}

describe("the menu", () => {
  test("nothing of it is there before somebody has typed /maps, and it asks for nothing", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    expect([world.ran, world.opened]).toEqual([[], []]);
    expect(world.commands).toEqual([expect.objectContaining({ name: "maps", immediate: true, isTerminalOnly: true })]);
  });

  test("/maps opens a window that takes the keys, goes with Escape, and says nothing in the talk", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const said = await typeAndWait($, await $.ui.mount(FULL));
    expect([said.text, said.context]).toEqual([undefined, undefined]);
    expect(world.opened).toEqual([expect.objectContaining({ id: "maps", title: "Your maps", focus: true, closeOnEscape: true })]);
    expect(world.ran.map(({ argv }) => argv.slice(-2))).toEqual([["links", "--json"]]);
  });

  test("it reads from top to bottom, like the one of /model", async ($, on) => {
    computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    await moveTo($, "3wPaNDY");
    expect(await lines(ui)).toEqual([
      "Your maps",
      "Choose one, and it opens in your browser.",
      "",
      "> 1.  How a payment arrives   4 January 2027     \u25b8",
      "  2.  The bakery              30 December 2026   \u25b8",
      "",
      "\u2191/\u2193 to navigate \u00b7 enter or click to open \u00b7 \u2192 to share or delete \u00b7 esc to cancel",
    ]);
    await moveTo($, "7KpXw2R");
    expect(mapsIn(await lines(ui)).map((line) => line[0])).toEqual([" ", ">"]);
  });

  test("where somebody has asked something, that stands there in place of the day, and what is new is as bright as the name", async ($, on) => {
    const world = computer(on);
    world.maps = [asked(3, 2), { ...asked(3), short: "9Qm4TzA" }, { ...asked(1), short: "9Qm4TzB" }, { ...asked(0, 1), short: "9Qm4TzC" }, { ...asked(0), short: "9Qm4TzD" }, { ...asked(3, 2), short: "9Qm4TzE", wrong: "It isn't there now. Send it again." }];
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    expect(mapsIn(await lines(ui)).map((line) => withoutIt(line).slice("  1.  The bakery   ".length))).toEqual(["2 new", "3 questions", "1 question", "1 new", "30 December 2026", "It isn't there now"]);
    const dim = (await ui.findAll({ type: "Text" })).filter((text) => text.props.dimColor).map((text) => wordsIn(text as never).trim());
    expect([dim.includes("2 new"), dim.includes("3 questions"), dim.includes("30 December 2026")]).toEqual([false, true, true]);
  });

  test("the first map has the arrow from the start, so Enter is enough", async ($, on) => {
    computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    expect((await ui.findAll({ type: "Button" })).filter((b) => b.props.autoFocus).map((b) => b.props.label)).toEqual(["How a payment arrives"]);
  });

  test("the map that somebody chooses opens, and then the window is gone", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    world.isSlow = true;
    await ui.press({ key: "7KpXw2R" });
    await says(ui, "Opening it in your browser ...");
    expect(world.ran.at(-1)!.argv.slice(-3)).toEqual(["links", "7KpXw2R", "--open"]);
    expect(world.closed).toBe(0);
    await world.goOn();
    await until(() => world.closed === 1);
  });

  test("the maps of the last time stand there at once, and a new one comes a little later", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    world.isSlow = true;
    world.maps = [{ ...BAKERY, short: "9Qm4TzL", name: "A new one" }, ...world.maps];
    await type($);
    expect(mapsIn(await lines(ui))).toHaveLength(2);
    await world.goOn();
    await says(ui, "1.  A new one");
    expect(mapsIn(await lines(ui))).toHaveLength(3);
  });

  test("when it has looked twice, the first look doesn't take the place of the second one, also when it comes later", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    world.isSlow = true;
    await type($);
    await type($);
    await until(() => world.waits.length === 2);
    const [first, second] = world.waits.splice(0);
    world.maps = [{ ...BAKERY, short: "9Qm4TzL", name: "A new one" }, BAKERY];
    second!();
    await says(ui, "A new one");
    world.maps = [BAKERY];
    first!();
    await ticks();
    expect(mapsIn(await lines(ui))).toHaveLength(2);
  });

  test("while it looks for them the first time, it says so", async ($, on) => {
    const world = computer(on);
    world.isSlow = true;
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await type($);
    expect(await lines(ui)).toEqual(["Your maps", "Looking for your maps ...", "", "esc to cancel"]);
    await world.goOn();
    await says(ui, "The bakery");
  });

  test("what comes late changes nothing any more: somebody is opening another map since then", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    world.isSlow = true;
    await ui.press({ key: "7KpXw2R" });
    await ui.press({ key: "3wPaNDY" });
    await until(() => world.waits.length === 2);
    world.breaks = "No browser came for it.";
    world.waits.shift()!(); // only the first one
    for (let i = 0; i < 30; i++) expect((await lines(ui)).at(-1)).toBe("Opening it in your browser ...");
    world.breaks = "";
    await world.goOn();
    await until(() => world.closed === 1);
  });

  test("a list that comes late doesn't close what somebody is opening, and doesn't write over it", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    world.isSlow = true;
    await type($);
    await ui.press({ key: "7KpXw2R" });
    await until(() => world.waits.length === 2);
    world.waits.shift()!(); // the list
    for (let i = 0; i < 30; i++) expect((await lines(ui)).at(-1)).toBe("Opening it in your browser ...");
    expect(world.closed).toBe(0);
    await world.goOn();
    await until(() => world.closed === 1);
  });

  test("it goes when somebody goes on talking with Claude, and stays when a timer or a helper does", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    await typeAndWait($, await $.ui.mount(FULL));
    await $.prompt.submit({ text: "It is done", origin: { kind: "task-notification" } } as never);
    expect(world.closed).toBe(0);
    await $.prompt.submit({ text: "2 more things", origin: { kind: "composer" } } as never);
    expect(world.closed).toBe(1);
  });

  test("it says only what works: without full screen Claude Code hears no clicks, and after a word to Claude it has no keys", async ($, on) => {
    computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(PLAIN);
    await typeAndWait($, ui);
    expect((await lines(ui)).at(-1)).toBe("\u2191/\u2193 to navigate \u00b7 enter to open \u00b7 \u2192 to share or delete \u00b7 esc to cancel");
    await moveTo($, "7KpXw2R");
    await ui.redraw({ ...SEAT, isFocused: false });
    expect((await lines(ui)).slice(-3)).toEqual(["  2.  The bakery              30 December 2026   \u25b8", "", "/maps to choose one \u00b7 esc to cancel"]);
  });

  for (const surface of ["desktop", "vscode", "mobile"] as const) {
    test(`it is there only in a terminal, and not here: ${surface}`, async ($, on) => {
      const world = computer(on);
      await $.session.start({ ...START, surface });
      expect(world.commands).toEqual([]);
    });
  }
});

describe("whoever has sent many", () => {
  const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const many = (n: number) => Array.from({ length: n }, (_, i) => ({ short: `7KpXw2${LETTERS[i]}`, name: `Map ${i + 1}`, day: "2026-12-30", wrong: "" }));
  const names = async (ui: Drawn) => mapsIn(await lines(ui)).map((line) => /Map \d+/.exec(line)![0]);

  test("sees nine at a time, and below them the way to the next ones, as with more models", async ($, on) => {
    const world = computer(on);
    world.maps = many(20);
    await $.session.start(START);
    const ui = await $.ui.mount(low(20));
    await typeAndWait($, ui);
    expect(await names(ui)).toEqual(many(9).map(({ name }) => name));
    expect((await lines(ui)).slice(-3)).toEqual(["  \u25b8   More maps", "", expect.stringContaining("to navigate")]);
    await ui.press({ key: "more" });
    expect(await names(ui)).toEqual(many(18).slice(9).map(({ name }) => name));
    await ui.press({ key: many(11)[10]!.short });
    await until(() => world.closed === 1);
    expect(world.ran.at(-1)!.argv.slice(-3)).toEqual(["links", many(11)[10]!.short, "--open"]);
    await typeAndWait($, ui);
    expect((await names(ui))[0]).toBe("Map 1"); // it begins with the last ones that were sent, each time
    for (let i = 0; i < 2; i++) await ui.press({ key: "more" });
    expect([await names(ui), (await lines(ui)).at(-3)]).toEqual([["Map 19", "Map 20"], "  \u25b8   The first ones again"]);
    await ui.press({ key: "more" });
    expect((await names(ui))[0]).toBe("Map 1");
  });

  test("stays at the next ones when the list comes late, as long as they are still there", async ($, on) => {
    const world = computer(on);
    world.maps = many(20);
    await $.session.start(START);
    const ui = await $.ui.mount(low(20));
    await typeAndWait($, ui);
    for (const [now, first] of [[many(19), "Map 10"], [many(3), "Map 1"]] as const) {
      world.isSlow = true;
      await type($);
      await ui.press({ key: "more" });
      expect((await names(ui))[0]).toBe("Map 10");
      world.maps = now;
      await world.goOn();
      await until(async () => (await names(ui)).length !== 9 || (await lines(ui)).length !== 15 || world.waits.length === 0);
      for (let i = 0; i < 30; i++) await Promise.resolve();
      expect((await names(ui))[0]).toBe(first);
    }
  });

  test("in a low window the empty lines go first, and then there are fewer maps at a time", async ($, on) => {
    const world = computer(on);
    world.maps = many(20);
    await $.session.start(START);
    const ui = await $.ui.mount(low(6));
    await typeAndWait($, ui);
    expect((await lines(ui)).map((line) => line.trim().replace(/ {3}30.*/, ""))).toEqual(["Your maps", "1.  Map 1", "2.  Map 2", "3.  Map 3", "\u25b8   More maps", expect.stringContaining("to navigate")]);
    world.maps = many(2);
    await typeAndWait($, ui);
    expect((await lines(ui)).map((line) => line.trim().replace(/ {3}30.*/, ""))).toEqual(["Your maps", "1.  Map 1", "2.  Map 2", expect.stringContaining("to navigate")]);
  });

  test("it always fits into the room that it gets, or the arrows would move the page and not the arrow", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    for (const n of [0, 1, 2, 5, 9, 10, 24]) {
      world.maps = many(n);
      for (const [room, wide] of [[4, 100], [6, 100], [8, 40], [9, 100], [11, 100], [14, 100], [16, 30], [40, 60]] as const) {
        const ui = await $.ui.mount(low(room, wide));
        await typeAndWait($, ui);
        const seen: string[] = [];
        do {
          const all = await lines(ui);
          const high = all.length - 1 + Math.ceil(all.at(-1)!.length / wide); // only the last words may need more than one line
          if (high > room) throw new Error(`${n} maps in ${room} lines of ${wide}: ${high}\n${all.join("\n")}`);
          seen.push(...(await names(ui)));
          if (!all.some((line) => line.includes("More maps"))) break;
          await ui.press({ key: "more" });
        } while (seen.length < 50);
        expect(seen).toEqual(many(n).map(({ name }) => name)); // each of them once, and in order
        await ui.unmount();
      }
    }
  });

  test("in a narrow window the days are left out, because they stand behind the sign, too", async ($, on) => {
    computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(low(14, 50));
    await typeAndWait($, ui);
    expect(mapsIn(await lines(ui))).toEqual(["  1.  How a payment arrives   \u25b8", "  2.  The bakery              \u25b8"]);
    await ui.unmount();
    const wider = await $.ui.mount(low(14, 51)); // as soon as the names fit beside them, they are there
    await typeAndWait($, wider);
    expect(mapsIn(await lines(wider))[1]).toBe("  2.  The bakery              30 December 2026   \u25b8");
  });

  test("a name that is too long is cut, and the days stand below each other", async ($, on) => {
    const world = computer(on);
    world.maps = [{ ...BAKERY, name: "Who may open the meeting rooms, and what happens when two people want the same one" }, { ...BAKERY, short: "9Qm4TzL", name: "\u4ed5\u4e8b\u306e\u5730\u56f3" }];
    await $.session.start(START);
    const ui = await $.ui.mount(low(14, 60));
    await typeAndWait($, ui);
    const [first, second] = mapsIn(await lines(ui));
    expect(first).toBe("  1.  Who may open the meeting rooms   30 December 2026   \u25b8");
    expect(first!.length).toBe(60 - 1); // the sign has an empty place behind it, so it is easier to hit
    expect(second!.indexOf("30 December")).toBe(first!.indexOf("30 December"));
    world.maps = world.maps.slice(1);
    await typeAndWait($, ui);
    const boxes = await ui.findAll({ type: "Box" });
    expect(boxes.some((box) => box.props.width === 10)).toBe(true); // five signs, and each of them is two wide
  });
});

describe("behind a map, where the right arrow leads, and a click on the sign at its end", () => {
  const behind = async ($: Engine, ui: Drawn & { press: (what: { key: string }) => Promise<unknown> }, short = "7KpXw2R") => {
    await typeAndWait($, ui);
    await ui.press({ key: `behind ${short}` });
  };
  const HOW = "\u2191/\u2193 to navigate \u00b7 enter or click to choose \u00b7 \u2190 back \u00b7 esc to cancel";

  test("stands what else can be done with it, and which one it is", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await behind($, ui);
    expect(await lines(ui)).toEqual(["The bakery", "Sent on 30 December 2026.", "", "> 1.  Copy a link to read", "  2.  Copy a link to read and ask questions", "  3.  Delete this map", "", HOW]);
    expect((await ui.findAll({ type: "Button" })).filter((b) => b.props.autoFocus).map((b) => b.props.label)).toEqual(["Copy a link to read"]);
    expect([world.ran.length, world.closed]).toEqual([1, 0]); // nothing has happened yet
  });

  test("the link is copied, and then the window is gone. One quiet line says so, and shows no link", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await behind($, ui);
    world.isSlow = true;
    await ui.press({ key: "copy" });
    await says(ui, "Copying the link ...");
    expect(world.ran.at(-1)!.argv.slice(-3)).toEqual(["links", "7KpXw2R", "--copy"]);
    expect([world.closed, world.noted]).toEqual([0, []]);
    await world.goOn();
    await until(() => world.closed === 1);
    await until(() => world.noted.length === 1);
    expect(world.noted).toEqual(['The link is copied. Whoever has it can read "The bakery".']);
  });

  test("so is the link with which people can also ask, whether there is one already or not", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    for (const [i, map] of [BAKERY, asked(3)].entries()) {
      world.maps = [map];
      await behind($, ui);
      await ui.press({ key: "ask" });
      await until(() => world.noted.length === i + 1);
      expect(world.ran.at(-1)!.argv.slice(-4)).toEqual(["links", "7KpXw2R", "--copy", "--to-ask"]);
      expect([world.closed, world.noted.at(-1)]).toEqual([i + 1, 'The link is copied. Whoever has it can read "The bakery", and ask and answer there.']);
    }
  });

  test("where somebody can ask, it says what stands there, and that link can be thrown away", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    for (const [map, says] of [
      [asked(3, 2), " 3 questions are open there. 2 things are new since you have opened it last."],
      [asked(1, 1), " 1 question is open there. 1 thing is new since you have opened it last."],
      [asked(2), " 2 questions are open there."],
      [asked(0, 1), " No question is open there. 1 thing is new since you have opened it last."],
      [asked(0), ""],
    ] as const) {
      world.maps = [map];
      await behind($, ui);
      expect((await lines(ui)).slice(0, -2)).toEqual(["The bakery", `Sent on 30 December 2026.${says}`, "", "> 1.  Copy a link to read", "  2.  Copy a link to read and ask questions", "  3.  Throw away the link to ask", "  4.  Delete this map"]);
    }
  });

  test("before it throws that link away, it asks once more, and says what goes with it. The map stays there", async ($, on) => {
    const world = computer(on);
    world.maps = [asked(3, 2), { ...asked(1), short: "9Qm4TzL", name: "Another one" }];
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await behind($, ui);
    await ui.press({ key: "throw" });
    expect(await lines(ui)).toEqual(['Throw away the link to ask at "The bakery"?', "Nobody can ask with it any more, and its 3 questions are gone. The map and the link to read stay.", "", "> 1.  No, keep it", "  2.  Yes, throw it away", "", HOW]);
    await ui.press({ key: "keep" });
    expect((await lines(ui))[5]).toBe("> 3.  Throw away the link to ask"); // where they came from
    expect(world.ran.map(({ argv }) => argv.at(-1))).toEqual(["--json"]);
    await ui.press({ key: "throw" });
    world.isSlow = true;
    await ui.press({ key: "really" });
    await says(ui, "Throwing it away ...");
    expect(world.ran.at(-1)!.argv.slice(-4)).toEqual(["take-back", "7KpXw2R", "--to-ask", "--yes"]);
    await world.goOn();
    await until(() => world.closed === 1);
    await until(() => world.noted.length === 1);
    expect(world.noted).toEqual(['The link to ask at "The bakery" is thrown away. The link to read still opens the map.']);
    await type($); // the app hasn't answered yet
    expect(mapsIn(await lines(ui)).map(withoutIt)).toEqual(["  1.  The bakery    30 December 2026", "  2.  Another one   1 question"]);
    await ui.press({ key: "behind 7KpXw2R" });
    expect((await lines(ui)).join("\n")).not.toContain("Throw away");
  });

  test("a list that was looked up just before that doesn't bring the thrown link back", async ($, on) => {
    const world = computer(on);
    world.maps = [asked(3)];
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    world.isSlow = true;
    await type($); // it looks for the list, and that takes a while
    await until(() => world.waits.length === 1);
    const comesLate = world.waits.splice(0)[0]!;
    await ui.press({ key: "behind 7KpXw2R" });
    await ui.press({ key: "throw" });
    await ui.press({ key: "really" });
    await until(() => world.waits.length === 1);
    await world.goOn();
    await until(() => world.closed === 1);
    comesLate();
    await ticks();
    await type($);
    expect(mapsIn(await lines(ui)).map(withoutIt)).toEqual(["  1.  The bakery   30 December 2026"]);
  });

  test("where nothing was asked, it says only that nobody can ask any more. And when it doesn't work, the link is still there", async ($, on) => {
    const world = computer(on);
    world.maps = [asked(0)];
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await behind($, ui);
    await ui.press({ key: "throw" });
    expect((await lines(ui))[1]).toBe("Nobody can ask with it any more. The map and the link to read stay.");
    world.breaks = "The hub can't be reached.";
    await ui.press({ key: "really" });
    await says(ui, "The hub can't be reached.");
    expect([world.closed, world.noted]).toEqual([0, []]);
    await ui.press({ key: "keep" });
    expect((await lines(ui)).join("\n")).toContain("Throw away the link to ask");
  });

  test("before it deletes a map, it asks once more, and the first answer is no", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await behind($, ui);
    await ui.press({ key: "delete" });
    expect(await lines(ui)).toEqual(['Delete "The bakery"?', "Nobody can open it with its link any more. The files of the map stay in their folder.", "", "> 1.  No, keep it", "  2.  Yes, delete it", "", HOW]);
    expect((await ui.findAll({ type: "Button" })).filter((b) => b.props.autoFocus).map((b) => b.props.label)).toEqual(["No, keep it"]);
    await ui.press({ key: "keep" });
    expect((await lines(ui)).slice(0, 6)).toEqual(["The bakery", "Sent on 30 December 2026.", "", "  1.  Copy a link to read", "  2.  Copy a link to read and ask questions", "> 3.  Delete this map"]);
    expect(world.ran.map(({ argv }) => argv.at(-1))).toEqual(["--json"]);
  });

  test("after the yes it is deleted, and gone from the list without a new look", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await behind($, ui);
    await ui.press({ key: "delete" });
    world.isSlow = true;
    await ui.press({ key: "really" });
    await says(ui, "Deleting it ...");
    expect(world.ran.at(-1)!.argv.slice(-3)).toEqual(["take-back", "7KpXw2R", "--yes"]);
    await world.goOn();
    await until(() => world.closed === 1);
    await until(() => world.noted.length === 1);
    expect(world.noted).toEqual(['"The bakery" is deleted. Its link opens nothing any more.']);
    await type($); // the app hasn't answered yet
    expect(mapsIn(await lines(ui)).map(withoutIt)).toEqual(["  1.  How a payment arrives   4 January 2027"]);
    await world.goOn(); // and the app had looked just before it was gone
    await ticks();
    expect(mapsIn(await lines(ui)).map(withoutIt)).toEqual(["  1.  How a payment arrives   4 January 2027"]);
  });

  test("when it can't be deleted or copied, the window stays, says why, and the map is still there", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await behind($, ui);
    world.breaks = "No program here could copy it.";
    await ui.press({ key: "copy" });
    await says(ui, "No program here could copy it.");
    await ui.press({ key: "delete" });
    expect((await lines(ui)).at(-1)).toBe(HOW); // what went wrong before has nothing to do with it
    world.breaks = "The hub can't be reached.";
    await ui.press({ key: "really" });
    await says(ui, "The hub can't be reached.");
    expect([world.closed, world.noted]).toEqual([0, []]);
    world.breaks = "";
    await typeAndWait($, ui); // and /maps begins at the list again
    expect(mapsIn(await lines(ui))).toHaveLength(2);
  });

  test("a map that isn't there any more says so there, and can be deleted", async ($, on) => {
    const world = computer(on);
    world.maps = [{ ...BAKERY, wrong: "It isn't there now. Either it never arrived, or nobody has opened it for two years." }];
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await behind($, ui);
    expect((await lines(ui)).slice(0, 2)).toEqual(["The bakery", "Sent on 30 December 2026. It isn't there now. Either it never arrived, or nobody has opened it for two years."]);
  });

  test("the way with the arrow keys leads from map to map, and never to the signs", async ($, on) => {
    computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    await moveTo($, "3wPaNDY");
    const at = async () => mapsIn(await lines(ui)).findIndex((line) => line.startsWith(">")) + 1;
    expect(await at()).toBe(1);
    await moveTo($, "behind 3wPaNDY"); // down from the first one: the sign comes next in the row, and the arrow goes on to the second map
    expect(await at()).toBe(2);
    await moveTo($, "behind 7KpXw2R"); // down from the last one
    expect(await at()).toBe(1);
    await moveTo($, "behind 7KpXw2R"); // up from the first one
    expect(await at()).toBe(2);
    await moveTo($, "behind 3wPaNDY"); // and up again
    expect(await at()).toBe(1);
  });

  test("a list that comes late changes nothing there, unless the map is gone", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    for (const [now, first] of [[[PAYMENTS, BAKERY], "The bakery"], [[PAYMENTS], "Your maps"]] as const) {
      world.isSlow = true;
      await type($);
      await ui.press({ key: "behind 7KpXw2R" });
      world.maps = [...now];
      await world.goOn();
      await ticks();
      expect((await lines(ui))[0]).toBe(first);
    }
  });

  test("it fits into a low window too: the empty lines go first, and what a yes means stays the longest", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    for (const map of [BAKERY, asked(3, 2)]) {
      world.maps = [map];
      for (const [room, wide] of [[4, 100], [5, 100], [6, 100], [4, 75], [5, 40], [6, 60], [6, 45], [8, 45], [16, 30]] as const) { // 6 is what a terminal of 24 lines has
        const isTiny = room < 6 && wide < 100;
        const ui = await $.ui.mount(low(room, wide));
        await behind($, ui);
        for (const what of ["read", "delete", ...(map.asked ? ["throw"] : [])]) {
          if (what !== "read") await ui.press({ key: what });
          const all = await lines(ui);
          const high = all.reduce((sum, line, i) => sum + (i === 0 && !/^[> ] \d\. /.test(line) ? 1 : Math.max(1, Math.ceil(line.length / wide))), 0); // the name of the map is cut, and the others break
          if (high > room) throw new Error(`${what} in ${room} lines of ${wide}: ${high}\n${all.join("\n")}`);
          expect(all.filter((line) => /^[> ] \d\. /.test(line))).toHaveLength(what !== "read" ? 2 : map.asked ? 4 : 3);
          if (what !== "read" && !isTiny) expect(all.join("\n")).toMatch(/Nobody can (?:open it|ask) with it/);
          if (room > 5) expect(all[0]).toMatch(/The bakery/);
          const keysFit = what === "read" ? wide === 100 && room >= (map.asked ? 6 : 5) : wide === 75; // there it is the keys, and here what a yes means has no room any more
          if (keysFit) expect(all.join("\n")).toContain("esc to cancel");
          if (what !== "read") await ui.press({ key: "keep" });
        }
        await ui.unmount();
      }
    }
    expect(world.closed).toBe(0);
  });

  test("what the app says stands there also when there is hardly any room, and then the name of the map goes", async ($, on) => {
    const world = computer(on);
    world.maps = [asked(3, 2)];
    await $.session.start(START);
    for (const room of [5, 4]) {
      const ui = await $.ui.mount(low(room));
      world.breaks = "";
      await behind($, ui);
      world.breaks = "The hub can't be reached.";
      await ui.press({ key: "copy" });
      await says(ui, "The hub can't be reached.");
      expect((await lines(ui)).map((line) => line.trim().slice(0, 25))).toEqual(["> 1.  Copy a link to read", "2.  Copy a link to read a", "3.  Throw away the link t", "4.  Delete this map", "The hub can't be reached."]);
      await ui.unmount();
    }
  });
});

describe("when something is wrong", () => {
  test("whoever hasn't sent a map reads how that goes", async ($, on) => {
    const world = computer(on);
    world.maps = [];
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    expect(await lines(ui)).toEqual(["Your maps", "You haven't sent a map yet. /system-map:link sends one.", "", "esc to cancel"]);
  });

  test("a map that is gone says so in place of its day", async ($, on) => {
    const world = computer(on);
    world.maps = [{ ...BAKERY, wrong: "It isn't there now. Either it never arrived, or nobody has opened it for two years." }];
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    expect(mapsIn(await lines(ui))).toEqual(["  1.  The bakery   It isn't there now   \u25b8"]);
  });

  test("when a map doesn't open, the window stays and says why, without what npm says around it", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    world.breaks = "npm warn something old\r\nnpm notice a new npm\r\n\r\nNo browser came for it. This shows its link.\r\n";
    await ui.press({ key: "3wPaNDY" });
    await says(ui, "No browser came for it. This shows its link.");
    expect([mapsIn(await lines(ui)).length, world.closed]).toEqual([2, 0]);
    world.breaks = "";
    await typeAndWait($, ui);
    expect((await lines(ui)).join("\n")).not.toContain("No browser");
  });

  for (const [how, what, plain] of [
    ["breaks", "npm error code ENOTFOUND\nnpm error network request to https://registry.npmjs.org/system-map-wiki failed", "npm couldn't bring the app. Is this computer online?"],
    ["refuses", "$.process.run(npx) failed to start: ENOENT: Command 'npx' not found or is in an unsafe location (current directory)", "This needs Node.js, and it isn't here. You find it at nodejs.org."],
    ["refuses", "$.process.run(npx) aborted: still running after 120000ms", "This took too long. Try it again."],
    ["breaks", "The hub at systemmapwiki.me can't be reached.\r\n", "The hub at systemmapwiki.me can't be reached."],
    ["breaks", " \n", "That didn't work, and nobody said why."],
  ] as const) {
    test(`it is said in plain words: ${plain}`, async ($, on) => {
      const world = computer(on);
      world[how] = what;
      await $.session.start(START);
      const ui = await $.ui.mount(FULL);
      await typeAndWait($, ui);
      expect(await lines(ui)).toEqual(["Your maps", plain, "", "esc to cancel"]);
    });
  }

  test("the maps of the last time stay there when the hub can't be reached", async ($, on) => {
    const world = computer(on);
    await $.session.start(START);
    const ui = await $.ui.mount(FULL);
    await typeAndWait($, ui);
    world.breaks = "The hub can't be reached.";
    await type($);
    await says(ui, "can't be reached");
    expect(mapsIn(await lines(ui))).toHaveLength(2);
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
    expect(mapsIn(await lines(ui)).map(withoutIt)).toEqual(["  1.  The bakery   30 December 2026"]);
  });
});
