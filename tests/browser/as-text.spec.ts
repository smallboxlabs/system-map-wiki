// The whole map as plain text, on a page where nothing else stands: for an AI that can open pages, and for whoever wants to copy all of it.

import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { fromOneFile, type InOneFile, read, readQuestions } from "../../src/core/index.ts";
import { askedIn, canteen, newspaper, roomBooking } from "../maps.ts";
import { test as atALink, heardInWords, NAME, NO_SKIPPING } from "./a-link.ts";
import { expect, inThePicture, isHeldBack, seesNothingWrong, test, theField, within } from "./open.ts";

const text = (page: Page) => page.locator("pre");
const back = (page: Page) => page.getByRole("link", { name: "Back to the map" });
const copies = (page: Page) => page.getByRole("button", { name: "Copy all of it" }).click();
const clipboard = async (page: Page) => (await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n"); // as Windows keeps it
const theMap = (page: Page) => page.locator(".picture");
/** From the window with which somebody takes the map to an AI. */
const fromTheWindow = async (page: Page) => {
  await page.getByRole("button", { name: "Copy AI" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "See it as text" }).click();
};
const itsFile = async (page: Page) => {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("dialog").getByRole("button", { name: "Save the whole map" }).click()]);
  return readFileSync(await file.path(), "utf8");
};
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("in the wiki on somebody's own computer", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("the whole map stands there as it would in a file, and nothing else, and all of it can be copied [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(`${copy.address}/sm`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("An example: a newspaper, as text");
    await expect(page).toHaveTitle("As text · An example: a newspaper");
    const its = (await text(page).textContent())!;
    expect((fromOneFile(its) as InOneFile).map).toEqual(Object.fromEntries(Object.entries(newspaper).filter(([name]) => name !== "instructions.md")));
    expect(readQuestions((fromOneFile(its) as InOneFile).questions).questions).toHaveLength(readQuestions(askedIn("examples/newspaper")).questions.length);
    await expect(page.locator("svg")).toHaveCount(0);
    await expect(page.getByRole("button")).toHaveCount(1);
    await copies(page);
    await expect(page.getByRole("status")).toHaveText("Copied. Paste it into a chat.");
    expect(await clipboard(page)).toBe(its);
    await seesNothingWrong(page, "the whole map as text");
  });

  test("a click leads there, and back to what was open, with everything that somebody has typed [system-map: parts/browser]", async ({ page, copy }) => {
    const at = `${copy.address}/arrows/what-is-new`;
    await page.goto(at);
    await theField(page).fill("Who says so?");
    await page.getByRole("button", { name: "Copy AI" }).click();
    const file = await itsFile(page);
    await page.getByRole("dialog").getByRole("link", { name: "See it as text" }).click();
    await expect(page).toHaveURL(`${copy.address}/sm`);
    await expect(text(page)).toHaveText(file, { useInnerText: false });
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(theMap(page)).toHaveCount(0);
    for (const goes of [() => back(page).click(), () => page.goBack(), () => page.keyboard.press("Escape")]) {
      await goes();
      await expect(page).toHaveURL(at);
      await expect(theField(page)).toHaveValue("Who says so?");
      await expect(inThePicture(page, "arrows/what-is-new")).toHaveAttribute("aria-current", "page");
      await fromTheWindow(page);
      await expect(text(page)).toHaveCount(1);
    }
    const [beside] = await Promise.all([page.context().waitForEvent("page"), back(page).click({ modifiers: ["ControlOrMeta"] })]); // they want the map in another window
    await expect(beside).toHaveURL(at);
    await expect(inThePicture(beside, "arrows/what-is-new")).toHaveAttribute("aria-current", "page");
    await expect(text(page)).toHaveCount(1);
  });

  test("it follows when somebody asks something, and when the map has changed [system-map: arrows/is-there-anything-new]", async ({ page, copy }) => {
    await page.goto(`${copy.address}/sm`);
    await expect(text(page)).toContainText("system map in one file");
    await copy.program.ask("parts/backend", "Ben", "Who takes the pictures on Sunday?");
    await expect(text(page)).toContainText("Who takes the pictures on Sunday?", within(2));
    await expect(text(page)).not.toContainText("Ben"); // as in the file
    writeFileSync(path.join(copy.folder, "system-map/parts/printer.md"), "---\ninside: system\nresponsible for: printing it\n---\n# The printer\n");
    await expect(text(page)).toContainText("# The printer", within(2));
  });

  test("when the wiki doesn't answer, it says so, and the text comes by itself as soon as it does. What stands there stays [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(copy.address);
    await expect(theMap(page)).toBeVisible();
    page.removeAllListeners("console"); // the browser says there that nobody answers
    await page.route("**/api/file", (route) => route.abort());
    await fromTheWindow(page);
    await expect(page.getByRole("main")).toContainText("System Map Wiki doesn't answer. The text comes by itself when it does.");
    await expect(page.getByRole("main")).not.toContainText("saved");
    await page.unroute("**/api/file");
    await expect(text(page)).toContainText("system map in one file", within(3));
    await expect(page.getByRole("main")).not.toContainText("System Map Wiki doesn't answer");

    await page.route("**/api/file", (route) => route.abort()); // somebody asks something, and just then nobody gives the text
    const asksForIt = () => page.waitForRequest("**/api/file");
    const first = asksForIt();
    await copy.program.ask("parts/backend", "Anna", "Who reads the front page once more?");
    await first;
    await asksForIt(); // it asks again only when it has heard the first no
    await expect(text(page)).toContainText("system map in one file");
    await page.unroute("**/api/file");
    await expect(text(page)).toContainText("Who reads the front page once more?", within(3));

    await page.route("**/api/**", (route) => route.abort());
    await expect(page.getByRole("alert")).toContainText("System Map Wiki doesn't answer. What you see is the map as it was.", within(3));
    await copy.program.ask("parts/backend", "Ben", "Who takes the pictures on Sunday?");
    await expect(text(page)).toContainText("system map in one file");
    await page.unroute("**/api/**");
    await expect(text(page)).toContainText("Who takes the pictures on Sunday?", within(3));
    await expect(page.getByRole("alert")).toBeEmpty();
  });

  test("when something on the map is wrong, it says so, and where that stands [system-map: parts/browser]", async ({ page, copy }) => {
    rmSync(path.join(copy.folder, "system-map/parts/backend.md"));
    await page.goto(`${copy.address}/sm`);
    await expect(page.getByRole("main")).toContainText(/things? on this map (?:is|are) wrong, so it can't be put into one file\. Above the map stands what it is\./);
    await expect(text(page)).toHaveCount(0);
    await expect(page.getByRole("button")).toHaveCount(0);
    await back(page).click();
    await expect(page.locator(".mistakes")).toBeVisible();
  });
});

test.describe("how somebody sees the map, as a small file", () => {
  test.use({ from: "tests/maps/canteen", permissions: ["clipboard-read", "clipboard-write"] });
  const PLAIN = { junctions: false, arrowStyle: "explicit-signs", arrowWords: true, boxNames: false, groupColours: {}, focus: null, circle: null, wholePicture: false };
  const its = async (page: Page) => JSON.parse((await text(page).textContent())!) as { map: string; appearance: object };

  test("stands at an address of its own, as they see it now, and all of it can be copied [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(`${copy.address}/smv`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("A canteen at noon, how it looks");
    await expect(page).toHaveTitle("How it looks, as a file · A canteen at noon");
    expect(await its(page)).toEqual({ map: copy.address, name: "A canteen at noon", appearance: PLAIN });
    await expect(page.getByRole("main")).toContainText("It says which map this is, and how you see it now. Of the map itself only names are in it, and nobody can open the map with it.");
    await copies(page);
    await expect(page.getByRole("status")).toHaveText("Copied.");
    expect(await clipboard(page)).toBe(await text(page).textContent());
    await seesNothingWrong(page, "how it looks, as a file");
    await back(page).click();
    await page.getByRole("button", { name: "How it looks" }).click();
    await page.getByRole("switch", { name: "Junctions" }).check();
    await page.goto(`${copy.address}/smv`);
    expect((await its(page)).appearance).toEqual({ ...PLAIN, junctions: true }); // as they have chosen it

    // and when the address says how the map should look, that stands there, as far as this map has it
    await page.goto(`${copy.address}/smv?signs=both&words=0&green=guests&pink=nobody-knows-it`);
    expect((await its(page)).appearance).toEqual({ ...PLAIN, arrowStyle: "both", arrowWords: false, groupColours: { guests: "green" } });
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(`${copy.address}/?signs=both&words=0&green=guests&pink=nobody-knows-it`);
    await expect(theMap(page).locator(".coloured").first()).toBeVisible();

    // so does what stands out, and the whole picture
    await page.goto(`${copy.address}/smv?focus=hands&whole=1`);
    expect((await its(page)).appearance).toEqual({ ...PLAIN, focus: "hands", wholePicture: true });
    await page.goto(`${copy.address}/smv?circle=fill-the-line`);
    expect((await its(page)).appearance).toEqual({ ...PLAIN, circle: "fill-the-line" });
  });
});

atALink.describe("at a link", () => {
  atALink.use({ permissions: ["clipboard-read", "clipboard-write"] });

  atALink("somebody types it behind the link, and the hub hears nothing of it [system-map: parts/browser]", async ({ page, send, hub }) => {
    const link = await send();
    await page.goto(link);
    await expect(theMap(page)).toBeVisible();
    const before = hub.heard.length;
    await page.evaluate((to) => (window.location.href = to), `${link}/sm`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${NAME}, as text`);
    const its = (await text(page).textContent())!;
    const inIt = fromOneFile(its) as InOneFile;
    expect([inIt.day, inIt.number, read(inIt.map)]).toEqual(["2026-12-28", 1, read(roomBooking)]);
    expect(its).not.toContain(new URL(link).hash.slice(1));
    const said = readQuestions(inIt.questions).questions.flatMap((q) => [q, ...q.answers].map(({ who }) => who));
    expect([said.length, ...new Set(said)]).toEqual([3, "Somebody"]); // two questions and an answer, and nobody is named
    await seesNothingWrong(page, "the whole map as text, at a link", NO_SKIPPING);
    await copies(page);
    expect(await clipboard(page)).toBe(its);
    expect(hub.heard.length).toBe(before);

    // and right away, as an AI opens it that has got this address
    await page.goto("about:blank");
    await page.goto(`${link}/sm`);
    await expect(text(page)).toHaveText(its, { useInnerText: false });
    expect(heardInWords(hub).filter((all) => /\/sm\b/.test(all))).toEqual([]);
    await back(page).click();
    await expect(page).toHaveURL(link);
    await expect(page).toHaveTitle(NAME);
  });

  atALink("how somebody sees it stands there without the key, and the hub hears nothing of it [system-map: parts/browser]", async ({ page, send, hub }) => {
    const link = await send({ map: canteen, questions: {} });
    await page.goto(`${link}/smv?signs=lines&blue=money`);
    await expect(text(page)).toBeVisible();
    const its = (await text(page).textContent())!;
    expect(JSON.parse(its)).toEqual({ map: link.split("#")[0], name: "A canteen at noon", appearance: { junctions: false, arrowStyle: "dotted-lines", arrowWords: true, boxNames: false, groupColours: { money: "blue" }, focus: null, circle: null, wholePicture: false } });
    expect(its).not.toContain(new URL(link).hash.slice(1));
    expect(heardInWords(hub).filter((all) => /\/smv\b|money|signs/.test(all))).toEqual([]);
    await seesNothingWrong(page, "how it looks, as a file, at a link", NO_SKIPPING);
  });

  atALink("how somebody sees a map from a file names no place where that map stands, because there is none", async ({ page, send, hub }) => {
    await page.goto(`${await send({ map: canteen, questions: {} })}/sm`);
    const its = (await text(page).textContent())!;
    await page.goto(`${hub.address}/open`);
    await page.getByRole("textbox").fill(its);
    await page.getByRole("button", { name: "Open it" }).click();
    await page.evaluate(() => (window.location.hash = "#map/smv"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("A canteen at noon, how it looks");
    expect(JSON.parse((await text(page).textContent())!)).toMatchObject({ map: null, name: "A canteen at noon" });
  });

  atALink("a map that came in a file stands there, too, and it is taken along when somebody has copied it [system-map: parts/browser]", async ({ page, send, hub }) => {
    await page.goto(`${await send()}/sm`);
    const its = (await text(page).textContent())!;
    await page.goto(`${hub.address}/open`);
    await page.getByRole("textbox").fill(its);
    await page.getByRole("button", { name: "Open it" }).click();
    await expect(page).toHaveTitle(NAME);
    await page.evaluate(() => (window.location.hash = "#map/parts/desk"));
    await theField(page).fill("Who sits there on Friday?");
    await page.getByLabel("Asked by").fill("Anna");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "It is here now, and only you can see it." })).toBeVisible();
    await page.evaluate(() => (window.location.hash = "#map/sm"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${NAME}, as text`);
    expect(read((fromOneFile((await text(page).textContent())!) as InOneFile).map)).toEqual(read(roomBooking));
    expect(await isHeldBack(page)).toBe(true); // what they have asked stands only here
    await copies(page);
    await expect(page.getByRole("status")).toHaveText("Copied. Paste it into a chat.");
    expect(await clipboard(page)).toContain("Who sits there on Friday?");
    expect(await isHeldBack(page)).toBe(false);
  });
});

test.describe("on a phone", () => {
  test.use({ from: "examples/old-and-new", viewport: { width: 375, height: 553 }, isMobile: true, hasTouch: true });

  test("nobody has to push it to the side to read it, and a finger finds the way there and back", async ({ page, copy }) => {
    await page.goto(copy.address);
    await page.getByRole("button", { name: "Copy AI" }).tap();
    const way = page.getByRole("dialog").getByRole("link", { name: "See it as text" });
    await expect(way).toBeInViewport({ ratio: 1 });
    expect((await way.boundingBox())!.height).toBeGreaterThan(35);
    await way.tap();
    await expect(text(page)).toContainText("system map in one file");
    expect(await sideways(page)).toBe(0);
    for (const its of [back(page), page.getByRole("button", { name: "Copy all of it" })]) expect((await its.boundingBox())!.height).toBeGreaterThan(35);
    await back(page).tap();
    await expect(theMap(page)).toBeVisible();
  });
});
