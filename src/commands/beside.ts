// A window can stay open when the command that has opened it is over. The menu in Claude Code needs that: it waits only a short time for a command, and is gone
// itself as soon as somebody has chosen something. So the app starts itself once more, and that one goes on beside it, until somebody closes the window.

import { spawn } from "node:child_process";

export type Said = { says: string } | { complains: string };
const NAME = "SYSTEM_MAP_WIKI_BESIDE";

/** It is done with the first thing that the other one says. From then on that one is alone. */
export const startBeside = (args: readonly string[], app = process.argv[1]!): Promise<Said> =>
  new Promise((done, failed) => {
    const other = spawn(process.execPath, [...process.execArgv, app, ...args], { detached: true, windowsHide: true, stdio: ["ignore", "ignore", "ignore", "ipc"], env: { ...process.env, [NAME]: "yes" } });
    other.once("error", failed);
    other.once("exit", () => failed(new Error("The window couldn't be opened.")));
    // it goes on listening: Node breaks when a second thing comes in the same moment, and nobody hears it any more
    other.on("message", (said) => {
      if (other.connected) other.disconnect();
      other.unref();
      done(said as Said);
    });
  });

type Here = { say: (says: string) => void; complain: (complains: string) => void; beside?: typeof startBeside };
/** The first one speaks in the terminal, and can start the other one. What that one says goes to the first one, for as long as somebody listens there. And it starts none, or there would be one more each time. */
export function firstOrBeside(): Here {
  if (process.env[NAME] === undefined || !process.send) return { say: console.log, complain: console.error, beside: startBeside };
  const tells = (said: Said) => void (process.connected && process.send!(said, undefined, undefined, () => {})); // the first one can go in the same moment
  return { say: (says) => tells({ says }), complain: (complains) => tells({ complains }) };
}
