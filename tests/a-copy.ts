// A copy of a map in a temporary folder of its own, so a test can ask and answer what it likes.

import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { root } from "./maps.ts";

/** "from" is a project in this repository, seen from its folder: "examples/newspaper". An example comes with its questions, and our own map without them. */
export function copyOf(from: string): { folder: string; throwAway: () => void } {
  const folder = realpathSync.native(mkdtempSync(path.join(tmpdir(), "system map ü ")));
  for (const part of ["system-map", ...(from.startsWith("examples/") ? [".system-map-wiki"] : [])]) copyFolder(path.join(root, from, part), path.join(folder, part));
  return { folder, throwAway: () => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }) };
}

/** Node's own cpSync writes a folder somewhere else on Windows, when its name has a letter such as "ü". */
export function copyFolder(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  for (const f of readdirSync(from, { withFileTypes: true })) (f.isDirectory() ? copyFolder : copyFileSync)(path.join(from, f.name), path.join(to, f.name));
}

let home = "";
/** A home folder for the commands of these tests, so they never find or change what belongs to whoever works on this computer. */
function aHome(): string {
  if (home) return home;
  home = realpathSync.native(mkdtempSync(path.join(tmpdir(), "the home of a test ")));
  process.on("exit", () => rmSync(home, { recursive: true, force: true, maxRetries: 5 }));
  return home;
}

/** A computer on which nobody finds git, or any other program. Claude Code sets something in its terminals that others don't have, and it would hide a mistake. */
const BARE = { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^NoDefaultCurrentDirectoryInExePath$/i.test(name))), PATH: "" };

export type Ran = { status: number | null; says: string; complains: string };

/** Runs a command as somebody in a terminal does. "main" is the file that is started. */
export const command = (folder: string, args: string[], main = path.join(root, "src/commands/main.ts"), { env = {}, hears = "" }: { env?: Record<string, string>; /** What another program hands over to it. */ hears?: string } = {}): Promise<Ran> =>
  new Promise((done) => {
    const program = spawn(process.execPath, [main, ...args], { cwd: folder, env: { ...BARE, HOME: aHome(), USERPROFILE: aHome(), ...env }, stdio: ["pipe", "pipe", "pipe"] });
    program.stdin.on("error", () => {}).end(hears); // most of them end without listening
    let [says, complains] = ["", ""];
    program.stdout.on("data", (d) => (says += d));
    program.stderr.on("data", (d) => (complains += d));
    program.on("close", (status) => done({ status, says, complains }));
  });

/** Opens a map as somebody in a terminal does, and waits for the address. */
export function opened(folder: string, args: string[] = [], main = path.join(root, "src/commands/main.ts"), its = /http:\/\/127\.0\.0\.1:\d+/, env: Record<string, string> = {}, hears = ""): Promise<{ address: string; says: () => string; close: () => Promise<void> }> {
  const program = spawn(process.execPath, [main, ...args], { cwd: folder, env: { ...BARE, HOME: aHome(), USERPROFILE: aHome(), ...env }, stdio: ["pipe", "pipe", "pipe"] });
  program.stdin.on("error", () => {}).end(hears);
  const closed = new Promise<void>((done) => program.on("close", () => done()));
  let said = "";
  return new Promise((done, failed) => {
    const hear = (d: Buffer) => {
      said += d;
      const address = its.exec(said)?.[0];
      if (address) done({ address, says: () => said, close: () => (program.kill(), closed) });
    };
    program.stdout.on("data", hear);
    program.stderr.on("data", (d) => (said += d));
    program.on("close", (status) => failed(new Error(`It ended with ${status}: ${said}`)));
  });
}
