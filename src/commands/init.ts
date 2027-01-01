// Brings a project the one folder that Claude needs, or Codex. Only this file and add-on.ts know about any AI, because each looks for such a folder at a
// place of its own.

import { forAProject } from "../files/index.ts";
import { type Around, isAgreed } from "./around.ts";

export const WHAT_IT_DOES = "brings this project what Claude needs to make a map of it: one folder, after a yes";
const CLAUDE = { name: "Claude", folder: ".claude/skills/update-map", typed: "/update-map", command: "npx system-map-wiki init" };
const CODEX: typeof CLAUDE = { name: "Codex", folder: ".agents/skills/update-map", typed: "$update-map", command: "npx system-map-wiki init --codex" };

/** Says which files it would write, and writes them after a yes. Whether it could do what it is for, is the answer. */
export async function init(around: Around, isYes: boolean, isForCodex: boolean): Promise<boolean> {
  const { say } = around;
  const { name, folder, typed, command } = isForCodex ? CODEX : CLAUDE;
  const now = `Now open ${name} in this folder, and type ${typed}`;
  const { files, write } = forAProject(around.folder, folder);
  const all = (stands: (typeof files)[number]["stands"]) => files.filter((f) => f.stands === stands).map((f) => `  ${f.place}\n`).join("");
  const [missing, changed] = [all("nothing"), all("something else")];
  if (changed) say(`This is there already, and says something else. It stays as it is. To get ours, take it away first, and type this again:\n\n${changed}`);
  if (!missing) {
    if (!changed) say(`All of it is here already. ${now}`);
    return true;
  }
  say(`To make a map of this project, ${name} needs these files here:\n\n${missing}\nNothing else is changed.`);
  const agreed = await isAgreed(around, isYes, "Shall I write them?", { no: "Nothing is written.", toDoIt: `${command} --yes` });
  if (agreed !== "yes") return agreed === "no";
  write();
  say(`Written. ${now}`);
  return true;
}
