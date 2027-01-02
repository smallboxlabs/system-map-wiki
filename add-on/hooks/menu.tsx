// The menu in Claude Code's terminal. /maps shows the maps that somebody has sent, and the ones at which others have let them in. The one that they choose opens in
// their browser. The right arrow leads to what else can be done with it: copy a link to it, make one more or end one, invite somebody, say what they can do, or
// delete the map. The last line opens the window for what belongs to them alone. Claude has no part in any of that. Only for a new map, and to update one, a talk
// begins, because there Claude has to ask. It looks like the one behind /model, and is gone when they have chosen. The words on its pages are in pages.ts.
// The app does all of it, and tells this menu no link and no invitation. So there is never a key in here.

import { atom, read, update } from "claude-code";
import type { EngineInterface, On } from "claude-code";
import type { AnotherSpareKey, ItsLink, Menu, OnItsList, SentMap } from "../types";
import { BEFORE, type Deed, deedOf, FIELD, firstOf, isPage, type Line, ME, OPEN_MINE, pageOf, type Talk, talkOf } from "./pages.ts";

const APP = ["npx", "-y", "--prefix", ".", "system-map-wiki@0.2.0"];
const WINDOW = { component: "Pane", requestId: "maps" } as const;
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const; // somebody opens a map with one key
const LEADS_ON = "\u25b8";
/** The sign at the end of a map has this in front of its short name. */
const BEHIND = "behind ";
/** What goes into a command has to look like this. */
const [SHORT, ID] = [/^[1-9A-HJ-NP-Za-km-z]{7}$/, /^[1-9A-HJ-NP-Za-km-z]{22}$/];
/** Signs that a terminal draws twice as wide as a letter. */
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}/u;

const EMPTY: Menu = { maps: [], hasLooked: false, next: null, from: 0, its: "", page: "", links: null, link: "", on: null, person: "", behindFrom: 0, name: "", at: "", says: "" };
const remembered = atom({ plugin: "system-map", key: "menu" } as const, EMPTY);
/** What this session remembers can be from an older version of this menu. */
const now = async ($: EngineInterface): Promise<Menu> => ({ ...EMPTY, ...(await read($, remembered)) });
const change = ($: EngineInterface, how: (now: Menu) => Partial<Menu>) => update($, remembered, (was) => ({ ...EMPTY, ...was, ...how({ ...EMPTY, ...was }) }));

// Whoever has waited and finds a higher number says nothing any more, and closes nothing: somebody has chosen something else since then.
let turn = 0;
let looks = 0;
/** What can be chosen right now, line by line. */
let lines: readonly string[] = [];
/** And what each digit chooses, so it does what it stands beside. */
let numbered: readonly string[] = [];
/** What stands in the field for a name, and whether the keys go there. Then a digit is only a digit. */
let typed = "";
let isTyping = false;
/** What the app is doing. Whoever presses Enter twice gets it once. */
const underWay = new Set<string>();
/** Deleted from here. The app can have looked for the list just before that. */
const gone = new Set<string>();
/** A talk begins, and the menu is closing. */
let isLeaving = false;

/** What the app says. It runs in the folder of this add-on, so no project can put a program of its own in the place of ours. What somebody has typed comes to it as a line of its own. */
async function app($: EngineInterface, behind: readonly string[], line?: string): Promise<string> {
  const { exitCode, stdout, stderr } = await $.process.run([...APP, ...behind], { cwd: $.plugin.root, timeoutMs: 120_000, ...(line !== undefined && { stdin: `${line}\n` }) }); // the first time, npx has to get the app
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

function mapsIn(says: string): Partial<Menu> {
  const { maps, next } = JSON.parse(says) as { maps: SentMap[]; next?: AnotherSpareKey | null };
  return { maps: maps.filter(({ short }) => SHORT.test(short)), hasLooked: true, next: next ?? null, says: "" };
}
const linksIn = (says: string): Partial<Menu> => ({ links: (JSON.parse(says) as { links: ItsLink[] }).links.filter(({ id }) => ID.test(id)) });
function peopleIn(says: string): Partial<Menu> {
  const on = JSON.parse(says) as OnItsList;
  return { on: { ...on, people: on.people.filter(({ id }) => ID.test(id)) }, says: on.news.join(" ") }; // what is new is said once, so it stands where there is always room
}

/** Looks whether something is new. Until then, the maps of the last time stand there. */
async function look($: EngineInterface): Promise<void> {
  const [mine, then] = [(looks += 1), turn];
  const before = [...gone];
  const found: Partial<Menu> = await app($, ["links", "--json"]).then(mapsIn).catch((error) => ({ says: why(error) }));
  if (mine !== looks) return;
  if (found.maps) before.forEach((short) => gone.delete(short)); // these went before it looked, so when one stands there now, it is back
  await change($, (now) => ({ ...found, ...(found.maps && { maps: found.maps.filter(({ short }) => !gone.has(short)) }), from: now.from < (found.maps?.length ?? Infinity) ? now.from : 0, ...(then !== turn && { says: now.says }) }));
}

/** The links to this map, or its people. When they come, somebody can have gone back already. */
async function lookBehind($: EngineInterface, short: string, page: "links" | "people"): Promise<void> {
  const found: Partial<Menu> = await app($, [page, short, "--json"]).then(page === "links" ? linksIn : peopleIn).then((its) => ({ says: "", ...its }), (error) => ({ says: why(error) }));
  const before = await now($);
  if (before.its !== short || before.page !== page || before[page === "links" ? "links" : "on"]) return;
  const at = firstOf(pageOf({ ...before, ...found }));
  await change($, () => ({ ...found, at }));
  if (at) pointAt($, at);
}

/** Then the menu is gone. When it didn't work, it stays there and says why. "key" is the line that somebody has chosen. */
async function run($: EngineInterface, { command, typed: line, meanwhile, done }: Deed, key: string, short: string): Promise<void> {
  const what = [...command, line].join(" ");
  if (underWay.has(what)) return;
  underWay.add(what);
  const mine = (turn += 1);
  await change($, () => ({ says: meanwhile }));
  pointAt($, key); // after a digit, the arrow has to come along
  const { said, wrong } = await app($, command, line).then((said) => ({ said, wrong: "" }), (error) => ({ said: "", wrong: why(error) }));
  underWay.delete(what);
  if (!wrong && (key === "really delete" || key === "really leave")) {
    gone.add(short);
    await change($, ({ maps }) => ({ maps: maps.filter((map) => map.short !== short) }));
  }
  if (mine === turn) await (wrong ? change($, () => ({ says: wrong })) : close($));
  const words = done ?? said.trim().split(/\n\s*\n/).at(-1)!; // the app says first what it does, and then how it ended
  if (!wrong && words) $.ui.log(words);
}

/** Begins a talk, as if somebody had typed it. While Claude does something else, Claude Code begins it right after that. The menu goes first, so when it doesn't begin, one line above the prompt says what to type. */
async function talk($: EngineInterface, { skill, behind }: Talk): Promise<void> {
  if (isLeaving) return;
  isLeaving = true;
  turn += 1;
  await close($);
  const command = `${$.plugin.name}:${skill}`;
  await $.command.run({ command, ...(behind && { args: behind }) }).catch(() => $.ui.log(`That didn't begin by itself. Type it here: /${[command, behind].filter(Boolean).join(" ")}`));
}

/** Leads to another page of the menu. The arrow stands at its first line there, or at "key". */
async function goTo($: EngineInterface, where: Partial<Menu>, key?: string): Promise<void> {
  turn += 1;
  typed = "";
  const there = { says: "", name: "", ...where };
  const at = key ?? firstOf(pageOf({ ...(await now($)), ...there }));
  await change($, () => ({ ...there, at }));
  if (at) pointAt($, at);
}

/** To the page from which this one was opened, and there to the line that led here. */
async function goBack($: EngineInterface): Promise<void> {
  const { its, page, link, person } = await now($);
  if (page) await goTo($, { page: BEFORE[page] }, page === "link" ? link : page === "person" ? person : page);
  else if (its) await goTo($, { its: "" }, its);
}

/** Somebody has chosen a line. */
async function choose($: EngineInterface, key: string): Promise<void> {
  const { maps, its, page, links, link, on, person } = await now($);
  if (key === "more") return void (await change($, nextOnes));
  if (key === ME) return run($, OPEN_MINE, key, "");
  const begins = talkOf(key, maps.find(({ short }) => short === its));
  if (begins) return talk($, begins);
  if (key === "keep") return goBack($);
  if (key.startsWith(BEHIND)) return goTo($, { its: key.slice(BEHIND.length), page: "", links: null, on: null });
  if (key === "links" || key === "people") {
    await goTo($, { page: key, links: null, on: null, behindFrom: 0, says: `Looking for its ${key} ...` }, "");
    return lookBehind($, its, key);
  }
  if (isPage(key)) return goTo($, { page: key });
  if (page === "links") return goTo($, { page: "link", link: key });
  if (page === "people") return goTo($, { page: "person", person: key });
  const map = maps.find(({ short }) => short === (its || key));
  const deed = map && deedOf(its ? key : "open", map, { link: links?.find(({ id }) => id === link), one: on?.people.find(({ id }) => id === person) });
  if (deed) await run($, deed, key, map.short);
}

/** Somebody has typed a name, for a new link or for whom they invite, and pressed Enter. */
async function make($: EngineInterface, name: string): Promise<void> {
  const { maps, its, page } = await now($);
  const map = maps.find(({ short }) => short === its);
  const called = name.replace(/\s+/g, " ").trim();
  const deed = map && deedOf(page, map, { typed: called });
  typed = name;
  await change($, (now) => ({ name: now.name === name ? (name.endsWith(" ") ? name.trimEnd() : `${name} `) : name })); // Claude Code empties the field with Enter, and fills it again only with something else than the last time
  if (!called) await change($, () => ({ says: "Say for whom it is, so that you know later which one to end." }));
  else if (deed) await run($, deed, FIELD, its);
}

/** Somebody has begun this, and nobody waits for it. What goes wrong stands in the menu. When the session has ended meanwhile, there is no menu any more, and nobody who could read it. */
const begin = ($: EngineInterface, does: Promise<void>) => void does.catch((error) => change($, () => ({ says: why(error) }))).catch(() => {});

/** Where more stand in a list than fit. After the last ones come the first ones again. */
function nextOnes(now: Menu): Partial<Menu> {
  const all = pageOf(now).lines.length;
  const [from, shown] = [now.its ? now.behindFrom : now.from, lines.indexOf("more")];
  const next = from + shown < all ? from + shown : 0;
  return now.its ? { behindFrom: next } : { from: next };
}

/** The right arrow leads to what lies behind a line, and the left one back again. */
async function turnTo($: EngineInterface, key: string): Promise<void> {
  const { maps, its, page, links, on, at } = await now($);
  if (key === "left") return goBack($);
  if (!its && maps.some(({ short }) => short === at)) return choose($, BEHIND + at);
  const behind = page === "links" ? links : page === "people" ? on?.people : [];
  if (at === "links" || at === "people" || behind?.some(({ id }) => id === at)) await choose($, at);
}

const pointAt = ($: EngineInterface, key: string) => void $.ui.focus({ requestId: WINDOW.requestId, key }).catch(() => {});

const close = ($: EngineInterface) => $.ui.close({ id: WINDOW.requestId });

const widthOf = (text: string) => [...text].reduce((sum, sign) => sum + (WIDE.test(sign) ? 2 : 1), 0);

/** Never fewer lines than a terminal needs for it. */
const linesOf = (text: string, columns: number) => (widthOf(text) <= columns ? 1 : Math.ceil(widthOf(text) / Math.max(1, columns - 10)));

/** What there is room for, when the most important comes first. "beside" says how many lines have to be left when it is there. */
function whatFits(room: number, all: readonly (readonly [what: string, lines: number, beside?: number])[]): (what: string) => boolean {
  const fits = new Set<string>();
  for (const [what, lines, beside = 0] of all) {
    if (lines > room - beside) continue;
    fits.add(what);
    room -= lines;
  }
  return (what) => fits.has(what);
}

/** How many lines of a list fit, and whether there is room for the empty lines. When not all of it fits, the arrow keys would move the page and not the arrow. */
function fitting(all: number, lines: number): { fit: number; isAiry: boolean } {
  const isAiry = lines - 3 >= Math.min(all, 5);
  const left = isAiry ? lines - 3 : lines;
  return { isAiry, fit: Math.max(1, all <= Math.min(left, DIGITS.length) ? all : Math.min(left - 1, DIGITS.length)) }; // one line leads to the next ones
}

export const menu = (on: On): void => {
  on("session.start", async ($, e, next) => {
    if (e.surface === "terminal") await $.command.register({ name: "maps", description: "Your system maps: open one, share it, or create a new one", immediate: true, isTerminalOnly: true });
    return next(e);
  });

  on("command.run", { command: "maps" }, async ($) => {
    turn += 1;
    isLeaving = false;
    await change($, ({ maps, hasLooked, next }) => ({ ...EMPTY, maps, hasLooked, next, says: maps.length || hasLooked ? "" : "Looking for your maps ..." }));
    await $.ui.open({ id: WINDOW.requestId, title: "Your maps", focus: true, closeOnEscape: true, rows: 18, columns: 64 });
    begin($, look($));
    return {};
  });

  // The signs at the end of the maps are there for the mouse. The arrow goes from map to map: past the sign of its own map, and from anywhere else to the map itself.
  on("ui.focus", WINDOW, async ($, e, next) => {
    const its = e.element?.startsWith(BEHIND) ? e.element.slice(BEHIND.length) : null;
    const { at } = await now($);
    const element = its !== null && its === at ? lines[(lines.indexOf(its) + 1) % lines.length] : (its ?? e.element);
    const went = await next(element === undefined ? e : { ...e, element });
    if (!("deny" in went)) await change($, () => ({ at: element ?? "" }));
    return went;
  });

  // Claude Code waits 50 milliseconds for the answer to a key. After that the key does what it does at the prompt, and the left arrow would put the whole talk
  // into the background. So the answer comes first, and nothing is looked up before it.
  // A number that stands beside nothing does nothing. Otherwise it would land in the line where somebody writes to Claude.
  on("ui.key", { ...WINDOW, key: DIGITS }, ($, e, next) => {
    if (isTyping) return next(e);
    const key = numbered[Number(e.key) - 1];
    if (key) begin($, choose($, key));
    return {};
  });

  on("ui.key", { ...WINDOW, key: ["right", "left"] }, ($, e, next) => {
    if (isTyping && (typed || e.key === "right")) return next(e); // through what they have typed. In an empty field the left one leads back
    begin($, turnTo($, e.key));
    return {};
  });

  // Whoever goes on talking with Claude is done with it.
  on("prompt.submit", { origin: { kind: "composer" } }, async ($, e, next) => {
    await close($);
    return next(e);
  });

  on("ui.render", WINDOW, async ($, e, next) => {
    if (e.surface !== "terminal") return next(e);
    const its = await now($);
    const { at, says } = its;
    const { Box, Button, Input, Text } = $.ui.resolve(e);
    const { isFocused, bodyColumns, scroll } = e.props;
    const page = pageOf(its);
    isTyping = page.field !== undefined && at === FIELD;
    if (!page.lines.length) {
      lines = numbered = [];
      return (
        <Box flexDirection="column">
          <Text bold wrap="truncate">{page.title}</Text>
          <Text>{says || page.words}</Text>
          <Text> </Text>
          <Text dimColor>{its.its ? "\u2190 back \u00b7 esc to cancel" : "esc to cancel"}</Text>
        </Box>
      );
    }

    const enter = e.viewport?.isFullscreen === false ? "enter" : "enter or click"; // Claude Code hears the mouse only in full screen
    const keys = isTyping ? "\u2193 to go back" : isFocused ? `\u2191/\u2193 to navigate \u00b7 ${enter} to ${page.keys}` : "/maps to choose one";
    const theirKeys = `${keys} \u00b7 esc to cancel`;
    const last = says || theirKeys;
    /** The engine draws a bar in front of the line that has the keys. The arrow stands on it, as in all lists of Claude Code. */
    const arrow = (key: string) => isFocused && at === key && <Box position="absolute" left={0} top={0}><Text color="suggestion">{">"}</Text></Box>;
    const color = (key: string) => (isFocused && at === key ? { color: "suggestion" } : {});

    // Where all lines of a page don't fit, it is drawn like a list, which shows some of them at a time.
    const room = scroll.bodyRows - (page.field ? 1 : 0) - page.lines.reduce((sum, line) => sum + linesOf(line.says, bodyColumns - 5), 0);
    const isTooHigh = !page.field && !page.isAsking && room < (says ? linesOf(says, bodyColumns) : 0);
    if (!page.isList && !isTooHigh) {
      lines = numbered = page.lines.map(({ key }) => key);
      // A third of a terminal isn't much. The empty lines go first. Then it is more important what a yes means than which keys there are.
      const [title, words, theKeys] = [["title", 1], ["words", linesOf(page.words, bodyColumns)], ["keys", linesOf(last, bodyColumns)]] as const;
      const fits = whatFits(room, [...(says ? [theKeys, title, words] : page.isAsking ? [title, words, theKeys] : [title, theKeys, words]), ["space", 2]]);
      const space = fits("space") && <Text> </Text>;
      return (
        <Box flexDirection="column">
          {fits("title") && <Text bold wrap="truncate">{page.title}</Text>}
          {fits("words") && <Text dimColor={!page.isAsking}>{page.words}</Text>}
          {space}
          {page.field && (
            <Box key="at field" paddingLeft={2}>
              <Input key={FIELD} label={page.field.says} value={its.name} placeholder={page.field.example} submitLabel="make and copy it" autoFocus onInput={(words) => void (typed = words)} onSubmit={(name) => begin($, make($, name))} />
            </Box>
          )}
          {page.lines.map(({ key, says: line }, i) => (
            <Box key={`at ${key}`}>
              <Button key={key} plain label={line} {...(i === 0 && !page.field && { autoFocus: true })} onPress={() => begin($, choose($, key))}>
                <Box>
                  <Text dimColor>{page.field ? " " : ` ${i + 1}.  `}</Text>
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

    // Where there is hardly any room, some maps and the way to the next ones are more important than which keys there are. That these are their maps they know.
    const { notice = "" } = page;
    const some = (most: number) => Math.min(page.lines.length, most);
    const open = scroll.bodyRows - (says ? linesOf(says, bodyColumns) : 0);
    const hasRoom = open - (page.below?.length ?? 0) - (notice ? 1 : 0) >= some(2);
    const below = page.below?.slice(hasRoom ? 0 : -1) ?? [];
    const theirs = open - below.length;
    const isWhole = theirs - linesOf(notice, bodyColumns) >= some(below.length ? 4 : 2);
    const left = theirs - (!notice ? 0 : isWhole ? linesOf(notice, bodyColumns) : 1);
    const theKeys = says ? 0 : linesOf(theirKeys, bodyColumns);
    const around = below.length ? ([["keys", theKeys, some(3)], ["title", 1, some(4)]] as const) : ([["title", 1, some(2)], ["keys", theKeys, some(2)]] as const);
    const fits = whatFits(left, around);
    const { fit, isAiry } = fitting(page.lines.length, left - around.reduce((sum, [what, lines]) => sum + (fits(what) ? lines : 0), 0));
    const from = its.its ? its.behindFrom : its.from;
    const shown = page.lines.slice(from, from + fit);
    const isMore = page.lines.length > fit;
    const isNumbered = shown.length + below.length <= DIGITS.length;
    lines = [...shown.map(({ key }) => key), ...(isMore ? ["more"] : []), ...below.map(({ key }) => key)];
    numbered = [...shown, ...(isNumbered ? below : [])].map(({ key }) => key);
    const more = from + fit >= page.lines.length ? "The first ones again" : !its.its ? "More maps" : its.page === "links" ? "More links" : "More";
    const widest = (words: (line: Line) => string) => Math.max(...shown.map((line) => widthOf(words(line))));
    const wideness = bodyColumns - 11; // the number stands in front of the name, and the sign at the end
    const [names, besides] = [widest((line) => line.says), widest(({ beside = "" }) => beside)];
    const days = besides && wideness - besides - 3 >= Math.min(names, 30) ? besides + 3 : 0; // in a narrow window they stand only behind the line
    const wide = Math.min(names, wideness - days);
    const lineBelow = (key: string, sign: string, line: string) => (
      <Box key={`at ${key}`}>
        <Button key={key} plain label={line} onPress={() => begin($, choose($, key))}>
          <Box>
            <Text dimColor>{sign}</Text>
            <Box width={bodyColumns - 6}><Text {...color(key)} wrap="truncate">{line}</Text></Box>
          </Box>
        </Button>
        {arrow(key)}
      </Box>
    );
    return (
      <Box flexDirection="column">
        {fits("title") && <Text bold wrap="truncate">{page.title}</Text>}
        {isAiry && <Text dimColor wrap="truncate">{page.words}</Text>}
        {isAiry && <Text> </Text>}
        {shown.map(({ key, says: line, beside = "", isNew }, i) => (
          <Box key={`at ${key}`}>
            <Button key={key} plain label={line} {...(i === 0 && { autoFocus: true })} onPress={() => begin($, choose($, key))}>
              <Box>
                <Text dimColor>{` ${i + 1}.  `}</Text>
                <Box width={wide}>
                  <Text {...color(key)} wrap="truncate">{line}</Text>
                </Box>
                {days > 0 && <Box width={days}><Text dimColor={!isNew}>{`   ${beside}`}</Text></Box>}
              </Box>
            </Button>
            {!its.its && <Text>{"  "}</Text>}
            {!its.its && <Button key={BEHIND + key} plain dimColor label={` ${LEADS_ON} `} onPress={() => begin($, choose($, BEHIND + key))} />}
            {arrow(key)}
          </Box>
        ))}
        {isMore && lineBelow("more", ` ${LEADS_ON}   `, more)}
        {below.map(({ key, says: line }, i) => lineBelow(key, isNumbered ? ` ${shown.length + i + 1}.  ` : "     ", line))}
        {isAiry && <Text> </Text>}
        {notice !== "" && <Text {...(!isWhole && { wrap: "truncate" as const })}>{notice}</Text>}
        {(says !== "" || fits("keys")) && <Text dimColor={says === ""}>{last}</Text>}
      </Box>
    );
  });
};
