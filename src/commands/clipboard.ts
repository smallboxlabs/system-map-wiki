// Puts something into the clipboard of this computer. A link has a key in it, and other programs can read what stands in a command line. So the program that
// does it gets the text handed over, and nothing of it stands behind its name.

import { spawn } from "node:child_process";
import path from "node:path";

type Program = [string, ...string[]];

/** The programs that can do it on this system, in the order in which they are tried. On Windows with its whole way, as for the browser. */
export function copiersOn(system: NodeJS.Platform, { SystemRoot = "C:\\Windows", WAYLAND_DISPLAY }: NodeJS.ProcessEnv): Program[] {
  if (system === "win32") return [[path.win32.join(SystemRoot, "System32", "clip.exe")]];
  if (system === "darwin") return [["/usr/bin/pbcopy"]];
  const [forWayland, forX11]: Program[][] = [[["wl-copy"]], [["xclip", "-selection", "clipboard"], ["xsel", "--clipboard", "--input"]]];
  return [...(WAYLAND_DISPLAY ? [...forWayland!, ...forX11!] : [...forX11!, ...forWayland!]), ["clip.exe"]]; // the last one is there in a Linux inside Windows
}

/** Says whether this program has taken the text. */
export const takes = ([program, ...how]: Program, text: string, timeout = 5_000) =>
  new Promise<boolean>((done) => {
    const its = spawn(program, how, { stdio: ["pipe", "ignore", "ignore"], windowsHide: true, timeout });
    its.once("error", () => done(false));
    its.once("exit", (code) => done(code === 0));
    its.stdin.on("error", () => {}); // it was gone before it had read everything, and how it ended says enough
    its.stdin.end(text);
  });

export async function toTheClipboard(text: string): Promise<void> {
  for (const program of copiersOn(process.platform, process.env)) if (await takes(program, text)) return;
  throw new Error("No program here can do it.");
}
