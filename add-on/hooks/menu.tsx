// The menu in Claude Code's terminal. /maps shows the maps that somebody has sent, and the one that they choose opens in their browser. Claude has no part in it.
// It looks like the one behind /model, and is gone when they have chosen.
// What it knows comes from two commands of the app, and neither of them says a link. So there is never a key in here.

import { atom, read, update } from "claude-code";
import type { EngineInterface, Register } from "claude-code";
import type { Menu, SentMap } from "../types";

const APP = ["npx", "-y", "--prefix", ".", "system-map-wiki@0.2.0"];
const WINDOW = { component: "Pane", requestId: "maps" } as const;
const NONE_YET = "You haven't sent a map yet. /system-map:link sends one.";
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const; // somebody opens a map with one key
const SHORT = /^[1-9A-HJ-NP-Za-km-z]{7}$/;
const MONTHS = "January February March April May June July August September October November December".split(" ");
/** Signs that a terminal draws twice as wide as a letter. */
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}/u;

const menu = atom({ plugin: "system-map", key: "menu" } as const, { maps: [], from: 0, at: "", says: "" } as Menu);
const change = ($: EngineInterface, how: (now: Menu) => Partial<Menu>) => update($, menu, (now) => ({ ...now, ...how(now) }));

// Whoever has waited and finds a higher number does nothing any more: somebody has chosen something else since then.
let turn = 0;
/** The maps that stand there right now, so a digit opens the one that it stands beside. */
let shown: readonly SentMap[] = [];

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

/** Looks whether something is new. Until then, the maps of the last time stand there. */
async function look($: EngineInterface, mine: number): Promise<void> {
  const found: Partial<Menu> = await app($, "links", "--json").then(mapsIn).then((maps) => ({ maps, says: maps.length ? "" : NONE_YET }), (error) => ({ says: why(error) }));
  if (mine === turn) await change($, ({ from }) => ({ ...found, from: from < (found.maps?.length ?? Infinity) ? from : 0 }));
}

async function open($: EngineInterface, short: string): Promise<void> {
  const mine = (turn += 1);
  await change($, () => ({ says: "Opening it in your browser ..." }));
  void $.ui.focus({ requestId: WINDOW.requestId, key: short }).catch(() => {}); // after a digit, the arrow has to come along
  const says = await app($, "links", short, "--open").then(() => "", why);
  if (mine !== turn) return;
  if (says) await change($, () => ({ says }));
  else await close($);
}

const close = ($: EngineInterface) => $.ui.close({ id: WINDOW.requestId });

/** "2026-12-30" as people write it. */
function inWords(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month! - 1]} ${year}`;
}

const widthOf = (text: string) => [...text].reduce((sum, sign) => sum + (WIDE.test(sign) ? 2 : 1), 0);

/** Never fewer lines than a terminal needs for it. */
const linesOf = (text: string, columns: number) => (widthOf(text) <= columns ? 1 : Math.ceil(widthOf(text) / Math.max(1, columns - 10)));

/** How many maps fit, and whether there is room for the empty lines. When not all of it fits, the arrow keys would move the page and not the arrow. */
function fitting(maps: number, lines: number): { fit: number; isAiry: boolean } {
  const isAiry = lines - 3 >= Math.min(maps, 5);
  const left = isAiry ? lines - 3 : lines;
  return { isAiry, fit: Math.max(1, maps <= Math.min(left, DIGITS.length) ? maps : Math.min(left - 1, DIGITS.length)) }; // one line leads to the next ones
}

export const register: Register = (on) => {
  on("session.start", async ($, e, next) => {
    if (e.surface === "terminal") await $.command.register({ name: "maps", description: "Shows the maps that you have sent, and opens one", immediate: true, isTerminalOnly: true });
    return next(e);
  });

  on("command.run", { command: "maps" }, async ($) => {
    const mine = (turn += 1);
    await change($, ({ maps }) => ({ from: 0, at: "", says: maps.length ? "" : "Looking for your maps ..." }));
    await $.ui.open({ id: WINDOW.requestId, title: "Your maps", focus: true, closeOnEscape: true, rows: 15, columns: 64 });
    void look($, mine);
    return {};
  });

  on("ui.focus", WINDOW, async ($, e, next) => {
    const went = await next(e);
    if (!("deny" in went)) await change($, () => ({ at: e.element ?? "" }));
    return went;
  });

  // One without a map does nothing. Otherwise it would land in the line where somebody writes to Claude.
  on("ui.key", { ...WINDOW, key: DIGITS }, async ($, e) => {
    const map = shown[Number(e.key) - 1];
    if (map) void open($, map.short);
    return {};
  });

  // Whoever goes on talking with Claude is done with it.
  on("prompt.submit", { origin: { kind: "composer" } }, async ($, e, next) => {
    await close($);
    return next(e);
  });

  on("ui.render", WINDOW, async ($, e, next) => {
    if (e.surface !== "terminal") return next(e);
    const { maps, from, at, says } = await read($, menu);
    const { Box, Button, Text } = $.ui.resolve(e);
    const { isFocused, bodyColumns, scroll } = e.props;
    if (!maps.length)
      return (
        <Box flexDirection="column">
          <Text bold>Your maps</Text>
          <Text>{says}</Text>
          <Text> </Text>
          <Text dimColor>esc to cancel</Text>
        </Box>
      );

    const enter = e.viewport?.isFullscreen === false ? "enter" : "enter or click"; // Claude Code hears the mouse only in full screen
    const last = says || `${isFocused ? `\u2191/\u2193 to navigate \u00b7 ${enter} to open` : "/maps to choose one"} \u00b7 esc to cancel`;
    const { fit, isAiry } = fitting(maps.length, scroll.bodyRows - 1 - linesOf(last, bodyColumns));
    shown = maps.slice(from, from + fit);
    const wide = Math.min(Math.max(...shown.map(({ name }) => widthOf(name))), Math.max(18, bodyColumns - 26)); // the number and the longest day stand beside it
    /** The engine draws a bar in front of the line that has the keys. The arrow stands on it, as in all lists of Claude Code. */
    const arrow = (key: string) => isFocused && at === key && <Box position="absolute" left={0} top={0}><Text color="suggestion">{">"}</Text></Box>;
    const color = (key: string) => (isFocused && at === key ? { color: "suggestion" } : {});
    return (
      <Box flexDirection="column">
        <Text bold>Your maps</Text>
        {isAiry && <Text dimColor wrap="truncate">Choose one, and it opens in your browser.</Text>}
        {isAiry && <Text> </Text>}
        {shown.map(({ short, name, day, wrong }, i) => (
          <Box key={`at ${short}`}>
            <Button key={short} plain label={name} {...(i === 0 && { autoFocus: true })} onPress={() => void open($, short)}>
              <Box>
                <Text dimColor>{` ${i + 1}.  `}</Text>
                <Box width={wide}>
                  <Text {...color(short)} wrap="truncate">{name}</Text>
                </Box>
                <Text dimColor wrap="truncate">{`   ${wrong ? wrong.split(". ")[0] : inWords(day)}`}</Text>
              </Box>
            </Button>
            {arrow(short)}
          </Box>
        ))}
        {maps.length > fit && (
          <Box key="at more">
            <Button key="more" plain label="More maps" onPress={() => change($, () => ({ from: from + fit < maps.length ? from + fit : 0 }))}>
              <Box>
                <Text dimColor>{" \u25b8   "}</Text>
                <Text {...color("more")}>{from + fit < maps.length ? "More maps" : "The first ones again"}</Text>
              </Box>
            </Button>
            {arrow("more")}
          </Box>
        )}
        {isAiry && <Text> </Text>}
        <Text dimColor={says === ""}>{last}</Text>
      </Box>
    );
  });
};
