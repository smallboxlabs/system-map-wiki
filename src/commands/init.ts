// Brings a project the one folder that Claude needs. This is the only place in the app that knows about Claude, because the folder is Claude's.

import { forAProject } from "../files/index.ts";
import { type Around, isAgreed } from "./around.ts";

export const WHAT_IT_DOES = "brings this project what Claude needs to make a map of it: one folder, after a yes";
const NOW = "Now open Claude in this folder, and type /update-map";

/** Says which files it would write, and writes them after a yes. Whether it could do what it is for, is the answer. */
export async function init(around: Around, isYes: boolean): Promise<boolean> {
  const { folder, say } = around;
  const { files, write } = forAProject(folder);
  const all = (stands: (typeof files)[number]["stands"]) => files.filter((f) => f.stands === stands).map((f) => `  ${f.place}\n`).join("");
  const [missing, changed] = [all("nothing"), all("something else")];
  if (changed) say(`This is there already, and says something else. It stays as it is. To get ours, take it away first, and type this again:\n\n${changed}`);
  if (!missing) {
    if (!changed) say(`All of it is here already. ${NOW}`);
    return true;
  }
  say(`To make a map of this project, Claude needs these files here:\n\n${missing}\nNothing else is changed.`);
  const agreed = await isAgreed(around, isYes, "Shall I write them?", { no: "Nothing is written.", toDoIt: "npx system-map-wiki init --yes" });
  if (agreed !== "yes") return agreed === "no";
  write();
  say(`Written. ${NOW}`);
  return true;
}
