// From Markdown to plain data: what is a heading, a list or a link, and what is only words.

import type { List, Nodes, Root } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";
import type { Block, Item, Known, Span } from "./map.ts";
import { onlySeen } from "./unseen.ts";

const DEEPEST = 40; // a list in a list in a list is six. With thousands of them, which only a program writes, a browser falls over

/**
 * "tooDeep" is the first thing in which more would stand than anybody can follow. What is in there is left out. "hidden" is the first one with letters
 * that no screen shows: they can stand in a text as numbers, "&#917573;", so only now they are there to be taken out.
 */
export function parse(markdown: string): { tree: Root; tooDeep: Nodes | null; hidden: Nodes | null } {
  const tree = fromMarkdown(markdown, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });
  let tooDeep: Nodes | null = null;
  let hidden: Nodes | null = null;
  const look = (node: Nodes, depth: number): void => {
    for (const [name, its] of Object.entries(node)) {
      if (typeof its !== "string" || onlySeen(its) === its) continue;
      Object.assign(node, { [name]: onlySeen(its) });
      hidden ??= node;
    }
    if (!("children" in node)) return;
    if (depth < DEEPEST) return node.children.forEach((child) => look(child, depth + 1));
    tooDeep ??= node;
    node.children = [];
  };
  look(tree, 0);
  return { tree, tooDeep, hidden };
}

/** Where a link leads: to the web, to a file of the project (seen from its folder), or nowhere that we follow. */
type Leads = { web: string } | { file: string } | null;

/** A link in a page of "parts", "arrows" and so on, or in one that stands beside those folders (""). */
export function leadsTo(folder: string, url: string): Leads {
  if (/^https?:\/\//i.test(url)) return { web: url };
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(url)) return null;
  const path = url.replace(/[#?].*$/s, "");
  const way = path.startsWith("/") ? [] : ["system-map", folder].filter(Boolean);
  for (const step of path.split("/")) {
    if (step === "..") {
      if (way.pop() === undefined) return { file: path }; // it climbs out of the project, so it is nowhere in there
    } else if (step && step !== ".") way.push(step);
  }
  return { file: way.join("/") };
}

/** What a link in a page becomes: an address on the web, another page of the map, or null, and then the wiki shows only its words. */
export const linksFrom =
  (page: string, isPage: (page: string) => boolean) =>
  (url: string): string | null => {
    const leads = leadsTo(folderOf(page), url);
    if (!leads) return null;
    if ("web" in leads) return leads.web;
    const other = /^system-map\/(.*)\.md$/.exec(leads.file)?.[1];
    return other !== undefined && isPage(other) ? other : null;
  };
export const folderOf = (page: string) => page.slice(0, Math.max(0, page.indexOf("/")));

/** What has to be known to read the words of one page: where its links go, and which line of the file a node stands in. */
export type Here = { to: (url: string) => string | null; line: (node: Nodes) => number; urls: Map<string, string> };

export function urlsIn(tree: Root): Map<string, string> {
  const urls = new Map<string, string>();
  eachNode(tree, (n) => n.type === "definition" && !urls.has(n.identifier) && urls.set(n.identifier, n.url));
  return urls;
}

export function eachNode(node: Nodes, see: (node: Nodes) => void): void {
  see(node);
  if ("children" in node) for (const child of node.children) eachNode(child, see);
}

function spansOf(nodes: readonly Nodes[], here: Here): Span[] {
  const out: Span[] = [];
  const add = (span: Span) => {
    const last = out.at(-1);
    if (span.is !== "text") out.push(span);
    else if (last?.is === "text") last.text += span.text;
    else if (span.text) out.push({ ...span });
  };
  for (const n of nodes)
    switch (n.type) {
      case "text":
      case "html": // words like all others: they are never run
        add({ is: "text", text: n.value });
        break;
      case "inlineCode":
        add({ is: "code", text: n.value });
        break;
      case "strong":
        add({ is: "strong", of: spansOf(n.children, here) });
        break;
      case "emphasis":
        add({ is: "stress", of: spansOf(n.children, here) });
        break;
      case "delete":
        add({ is: "struck", of: spansOf(n.children, here) });
        break;
      case "break":
        add({ is: "break" });
        break;
      case "image":
      case "imageReference": // a map has no pictures, so what the picture shows is said
        add({ is: "text", text: n.alt ?? "" });
        break;
      case "footnoteReference":
        add({ is: "text", text: `[^${n.label ?? n.identifier}]` });
        break;
      case "link":
      case "linkReference": {
        const to = here.to(n.type === "link" ? n.url : (here.urls.get(n.identifier) ?? ""));
        const of = spansOf(n.children, here);
        if (to) add({ is: "link", to, of });
        else of.forEach(add);
      }
    }
  return out;
}

export function blocksOf(nodes: readonly Nodes[], here: Here): Block[] {
  const out: Block[] = [];
  for (const n of nodes)
    switch (n.type) {
      case "paragraph":
      case "heading": {
        const of = spansOf(n.children, here);
        if (of.length) out.push({ is: n.type, of });
        break;
      }
      case "html":
        out.push({ is: "paragraph", of: [{ is: "text", text: n.value }] });
        break;
      case "list": {
        const items = pointsOf(n).map((i) => itemOf(i.children, i.checked ?? null, here.line(i), here));
        if (items.length) out.push({ is: "list", numbered: n.ordered === true, items });
        break;
      }
      case "blockquote":
        out.push({ is: "quote", of: blocksOf(n.children, here) });
        break;
      case "code":
        out.push({ is: "code", text: n.value });
        break;
      case "table":
        out.push({ is: "table", rows: n.children.map((row) => row.children.map((cell) => spansOf(cell.children, here))) });
        break;
      case "thematicBreak":
        out.push({ is: "line" });
        break;
      case "footnoteDefinition":
        out.push(...withInFront(`[^${n.label ?? n.identifier}] `, blocksOf(n.children, here)));
    }
  return out;
}

const itemOf = (nodes: readonly Nodes[], done: boolean | null, line: number, here: Here): Item => ({ of: done === null ? blocksOf(nodes, here) : withInFront(done ? "[x] " : "[ ] ", blocksOf(nodes, here)), line });

function withInFront(text: string, of: Block[]): Block[] {
  const [first, ...rest] = of;
  const [begin, ...more] = first?.is === "paragraph" ? first.of : [];
  if (first?.is !== "paragraph") return [{ is: "paragraph", of: [{ is: "text", text }] }, ...of];
  return [{ is: "paragraph", of: begin?.is === "text" ? [{ is: "text", text: text + begin.text }, ...more] : [{ is: "text", text }, ...first.of] }, ...rest];
}

/* ---------- how somebody knows it ---------- */

const KNOWN_FROM = /^known from:\s*/i;
const bare = (n: Nodes): string => ("value" in n ? n.value : "children" in n ? n.children.map(bare).join("") : "");
/** Such a point stands under what it is about, and is no part of the words: docs/format.md, "How somebody knows it". */
const saysHow = (n: Nodes) => n.type === "listItem" && n.children[0] !== undefined && KNOWN_FROM.test(bare(n.children[0]));
/** The points of a list that belong to its words. */
export const pointsOf = (list: List) => list.children.filter((i) => !saysHow(i));

/** In the middle of a sentence "known from" is a word like others. With a colon behind it, or where a sentence begins, somebody says how they know something. */
const AMONG_THE_WORDS = /known from:|(?:^|[\n(.!?])\s*known from\b/i;
const inWords = (n: Nodes): string => (n.type === "inlineCode" ? "" : "value" in n ? n.value : "children" in n ? n.children.map(inWords).join("") : "");
/** Where somebody says that, and not in a point of its own. So it belongs to the words, and goes wherever they go. */
export const knownAmongTheWords = (n: Nodes): Nodes[] =>
  saysHow(n) || !("children" in n) ? [] : n.type === "paragraph" || n.type === "heading" || n.type === "tableCell" ? (AMONG_THE_WORDS.test(inWords(n)) ? [n] : []) : n.children.flatMap(knownAmongTheWords);

/** Everything that says how somebody knows what stands in here, in the order in which it stands there. "about" is the heading over it. */
export function knownFromIn(node: Nodes, here: Here, about: string): Known[] {
  if (!("children" in node)) return [];
  if (saysHow(node)) return [{ about, from: withoutItsBegin(blocksOf(node.children, here)) }];
  const its = node.type === "listItem" ? wordsOf(blocksOf(node.children.filter((n) => n.type !== "list"), here)) : about;
  return node.children.flatMap((child) => knownFromIn(child, here, its));
}

function withoutItsBegin([first, ...rest]: Block[]): Block[] {
  if (first?.is !== "paragraph") return rest;
  const [begin, next, ...more] = first.of;
  const isBold = begin !== undefined && "of" in begin && next?.is === "text"; // **Known from:** Anna
  const of: Span[] = isBold ? [{ is: "text", text: next.text.trimStart() }, ...more] : begin?.is === "text" ? [{ is: "text", text: begin.text.replace(KNOWN_FROM, "") }, ...first.of.slice(1)] : first.of;
  return [{ is: "paragraph", of: of.filter((span) => span.is !== "text" || span.text) }, ...rest];
}

/** Every page and address that some words link to, each once. */
export function linksIn(of: readonly (Block | Span | Item)[]): string[] {
  const out = new Set<string>();
  const see = (x: Block | Span | Item): void => {
    if ("to" in x) out.add(x.to);
    if ("of" in x) x.of.forEach(see);
    else if ("items" in x) x.items.forEach(see);
    else if ("rows" in x) x.rows.flat(2).forEach(see);
  };
  of.forEach(see);
  return [...out];
}

/** The words as plain text. Paragraphs, points and rows stay apart, and a link is only its words. */
export function plain(of: readonly Block[]): string {
  const said = (block: Block): string => {
    switch (block.is) {
      case "list":
        return block.items.map((item, i) => `${block.numbered ? `${i + 1}.` : "-"} ${item.of.map(said).filter(Boolean).join("\n").replace(/\n(?=.)/g, "\n  ")}`).join("\n");
      case "quote":
        return plain(block.of).replace(/^.*$/gm, (line) => `> ${line}`.trimEnd());
      case "code":
        return `\`\`\`\n${block.text}\n\`\`\``;
      case "table":
        return block.rows.map((row) => row.map(wordsOf).join(" | ")).join("\n");
      case "line":
        return "";
      default:
        return wordsOf(block.of);
    }
  };
  return of.map(said).filter(Boolean).join("\n\n");
}

/** The bare words, in one line. */
export function wordsOf(of: readonly (Block | Span | Item)[]): string {
  const said = (x: Block | Span | Item): string => {
    if (!("is" in x)) return wordsOf(x.of);
    switch (x.is) {
      case "text":
      case "code":
        return x.text;
      case "break":
      case "line":
        return " ";
      case "list":
        return x.items.map(said).join(" ");
      case "table":
        return x.rows.map((row) => row.map(wordsOf).join(" ")).join(" ");
      default:
        return wordsOf(x.of);
    }
  };
  const between = of.some((x) => !("is" in x) || ["paragraph", "heading", "list", "quote", "table"].includes(x.is)) ? " " : "";
  return of.map(said).join(between).replace(/\s+/g, " ").trim();
}

/* ---------- without what no page shows ---------- */

const NOWHERE = "#";
const asAddress = (url: string) => (/^[\w./:?=%#+~,;@-]+$/.test(url) ? url : `<${url.replace(/[\\<>&]/g, "\\$&")}>`);
const A_REMARK = `[//]: ${NOWHERE} ()`; // it keeps the place of a link that is written once for the whole page, so everything around it is read as before

/**
 * The same words, without what stands only in the file: how somebody knows a sentence, the title of a link, and where it leads when the wiki doesn't follow it, the address of a
 * picture, the language of a piece of code, and links that are written once and used by their name. Everything else stays as somebody has written it.
 */
export function onlyWhatIsSeen(markdown: string, to: Here["to"]): string {
  const { tree } = parse(markdown);
  const urls = urlsIn(tree);
  const cuts: { from: number; until: number; now: string }[] = [];
  let gone = 0; // everything in front of here is dealt with already
  eachNode(tree, (n) => {
    if (!n.position) return; // an address that stands there as it is, and becomes a link by itself
    const [start, end] = [n.position.start.offset!, n.position.end.offset!];
    if (end <= gone) return;
    if (saysHow(n)) {
      const line = markdown.lastIndexOf("\n", start - 1) + 1;
      const isAlone = !markdown.slice(line, start).trim();
      gone = isAlone ? end + /^\r?\n?/.exec(markdown.slice(end))![0].length : end;
      cuts.push({ from: isAlone ? line : start, until: gone, now: "" });
      return;
    }
    const its = markdown.slice(start, end);
    const put = (now: string, from = start, until = end) => markdown.slice(from, until) !== now && cuts.push({ from, until, now });
    if (n.type === "definition") put(A_REMARK);
    if (n.type === "image" || n.type === "imageReference") put(`![${(n.alt ?? "").replace(/\s+/g, " ").replace(/[\\[\]*_`<>&~!|]/g, "\\$&")}](${NOWHERE})`);
    if (n.type === "code" && n.lang) put("", start + /^[`~]+/.exec(its)![0].length, start + /^.*/.exec(its)![0].length);
    if ((n.type === "link" || n.type === "linkReference") && its.startsWith("[")) {
      const url = n.type === "link" ? n.url : urls.get(n.identifier)!;
      const leads = to(url);
      const seen = leads === null ? NOWHERE : /^https?:/i.test(leads) ? url : url.replace(/[#?].*$/s, "");
      if (n.type === "linkReference" || n.title || seen !== url) put(`](${asAddress(seen)})`, n.children.at(-1)?.position!.end.offset ?? start + 1);
    }
  });
  return cuts.sort((a, b) => b.from - a.from).reduce((text, { from, until, now }) => text.slice(0, from) + now + text.slice(until), markdown);
}
