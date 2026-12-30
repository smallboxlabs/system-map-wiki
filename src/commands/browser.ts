// Starts the browser that somebody has chosen. Other programs on this computer can read what stands behind a command, so no key may ever come here: only an
// address of this computer, from which the browser is led on.

import { spawn } from "node:child_process";
import path from "node:path";

const HERE = /^http:\/\/127\.0\.0\.1:\d+\/[\w-]*$/;

/** The program that does it on this system. On Windows with its whole way, because a name is looked for in the folder where somebody stands first. */
export function starterOn(system: NodeJS.Platform, windows = process.env.SystemRoot ?? "C:\\Windows"): [string, ...string[]] {
  if (system === "win32") return [path.win32.join(windows, "System32", "rundll32.exe"), "url.dll,FileProtocolHandler"];
  return [system === "darwin" ? "/usr/bin/open" : "xdg-open"];
}

/** Whether a browser really opens, this can't say. It fails only when there is nothing to start. */
export async function inTheirBrowser(address: string): Promise<void> {
  if (!HERE.test(address)) throw new Error("This isn't an address to start a browser with.");
  const [program, ...before] = starterOn(process.platform);
  await new Promise<void>((started, failed) => {
    const its = spawn(program, [...before, address], { stdio: "ignore", detached: true, windowsHide: true });
    its.once("error", failed);
    its.once("spawn", () => (its.unref(), started()));
  });
}
