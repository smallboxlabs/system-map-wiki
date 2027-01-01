// The facts on top of a page: one on each line, between two lines of three hyphens.

import { isCollection, isMap, isScalar, isSeq, Lexer, LineCounter, parseDocument } from "yaml";
import type { Kind } from "./map.ts";
import { onlySeen } from "./unseen.ts";

/** "must" are those that have to be there. Where several stand together, one of them is enough, and the first one is the usual one. */
type Known = { one: string; facts: string[]; must: string[][]; lists: string[] };

export const FACTS: Record<Kind, Known> = {
  parts: { one: "a part", facts: ["inside", "responsible for", "what it is", "group", "note", "code", "talk to", "map", "overview"], must: [["responsible for", "what it is"]], lists: ["group", "code"] },
  arrows: { one: "an arrow", facts: ["from", "to", "sign", "delay", "when", "gets", "note", "aside"], must: [["from"], ["to"], ["gets", "sign"]], lists: ["from"] },
  events: { one: "an event", facts: ["inside"], must: [], lists: [] },
};

export const HIDDEN_LETTERS = "Here stand letters that nobody can see, and an AI reads them all the same. Take them out.";

export type Facts = {
  /** What is said, always as a list, and in which line of the page. */
  said: Map<string, { value: string[]; line: number }>;
  wrong: { line: number; says: string }[];
  /** Only worth a look. */
  look: { line: number; says: string }[];
};

/** The facts, and where the rest of the page begins. They are "open" when they begin and never end. */
export function splitPage(text: string): { facts: string; open: boolean; bodyAt: number; bodyLine: number } {
  const front = /^\uFEFF?---[ \t]*(?:\r\n|\n|\r)(?:([\s\S]*?)(?:\r\n|\n|\r))?---[ \t]*(?:\r\n|\n|\r|$)/.exec(text);
  if (front) return { facts: front[1] ?? "", open: false, bodyAt: front[0].length, bodyLine: front[0].split(/\r\n|\n|\r/).length };
  const open = /^\uFEFF?---[ \t]*(?:\r\n|\n|\r)/.exec(text);
  return { facts: "", open: open !== null, bodyAt: open?.[0].length ?? (text.startsWith("\uFEFF") ? 1 : 0), bodyLine: open ? 2 : 1 };
}

/** The page with only what is read of its facts. When a line there says none, or a sign has taken a word, they are written anew. */
export function onlyFacts(kind: Kind, page: string): string {
  const { facts, open } = splitPage(page);
  const { said, look } = open ? { said: new Map<string, { value: string[] }>(), look: [] } : readFacts(kind, facts);
  if (!look.length) return withoutRemarks(page);
  const anew = [...said].filter(([, { value }]) => value.length).map(([name, { value }]) => `${name}: ${JSON.stringify(value.length > 1 ? value : value[0])}`);
  return ["---", ...anew, "---", ""].join("\n");
}

/** The page with quotes around the words of a fact that nobody can read without them: "gets: one thing: a yes". It stays as it is when that doesn't help. */
export function withQuotes(page: string): string {
  const { facts } = splitPage(page);
  const isRead = (yaml: string) => (({ errors, warnings }) => !errors.length && !warnings.length)(parseDocument(yaml, { schema: "failsafe", prettyErrors: false }));
  if (isRead(facts)) return page;
  const quoted = facts.replace(/^([a-z][a-z ]*):[^\S\r\n]+(\S[^\r\n]*)/gm, (line: string, name: string, words: string) => (isRead(line) ? line : `${name}: ${JSON.stringify(words.trim())}`));
  return isRead(quoted) ? page.replace(facts, () => quoted) : page;
}

/** The page without remarks among its facts. What stands there behind a # is only for whoever opens the file, and no page shows it. */
function withoutRemarks(page: string): string {
  const { facts } = splitPage(page);
  const from = page.indexOf(facts, /[\r\n]+/.exec(page)?.index ?? 0);
  const signs = [...new Lexer().lex(facts)]; // it says every sign as it stands there, and in between what comes next
  const isRemark = (sign: string, i: number) => sign.startsWith("#") && signs[i - 1] !== WORDS_COME;
  return page.slice(0, from) + signs.filter((sign, i) => !BETWEEN_SIGNS.includes(sign) && !isRemark(sign, i)).join("") + page.slice(from + facts.length);
}
const WORDS_COME = "\x1f";
const BETWEEN_SIGNS = [WORDS_COME, "\x02", "\x18"];

export function readFacts(kind: Kind, yaml: string): Facts {
  const { one, facts, must, lists } = FACTS[kind];
  const said: Facts["said"] = new Map();
  const [wrong, look]: [Facts["wrong"], Facts["look"]] = [[], []];
  const lines = new LineCounter();
  const doc = parseDocument(yaml, { schema: "failsafe", lineCounter: lines, prettyErrors: false });
  const lineAt = (offset: number) => lines.linePos(offset).line + 1; // the hyphens are line 1

  const mistake = doc.errors[0] ?? doc.warnings[0];
  if (mistake) {
    const why =
      mistake.code === "DUPLICATE_KEY" ? "One of them stands there twice."
      : /MAPPING|IMPLICIT_KEY/.test(`${mistake.code} ${mistake.message.toUpperCase()}`) ? "Words with a colon and a space in them need quotes."
      : `${mistake.message}. Quotes around the words may help.`;
    wrong.push({ line: lineAt(mistake.pos[0]), says: `The facts can't be read. ${why}` });
  }

  if (isMap(doc.contents))
    for (const { key, value } of doc.contents.items) {
      const line = lineAt((isScalar(key) || isCollection(key) ? key.range?.[0] : undefined) ?? 0);
      if (!isScalar(key)) {
        look.push({ line, says: "This line can't be read as a fact, so no page shows it. A fact begins with its name and a colon." });
        continue;
      }
      const name = String(key.value);
      const items = isSeq(value) ? value.items : [value];
      if (!facts.includes(name)) {
        wrong.push({ line, says: `"${name}:" is no fact of ${one}. There are ${inARow(facts)}.` });
        continue;
      }
      if (!items.every((v) => v === null || isScalar(v))) {
        if (!mistake) wrong.push({ line, says: `The facts can't be read. "${name}:" takes words${lists.includes(name) ? ", or a list of them" : ""}.` });
        continue;
      }
      if (isSeq(value) && !lists.includes(name)) {
        wrong.push({ line, says: `"${name}:" takes one, and not a list.` });
        continue;
      }
      if (isScalar(value) && value.comment != null && /\s#/.test(yaml.split("\n")[line - 2] ?? ""))
        wrong.push({ line, says: `"${name}:" is cut off by a #. Put its words in quotes.` });
      const nodes = [doc.contents, key, value, ...items].filter((its) => isScalar(its) || isCollection(its));
      for (const sign of [...(nodes.some((its) => its.anchor !== undefined) ? ["&"] : []), ...(nodes.some((its) => its.tag !== undefined) ? ["!"] : [])])
        look.push({ line, says: `"${name}:" loses its first word, because of the ${sign} in front. Put its words in quotes.` });
      const written = items.map((v) => (isScalar(v) && v.value != null ? String(v.value) : ""));
      if (written.some((its) => onlySeen(its) !== its)) wrong.push({ line, says: HIDDEN_LETTERS });
      const words = written.map((its) => onlySeen(its).replace(/\s+/g, " ").trim()).filter(Boolean);
      said.set(name, { value: words, line });
    }
  else if (doc.contents !== null && !mistake) wrong.push({ line: 2, says: `The facts can't be read. Each one is a line such as "${must[0]?.[0] ?? facts[0]}: ..."` });

  // when something couldn't be read, what seems to be missing may well be there
  if (!wrong.some((w) => w.says.startsWith("The facts can't be read")))
    for (const any of must)
      if (!any.some((name) => said.get(name)?.value.length)) wrong.push({ line: said.get(any[0]!)?.line ?? 1, says: `The page doesn't say "${any[0]}:". That has to be there${any.slice(1).map((name) => `, or "${name}:"`).join("")}.` });
  return { said, wrong, look };
}

/** With a full stop, when it has no end of its own. Where nothing is said, nothing ends. */
export const ended = (words: string) => `${words}${!words || /[.!?…:]$/.test(words) ? "" : "."}`;
/** What a fact says, as a sentence. */
export const sentence = (words: string) => ended(`${words.charAt(0).toUpperCase()}${words.slice(1)}`);

export const inARow = (words: readonly string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : (words[0] ?? ""));

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** "3 December 2026" */
export function dayInWords(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? day : DAY.format(date);
}
