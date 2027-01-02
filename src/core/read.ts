// Reads a map's texts. It never stops on what a person wrote: what can be read is read, and what can't comes back with its file, its line,
// and what to write instead. docs/format.md has the rules, and the numbers here are the ones under "What `check` says" there. What has passed in a format
// always passes in it, so whatever is noticed later is only worth a look.

import type { Root } from "mdast";
import { HIDDEN_LETTERS, inARow, readFacts, splitPage, type Facts } from "./facts.ts";
import { newOn } from "./its-format.ts";
import { itsMapIn, whyNoMapOfItsOwn } from "./its-own-map.ts";
import { opensAt } from "./level.ts";
import { blocksOf, eachNode, folderOf, knownAmongTheWords, knownFromIn, leadsTo, linksFrom, linksIn, parse, pointsOf, urlsIn, wordsOf, type Here } from "./markdown.ts";
import { type AnyPage, around, type Arrow, type Block, FORMAT, type Kind, type Known, type Page, type Part, partNamed, type Read, type Remark, type Section, type SystemMap, type Texts, type Told } from "./map.ts";
import { didYouMean } from "./names.ts";
import { hiddenAt, onlySeen } from "./unseen.ts";

const PAGE = /^(parts|arrows|events)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;
/** Files that an AI takes for its own instructions, whatever stands in them. On Windows their letters may be small, too. */
const TAKEN_FOR_ORDERS = /(?:^|\/)(?:claude|claude\.local|agents|gemini)\.md$/i;
const MOST_BOXES = 20;
export const INSTRUCTIONS = "instructions";

type Link = { url: string; line: number };
/** A page, and what is only needed to say what is wrong with it. */
type Text<P extends Page = Page> = { page: P; file: string; titleLine: number; links: Link[] };
type Found = Text<AnyPage> & { facts: Facts };

export function read(texts: Texts): Read {
  const wrong: Remark[] = [];
  const look: Remark[] = [];
  const say = (file: string, line: number, says: string) => void wrong.push({ file, line, says });
  const mention = (file: string, line: number, says: string) => void look.push({ file, line, says });

  const files = Object.keys(texts).filter((f) => !/(?:^|\/)\./.test(f)).sort();
  const isPage = (page: string) => (page === INSTRUCTIONS || PAGE.test(`${page}.md`)) && Object.hasOwn(texts, `${page}.md`);
  const settings = readSettings(texts["map.json"], say, mention);
  const { places, placeLine } = readPlaces(texts["places.json"], say);
  const found: Found[] = [];
  for (const file of files) {
    const hidden = hiddenAt(texts[file]!);
    if (hidden !== null) say(file, texts[file]!.slice(0, hidden).split(/\r\n?|\n/).length, HIDDEN_LETTERS);
    if (TAKEN_FOR_ORDERS.test(file)) say(file, 1, "An AI takes a file with this name for its instructions. Give the file another name. Its title can stay.");
    const m = PAGE.exec(file);
    if (m) found.push(readPage(m[1] as Kind, m[2]!, file, texts[file]!, isPage, say, mention));
    else if (!["map.json", "places.json", "words.md", `${INSTRUCTIONS}.md`].includes(file) && !TAKEN_FOR_ORDERS.test(file))
      say(file, 1, "This is no page of a map. A page stands in parts, arrows or events, and its name has small letters, digits and hyphens, with .md at the end.");
  }

  const instructions = isPage(INSTRUCTIONS) ? readText(INSTRUCTIONS, texts[`${INSTRUCTIONS}.md`]!, isPage, say, mention).text : null;

  const of = <K extends Kind>(kind: K) => found.map((f) => f.page).filter((p): p is Extract<AnyPage, { kind: K }> => p.kind === kind);
  const map: SystemMap = {
    name: settings.name, isNewer: settings.isNewer, opens: settings.opens, responsible: settings.responsible, keptBy: settings.keptBy, wiki: settings.wiki,
    groups: [], parts: of("parts"), arrows: of("arrows"), events: of("events"),
    words: readWords(texts["words.md"], say, mention),
    instructions: instructions?.page ?? null,
    places,
  };

  checkNames(map, found, settings, placeLine, say);
  const unknown = settings.format < 2 ? newOn(map) : [];
  if (settings.readable && unknown.length) say("map.json", settings.line("format"), `This map has ${inARow(unknown)}, and format ${settings.format} doesn't know that. Write "format": 2.`);
  readGroups(map, found, settings, unknown.length > 0, say, mention);
  checkLinks(instructions ? [...found, instructions] : found, texts, say, mention);
  for (const f of found) {
    if (f.page.kind === "arrows") checkPromises(map, f.page, f.file, say, mention);
    if (f.page.kind === "events") checkSteps(f.page.steps, f.file, say);
    if (f.page.kind === "parts") lookInside(map, f.page.name, f.file, mention);
    const why = f.page.kind === "parts" && f.page.itsMap && whyNoMapOfItsOwn(map, f.page);
    if (why) say(f.file, f.facts.said.get("map")!.line, why); // 4
    if (f.page.page === `parts/${opensAt(map)}`) lookAtTheStart(f.page, f.file, mention);
  }

  const inOrder = (a: Remark, b: Remark) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line);
  return { map, wrong: wrong.sort(inOrder), look: look.sort(inOrder) };
}

type Say = (file: string, line: number, says: string) => void;

/* ---------- the settings, the places and the words ---------- */

/** A file as people see it. A mark at the very beginning, which some editors put there, isn't part of it either. */
export const asSeen = (file: string) => onlySeen(file.replace(/^\uFEFF/, ""));
/** And with one kind of line end. */
const tidy = (file: string) => asSeen(file).replace(/\r\n?/g, "\n");

/** An object from JSON, or null, with what is wrong with it said. */
function readJson(file: string, text: string, say: Say): Record<string, unknown> | null {
  let hidden = false;
  const words = (its: string) => {
    hidden ||= onlySeen(its) !== its;
    return onlySeen(its);
  };
  try {
    const value: unknown = JSON.parse(tidy(text), (_, its: unknown) => (typeof its === "string" ? words(its) : its));
    if (hidden) say(file, 1, HIDDEN_LETTERS);
    if (typeof value === "object" && value !== null && !Array.isArray(value)) return value as Record<string, unknown>;
    throw new Error("It has to begin with { and end with }.");
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    say(file, Math.min(Number(/line (\d+)/.exec(why)?.[1] ?? 1), text.split(/\r\n?|\n/).length), `The file can't be read. ${why}`);
  }
  return null;
}

/** The line in which a name stands in quotes. The same name can stand further up for something else, so it can be looked for "behind" another one. */
function lineWith(text: string, name: string, behind?: string): number {
  const all = tidy(text);
  const at = all.indexOf(JSON.stringify(name), behind === undefined ? 0 : all.indexOf(JSON.stringify(behind)) + 1);
  return at < 0 ? 1 : all.slice(0, at).split("\n").length;
}

/** An address as a browser says it, with nothing behind it: "https://map.our-team.example". Of anything else nothing is left. */
function addressIn(says: unknown): string {
  const m = typeof says === "string" ? /^(https?:)(\/\/[a-z0-9.-]+)(:\d{1,5})?\/?$/.exec(says.trim().toLowerCase()) : null;
  if (!m) return "";
  const port = m[3] ?? "";
  return `${m[1]}${m[2]}${port === (m[1] === "https:" ? ":443" : ":80") ? "" : port}`;
}

type Settings = Pick<SystemMap, "name" | "isNewer" | "opens" | "responsible" | "keptBy" | "wiki"> & { line: (name: string, behind?: string) => number; readable: boolean; format: number; /** As it stands there. */ groups: unknown };
const SETTINGS = ["format", "name", "opens", "responsible", "keptBy", "wiki"];
const GROUPS = "groups"; // since format 2
const FORMATS = Array.from({ length: FORMAT }, (_, i) => i + 1);
/** An editor finds there what the file can say. It is no part of the map. */
const SCHEMA = "$schema";

function readSettings(text: string | undefined, say: Say, mention: Say): Settings {
  const line = (name: string, behind?: string) => lineWith(text ?? "", name, behind);
  const settings: Settings = { name: "A map without a name", isNewer: false, opens: "", responsible: "somebody", keptBy: "somebody", wiki: "", line, readable: false, format: 1, groups: undefined };
  if (text === undefined) {
    say("map.json", 1, "The file isn't there. It says what the system is called, which part stands open, who is responsible for the whole, and who keeps the map.");
    return settings;
  }
  const json = readJson("map.json", text, say);
  if (!json) return settings;
  settings.readable = true;
  settings.isNewer = Number.isSafeInteger(json.format) && Number(json.format) > FORMAT;
  if (json.format === undefined || FORMATS.includes(json.format as number)) settings.format = Number(json.format ?? 1);
  else {
    settings.format = FORMAT; // whatever it needs, this is what there is to say about its number
    say("map.json", line("format"), `This map is written in format ${JSON.stringify(json.format)}, and this app reads formats ${inARow(FORMATS.map(String))}.${settings.isNewer ? " So something on it may be missing here, or look like a mistake. A newer version of the app shows all of it." : ""}`);
  }
  settings.groups = json[GROUPS];
  const known = settings.format < 2 ? SETTINGS : [...SETTINGS, GROUPS];
  for (const name of Object.keys(json).filter((name) => ![SCHEMA, GROUPS, ...SETTINGS].includes(name)))
    mention("map.json", line(name), `"${name}" is nothing that this file can say. There are ${inARow(known)}.${didYouMean(name, known)}`);
  const says = { name: "what the system is called", opens: "which part stands open", responsible: "who is responsible for the whole", keptBy: "who keeps the map" };
  for (const [name, what] of Object.entries(says) as [keyof typeof says, string][]) {
    const value = json[name];
    if (typeof value === "string" && value.trim()) settings[name] = value.replace(/\s+/g, " ").trim();
    else say("map.json", line(name), `The file doesn't say ${what}: "${name}" and a name.`);
  }
  if (json.wiki === undefined) return settings;
  settings.wiki = addressIn(json.wiki);
  if (!settings.wiki) say("map.json", line("wiki"), `"wiki" is the address where your team opens its wiki, such as "http://192.168.1.20:4747", with nothing behind it.`);
  return settings;
}

const SUCH_AS = `such as "true-cost": "True cost".`;

/** The groups of the map, by the names that map.json gives them, and the boxes in them. In format 1 it could say anything there, and nobody has read it. */
function readGroups(map: SystemMap, found: readonly Found[], { groups: says, line, readable, format }: Settings, isNeeded: boolean, say: Say, mention: Say) {
  const boxes = found.flatMap((f) => (f.page.kind === "parts" && f.page.groups.length ? [{ part: f.page, file: f.file, line: f.facts.said.get("group")!.line }] : []));
  let isSure = readable; // one slip there is one mistake, and not one more at every box
  if (format < 2 && !isNeeded) {
    if (says !== undefined) mention("map.json", line(GROUPS), `"${GROUPS}" is nothing that this file can say in format 1. In format 2 it names the groups of a map.`);
  } else if (says !== undefined) {
    if (typeof says !== "object" || says === null || Array.isArray(says)) {
      isSure = false;
      say("map.json", line(GROUPS), `"${GROUPS}" can't be read. It has a name for every group, ${SUCH_AS}`);
    } else
      for (const [name, title] of Object.entries(says)) {
        if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) && typeof title === "string" && title.trim()) map.groups.push({ name, title: title.replace(/\s+/g, " ").trim() });
        else {
          isSure = false;
          say("map.json", line(name, GROUPS), `"${name}" in "${GROUPS}" can't be read. In front stands a name in small letters, digits and hyphens, and behind it what people read, ${SUCH_AS}`);
        }
      }
  }
  const names = map.groups.map((g) => g.name);
  for (const { part, file, line } of boxes) {
    if (isSure) for (const name of part.groups.filter((n) => !names.includes(n))) say(file, line, `"group": "${name}" names no group.${didYouMean(name, names)} The names of the groups stand in map.json, under "${GROUPS}".`);
    part.groups = part.groups.filter((n) => names.includes(n));
  }
  for (const name of names) {
    if (!boxes.some(({ part }) => part.groups.includes(name))) mention("map.json", line(name, GROUPS), `Nothing on this map belongs to the group "${name}".`);
    if (/^\d+$/.test(name)) mention("map.json", line(name, GROUPS), `Everything that reads this file puts the group "${name}" in front of the others, because its name is only a number. Give it a letter, such as "y${name}".`);
  }
}

function readPlaces(text: string | undefined, say: Say) {
  const places: SystemMap["places"] = {};
  const placeLine = (name: string) => lineWith(text ?? "", name);
  const { [SCHEMA]: _, ...json } = text === undefined ? {} : (readJson("places.json", text, say) ?? {});
  for (const [level, boxes] of Object.entries(json)) {
    if (typeof boxes !== "object" || boxes === null || Array.isArray(boxes)) {
      say("places.json", placeLine(level), `"${level}" can't be read. It has a place for every box, such as "page": [28, 24].`);
      continue;
    }
    const good = Object.entries(boxes).filter(([box, at]) => {
      const ok = Array.isArray(at) && at.length === 2 && at.every((n) => Number.isFinite(n) && Math.abs(n) <= 10_000);
      if (!ok) say("places.json", placeLine(box), `"${box}" in "${level}" can't be read. A place is two numbers, such as [28, 24].`);
      return ok;
    });
    places[level] = Object.fromEntries(good) as Record<string, [number, number]>;
  }
  return { places, placeLine };
}

function readWords(text: string | undefined, say: Say, mention: Say): SystemMap["words"] {
  const body = tidy(text ?? "");
  const { tree, tooDeep, hidden } = parse(body);
  const here: Here = { to: () => null, line: (n) => n.position?.start.line ?? 1, urls: urlsIn(tree) };
  if (tooDeep) say("words.md", here.line(tooDeep), TOO_DEEP);
  if (hidden) say("words.md", here.line(hidden), HIDDEN_LETTERS);
  for (const n of knownAmongTheWords(tree)) mention("words.md", here.line(n), GOES_ALONG);
  const words: SystemMap["words"] = [];
  for (const { word, means, line } of pointsWithAWord(tree, here)) {
    const before = words.find((w) => w.word.toLowerCase() === word.toLowerCase());
    if (before) say("words.md", line, `"${word}" stands there twice. A word has one meaning.`); // 7
    else words.push({ word, means });
  }
  return words;
}

/** The points of words.md that begin with a bold word say what it means. "from" and "until" are where one stands. Nothing else in there is read. */
const pointsWithAWord = (tree: Root, here: Here) =>
  tree.children.flatMap((node) => {
    const [list] = blocksOf([node], here);
    if (node.type !== "list" || list?.is !== "list") return [];
    return list.items.flatMap((item, i) => {
      const [bold, ...rest] = item.of[0]?.is === "paragraph" ? item.of[0].of : [];
      if (bold?.is !== "strong") return [];
      const { start, end } = pointsOf(node)[i]!.position!;
      return [{ word: wordsOf(bold.of).replace(/(?<=\S)\s*:$/, ""), means: wordsOf([{ is: "paragraph", of: rest }, ...item.of.slice(1)]).replace(/^\s*:?\s*/, ""), line: item.line, from: start.offset!, until: end.offset! }];
    });
  });

/** The text of words.md with nothing but its words. When there is nothing else, it stays as somebody has written it. */
export function onlyWords(text: string): string {
  const { tree } = parse(text);
  const points = pointsWithAWord(tree, { to: () => null, line: () => 1, urls: urlsIn(tree) }).map(({ from, until }) => text.slice(from, until));
  const rest = points.reduce((left, its) => left.replace(its, () => ""), text).replace(/^\s*# Words[ \t]*(?=[\r\n]|$)/, "");
  return rest.trim() ? `# Words\n\n${points.join("\n")}\n` : text;
}

/* ---------- one page ---------- */

const TOO_DEEP = "Here stand more lists or quotes inside each other than anybody can follow. What stands deeper is left out.";
export const GOES_ALONG = `"Known from" stands among the words here, so whoever gets a link to the map reads it, too. In a point of its own it stays with you: "- Known from: ...".`;

/** What every page has: a title, words, and headings with words under them. Its facts come back as they stand there, or null when they never end. */
function readText(page: string, raw: string, isPage: (page: string) => boolean, say: Say, mention: Say): { text: Text; yaml: string | null } {
  const file = `${page}.md`;
  const name = page.slice(page.indexOf("/") + 1);
  const text = tidy(raw);
  const bad = text.split("\n").findIndex((l) => l.includes("\uFFFD"));
  if (bad >= 0) say(file, bad + 1, "Some letters here can't be read. Save the file as UTF-8.");

  const { facts: yaml, open, bodyAt, bodyLine } = splitPage(text);
  if (open) say(file, 1, `The facts begin with "---", and have to end with a line "---" too.`);

  const { tree, tooDeep, hidden } = parse(text.slice(bodyAt));
  const lines = text.split("\n").length;
  const links: Link[] = [];
  const here: Here = {
    urls: urlsIn(tree),
    line: (n) => Math.min((n.position?.start.line ?? 1) + bodyLine - 1, lines),
    to: linksFrom(page, isPage),
  };
  if (tooDeep) say(file, here.line(tooDeep), TOO_DEEP);
  if (hidden) say(file, here.line(hidden), HIDDEN_LETTERS);
  for (const n of knownAmongTheWords(tree)) mention(file, here.line(n), GOES_ALONG);
  eachNode(tree, (n) => {
    if (n.type === "link" || n.type === "definition") links.push({ url: n.url, line: here.line(n) });
  });

  let title = "";
  let titleLine = 0;
  const before: Block[] = [];
  const sections: Section[] = [];
  const knownFrom: Known[] = [];
  for (const node of tree.children) {
    if (node.type === "heading" && node.depth === 1) {
      if (!titleLine) [title, titleLine] = [wordsOf(blocksOf([node], here)), here.line(node)];
      else say(file, here.line(node), `This is a second title. A page has one, so begin this heading with "## ".`); // 1
    } else if (node.type === "heading" && node.depth === 2) sections.push({ name: wordsOf(blocksOf([node], here)), line: here.line(node), of: [] });
    else {
      (sections.at(-1)?.of ?? before).push(...blocksOf([node], here));
      knownFrom.push(...knownFromIn(node, here, sections.at(-1)?.name ?? title));
    }
  }
  if (!title) say(file, Math.min(bodyLine, lines), `The page has no title. Begin it with "# " and a name.`); // 1

  return { text: { page: { page, name, title: title || name, before, sections, knownFrom }, file, titleLine: titleLine || 1, links }, yaml: open ? null : yaml };
}

function readPage(kind: Kind, name: string, file: string, raw: string, isPage: (page: string) => boolean, say: Say, mention: Say): Found {
  const { text, yaml } = readText(`${kind}/${name}`, raw, isPage, say, mention);
  const facts: Facts = yaml === null ? { said: new Map(), wrong: [], look: [] } : readFacts(kind, yaml);
  for (const w of facts.wrong) say(file, w.line, w.says);
  for (const l of facts.look) mention(file, l.line, l.says);
  const said = (fact: string) => facts.said.get(fact)?.value ?? [];
  const one = (fact: string) => said(fact)[0] ?? "";
  const isYes = (fact: string, meant: string) => {
    if (!["", "yes", "no"].includes(one(fact))) say(file, facts.said.get(fact)?.line ?? 1, `"${fact}:" is yes for ${meant}, and isn't there for everything else.`); // 2
    return one(fact) === "yes";
  };
  const itsMap = itsMapIn(one("map"));
  if (itsMap && "cannot" in itsMap) say(file, facts.said.get("map")!.line, itsMap.cannot); // 2
  if (one("responsible for") && one("what it is")) say(file, facts.said.get("what it is")!.line, "A box says what it is responsible for, or what it is, and never both."); // 2
  if (one("sign") && !signOf(one("sign"))) say(file, facts.said.get("sign")!.line, `"sign:" is plus or minus, and isn't there when nobody knows it.`); // 2
  return { ...text, page: pageOfKind(kind, text.page, said, one, isYes, itsMap && "cannot" in itsMap ? null : itsMap), facts };
}

const signOf = (says: string): Arrow["sign"] => (says === "plus" || says === "minus" ? says : null);

function pageOfKind(kind: Kind, page: Page, said: (fact: string) => string[], one: (fact: string) => string, isYes: (fact: string, meant: string) => boolean, itsMap: Part["itsMap"]): AnyPage {
  switch (kind) {
    case "parts":
      return {
        ...page, kind, inside: one("inside") || null, responsibleFor: one("responsible for"), whatItIs: one("what it is"), groups: [...new Set(said("group"))], note: one("note"), talkTo: one("talk to"),
        code: said("code").map((c) => c.replace(/^\.\//, "").replace(/\/+$/, "")), overview: isYes("overview", "a part that only shows separate systems beside each other"), itsMap,
      };
    case "arrows":
      return { ...page, kind, from: [...new Set(said("from"))], to: one("to"), sign: signOf(one("sign")), delay: one("delay") === "no" ? "" : one("delay"), when: one("when"), gets: one("gets"), note: one("note"), aside: isYes("aside", "something beside the main way") };
    case "events":
      return { ...page, kind, inside: one("inside") || null, steps: stepsIn(page.before) };
  }
}

/** The story that some words tell: their numbered points, each with the parts and arrows it links to. */
export const stepsIn = (words: readonly Block[]): Told[] =>
  words.flatMap((b) => (b.is === "list" && b.numbered ? b.items : [])).map(({ of, line }) => ({ of, at: linksIn(of).filter((to) => /^(?:parts|arrows)\//.test(to)), line }));

/* ---------- names that don't exist: 3 and 4 ---------- */

function checkNames(map: SystemMap, found: Found[], settings: Settings, placeLine: (name: string) => number, say: Say) {
  const parts = map.parts.map((p) => p.name);
  const noPart = (name: string) => `"${name}" names no part.${didYouMean(name, parts)}`;

  if (settings.readable && settings.opens && !partNamed(map, settings.opens)) say("map.json", settings.line(settings.opens), `"opens": ${noPart(settings.opens)}`);
  for (const [level, boxes] of Object.entries(map.places))
    for (const name of [level, ...Object.keys(boxes)]) if (!partNamed(map, name)) say("places.json", placeLine(name), noPart(name));

  for (const { page, file, facts } of found) {
    const line = (fact: string) => facts.said.get(fact)?.line ?? 1;
    for (const fact of ["inside", "from", "to"])
      for (const name of facts.said.get(fact)?.value ?? []) {
        const part = partNamed(map, name);
        if (!part) say(file, line(fact), `"${fact}": ${noPart(name)}`);
        else if (part.overview && fact !== "inside") say(file, line(fact), `"${fact}": "${name}" is only an overview, and nothing asks it or is asked by it. Name the part in it that is meant.`);
      }
    if (page.kind === "parts") {
      const loop = around(map, page.name).map((p) => p.name);
      if (partNamed(map, loop.at(-1))?.inside === page.name) say(file, line("inside"), `The part stands inside itself: ${[...loop, page.name].join(", ")}.`);
    }
  }
}

const noPage = (page: string, pages: readonly string[]) => `There is no page ${page}.${didYouMean(page, pages)}`;

function checkLinks(all: readonly Text[], texts: Texts, say: Say, mention: Say) {
  const pages = all.map((t) => t.page.page);
  for (const { page, file, links } of all)
    for (const { url, line: at } of links) {
      const leads = leadsTo(folderOf(page.page), url);
      if (!leads || "web" in leads) continue;
      const inMap = /^system-map\/(.+)$/.exec(leads.file)?.[1];
      if (inMap !== undefined && !Object.hasOwn(texts, inMap)) {
        if (inMap === `${INSTRUCTIONS}.md`) mention(file, at, "This leads to the instructions, and there are none here. A map that somebody has fetched comes without them. So on the page it is only a word.");
        else if (Object.hasOwn(texts, `${inMap}.md`)) say(file, at, `The link to ${inMap} needs .md at the end.`);
        else say(file, at, `The link leads nowhere. ${noPage(inMap.replace(/\.md$/, ""), pages)}`);
      }
    }
}

/* ---------- who counts on what: 5 ---------- */

export const NOTHING_TO_COUNT_ON = `Nobody can read here what can be counted on. It stands under "## What ... can count on". When nobody has decided it yet, ask at this arrow.`;

/** Where one thing changes another, nobody promises anything. Then somebody wants to know why. */
export const NO_REASON = "Nobody can read here why the one changes the other. Say it in a sentence under the title. When nobody knows it, ask at this arrow.";

const bare = (name: string) => name.toLowerCase().replace(/^(?:the|our|an?) /, "").replace(/[-\s]+/g, " ").trim();

/** The heading under which the promises stand, and who can count on them. */
export const COUNTS_ON = /^what (.+) can count on$/i;

/** Every heading "What ... can count on" names somebody at this arrow, so a slip of the pen never turns a promise round. */
function checkPromises(map: SystemMap, arrow: Arrow, file: string, say: Say, mention: Say) {
  const ends = [...arrow.from, arrow.to];
  const known = arrow.from.length > 0 && ends.every((e) => partNamed(map, e));
  const names = (end: string, who: string) => around(map, end).some((p) => bare(p.title) === bare(who) || bare(p.name) === bare(who));
  let promised = false;
  for (const section of arrow.sections) {
    const who = COUNTS_ON.exec(section.name)?.[1];
    if (who === undefined) continue;
    promised ||= section.of.length > 0;
    const from = /^those who ask$/i.test(who) || arrow.from.some((name) => names(name, who));
    const to = names(arrow.to, who);
    if (!known || from !== to) continue;
    const way = `It goes from ${arrow.from.join(" and ")} to ${arrow.to}.`;
    say(file, section.line, to ? `"${who}" stands around both ends of this arrow, so nobody can tell who counts on it. ${way}` : `"${who}" names nobody at this arrow. ${way}`);
  }
  const hasWords = arrow.before.length > 0 || arrow.sections.some((s) => s.of.length);
  if (arrow.sign ? !hasWords : !promised) mention(file, 1, arrow.sign ? NO_REASON : NOTHING_TO_COUNT_ON);
}

/* ---------- events: 6 ---------- */

function checkSteps(steps: readonly Told[], file: string, say: Say) {
  if (steps.length < 2) say(file, 1, "Something that happens has two steps at least: 1. and 2.");
  for (const step of steps) if (!step.at.length) say(file, step.line, "The step doesn't say where it happens. Link some of its words to a part or an arrow.");
}

/* ---------- only worth a look ---------- */

function lookInside(map: SystemMap, part: string, file: string, mention: Say) {
  const inside = map.parts.filter((p) => p.inside === part).length;
  if (inside > MOST_BOXES) mention(file, 1, `There are ${inside} parts inside it. On a small screen nobody can read all of them at once. Can some of them be understood as one?`);
}

/** People begin with what stands before the first heading. When the steps stand there, the picture has their numbers. */
function lookAtTheStart({ before, sections }: Page, file: string, mention: Say) {
  const isTold = (words: readonly Block[]) => stepsIn(words).some((step) => step.at.length);
  const hidden = isTold(before) ? undefined : sections.find((s) => isTold(s.of));
  if (hidden) mention(file, hidden.line, "Nobody sees these steps at the start, and the picture there has no numbers. Only what stands before the first heading is shown. Move them up, in front of it.");
}
