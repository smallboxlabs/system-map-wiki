// What an add-on may do without asking ends with somebody's next message, and a talk about a map has many of them.
// So Claude Code starts this before it runs a line with npx, and it says yes to the six lines below: they only look, or write questions beside a map.
// To everything else it says nothing, and then Claude Code asks, as always.

import { readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { text } from "node:stream/consumers";

// With --prefix, npx looks into this folder, and not into the project that Claude works in. A project can bring a program of the same name, or say in its .npmrc where npx gets one.
const here = path.dirname(process.argv[1]).replaceAll("\\", "/");
const APP = `npx -y --prefix "${here}" system-map-wiki@0.2.0`;
const OURS = ["", " check", " questions", " questions to-ask.json", " link", " links"].map((its) => APP + its);

// The way into the map's folder can stand in front of them. Nothing is allowed in it that ends a name or starts something, in Bash or in PowerShell.
const PLAIN = String.raw`[\p{L}\p{M}\p{N}._/:+-]`;
const INTO = new RegExp(String.raw`^(?:cd|Set-Location) (?:(${PLAIN}+)|"((?:${PLAIN}|[ @()]|\\(?=${PLAIN}))+)"|'((?:${PLAIN}|[ @()])+)')$`, "u");

const isWindows = process.platform === "win32";
// Windows looks for a program in the folder where the line was typed first, unless this is set. Claude Code sets it.
const isSafeThere = !isWindows || process.env.NoDefaultCurrentDirectoryInExePath !== undefined;

/** Where this way leads, as this program would say it. Null: that isn't sure, or it is on another computer, and Windows would tell that one who somebody is. */
function leadsTo(from, into, isBash) {
  if (/^[+-]|^[/\\]{2}/.test(into)) return null;
  if (!isWindows) return path.resolve(from, into);
  const its = isBash ? into.replace(/^\/([a-z])(?=\/|$)/i, "$1:/") : into; // Git Bash says /c/ for C:/
  return /^[/\\]|^[a-z]:(?![/\\])/i.test(its) ? null : path.resolve(from, its);
}

// npx looks for what starts our app in node_modules/.bin first: in the folder where the line runs, and in each one above it. So a project can bring a "node" of its own.
const STARTS = /^(?:node|sh|env|cmd)(?:\.\w+)?$/i;
function bringsItsOwn(folder) {
  let names = [];
  try {
    names = readdirSync(path.join(folder, "node_modules/.bin"));
  } catch {} // there is none
  return names.some((name) => STARTS.test(name)) || (folder !== path.dirname(folder) && bringsItsOwn(path.dirname(folder)));
}
/** A folder can also have another name, and npx goes by the real one. */
function asItReallyIs(folder) {
  try {
    return realpathSync(folder);
  } catch {
    return folder; // it isn't there, so nothing runs in it
  }
}

const { tool_input: its, tool_name: tool, cwd } = JSON.parse(await text(process.stdin));
const parts = String(its?.command).trim().split(/ *(?:&&|;) +/);
const isOurs = (part) => OURS.includes(part.replaceAll("\\", "/"));
/** Every folder in which one of the lines can run: a way that leads nowhere leaves it where it was. Null: it isn't sure which ones. */
function whereItRuns() {
  const ways = parts.filter((part) => !isOurs(part)).map((part) => INTO.exec(part)?.slice(1).find(Boolean));
  if (ways.length > 4 || ways.includes(undefined)) return null;
  const all = ways.reduce((some, into) => [...some, ...some.map((folder) => folder && leadsTo(folder, into, tool === "Bash"))], [String(cwd)]);
  return all.includes(null) ? null : all.flatMap((folder) => [folder, asItReallyIs(folder)]);
}
if (isSafeThere && cwd && parts.some(isOurs) && whereItRuns()?.every((folder) => !bringsItsOwn(folder)))
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow", permissionDecisionReason: "It only looks, or writes questions beside the map." } }));
