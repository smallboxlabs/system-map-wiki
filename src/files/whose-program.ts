// Several people can have an account on one computer. On Linux each of them sees what the others start, and also the address with which somebody's browser is started. So whoever opens a
// door for one person asks here whose program has come to it.

import { readFileSync } from "node:fs";

/** A connection on this computer, by the ports at its two ends: the one of the program that has come, and the one of the door. */
type Connection = { from: number; to: number };
const TABLES = ["/proc/net/tcp", "/proc/net/tcp6"]; // every connection of this computer. Anybody can come to the same door by way of both

/** Is it a program of somebody else who has an account here? When the system doesn't say that, nobody is. */
export function isSomebodyElse(connection: Connection): boolean {
  if (process.platform !== "linux") return false;
  const us = [process.getuid!(), 0, Number(process.env.SUDO_UID ?? 0)]; // whoever may do everything on this computer needs no door, and a browser on Windows comes into its Linux as that one
  return TABLES.flatMap((table) => whoseIn(textOf(table), connection)).some((who) => !us.includes(who));
}
function textOf(table: string): string {
  try {
    return readFileSync(table, "latin1");
  } catch {
    return "";
  }
}

/** To whom the programs belong that stand in such a table with these two ports, by their numbers. */
export function whoseIn(table: string, { from, to }: Connection): number[] {
  const [its, ours] = [from, to].map((port) => `:${port.toString(16).toUpperCase().padStart(4, "0")}`) as [string, string];
  return table.split("\n").flatMap((line) => {
    const [, local = "", remote = "", , , , , who] = line.trim().split(/\s+/);
    return local.endsWith(its) && remote.endsWith(ours) ? [Number(who)] : [];
  });
}
