// Gives Claude Code the add-on, or its newest version. Claude Code does all of it with its own commands, and takes the add-on from this app's repository.
// This is the only place in the app that starts another program.

import { spawnSync } from "node:child_process";
import path from "node:path";
import type { Around } from "./around.ts";

const NAME = "system-map";
const LIST = "system-map-wiki";
const ID = `${NAME}@${LIST}`;
const INSTALL = `plugin install ${NAME} --marketplace smallboxlabs/${LIST}`;

export const WHAT_IT_GIVES = "gives Claude Code the add-on that makes small maps, alone or together with you";
const WHAT_NOW = `Then say what you want to understand, or type one of these:

  /system-map:make       makes a small map that explains one thing to somebody else
  /system-map:together   explores something with you, while the map grows
  /system-map:link       gets a link to a map
  /system-map:my-maps    shows the maps that you have sent

If Claude Code is open already, type this there: /reload-plugins`;

type Ran = { ok: boolean; out: string; said: string };
/** One of the add-ons that Claude Code has, as it says it itself. */
type Has = { id: string; scope: string; version: string; enabled: boolean; projectPath?: string };

/** Whether Claude Code has it now. "folder" is where somebody stands: it can have an add-on for one project only. */
export function addOn({ folder, say, complain }: Around): boolean {
  /** Every line comes from this file, so a shell can read it. On Windows, Claude Code can be a file that only a shell starts. */
  const run = (line: string): Ran => {
    const env = { ...process.env, NoDefaultCurrentDirectoryInExePath: "1" }; // otherwise Windows looks for "claude" in this folder first, and somebody else can have put one there
    const { status, stdout, stderr } = spawnSync(line, { shell: true, cwd: folder, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { ok: status === 0, out: stdout ?? "", said: `${stdout ?? ""}${stderr ?? ""}`.trim() };
  };
  const claude = (line: string) => run(`claude ${line}`);

  if (!claude("--version").ok) {
    complain(`This terminal doesn't find Claude Code, and the add-on is a part of it.\n\nIf you have Claude Code, open it and type this there:\n\n  /${INSTALL}\n\nIf you don't have it yet: https://claude.com/claude-code`);
    return false;
  }

  const before = foundBy(claude, folder);
  const isThere = before.length > 0;
  say(isThere ? "Claude Code has the add-on already. Looking for a newer version ..." : "Claude Code gets the add-on ...");

  // It remembers the list that an add-on comes from, also when the add-on is gone. So it reads that list again first. When it has never had one, that fails,
  // and the installation brings the list
  const list = claude(`plugin marketplace update ${LIST}`);
  const steps: (() => Ran)[] = isThere
    ? [() => list, ...before.map(({ scope }) => () => claude(`plugin update ${ID} --scope ${scope}`)), ...(before.some((one) => !one.enabled) ? [() => claude(`plugin enable ${ID}`)] : [])]
    : [() => claude(INSTALL)];
  for (const step of steps) {
    const { ok, said } = step();
    if (ok) continue;
    complain(`\n${run("git --version").ok ? SAID(said) : NO_GIT}`);
    return false;
  }

  const [was, is] = [before[0]?.version, foundBy(claude, folder)[0]?.version];
  const done = !isThere ? "Done." : was === is ? `Done. You have the newest version already: ${is}.` : `Done. You have version ${is} now. Before, it was ${was}.`;
  say(`\n${done} ${WHAT_NOW}`);
  return true;
}

const NO_GIT = "That didn't work. Claude Code gets the add-on with git, and this terminal doesn't find git.\n\nYou can get it here: https://git-scm.com\nThen open a new terminal, and type the same line again.";
const SAID = (said: string) => `That didn't work. Claude Code said:\n\n${said}\n\nAn old Claude Code may not know add-ons of this kind. This gets the new one: claude update\nIf it still fails, please tell us: https://github.com/smallboxlabs/${LIST}/issues`;

/** The add-on, wherever it counts in this folder: only here, for everybody in this project, or for this person everywhere. */
function foundBy(claude: (line: string) => Ran, folder: string): Has[] {
  try {
    const all = (JSON.parse(claude("plugin list --json").out) as Has[]).filter((one) => one.id === ID);
    const isHere = ({ scope, projectPath }: Has) => scope === "user" || (projectPath !== undefined && path.relative(projectPath, folder) === "");
    return ["local", "project", "user"].flatMap((scope) => all.filter((one) => one.scope === scope && isHere(one)));
  } catch {
    return [];
  }
}
