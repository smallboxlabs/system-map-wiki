// Holds the code against the app's own map: a part uses another one only where the map has an arrow.

import type { SystemMap } from "../src/core/index.ts";

/** What only one part may do, and the modules that do it. */
const ONLY: [RegExp, string, string][] = [
  [/^node:(?:fs|fs\/promises)$/, "files", "opens a file"],
  [/^(?:node:(?:http|https|http2|net|dgram|tls)|hono(?:\/.*)?|@hono\/.*)$/, "server", "listens"],
  [/^react(?:-dom)?(?:\/.*)?$/, "browser", "shows something"],
];
/** Plain functions: no disk, no network, no clock, no browser, and nothing by chance. */
const PURE = ["core", "drawing"];
const OUTSIDE = /\bnew Date\(\s*\)|\bDate\.now\b|\bMath\.random\b|\bperformance\.now\b|\bprocess\.|\bfetch\(|\bdocument\.|\bwindow\.|\blocalStorage\b/;

/** On Windows these end the whole program without a word, when a name has letters that it can't write in its old alphabet. */
const ENDS_IT = /\b(?:rm|rmSync|cp|cpSync)\b/;

/** Whoever wants to know what leaves this computer has one place to look. The page only asks the server that it came from. */
const SENDS = ["links", "browser"];

/** One brings Claude its folder, and the other its add-on. Nothing else in the app knows who Claude is. */
const KNOW_CLAUDE = ["src/commands/init.ts", "src/commands/add-on.ts"];
const START_A_PROGRAM = ["src/commands/add-on.ts", "src/commands/beside.ts", "src/commands/browser.ts", "src/commands/clipboard.ts"]; // Claude Code, the app itself, somebody's browser, and what fills their clipboard

const withoutComments = (code: string) => code.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const importsIn = (code: string) => [...code.matchAll(/(?:\bfrom|\bimport|\brequire)\s*\(?\s*(["'`])([^"'`]+)\1/g)].map((m) => m[2]!);

/** A sentence for every line of the code that the map doesn't allow. "files" are the texts of src, seen from the project's folder. */
export function againstTheMap(files: Record<string, string>, map: SystemMap): string[] {
  const out: string[] = [];
  const partOf = (file: string) => map.parts.find((p) => p.code.some((place) => file === place || file.startsWith(`${place}/`)))?.name;
  const mayUse = (from: string, to: string) => map.arrows.some((a) => a.from.includes(from) && a.to === to);

  for (const [file, text] of Object.entries(files)) {
    const code = withoutComments(text);
    const part = partOf(file);
    if (!part) {
      out.push(`${file} belongs to no part of the map`);
      continue;
    }
    for (const wanted of importsIn(code)) {
      if (!wanted.startsWith(".")) {
        if (/^node:(?:child_process|cluster|worker_threads)$/.test(wanted) && !START_A_PROGRAM.includes(file)) out.push(`${file} uses ${wanted}, and nothing else here starts another program`); // so it never needs git
        const ends = /^node:fs/.test(wanted) ? ENDS_IT.exec(code) : null;
        if (ends) out.push(`${file} uses ${ends[0]} of Node, and that can end the whole program on Windows`);
        for (const [modules, only, does] of ONLY) if (modules.test(wanted) && part !== only) out.push(`${file} uses ${wanted}, and only ${only} ${does}`);
        if (PURE.includes(part) && wanted.startsWith("node:")) out.push(`${file} uses ${wanted}, and ${part} has only plain functions`);
        if (part === "drawing") out.push(`${file} uses ${wanted}, and drawing uses nothing`);
        continue;
      }
      const target = new URL(wanted, `file:///${file}`).pathname.slice(1);
      const other = partOf(target);
      if (other === part) continue;
      if (!other) out.push(`${file} uses ${target}, which belongs to no part of the map`);
      else if (part === "browser" && other === "server") out.push(`${file} uses ${target}, and browser talks to server over the network only`);
      else if (!mayUse(part, other)) out.push(`${file} uses ${target}, and the map has no arrow from ${part} to ${other}`);
      else if (!/\/index\.ts$/.test(target)) out.push(`${file} uses ${target}, which stands behind the door of ${other}`);
    }
    if (PURE.includes(part) && OUTSIDE.test(code)) out.push(`${file} says ${OUTSIDE.exec(code)![0]}, and ${part} has only plain functions`);
    if (/\bfetch\(/.test(code) && !SENDS.includes(part) && !PURE.includes(part)) out.push(`${file} says fetch(, and only links sends something away`);
    if (/Claude/.test(code) && !KNOW_CLAUDE.includes(file)) out.push(`${file} knows about Claude, and only the folder claude does`);
  }
  return out;
}
