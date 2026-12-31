// The window for somebody alone: their spare key, and what they do when they have lost a computer. The command opens it in their browser, and here is one.

import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { type Page, test as plain } from "@playwright/test";
import { run } from "../../src/commands/run.ts";
import { openForOne } from "../../src/server/index.ts";
import { copyOf } from "../a-copy.ts";
import { aHub, type Hub } from "../a-hub.ts";
import { expect, seesNothingWrong, watching } from "./open.ts";

const KEY = ".system-map-wiki-key.json";
const ON_PAPER = /(?:[0-9A-Z]{4}-){6}[0-9A-Z]{4}/;
const ALL_OUT = "Every other computer is locked out, also the one that you have lost.";
const NAME = "An example: booking a meeting room";

/** A computer of somebody. "types" is one command there, and with a page the window opens in that one. "ends" says how it has ended, and everything that the terminal has said. */
type Computer = { fileOf: () => string; types: (args: string[], how?: { page?: Page; folder?: string; pastes?: string }) => { ends: Promise<{ status: number; said: string }> } };

const test = plain.extend<{ hub: Hub; aComputer: (withTheFileOf?: Computer) => Computer; sends: (by: Computer) => Promise<string>; watched: (page: Page) => void }>({
  hub: async ({}, use) => {
    const hub = await aHub();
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
        types: (args, { page, folder = home, pastes = "" } = {}) => {
          const said: string[] = [];
          const say = (text: string) => void said.push(text);
          const browse = page && { browse: async (address: string) => void (await page.goto(address)) };
          return { ends: run(args, { folder, home, today: () => "2026-12-31", say, complain: say, paste: async () => pastes, window: { grace: 50 }, ...browse }).then((status) => ({ status, said: said.join("\n") })) };
        },
      };
    });
    for (const home of homes) rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  },
  /** They send the map of their project, and hear its short name. */
  sends: async ({ hub }, use) =>
    use(async (by) => {
      const { folder, throwAway } = copyOf("examples/room-booking");
      const { status, said } = await by.types(["link", "--hub", hub.address, "--yes"], { folder }).ends;
      throwAway();
      expect(status).toBe(0);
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

const part = (page: Page, title: string) => page.locator("details", { has: page.getByRole("heading", { name: title }) });
const news = (page: Page) => page.locator("main > [role=status]");
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const theKey = (page: Page) => page.locator(".key code");

test("somebody writes down their spare key, loses a computer and locks it out, also in the browser of a Mac [system-map: parts/commands, parts/browser, arrows/open-the-wiki]", async ({ page, hub, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends } = patrick.types(["me"], { page });

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your key, and your computers");
  await expect(part(page, "Your spare key")).toHaveAttribute("open", "");
  await expect(part(page, "I have lost a computer")).not.toHaveAttribute("open", "");
  await expect(page.locator("body")).not.toContainText(ON_PAPER); // it is shown only when somebody asks for it
  await seesNothingWrong(page, "the window");

  await press(page, "Show it");
  await expect(theKey(page)).toBeFocused();
  const spare = (await theKey(page).textContent())!;
  expect(spare).toMatch(ON_PAPER);
  await expect(part(page, "Your spare key")).toContainText(`Your maps stand in a hub of your own. Write that down, too: ${hub.address}`);
  await press(page, "Copy");
  await expect(part(page, "Your spare key").getByRole("status")).toHaveText("Copied. Paste it where you keep your passwords.");
  await seesNothingWrong(page, "with the spare key");

  // nobody gets around having it elsewhere
  const last = page.getByLabel("When you have it, look there, and type its last 4 letters");
  await press(page, "I have it");
  await expect(last).toBeFocused();
  await last.fill("0000");
  await last.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("That isn't how it ends. Look at it once more, where you have written it down.");
  await expect(last).toHaveValue("0000");
  await last.fill(spare.slice(-4).toLowerCase());
  await press(page, "I have it");
  await expect(news(page)).toHaveText("It isn't on this computer any more. Keep it where you will find it in a year: nobody can show it to you again.");
  await expect(news(page)).toBeFocused();
  await expect(page.locator("body")).not.toContainText(spare);
  expect(patrick.fileOf()).not.toContain(spare);

  const laptop = aComputer(patrick); // and this one is lost
  await page.getByRole("heading", { name: "I have lost a computer" }).click();
  const field = part(page, "I have lost a computer").getByLabel("Your spare key");
  await field.fill(`${spare.slice(0, -1)}${spare.endsWith("0") ? "1" : "0"}`);
  await press(page, "Lock all others out");
  await expect(page.getByRole("alert")).toHaveText("One of the letters isn't right. Compare it with your spare key once more.");
  await expect(field).toBeFocused();
  await seesNothingWrong(page, "with a mistake in it");
  await field.fill(spare.toLowerCase().replaceAll("-", " "));
  await press(page, "Lock all others out");
  await expect(news(page)).toContainText(`${ALL_OUT} One map has a new key.`);
  await expect(news(page)).toContainText("Whoever has the lost computer still knows the links to this map");
  await expect(news(page)).not.toContainText("You have a new spare key"); // what they have on paper stays good
  await expect(part(page, "I have lost a computer")).not.toHaveAttribute("open", "");
  await expect(page.locator("input").first()).toHaveValue(""); // and nothing of it stays there
  await seesNothingWrong(page, "when it is locked out");

  await page.close();
  const { status, said } = await ends;
  expect([status, said.includes(spare)]).toEqual([0, false]);
  expect((await laptop.types(["links"]).ends).said).toContain("This computer was locked out on 2026-12-31");
  expect((await patrick.types(["links"]).ends).said).toContain("You have sent 1 map:");
});

test("as long as it still lies on a computer, they get a new one with it. And they read by its name what has come there in the meantime [system-map: parts/commands, parts/links]", async ({ page, context, watched, aComputer, sends }) => {
  const patrick = aComputer();
  const short = await sends(patrick);
  await patrick.types(["links", short]).ends; // this computer has seen the list as it is
  const laptop = aComputer(patrick);
  await laptop.types(["links", short, "--new", "For a friend"]).ends;
  const { spare: before } = JSON.parse(patrick.fileOf()) as { spare: string };

  const { ends } = patrick.types(["me"], { page });
  await page.getByRole("heading", { name: "I have lost a computer" }).click();
  await expect(part(page, "I have lost a computer")).toContainText("That one can lie on the lost computer, too. So you get a new one, and write it down afterwards.");
  await press(page, "Lock all others out");
  await expect(news(page)).toContainText(ALL_OUT);
  await expect(news(page)).toContainText("You have a new spare key. One from before opens nothing any more, so write down the new one now.");
  await expect(news(page).getByRole("listitem")).toHaveText([`A link: "For a friend". To see and end links: npx system-map-wiki links ${short}`]);
  await expect(part(page, "Your spare key")).toHaveAttribute("open", "");
  await press(page, "Show it");
  await expect(theKey(page)).not.toHaveText(before);
  const spare = (await theKey(page).textContent())!;
  await page.close();
  expect((await ends).status).toBe(0);

  // somebody has found the laptop and brings it back. So it comes in again, and only with the new one
  const there = await context.newPage();
  watched(there);
  const again = laptop.types(["me"], { page: there });
  await expect(part(there, "Let this computer in again")).toContainText("This computer was locked out on 31 December 2026, with your spare key, and gets in nowhere any more.");
  const field = part(there, "Let this computer in again").getByLabel("Your spare key");
  await field.fill(before);
  await press(there, "Let it in");
  await expect(there.getByRole("alert")).toHaveText("This spare key opens nothing any more. A newer one has taken its place on 2026-12-31, so look for that one.");
  await field.fill(spare);
  await press(there, "Let it in");
  await expect(news(there)).toHaveText("This computer is in. To see your maps, type this in a terminal: npx system-map-wiki links");
  await seesNothingWrong(there, "a computer that is in again");
  await there.close();
  expect((await again.ends).status).toBe(0);
  expect((await laptop.types(["links"]).ends).said).toContain("You have sent 1 map:");
});

test("a map that can't be reached waits, and stands there by its name until it is done [system-map: parts/commands]", async ({ page, hub, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends } = patrick.types(["me"], { page });
  const heal = hub.break("before", Infinity, (_, to) => to.startsWith("/api/maps/"));
  await page.getByRole("heading", { name: "I have lost a computer" }).click();
  await press(page, "Lock all others out");
  await expect(news(page)).toContainText("No map could be reached.");
  await expect(news(page)).not.toContainText(ALL_OUT);
  const waits = page.locator(".waits");
  await expect(waits).toContainText(`The computer that you have locked out still gets in at one map: "${NAME}". It couldn't be reached.`);
  await seesNothingWrong(page, "with a map that waits");
  heal();
  await press(page, "Try it once more");
  await expect(news(page)).toContainText(`${ALL_OUT} One map has a new key.`);
  await expect(waits).toHaveCount(0);
  await page.close();
  expect((await ends).status).toBe(0);
});

test("on a new computer the spare key brings everything back, on a phone's width as well [system-map: parts/commands, parts/browser]", async ({ page, hub, context, watched, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { spare } = JSON.parse(patrick.fileOf()) as { spare: string };
  const fresh = aComputer();
  await page.setViewportSize({ width: 390, height: 844 });
  const { ends } = fresh.types(["me", "--hub", hub.address], { page });
  await expect(part(page, "Let this computer in")).toContainText("This computer has no key yet.");
  await expect(page.getByRole("heading", { name: "Your spare key" })).toHaveCount(0); // there is none on it, and none that it could show
  await page.getByLabel("Your spare key").first().fill(spare);
  await press(page, "Let it in");
  await expect(news(page)).toContainText("This computer is in.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390); // nothing stands out at the side
  await seesNothingWrong(page, "a new computer");
  await page.close();
  expect((await ends).status).toBe(0);
  expect((await fresh.types(["links"]).ends).said).toContain("You have sent 1 map:");

  // and where they have never sent anything, nothing is asked of them
  const nobody = await context.newPage();
  watched(nobody);
  const other = aComputer().types(["me", "--hub", hub.address], { page: nobody });
  await nobody.getByLabel("Your spare key").first().fill("no spare key");
  await press(nobody, "Let it in");
  await expect(nobody.getByRole("alert")).toContainText("This is no spare key. It has 28 letters and digits");
  await nobody.close();
  expect((await other.ends).status).toBe(0);
});

test("when the command has ended, nothing stands there any more, also not on a page that stays open [system-map: parts/browser, arrows/open-the-wiki]", async ({ page, browser }) => {
  const SPARE = "7KQ2-M9XT-4WRB-08HN-P3VC-ZE5J-1DGY";
  const window = await openForOne({ look: async () => ({ is: "here", waits: [] }), show: async () => ({ spare: SPARE }) });
  await page.goto(window.address);
  await press(page, "Show it");
  await expect(theKey(page)).toHaveText(SPARE);
  window.close();
  await expect(page.getByRole("status")).toHaveText("This window is over, and shows nothing any more. To open it again, type this on your computer: npx system-map-wiki me");
  await expect(page.locator("body")).not.toContainText(SPARE);
  await seesNothingWrong(page, "a window that is over");

  // and whoever comes without the key of the visit gets a page, and nothing in it
  const other = await openForOne({ look: async () => ({ is: "here", waits: [] }) });
  const stranger = await browser.newPage(); // the browser itself says that this one gets a no
  await stranger.goto(other.address.replace(/#.*/, "#somebody-else"));
  await expect(stranger.getByRole("status")).toContainText("This window is over");
  await stranger.close();
  other.close();
});

test("something that needs it once, such as giving a map away, asks for it alone, and says when it is done [system-map: parts/commands]", async ({ page, aComputer, sends }) => {
  const [patrick, marta] = [aComputer(), aComputer()];
  const short = await sends(patrick);
  const { said } = await patrick.types(["people", short, "--invite", "Marta", "--from", "Patrick"]).ends;
  await marta.types(["open", "--yes"], { pastes: /http\S+#\S+/.exec(said)![0] }).ends;
  await patrick.types(["people", short]).ends;
  const give = async () => /said yes: npx system-map-wiki (.+)$/.exec((await patrick.types(["people", short, "--give-to", "Marta"]).ends).said)![1]!.split(" "); // the line that somebody types after a yes
  await patrick.types(await give()).ends;
  await marta.types(["people", short, "--take", "--yes"]).ends;
  const file = JSON.parse(patrick.fileOf()) as { spare: string };
  const { ends: written } = patrick.types(["me"], { page });
  await press(page, "Show it");
  await page.getByLabel("When you have it").fill(file.spare.slice(-4));
  await press(page, "I have it");
  await expect(news(page)).toContainText("It isn't on this computer any more.");
  await page.goto("about:blank");
  await written;

  const { ends } = patrick.types(await give(), { page });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Give "${NAME}" to Marta`);
  await expect(page.locator("details")).toHaveCount(0); // nothing else is asked there
  await seesNothingWrong(page, "for one thing");
  await page.getByLabel("Your spare key").fill(file.spare);
  await press(page, "Give it to them");
  await expect(page.getByRole("status")).toHaveText("That is done. You can close this window, and go back to where you were.");
  await expect(page.locator("body")).not.toContainText(file.spare);
  expect((await ends).said).toContain("The map belongs to Marta now.");
});
