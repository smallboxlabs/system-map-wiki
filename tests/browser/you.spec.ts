// The window for somebody alone: their spare key, and what they do when they have lost a computer. The command opens it in their browser, and here is one. How
// they connect their phone there stands in my.spec.ts.

import type { Page } from "@playwright/test";
import { openForOne } from "../../src/server/index.ts";
import { ownList, type OwnKey, readKey } from "../../src/links/index.ts";
import type { Hub } from "../a-hub.ts";
import { inDays } from "../days.ts";
import { itsMapOf, office } from "../inside.ts";
import { type Computer, fits, NAME, news, part, press, test } from "./a-computer.ts";
import { expect, seesNothingWrong } from "./open.ts";

const ON_PAPER = /(?:[0-9A-Z]{4}-){6}[0-9A-Z]{4}/;
const ALL_OUT = "Every other computer is locked out, also the one that you have lost.";
const theKey = (page: Page) => page.locator(".key code");
/** Thirty days have gone by for the spare key that waits, as their list and the hub know it. */
async function itsDayHasCome(by: Computer, hub: Hub) {
  const [{ key, hub: its }, today] = [readKey(by.fileOf()) as OwnKey, Math.floor(Date.now() / 86_400_000)];
  const list = ownList(key, its);
  const { next } = await list.now();
  await list.next(null);
  await list.next({ ...next!, from: today });
  for (const { ways } of hub.there.values()) for (const line of ways) if (line.waits) line.counts = today;
}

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

  hub.listsAreOlder(31); // a month later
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
  await expect(news(page).getByRole("listitem")).toHaveText([`Links that are new in your name since this computer has looked last: "For a friend". To see and end links: npx system-map-wiki links ${short}`]);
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
  await expect(there.getByRole("alert")).toHaveText("This spare key opens nothing any more. Another one has taken its place on 2026-12-31, so look for that one.");
  await field.fill(spare);
  await press(there, "Let it in");
  await expect(news(there)).toHaveText("This computer is in. To see your maps, type this in a terminal: npx system-map-wiki links");
  await seesNothingWrong(there, "a computer that is in again");
  await there.close();
  expect((await again.ends).status).toBe(0);
  expect((await laptop.types(["links"]).ends).said).toContain("You have sent 1 map:");
});

test("whoever has found their laptop has let in others, and has taken a map back. Afterwards the window names them all, and the map, also in the browser of a Mac [system-map: parts/commands, parts/links]", async ({ page, aComputer, sends }) => {
  const patrick = aComputer();
  const [short, other] = [await sends(patrick), await sends(patrick, office(itsMapOf("7Hc3mQkBybTYQUi2Vr2ZRE"), "The canteen"))];
  const laptop = aComputer(patrick);
  const names = Array.from({ length: 12 }, (_, i) => `Friend ${i + 1}`);
  for (const name of names) {
    const { said } = await laptop.types(["people", short, "--invite", name, "--from", "Patrick", "--may", "ask"]).ends;
    expect((await aComputer().types(["open", "--yes"], { pastes: /http\S+#\S+/.exec(said)![0] }).ends).status).toBe(0);
  }
  expect((await laptop.types(["take-back", other, "--yes"]).ends).status).toBe(0);

  const { ends } = patrick.types(["me"], { page });
  await page.getByRole("heading", { name: "I have lost a computer" }).click();
  await press(page, "Lock all others out");
  await expect(news(page)).toContainText(`${ALL_OUT} One map has a new key.`);
  await expect(news(page)).toContainText('You don\'t get in any more at "The canteen", so it isn\'t on your list.');
  await expect(news(page)).toContainText("Look once who else gets in at your maps, because whoever has had your key can have let somebody in.");
  await expect(news(page).getByRole("listitem").last()).toHaveText(`"${NAME}": ${names.slice(0, 10).map((name) => `"${name}"`).join(", ")} and 2 more. npx system-map-wiki people ${short}`);
  await fits(page);
  await seesNothingWrong(page, "with everybody who gets in");
  await page.close();
  expect((await ends).status).toBe(0);
});

test("somebody has seen their spare key. They type it once more, and get another one for it [system-map: parts/commands, parts/links]", async ({ page, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { spare: seen } = JSON.parse(patrick.fileOf()) as { spare: string };
  const { ends } = patrick.types(["me"], { page });
  await press(page, "Show it");
  await page.getByLabel("When you have it, look there, and type its last 4 letters").fill(seen.slice(-4));
  await press(page, "I have it");
  await expect(news(page)).toContainText("It isn't on this computer any more.");

  // what can happen to somebody stands there, and nothing else
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Your phone, and other browsers", "Somebody has seen my spare key", "I have lost a computer", "I can't find my spare key"]);
  const its = part(page, "Somebody has seen my spare key");
  await page.getByRole("heading", { name: "Somebody has seen my spare key" }).click();
  await expect(its).toContainText("Your other computers go out with it, and each comes in again with the new one.");
  await its.getByLabel("Your spare key").fill(seen);
  await seesNothingWrong(page, "before they make another one");
  await press(page, "Make another one");
  await expect(news(page)).toContainText("Nobody gets in any more with what they have seen. One map has a new key.");
  await expect(news(page)).toContainText("You have a new spare key. One from before opens nothing any more, so write down the new one now.");
  await press(page, "Show it");
  await expect(theKey(page)).toHaveText(ON_PAPER);
  await expect(theKey(page)).not.toHaveText(seen);
  await page.close();
  expect((await ends).status).toBe(0);
  expect((await patrick.types(["links"]).ends).said).toContain("You have sent 1 map:");
});

test("somebody can't find their spare key, and makes another one. It waits for thirty days, and goes when they find the one from before [system-map: parts/commands, parts/links]", async ({ page, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends } = patrick.types(["me"], { page });
  const writesItDown = async (title: string) => {
    await press(page, "Show it");
    await expect(theKey(page)).toBeFocused(); // or what is typed next goes nowhere
    const spare = (await theKey(page).textContent())!;
    await part(page, title).getByLabel("When you have it, look there, and type its last 4 letters").fill(spare.slice(-4));
    await press(page, "I have it");
    return spare;
  };
  const first = await writesItDown("Your spare key");
  const cantFindIt = part(page, "I can't find my spare key");
  await cantFindIt.getByRole("heading").click();
  await expect(cantFindIt).toContainText("Then make another one. It counts in thirty days");
  await seesNothingWrong(page, "before they make another one");
  await press(page, "Make another one");
  await expect(news(page)).toHaveText("You have another spare key. Write it down now.");
  await expect(cantFindIt).toHaveCount(0);

  const next = await writesItDown("Your new spare key");
  expect(next).not.toBe(first);
  await expect(news(page)).toHaveText("It isn't on this computer any more. Keep it where you will find it in a year: nobody can show it to you again.");
  const waits = part(page, `Another spare key counts from ${inDays(30)}`);
  await expect(waits).toHaveAttribute("open", "");
  await expect(waits).toContainText('You haven\'t asked for it? Then somebody else has your key. Lock them out now, under "I have lost a computer", with the spare key that you have.');
  await seesNothingWrong(page, "while another one waits");

  // it does nothing yet, and the one from before stops it
  await page.getByRole("heading", { name: "I have lost a computer" }).click();
  await expect(part(page, "I have lost a computer")).toContainText("It has to be the one from before. The new spare key goes by that, too.");
  await part(page, "I have lost a computer").getByLabel("Your spare key").fill(next);
  await press(page, "Lock all others out");
  await expect(page.getByRole("alert")).toContainText("Until then only the one from before can do that.");
  const field = waits.getByLabel("Your spare key from before");
  await field.fill(next);
  await press(page, "I have found it");
  await expect(waits.getByRole("alert")).toHaveText("This is a spare key, and not the one that belongs here.");
  await expect(field).toBeFocused();
  await field.fill(first);
  await press(page, "I have found it");
  await expect(news(page)).toHaveText("Good. The new one is gone, and everything is as it was before.");
  await expect(waits).toHaveCount(0);
  await expect(cantFindIt).toHaveCount(1);
  await page.close();
  expect((await ends).status).toBe(0);
});

test("when the day of the new spare key has come, they type it once, and the one from before opens nothing any more [system-map: parts/commands, parts/links]", async ({ page, context, watched, hub, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const letters = (on: Page, title: string) => part(on, title).getByLabel("When you have it, look there, and type its last 4 letters");
  const { ends } = patrick.types(["me"], { page });
  await press(page, "Show it");
  await expect(theKey(page)).toBeFocused();
  await letters(page, "Your spare key").fill((await theKey(page).textContent())!.slice(-4));
  await press(page, "I have it");
  await page.getByRole("heading", { name: "I can't find my spare key" }).click();
  await press(page, "Make another one");
  await expect(news(page)).toHaveText("You have another spare key. Write it down now.");
  await page.close();
  await ends;
  await itsDayHasCome(patrick, hub);

  const later = await context.newPage();
  watched(later);
  const { ends: over } = patrick.types(["me"], { page: later });
  const counts = part(later, "Your new spare key counts now");
  await later.getByRole("heading", { name: "Your new spare key counts now" }).click();
  await expect(counts.getByText("Write it down first. Then you type it here.")).toBeVisible();
  await expect(counts.getByRole("button", { name: "Take the new one" })).toHaveCount(0); // or the one from before would be gone, and nobody has this one on paper
  await seesNothingWrong(later, "when it counts and still lies there");
  await press(later, "Show it");
  await expect(theKey(later)).toBeFocused();
  const next = (await theKey(later).textContent())!;
  await letters(later, "Your new spare key").fill(next.slice(-4));
  await press(later, "I have it");
  await expect(counts).toContainText("the one from before opens nothing any more");
  await seesNothingWrong(later, "when it counts");
  await counts.getByLabel("Your new spare key").fill(next);
  await press(later, "Take the new one");
  await expect(news(later)).toContainText("From now on only your new spare key is good. One map has a new key.");
  await expect(news(later)).not.toContainText("You have a new spare key"); // they have it on paper already
  await expect(counts).toHaveCount(0);
  await later.close();
  await over;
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

test("when the hub doesn't answer, nobody reads that no browser is connected", async ({ page, hub, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const heal = hub.break("before", Infinity, (_, to) => to.startsWith("/api/"));
  const { ends } = patrick.types(["me"], { page });
  await page.getByRole("heading", { name: "Your phone, and other browsers" }).click();
  await expect(part(page, "Your phone, and other browsers")).toContainText("Which ones you have connected can't be said right now, because the hub doesn't answer.");
  await expect(page.getByRole("button", { name: "Connect a browser" })).toHaveCount(0);
  await seesNothingWrong(page, "with a silent hub");
  heal();
  await page.close();
  expect((await ends).status).toBe(0);
});

test("whoever has found the computer has changed the list of their maps. They read what was taken off it, and only the first names of what was written there [system-map: parts/commands, parts/links]", async ({ page, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { key, hub: its } = readKey(patrick.fileOf()) as OwnKey;
  const nowhere = (nth: number) => ({ address: String(nth).replace("0", "a").padStart(22, "x"), name: `Nowhere ${nth}`, day: "2026-12-30" });
  await ownList(key, its).change(() => Array.from({ length: 12 }, (_, nth) => nowhere(nth + 1)));
  const { ends } = patrick.types(["me"], { page });
  await page.getByRole("heading", { name: "I have lost a computer" }).click();
  await press(page, "Lock all others out");
  await expect(news(page)).toContainText(`${ALL_OUT} One map has a new key.`);
  await expect(news(page)).toContainText(`Somebody has changed the list of your maps, and that needs a key of yours. This one is on it again as before: "${NAME}".`);
  await expect(news(page)).toContainText(/You don't get in any more at "Nowhere 1", .*"Nowhere 10" and 2 more, so they aren't on your list\. When you haven't taken them back or left them yourself/);
  await seesNothingWrong(page, "after somebody has changed the list");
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
  await expect(page.getByRole("heading", { name: "Let this computer in", exact: true })).toHaveCount(1);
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
  await expect(news(page)).toHaveText("This window is over, and shows nothing any more. To open it again, type this on your computer: npx system-map-wiki me");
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
