// Which program puts something into the clipboard. None of them is started here, or whoever runs these tests would lose what they have copied.

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { copiersOn, takes } from "./clipboard.ts";

test("each system has a program that fills the clipboard, and on Windows it is said with its whole way [system-map: parts/commands]", () => {
  // Windows looks for a name in the folder where somebody stands first, and somebody else can have put one there
  expect(copiersOn("win32", { SystemRoot: "D:\\Windows" })).toEqual([["D:\\Windows\\System32\\clip.exe"]]);
  expect(copiersOn("darwin", {})).toEqual([["/usr/bin/pbcopy"]]);
  expect(copiersOn("linux", {}).map(([program]) => program)).toEqual(["xclip", "xsel", "wl-copy", "clip.exe"]); // the last one is there in a Linux inside Windows
  expect(copiersOn("linux", { WAYLAND_DISPLAY: "wayland-0" }).map(([program]) => program)).toEqual(["wl-copy", "xclip", "xsel", "clip.exe"]);
  expect(JSON.stringify(copiersOn("linux", {}))).not.toContain("http");
});

test("the text is handed over, and never stands in the command line, where other programs could read it", async () => {
  const folder = mkdtempSync(path.join(tmpdir(), "copied "));
  const [file, link] = [path.join(folder, "its.json"), "https://hub.example/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT"];
  const program = "let all = ''; process.stdin.on('data', (d) => (all += d)).on('end', () => require('fs').writeFileSync(process.argv[1], JSON.stringify({ all, args: process.argv })))";
  expect(await takes([process.execPath, "-e", program, file], link)).toBe(true);
  const { all, args } = JSON.parse(readFileSync(file, "utf8")) as { all: string; args: string[] };
  rmSync(folder, { recursive: true });
  expect(all).toBe(link);
  expect(args.join(" ")).not.toContain("#");
});

test("one that isn't there, or that fails, or that never ends hasn't taken it", async () => {
  expect(await takes(["there-is-no-such-program-here"], "a link")).toBe(false);
  expect(await takes([process.execPath, "-e", "process.exit(3)"], "a link".repeat(50_000))).toBe(false);
  expect(await takes([process.execPath, "-e", "setInterval(() => {}, 1000)"], "a link", 300)).toBe(false);
});
