// Which program opens an address in somebody's browser. None of these is started here, or a window would open with every test.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { leadOnce } from "../server/index.ts";
import { inTheirBrowser, start, startersOn } from "./browser.ts";

const ADDRESS = "http://127.0.0.1:4747/x4hA3gDjHv5HPTZp6xE1aLT";

test("each system has a program that opens an address in the browser that somebody has chosen, and on Windows it is said with its whole way [system-map: parts/commands]", () => {
  // Windows looks for a name in the folder where somebody stands first, and somebody else can have put one there
  expect(startersOn("win32", ADDRESS, "D:\\Windows")).toEqual([{ program: "D:\\Windows\\System32\\rundll32.exe", args: ["url.dll,FileProtocolHandler", ADDRESS] }]);
  expect(startersOn("linux", ADDRESS)).toEqual([{ program: "xdg-open", args: [ADDRESS] }]);
});

test("on a Mac the address stands behind no command, because everybody with an account there can read that. Only when this doesn't go, it does [system-map: arrows/open-the-wiki]", () => {
  const [first, ...others] = startersOn("darwin", ADDRESS);
  expect(first).toEqual({ program: "/usr/bin/osascript", args: [], reads: `open location "${ADDRESS}"` });
  expect(others).toEqual([{ program: "/usr/bin/open", args: [ADDRESS] }]);
});

test("it takes only an address of this computer, so no key gets into a command line by mistake", async () => {
  for (const address of ["https://hub.example/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT", "http://127.0.0.1:4747/x#4hA3gDjHv5HPTZp6xE1aLT", "http://127.0.0.1:4747/x & calc", 'http://127.0.0.1:4747/x" & quit', "file:///etc/passwd", ""])
    await expect(inTheirBrowser(address), address).rejects.toThrow("This isn't an address to start a browser with.");
});

let folder = "";
beforeAll(() => void (folder = mkdtempSync(path.join(tmpdir(), "starts "))));
afterAll(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }));

test("what a program has to read comes to it, and when it can't do it, the next one is started", async () => {
  const [read, other] = [path.join(folder, "read.txt"), path.join(folder, "other.txt")];
  const node = (script: string, ...args: string[]) => ({ program: process.execPath, args: ["-e", script, ...args] });
  const keeps = (status: number) => ({ ...node(`require("node:fs").writeFileSync(process.argv[1], require("node:fs").readFileSync(0)); process.exit(${status})`, read), reads: "what nobody else sees" });
  const next = node('require("node:fs").writeFileSync(process.argv[1], "it was started")', other);

  await start([keeps(0), next]);
  expect(readFileSync(read, "utf8")).toBe("what nobody else sees");
  await expect.poll(() => readFileSync(read, "utf8")).toBe("what nobody else sees");
  expect(() => readFileSync(other)).toThrow();

  await start([{ program: path.join(folder, "nobody"), args: [], reads: "x" }, keeps(1), next]);
  await expect.poll(() => readFileSync(other, "utf8"), { timeout: 10_000 }).toBe("it was started");
  await expect(start([{ program: path.join(folder, "nobody"), args: [] }])).rejects.toThrow("ENOENT");
});

// On GitHub's computers only: on somebody's own one a window would open.
test.runIf(process.env.CI && process.platform === "darwin")("on a Mac the browser really comes that way, and nobody reads the address behind a command", async () => {
  const { address, came } = await leadOnce("http://127.0.0.1:9/x", { patience: 50_000 });
  let isOver = false;
  const over = Promise.all([inTheirBrowser(address), came]).finally(() => (isOver = true));
  const seen = new Set<string>();
  while (!isOver) {
    for (const line of execFileSync("/bin/ps", ["-axww", "-o", "command"], { encoding: "utf8", maxBuffer: 1e8 }).split("\n")) if (line.includes(new URL(address).port)) seen.add(line);
    await new Promise((done) => setTimeout(done, 20));
  }
  expect([(await over)[1], [...seen]]).toEqual([true, []]);
});
