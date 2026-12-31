// The menu in Claude Code's terminal. /maps shows the maps that somebody has sent, and the one that they choose opens in their browser. The right arrow leads
// to what else can be done with it: copy a link to it, throw away its link to ask, or delete it. Claude has no part in any of that.
// It looks like the one behind /model, and is gone when they have chosen.
// The app does all of it, and tells this menu no link. So there is never a key in here.

import { atom, read, update } from "claude-code";
import type { EngineInterface, Register } from "claude-code";
import type { Menu, SentMap } from "../types";

const APP = ["npx", "-y", "--prefix", ".", "system-map-wiki@0.2.0"];
const WINDOW = { component: "Pane", requestId: "maps" } as const;
const NONE_YET = "You haven't sent a map yet. /system-map:link sends one.";
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const; // somebody opens a map with one key
const LEADS_ON = "\u25b8";
/** The sign at the end of a map has this in front of its short name. */
const BEHIND = "behind ";
const SHORT = /^[1-9A-HJ-NP-Za-km-z]{7}$/;
const MONTHS = "January February March April May June July August September October November December".split(" ");
/** Signs that a terminal draws twice as wide as a letter. */
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}/u;

const menu = atom({ plugin: "system-map", key: "menu" } as const, { maps: [], from: 0, its: "", asks: "", at: "", says: "" } as Menu);
const change = ($: EngineInterface, how: (now: Menu) => Partial<Menu>) => update($, menu, (now) => ({ ...now, ...how(now) }));

// Whoever has waited and finds a higher number says nothing any more, and closes nothing: somebody has chosen something else since then.
let turn = 0;
let looks = 0;
/** What can be chosen right now, line by line, so a digit does what it stands beside. */
let lines: readonly string[] = [];
/** Deleted from here. The app can have looked for the list just before that. */
const gone = new Set<string>();

/** What can be done with one map, or the question whether it should really go. Each line has a key, and what it says. */
type Page = { title: string; words: string; lines: readonly (readonly [key: string, says: string])[] };

/** What the app says. It runs in the folder of this add-on, so no project can put a program of its own in the place of ours. */
async function app($: EngineInterface, behind: readonly string[]): Promise<string> {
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
  return maps.filter(({ short }) => SHORT.test(short) && !gone.has(short)); // it goes into a command
}

/** Looks whether something is new. Until then, the maps of the last time stand there. */
async function look($: EngineInterface): Promise<void> {
  const [mine, before] = [(looks += 1), turn];
  const found: Partial<Menu> = await app($, ["links", "--json"]).then(mapsIn).then((maps) => ({ maps, says: "" }), (error) => ({ says: why(error) }));
  if (mine !== looks) return;
  await change($, (now) => ({ ...found, from: now.from < (found.maps?.length ?? Infinity) ? now.from : 0, ...(before !== turn && { says: now.says }) }));
}

/** What the app does with a map, what stands there meanwhile, and the quiet line above the prompt when it is done. Claude doesn't get that line. */
const DOES = {
  open: { command: (short: string) => ["links", short, "--open"], meanwhile: "Opening it in your browser ...", done: () => "" },
  copy: { command: (short: string) => ["links", short, "--copy"], meanwhile: "Copying the link ...", done: (name: string) => `The link is copied. Whoever has it can read "${name}".` },
  ask: { command: (short: string) => ["links", short, "--copy", "--to-ask"], meanwhile: "Copying the link ...", done: (name: string) => `The link is copied. Whoever has it can read "${name}", and ask and answer there.` },
  throw: { command: (short: string) => ["take-back", short, "--to-ask", "--yes"], meanwhile: "Throwing it away ...", done: (name: string) => `The link to ask at "${name}" is thrown away. The link to read still opens the map.` },
  delete: { command: (short: string) => ["take-back", short, "--yes"], meanwhile: "Deleting it ...", done: (name: string) => `"${name}" is deleted. Its link opens nothing any more.` },
};

/** Then the menu is gone. When it didn't work, it stays there and says why. */
async function run($: EngineInterface, what: keyof typeof DOES, { short, name }: SentMap): Promise<void> {
  const mine = (turn += 1);
  const { command, meanwhile, done } = DOES[what];
  await change($, () => ({ says: meanwhile }));
  pointAt($, what === "open" ? short : what === "throw" || what === "delete" ? "really" : what); // after a digit, the arrow has to come along
  const wrong = await app($, command(short)).then(() => "", why);
  if (!wrong && what === "delete") {
    gone.add(short);
    await change($, ({ maps }) => ({ maps: maps.filter((map) => map.short !== short) }));
  }
  if (!wrong && what === "throw") {
    looks += 1; // a list that was looked up just before that isn't true any more
    await change($, ({ maps }) => ({ maps: maps.map((map) => (map.short === short ? { ...map, asked: null } : map)) }));
  }
  if (mine === turn) await (wrong ? change($, () => ({ says: wrong })) : close($));
  if (!wrong && done(name)) $.ui.log(done(name));
}

/** Leads to another page of the menu: to what can be done with one map, to the question before it goes, or back to all of them. */
async function goTo($: EngineInterface, its: string, asks: Menu["asks"], at: string): Promise<void> {
  turn += 1;
  await change($, () => ({ its, asks, at, says: "" }));
  pointAt($, at);
}

/** Somebody has chosen a line. */
async function choose($: EngineInterface, key: string): Promise<void> {
  const { maps, its, asks } = await read($, menu);
  if (key === "more") return void (await change($, ({ from }) => ({ from: from + lines.length - 1 < maps.length ? from + lines.length - 1 : 0 })));
  if (key === "delete" || key === "throw") return goTo($, its, key, "keep");
  if (key === "keep") return goTo($, its, "", asks);
  if (key.startsWith(BEHIND)) return goTo($, key.slice(BEHIND.length), "", "copy");
  const map = maps.find(({ short }) => short === (its || key));
  if (map) await run($, (key === "really" && asks) || (key === "copy" || key === "ask" ? key : "open"), map);
}

/** The right arrow leads to what lies behind a map, and the left one back again. */
async function turnTo($: EngineInterface, key: string): Promise<void> {
  const { maps, its, asks, at } = await read($, menu);
  if (key === "right" && !its && maps.some(({ short }) => short === at)) await choose($, BEHIND + at);
  if (key === "left" && its) await (asks ? choose($, "keep") : goTo($, "", "", its));
}

const pointAt = ($: EngineInterface, key: string) => void $.ui.focus({ requestId: WINDOW.requestId, key }).catch(() => {});

const close = ($: EngineInterface) => $.ui.close({ id: WINDOW.requestId });

/** "2026-12-30" as people write it. */
function inWords(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month! - 1]} ${year}`;
}

const widthOf = (text: string) => [...text].reduce((sum, sign) => sum + (WIDE.test(sign) ? 2 : 1), 0);

const some = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;
const are = (n: number) => (n === 1 ? "is" : "are");

/** What stands at its link to ask, or nothing. */
function talkAt({ asked }: SentMap): string {
  if (!asked?.questions && !asked?.new) return "";
  const open = asked.questions ? `${some(asked.questions, "question")} ${are(asked.questions)} open there.` : "No question is open there.";
  return asked.new ? `${open} ${some(asked.new, "thing")} ${are(asked.new)} new since you have opened it last.` : open;
}

function pageOf(map: SentMap, asks: Menu["asks"]): Page {
  const { name, day, wrong, asked } = map;
  if (asks === "delete") return { title: `Delete "${name}"?`, words: "Nobody can open it with its link any more. The files of the map stay in their folder.", lines: [["keep", "No, keep it"], ["really", "Yes, delete it"]] };
  if (asks === "throw") return { title: `Throw away the link to ask at "${name}"?`, words: `Nobody can ask with it any more${asked?.questions ? `, and its ${some(asked.questions, "question")} ${are(asked.questions)} gone` : ""}. The map and the link to read stay.`, lines: [["keep", "No, keep it"], ["really", "Yes, throw it away"]] };
  const lines: Page["lines"] = [["copy", "Copy a link to read"], ["ask", "Copy a link to read and ask questions"], ...(asked ? [["throw", "Throw away the link to ask"] as const] : []), ["delete", "Delete this map"]];
  return { title: name, words: [`Sent on ${inWords(day)}.`, wrong, talkAt(map)].filter(Boolean).join(" "), lines };
}

/** Never fewer lines than a terminal needs for it. */
const linesOf = (text: string, columns: number) => (widthOf(text) <= columns ? 1 : Math.ceil(widthOf(text) / Math.max(1, columns - 10)));

/** What there is room for, when the most important comes first. */
function whatFits(room: number, all: readonly (readonly [what: string, lines: number])[]): (what: string) => boolean {
  const fits = new Set<string>();
  for (const [what, lines] of all) {
    if (lines > room) continue;
    fits.add(what);
    room -= lines;
  }
  return (what) => fits.has(what);
}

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
    turn += 1;
    await change($, ({ maps }) => ({ from: 0, its: "", asks: "", at: "", says: maps.length ? "" : "Looking for your maps ..." }));
    await $.ui.open({ id: WINDOW.requestId, title: "Your maps", focus: true, closeOnEscape: true, rows: 17, columns: 64 });
    void look($);
    return {};
  });

  // The signs at the end of the maps are there for the mouse. The arrow goes from map to map: past the sign of its own map, and from anywhere else to the map itself.
  on("ui.focus", WINDOW, async ($, e, next) => {
    const its = e.element?.startsWith(BEHIND) ? e.element.slice(BEHIND.length) : null;
    const at = (await read($, menu)).at;
    const element = its !== null && its === at ? lines[(lines.indexOf(its) + 1) % lines.length] : (its ?? e.element);
    const went = await next(element === undefined ? e : { ...e, element });
    if (!("deny" in went)) await change($, () => ({ at: element ?? "" }));
    return went;
  });

  // Claude Code waits 50 milliseconds for the answer to a key. After that the key does what it does at the prompt, and the left arrow would put the whole talk
  // into the background. So the answer comes first, and nothing is looked up before it.
  // A number that stands beside nothing does nothing. Otherwise it would land in the line where somebody writes to Claude.
  on("ui.key", { ...WINDOW, key: DIGITS }, ($, e) => {
    const key = lines[Number(e.key) - 1];
    if (key && key !== "more") void choose($, key);
    return {};
  });

  on("ui.key", { ...WINDOW, key: ["right", "left"] }, ($, e) => {
    void turnTo($, e.key);
    return {};
  });

  // Whoever goes on talking with Claude is done with it.
  on("prompt.submit", { origin: { kind: "composer" } }, async ($, e, next) => {
    await close($);
    return next(e);
  });

  on("ui.render", WINDOW, async ($, e, next) => {
    if (e.surface !== "terminal") return next(e);
    const { maps, from, its, asks, at, says } = await read($, menu);
    const { Box, Button, Text } = $.ui.resolve(e);
    const { isFocused, bodyColumns, scroll } = e.props;
    if (!maps.length) {
      lines = [];
      return (
        <Box flexDirection="column">
          <Text bold>Your maps</Text>
          <Text>{says || NONE_YET}</Text>
          <Text> </Text>
          <Text dimColor>esc to cancel</Text>
        </Box>
      );
    }

    const enter = e.viewport?.isFullscreen === false ? "enter" : "enter or click"; // Claude Code hears the mouse only in full screen
    const hint = (keys: string) => says || `${isFocused ? `\u2191/\u2193 to navigate \u00b7 ${enter} to ${keys}` : "/maps to choose one"} \u00b7 esc to cancel`;
    /** The engine draws a bar in front of the line that has the keys. The arrow stands on it, as in all lists of Claude Code. */
    const arrow = (key: string) => isFocused && at === key && <Box position="absolute" left={0} top={0}><Text color="suggestion">{">"}</Text></Box>;
    const color = (key: string) => (isFocused && at === key ? { color: "suggestion" } : {});

    const one = maps.find(({ short }) => short === its);
    if (one) {
      const page = pageOf(one, asks);
      lines = page.lines.map(([key]) => key);
      const last = hint("choose \u00b7 \u2190 back");
      // A third of a terminal isn't much. The empty lines go first. Then it is more important what a yes means than which keys there are.
      const [title, words, keys] = [["title", 1], ["words", linesOf(page.words, bodyColumns)], ["keys", linesOf(last, bodyColumns)]] as const;
      const room = scroll.bodyRows - page.lines.reduce((sum, [, line]) => sum + linesOf(line, bodyColumns - 5), 0);
      const fits = whatFits(room, [...(says ? [keys, title, words] : asks ? [title, words, keys] : [title, keys, words]), ["space", 2]]);
      const space = fits("space") && <Text> </Text>;
      return (
        <Box flexDirection="column">
          {fits("title") && <Text bold wrap="truncate">{page.title}</Text>}
          {fits("words") && <Text dimColor={!asks}>{page.words}</Text>}
          {space}
          {page.lines.map(([key, line], i) => (
            <Box key={`at ${key}`}>
              <Button key={key} plain label={line} {...(i === 0 && { autoFocus: true })} onPress={() => void choose($, key)}>
                <Box>
                  <Text dimColor>{` ${i + 1}.  `}</Text>
                  <Text {...color(key)}>{line}</Text>
                </Box>
              </Button>
              {arrow(key)}
            </Box>
          ))}
          {space}
          {(says !== "" || fits("keys")) && <Text dimColor={says === ""}>{last}</Text>}
        </Box>
      );
    }

    const last = hint("open \u00b7 \u2192 to share or delete");
    const { fit, isAiry } = fitting(maps.length, scroll.bodyRows - 1 - linesOf(last, bodyColumns));
    const shown = maps.slice(from, from + fit);
    const isMore = maps.length > fit;
    lines = [...shown.map(({ short }) => short), ...(isMore ? ["more"] : [])];
    const beside = ({ wrong, day, asked }: SentMap) => (wrong ? wrong.split(". ")[0]! : asked?.new ? `${asked.new} new` : asked?.questions ? some(asked.questions, "question") : inWords(day));
    const widest = (words: (map: SentMap) => string) => Math.max(...shown.map((map) => widthOf(words(map))));
    const room = bodyColumns - 11; // the number stands in front of the name, and the sign at the end
    const names = widest(({ name }) => name);
    const days = room - widest(beside) - 3 >= Math.min(names, 30) ? widest(beside) + 3 : 0; // in a narrow window they stand only behind the sign
    const wide = Math.min(names, room - days);
    return (
      <Box flexDirection="column">
        <Text bold>Your maps</Text>
        {isAiry && <Text dimColor wrap="truncate">Choose one, and it opens in your browser.</Text>}
        {isAiry && <Text> </Text>}
        {shown.map((map, i) => ({ map, i, short: map.short })).map(({ map, i, short }) => (
          <Box key={`at ${short}`}>
            <Button key={short} plain label={map.name} {...(i === 0 && { autoFocus: true })} onPress={() => void choose($, short)}>
              <Box>
                <Text dimColor>{` ${i + 1}.  `}</Text>
                <Box width={wide}>
                  <Text {...color(short)} wrap="truncate">{map.name}</Text>
                </Box>
                {days > 0 && <Box width={days}><Text dimColor={map.wrong !== "" || !map.asked?.new}>{`   ${beside(map)}`}</Text></Box>}
              </Box>
            </Button>
            <Text>{"  "}</Text>
            <Button key={BEHIND + short} plain dimColor label={` ${LEADS_ON} `} onPress={() => void choose($, BEHIND + short)} />
            {arrow(short)}
          </Box>
        ))}
        {isMore && (
          <Box key="at more">
            <Button key="more" plain label="More maps" onPress={() => void choose($, "more")}>
              <Box>
                <Text dimColor>{` ${LEADS_ON}   `}</Text>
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
