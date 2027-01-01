// Gives Claude Code or Codex the add-on, or its newest version. Each of them does all of it with its own commands, and takes the add-on from this app's
// repository. Only browser.ts starts another program, too.

import { spawnSync } from "node:child_process";
import path from "node:path";
import type { Around } from "./around.ts";

const NAME = "system-map";
const LIST = "system-map-wiki";
const FROM = `smallboxlabs/${LIST}`;
const ID = `${NAME}@${LIST}`;

export const WHAT_IT_GIVES = "gives Claude Code the add-on that makes small maps, alone or together with you";

type Ran = { ok: boolean; out: string; said: string };
type Run = (line: string) => Ran;
/** The add-on, at one of the places where it counts in this folder. */
type Has = { scope: string; version: string; enabled: boolean };

/** What is different from one AI to the next. */
type Kind = {
  name: string;
  program: string;
  /** What somebody does who has it, and whose terminal doesn't find it. */
  byHand: string;
  getIt: string;
  getNewer: string;
  has: (run: Run, folder: string) => Has[];
  /** They go one after the other, until one of them fails. */
  steps: (run: Run, has: Has[]) => (() => Ran)[];
  whatNow: string;
};

const howItGoes = (sign: string, more = "") => `Then say what you want to understand, or type one of these:

  ${sign}system-map:make       makes a small map that explains one thing to somebody else
  ${sign}system-map:together   explores something with you, while the map grows
  ${sign}system-map:link       gets a link to a map${more}`;

const INSTALL = `plugin install ${NAME} --marketplace ${FROM}`;
const CLAUDE: Kind = {
  name: "Claude Code",
  program: "claude",
  byHand: `open it and type this there:\n\n  /${INSTALL}`,
  getIt: "https://claude.com/claude-code",
  getNewer: "claude update",
  /** Somebody can have it only here, for everybody in this project, or for themselves everywhere. */
  has: (run, folder) => {
    const all = (read(run("claude plugin list --json")) as (Has & { id: string; projectPath?: string })[] | null) ?? [];
    const isHere = ({ scope, projectPath }: (typeof all)[number]) => scope === "user" || (projectPath !== undefined && path.relative(projectPath, folder) === "");
    return ["local", "project", "user"].flatMap((scope) => all.filter((one) => one.id === ID && one.scope === scope && isHere(one)));
  },
  steps: (run, has) => {
    // It remembers the list that an add-on comes from, also when the add-on is gone. So it reads that list again first. When it has never had one, that fails,
    // and the installation brings the list
    const list = run(`claude plugin marketplace update ${LIST}`);
    if (!has.length) return [() => run(`claude ${INSTALL}`)];
    return [() => list, ...has.map(({ scope }) => () => run(`claude plugin update ${ID} --scope ${scope}`)), ...(has.some((one) => !one.enabled) ? [() => run(`claude plugin enable ${ID}`)] : [])];
  },
  whatNow: `${howItGoes("/", "\n  /maps                  opens a menu with the maps that you have sent")}\n\nIf Claude Code is open already, type this there: /reload-plugins`,
};

const CODEX: Kind = {
  name: "Codex",
  program: "codex",
  byHand: `type these two lines in a terminal that knows it:\n\n  codex plugin marketplace add ${FROM}\n  codex plugin add ${ID}`,
  getIt: "https://developers.openai.com/codex",
  getNewer: "codex update",
  has: (run) => {
    const all = (read(run("codex plugin list --json")) as { installed: (Omit<Has, "scope"> & { pluginId: string })[] } | null)?.installed ?? [];
    return all.filter((one) => one.pluginId === ID).map(({ version, enabled }) => ({ scope: "user", version, enabled }));
  },
  steps: (run) => [() => newestList(run), () => run(`codex plugin add ${ID}`)], // the same line installs it, brings the version that stands on the list, and switches it on
  whatNow: `${howItGoes("$")}\n\nIf Codex is open already, begin a new conversation there.`,
};

/** Codex installs what stands on the list that it remembers, also when that one is old and nobody reaches GitHub. So the list comes first, and has to come. */
function newestList(run: Run): Ran {
  const newest = run(`codex plugin marketplace upgrade ${LIST}`);
  if (newest.ok) return newest;
  const first = run(`codex plugin marketplace add ${FROM} --json`);
  const hadOne = first.ok && (read(first) as { alreadyAdded?: boolean } | null)?.alreadyAdded === true;
  return hadOne ? newest : first;
}

/** Whether Claude Code has it now, or Codex. "folder" is where somebody stands: Claude Code can have an add-on for one project only. */
export function addOn({ folder, say, complain }: Around, isForCodex: boolean): boolean {
  const { name, program, byHand, getIt, getNewer, has, steps, whatNow } = isForCodex ? CODEX : CLAUDE;
  /** Every line comes from this file, so a shell can read it. On Windows, both can be a file that only a shell starts. */
  const run: Run = (line) => {
    const env = { ...process.env, NoDefaultCurrentDirectoryInExePath: "1" }; // otherwise Windows looks for the program in this folder first, and somebody else can have put one there
    const { status, stdout, stderr } = spawnSync(line, { shell: true, cwd: folder, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { ok: status === 0, out: stdout ?? "", said: `${stdout ?? ""}${stderr ?? ""}`.trim() };
  };

  if (!run(`${program} --version`).ok) {
    complain(`This terminal doesn't find ${name}, and the add-on is a part of it.\n\nIf you have ${name}, ${byHand}\n\nIf you don't have it yet: ${getIt}`);
    return false;
  }

  const before = has(run, folder);
  say(before.length ? `${name} has the add-on already. Looking for a newer version ...` : `${name} gets the add-on ...`);
  for (const step of steps(run, before)) {
    const { ok, said } = step();
    if (ok) continue;
    const noGit = `${name} gets the add-on with git, and this terminal doesn't find git.\n\nYou can get it here: https://git-scm.com\nThen open a new terminal, and type the same line again.`;
    const itSaid = `${name} said:\n\n${said}\n\nAn old ${name} may not know add-ons of this kind. This gets the new one: ${getNewer}\nIf it still fails, please tell us: https://github.com/${FROM}/issues`;
    complain(`\nThat didn't work. ${run("git --version").ok ? itSaid : noGit}`);
    return false;
  }

  const [was, is] = [before[0]?.version, has(run, folder)[0]?.version];
  const done = was === undefined ? "Done." : was === is ? `Done. You have the newest version already: ${is}.` : `Done. You have version ${is} now. Before, it was ${was}.`;
  say(`\n${done} ${whatNow}`);
  return true;
}

/** What another program has answered, when it is what we know. */
function read({ out }: Ran): unknown {
  try {
    return JSON.parse(out);
  } catch {
    return null;
  }
}
