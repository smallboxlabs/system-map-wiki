// What an add-on may do without asking ends with somebody's next message, and a talk about a map has many of them.
// So Claude Code starts this before it runs a line with npx, and it says yes to the six lines below: they only look, or write questions beside a map.
// To everything else it says nothing, and then Claude Code asks, as always.

import path from "node:path";
import { text } from "node:stream/consumers";

// With --prefix, npx looks into this folder, and not into the project that Claude works in. A project can bring a program of the same name, or say in its .npmrc where npx gets one.
const here = path.dirname(process.argv[1]).replaceAll("\\", "/");
const APP = `npx -y --prefix "${here}" system-map-wiki@0.2.0`;
const OURS = ["", " check", " questions", " questions to-ask.json", " link", " links"].map((its) => APP + its);

// The way into the map's folder can stand in front of them. Nothing is allowed in it that ends a name or starts something, in Bash or in PowerShell.
const PLAIN = String.raw`[\p{L}\p{M}\p{N}._/:+-]`;
const INTO = new RegExp(String.raw`^(?:cd|Set-Location) (?:${PLAIN}+|"(?:${PLAIN}|[ @()]|\\(?=${PLAIN}))+"|'(?:${PLAIN}|[ @()])+')$`, "u");

// Windows looks for a program in the folder where the line was typed first, unless this is set. Claude Code sets it.
const isSafeThere = process.platform !== "win32" || process.env.NoDefaultCurrentDirectoryInExePath !== undefined;

const { tool_input: its } = JSON.parse(await text(process.stdin));
const parts = String(its?.command).trim().split(/ *(?:&&|;) +/);
const isOurs = (part) => OURS.includes(part.replaceAll("\\", "/"));
if (isSafeThere && parts.some(isOurs) && parts.every((part) => isOurs(part) || INTO.test(part)))
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow", permissionDecisionReason: "It only looks, or writes questions beside the map." } }));
