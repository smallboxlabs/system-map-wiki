// The app starts itself once more, so that a window can stay open when the command that has opened it is over. In these tests small programs do that, or a window
// would open with every test.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { empty } from "../../tests/a-terminal.ts";
import { firstOrBeside, startBeside } from "./beside.ts";

const HERE = JSON.stringify(new URL("./beside.ts", import.meta.url).href);
/** The other one. It says how it goes, and does something later that can be seen. */
function another(does: string): { app: string; later: string } {
  const [folder, app] = [empty("beside"), "app.mjs"];
  const later = path.join(folder, "later.txt");
  writeFileSync(path.join(folder, app), `import { writeFileSync } from "node:fs"; const { firstOrBeside } = await import(${HERE}); const its = firstOrBeside(); const later = (what) => writeFileSync(${JSON.stringify(later)}, what); ${does}`);
  return { app: path.join(folder, app), later };
}

test("the first one is over as soon as the other one says how it goes, and the other one goes on by itself [system-map: parts/commands]", async () => {
  const { app, later } = another(`its.say(process.argv.slice(2).join(" ")); its.say("nobody hears this"); setTimeout(() => { its.complain("nor this"); later("it went on"); }, 1500);`);
  const first = path.join(path.dirname(app), "first.mjs");
  writeFileSync(first, `const { startBeside } = await import(${HERE}); const { says } = await startBeside(["me", "--hub", "https://maps.our-team.example"], ${JSON.stringify(app)}); console.log(says);`);
  const program = spawn(process.execPath, [first], { stdio: ["ignore", "pipe", "inherit"] });
  let says = "";
  program.stdout.on("data", (d) => (says += d));
  expect(await new Promise((done) => program.on("close", done))).toBe(0);
  expect([says.trim(), existsSync(later)]).toEqual(["me --hub https://maps.our-team.example", false]);
  await expect.poll(() => existsSync(later) && readFileSync(later, "utf8"), { timeout: 10_000 }).toBe("it went on");
});

test("when the other one says two things in the same moment, the first one still hears the first of them", async () => {
  const { app } = another(`its.say("the first"); its.say("the second"); setTimeout(() => {}, 2_000);`);
  const first = path.join(path.dirname(app), "first.mjs");
  const isBusy = "Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1_500)"; // until both of them wait to be read
  writeFileSync(first, `const { startBeside } = await import(${HERE}); const said = startBeside([], ${JSON.stringify(app)}); ${isBusy}; console.log((await said).says);`);
  const { stdout, stderr, status } = spawnSync(process.execPath, [first], { encoding: "utf8" });
  expect([stdout.trim(), stderr, status]).toEqual(["the first", "", 0]);
});

test("it says why, when the other one can't, and when that one breaks", async () => {
  expect(await startBeside([], another(`its.complain("This needs a browser.");`).app)).toEqual({ complains: "This needs a browser." });
  await expect(startBeside([], another(`process.exit(3);`).app)).rejects.toThrow("The window couldn't be opened.");
});

test("whoever starts the app in the ordinary way hears it in the terminal, and only that one starts another one", async () => {
  expect(firstOrBeside()).toEqual({ say: console.log, complain: console.error, beside: startBeside });
  expect(await startBeside([], another(`its.say(Object.keys(its).join(", "));`).app)).toEqual({ says: "say, complain" });
});
