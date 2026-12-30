// The menu in Claude Code's terminal. /maps shows the maps that somebody has sent, and a click opens one in their browser. Claude has no part in it.
// What the menu knows comes from two commands of the app, and neither of them says a link. So there is never a key in here.

import { atom, read, update } from "claude-code";
import type { EngineInterface, Register } from "claude-code";
import type { Menu, SentMap } from "../types";

const APP = ["npx", "-y", "--prefix", ".", "system-map-wiki@0.2.0"];
const NONE_YET = "You haven't sent a map yet. /system-map:link sends one.";
const DIGITS = 9; // somebody opens a map with one key
const SHORT = /^[1-9A-HJ-NP-Za-km-z]{7}$/;
const MONTHS = "January February March April May June July August September October November December".split(" ");

const menu = atom({ plugin: "system-map", key: "menu" } as const, { shows: "nothing", maps: [], from: 0, says: "" } as Menu);
const change = ($: EngineInterface, how: (now: Menu) => Partial<Menu>) => update($, menu, (now) => ({ ...now, ...how(now) }));

// Whoever has waited and finds a higher number does nothing any more: somebody has clicked on something else since then.
let turn = 0;

/** What the app says. It runs in the folder of this add-on, so no project can put a program of its own in the place of ours. */
async function app($: EngineInterface, ...behind: string[]): Promise<string> {
  const { exitCode, stdout, stderr } = await $.process.run([...APP, ...behind], { cwd: $.plugin.root, timeoutMs: 120_000 }); // the first time, npx has to get the app
  if (exitCode === 0) return stdout;
  throw new Error(stderr);
}

/** The app says in plain words what is wrong. What Claude Code and npm say when the app can't even start, nobody has to read. */
function why(error: unknown): string {
  const said = error instanceof Error ? error.message : String(error);
  if (/failed to start/.test(said)) return "This needs Node.js, and it isn't here. You find it at nodejs.org.";
  if (/still running after/.test(said)) return "This took too long. Try it again.";
  if (/^npm err/im.test(said)) return "npm couldn't bring the app. Is this computer online?";
  return said.split(/\r?\n/).find((line) => line.trim() && !/^npm (?:notice|warn)/i.test(line)) ?? "That didn't work, and nobody said why.";
}

function mapsIn(says: string): SentMap[] {
  const { maps } = JSON.parse(says) as { maps: SentMap[] };
  return maps.filter(({ short }) => SHORT.test(short)); // it goes into a command
}

/** Shows the maps of the last time at once, and looks whether something is new. */
async function show($: EngineInterface): Promise<void> {
  const mine = (turn += 1);
  await change($, ({ maps }) => ({ shows: "list", from: 0, says: maps.length ? "" : "Looking for your maps ..." }));
  const found: Partial<Menu> = await app($, "links", "--json").then(mapsIn).then((maps) => ({ maps, says: maps.length ? "" : NONE_YET }), (error) => ({ says: why(error) }));
  if (mine === turn) await change($, ({ from }) => ({ ...found, from: from < (found.maps?.length ?? Infinity) ? from : 0 }));
}

async function open($: EngineInterface, { short, name }: SentMap): Promise<void> {
  const mine = (turn += 1);
  await change($, () => ({ shows: "button", says: `Opening "${name}" in your browser ...` }));
  const says = await app($, "links", short, "--open").then(() => "", why);
  if (mine === turn) await change($, () => ({ says }));
}

async function close($: EngineInterface): Promise<void> {
  turn += 1;
  await change($, () => ({ shows: "button", says: "" }));
}

async function hide($: EngineInterface): Promise<void> {
  turn += 1;
  await $.store.delete("hasButton");
  await change($, () => ({ shows: "nothing", says: "" }));
  $.ui.toast("Hidden. /maps brings it back.");
}

/** "2026-12-30" as people write it. */
function inWords(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month! - 1]} ${year}`;
}

const cut = (name: string, most: number) => ([...name].length > most ? `${[...name].slice(0, most - 3).join("")}...` : name);

export const register: Register = (on) => {
  on("session.start", async ($, e, next) => {
    if (e.surface === "terminal") {
      await $.command.register({ name: "maps", description: "Opens a menu with the maps that you have sent", immediate: true, isTerminalOnly: true });
      // Whoever has opened the menu once finds its button there again, until they hide it.
      const hasButton = (await $.store.get("hasButton")) === true;
      await change($, ({ shows }) => ({ shows: hasButton && shows === "nothing" ? "button" : shows, says: "" }));
    }
    return next(e);
  });

  on("command.run", { command: "maps" }, async ($) => {
    await $.store.set("hasButton", true);
    void show($);
    return {};
  });

  // While the list is open, a digit opens a map. So it closes when somebody goes on talking with Claude.
  on("prompt.submit", async ($, e, next) => {
    if ((await read($, menu)).shows === "list") await close($);
    return next(e);
  });

  // Escape closes it too, and does nothing else then: whatever Claude is working on goes on.
  on("ui.key", { key: "escape" }, async ($, e, next) => {
    if ((await read($, menu)).shows !== "list") return next(e);
    await close($);
    return {};
  });

  on("ui.render", { component: "AbovePrompt" }, async ($, e, next) => {
    const { shows, maps, from, says } = await read($, menu);
    if (e.surface !== "terminal" || e.props.hasSurvey || shows === "nothing") return next(e);
    const isOpen = shows === "list";
    const getsClicks = e.viewport?.isFullscreen !== false; // Claude Code hears the mouse only in full screen
    if (!isOpen && !getsClicks && says === "") return next(e); // a button that nobody can click

    const { Box, Button, Text } = $.ui.resolve(e);
    const most = Math.max(16, e.props.bodyColumns - 28);
    const fit = Math.max(1, Math.min(DIGITS, e.props.maxRows - 3)); // the button stays in sight below them, and so does a row of another add-on
    const how = getsClicks ? "Click a map, or type its number" : "Type the number of a map. Esc closes this";
    return (
      <Box flexDirection="column">
        {isOpen &&
          maps.slice(from, from + fit).map((map, i) => (
            <Button key={map.short} plain hotkey={String(i + 1)} onPress={() => void open($, map)}>
              {cut(map.name, most)}
              <Text dimColor>{`  ${map.wrong ? map.wrong.split(". ")[0] : inWords(map.day)}`}</Text>
            </Button>
          ))}
        <Box gap="sm">
          <Button key="maps" label={isOpen ? "Maps \u25bc" : "Maps \u25b2"} variant="primary" onPress={() => (isOpen ? close($) : void show($))} />
          {isOpen && maps.length > fit && <Button key="more" label="More" onPress={() => change($, () => ({ from: from + fit < maps.length ? from + fit : 0 }))} />}
          {isOpen && <Button key="hide" label="Hide" onPress={() => hide($)} />}
          {says !== "" && <Text>{says}</Text>}
          {isOpen && says === "" && <Text dimColor>{how}</Text>}
        </Box>
      </Box>
    );
  });
};
