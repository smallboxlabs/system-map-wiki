// Starts the browser that somebody has chosen. Other programs on this computer can read what stands behind a command, so no key may ever come here: only an
// address of this computer, from which the browser is led on.

import { spawn } from "node:child_process";
import path from "node:path";

const HERE = /^http:\/\/127\.0\.0\.1:\d+\/[\w-]*$/;

/** "reads" is what the program gets to read, for something that nobody else on this computer should see. */
type Starter = { program: string; args: string[]; reads?: string };

/** The program that does it on this system, and the next one is for when that one can't. On Windows with its whole way, because a name is looked for in the folder where somebody stands first. */
export function startersOn(system: NodeJS.Platform, address: string, windows = process.env.SystemRoot ?? "C:\\Windows"): Starter[] {
  if (system === "win32") return [{ program: path.win32.join(windows, "System32", "rundll32.exe"), args: ["url.dll,FileProtocolHandler", address] }];
  if (system === "darwin") return [{ program: "/usr/bin/osascript", args: [], reads: `open location "${address}"` }, { program: "/usr/bin/open", args: [address] }]; // some companies switch off the first one
  return [{ program: "xdg-open", args: [address] }];
}

/** Whether a browser really opens, this can't say. It fails only when there is nothing to start. */
export async function inTheirBrowser(address: string): Promise<void> {
  if (!HERE.test(address)) throw new Error("This isn't an address to start a browser with.");
  await start(startersOn(process.platform, address));
}

/** Starts the first one that can do it. */
export async function start([first, ...others]: Starter[]): Promise<void> {
  try {
    await begins(first!);
  } catch (e) {
    if (!others.length) throw e;
    await start(others);
  }
}

const SOON = 3_000;
/** One that reads something says at its end whether it could do it. When that takes longer, it is at it. */
const begins = ({ program, args, reads }: Starter) =>
  new Promise<void>((started, failed) => {
    const its = spawn(program, args, { stdio: [reads === undefined ? "ignore" : "pipe", "ignore", "ignore"], detached: true, windowsHide: true });
    const isAtIt = reads === undefined ? undefined : setTimeout(started, SOON);
    const ends = (why: Error | null) => (clearTimeout(isAtIt), why ? failed(why) : started());
    its.once("error", ends);
    its.once("spawn", () => (its.unref(), isAtIt ?? started()));
    if (reads === undefined) return;
    its.once("exit", (status) => ends(status === 0 ? null : new Error(`${program} ended with ${status}.`)));
    its.stdin!.once("error", () => {}); // it has gone before it could read that
    its.stdin!.end(reads);
  });
