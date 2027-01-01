// Computers of somebody, for the tests of what belongs to a person and to no map: the window that a command opens in their browser, and the page with all of
// their maps on their phone. The commands run here in the same program, and the hub isn't on the internet.

import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test as plain } from "@playwright/test";
import { run } from "../../src/commands/run.ts";
import { copyOf } from "../a-copy.ts";
import { aHub, type Hub } from "../a-hub.ts";
import { PAGE } from "./a-link.ts";
import { watching } from "./open.ts";

const KEY = ".system-map-wiki-key.json";
export const NAME = "An example: booking a meeting room";

/** "types" is one command there, and with a page the window opens in that one. "signsIn" is how long it waits until somebody has signed in there. "ends" says how it has ended, and everything that the terminal has said. */
export type Computer = { fileOf: () => string; types: (args: string[], how?: { page?: Page; folder?: string; pastes?: string; signsIn?: number }) => { ends: Promise<{ status: number; said: string }> } };

export const test = plain.extend<{ hub: Hub; aComputer: (withTheFileOf?: Computer) => Computer; sends: (by: Computer, map?: Record<string, string>) => Promise<string>; watched: (page: Page) => void }>({
  hub: async ({}, use) => {
    const hub = await aHub({ page: PAGE });
    await use(hub);
    await hub.close();
  },
  aComputer: async ({}, use) => {
    const homes: string[] = [];
    await use((other) => {
      const home = realpathSync.native(mkdtempSync(path.join(tmpdir(), "somebody's home ")));
      homes.push(home);
      const file = path.join(home, KEY);
      if (other) writeFileSync(file, other.fileOf());
      return {
        fileOf: () => readFileSync(file, "utf8"),
        types: (args, { page, folder = home, pastes = "", signsIn } = {}) => {
          const said: string[] = [];
          const say = (text: string) => void said.push(text);
          const browse = page && { browse: async (address: string) => void (await page.goto(address)) };
          return { ends: run(args, { folder, home, today: () => "2026-12-31", say, complain: say, paste: async () => pastes, window: { grace: 50, ...(signsIn && { signsIn }) }, ...browse }).then((status) => ({ status, said: said.join("\n") })) };
        },
      };
    });
    for (const home of homes) rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  },
  /** They send the map of their project, and hear its short name. "map" are its files, when it is another one than the room booking. */
  sends: async ({ hub }, use) =>
    use(async (by, map) => {
      const { folder, throwAway } = copyOf("examples/room-booking");
      if (map) rmSync(path.join(folder, "system-map"), { recursive: true });
      for (const [name, text] of Object.entries(map ?? {})) {
        const file = path.join(folder, "system-map", name);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, text);
      }
      const { status, said } = await by.types(["link", "--hub", hub.address, "--yes"], { folder }).ends;
      throwAway();
      if (status !== 0) throw new Error(said);
      return /\/([1-9A-Za-z]{7})[1-9A-Za-z]{15}#/.exec(said)![1]!;
    }),
  watched: watching,
  // the hub comes first, so it is closed last
  context: async ({ hub: _, context }, use) => use(context),
  page: async ({ page, watched }, use) => {
    watched(page);
    await use(page);
  },
});

export const part = (page: Page, title: string) => page.locator("details", { has: page.getByRole("heading", { name: title }) });
/** What has just happened. */
export const news = (page: Page) => page.locator("main > [role=status]");
/** Nothing stands out at the side. On a phone the window itself grows with what does, so it is measured against the page. */
export const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
/** What the page with somebody's maps keeps in this browser. Nothing of theirs is left there when this is zero. */
export const keptIn = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((done) => {
        const opens = indexedDB.open("system-map-wiki");
        opens.onsuccess = () => {
          const asks = opens.result.transaction("this browser").objectStore("this browser").count();
          asks.onsuccess = () => (opens.result.close(), done(asks.result));
        };
      }),
  );
export const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
