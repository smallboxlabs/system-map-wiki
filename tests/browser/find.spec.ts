// Finding a word on a large map, on top of the list.

import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, look, seesNothingWrong, test, theList } from "./open.ts";

const field = (page: Page) => page.getByRole("searchbox", { name: "Find a word on this map" });
const found = (page: Page) => page.locator(".found");
const places = (page: Page) => found(page).locator("ul:not(.all) > li");
const howMany = (page: Page) => found(page).getByRole("status");
const EVERYTHING = "Parts, and what each one is responsible for";

test.describe("on a large map", () => {
  test.use({ from: "examples/old-and-new" });

  test("somebody finds a word wherever it stands, and goes from one place to the next. The list stays as it is meanwhile [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    await copy.program.ask("parts/storage", "Ben", "Is the storage locked at night?");
    await page.goto(copy.address);
    await expect(field(page)).toHaveCount(0); // it stands on top of the list
    await look(page, "List");
    await expect(theList(page).getByRole("heading", { name: EVERYTHING })).toBeVisible();
    await field(page).fill("storage");
    await expect(theList(page).getByRole("heading", { name: EVERYTHING })).toHaveCount(0);
    await expect(places(page).first()).toContainText("Storage"); // what is called like that comes first
    await expect(howMany(page)).toHaveText(/^\d+ places and \d questions$/); // one came along with the example
    for (const its of await places(page).all()) await expect(its).toContainText(/storage/i);
    await expect(places(page).locator("mark").first()).toHaveText(/storage/i);
    await seesNothingWrong(page, "what was found");

    const second = places(page).nth(1).getByRole("link");
    const [name, before] = [await second.textContent(), await places(page).allTextContents()];
    await second.click();
    await expect(page.locator(".page h2")).toHaveText(name!);
    await expect(second).toHaveAttribute("aria-current", "page");
    expect(await places(page).allTextContents()).toEqual(before);
    await found(page).getByRole("link", { name: "Is the storage locked at night?" }).click();
    await expect(page).toHaveURL(/\/questions\//);

    await look(page, "Map");
    await look(page, "List");
    await expect(field(page)).toHaveValue("storage"); // what they look for is still there
    await field(page).fill("nothingofthesort");
    await expect(howMany(page)).toHaveText("Nothing on this map says that");
    await expect(found(page).getByRole("listitem")).toHaveCount(0);
    await field(page).fill("  ");
    await expect(theList(page).getByRole("heading", { name: EVERYTHING })).toBeVisible();
  });

  test("it goes from the keyboard: down to what was found, and Escape empties the field. Once more, and it leads back to the map [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(copy.address);
    await look(page, "List");
    await field(page).focus();
    await page.keyboard.type("midnight");
    await expect(howMany(page)).toHaveText(/^\d place/);
    await page.keyboard.press("ArrowDown");
    await expect(places(page).first().getByRole("link")).toBeFocused();
    await field(page).focus();
    await page.keyboard.press("Enter");
    await expect(places(page).first().getByRole("link")).toBeFocused();
    const name = await places(page).first().getByRole("link").textContent();
    await page.keyboard.press("Enter");
    await expect(page.locator(".page h2")).toBeFocused();
    await expect(page.locator(".page h2")).toHaveText(name!);
    await page.keyboard.press("Escape");
    await expect(places(page).first().getByRole("link")).toBeFocused();

    await field(page).focus();
    await page.keyboard.press("Escape");
    await expect(field(page)).toHaveValue("");
    await expect(field(page)).toBeFocused();
    await expect(theList(page).getByRole("heading", { name: EVERYTHING })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(theList(page).getByRole("link", { name: name!, exact: true }).and(page.locator("[aria-current]"))).toBeFocused();
  });

  test("when much was found, it shows fifty and says how many more there are. What is found follows the map, and a word of the map says what it means", async ({ page, copy }) => {
    await page.goto(copy.address);
    await look(page, "List");
    await field(page).fill("e");
    await expect(places(page)).toHaveCount(50);
    const all = Number(/^\d+/.exec((await howMany(page).textContent())!)![0]);
    await expect(found(page)).toContainText(`And ${all - 50} more.`);

    await field(page).fill("request");
    await expect(places(page).first()).toHaveText("request what a customer wants from us.");
    const file = path.join(copy.folder, "system-map/parts/giraffe.md");
    await field(page).fill("giraffe");
    await expect(howMany(page)).toHaveText("Nothing on this map says that");
    writeFileSync(file, "---\nresponsible for: seeing far\n---\n# Giraffe\n");
    await expect(places(page)).toHaveText(["Giraffe new seeing far"]);
    rmSync(file);
    await expect(howMany(page)).toHaveText("Nothing on this map says that");
  });

  test("words are shown as words there, too, whatever somebody has written [system-map: parts/browser]", async ({ page, copy }) => {
    writeFileSync(path.join(copy.folder, "system-map/parts/giraffe.md"), "---\nresponsible for: <img src=x onerror=alert(1)>giraffe\n---\n# Far\n");
    await page.goto(copy.address);
    await look(page, "List");
    await field(page).fill("giraffe");
    await expect(places(page)).toHaveText(["Far <img src=x onerror=alert(1)>giraffe"]);
    await expect(found(page).locator("img")).toHaveCount(0);
  });
});

test("on a small map the whole list is in sight, and there is no field", async ({ page, copy }) => {
  await page.goto(copy.address);
  await look(page, "List");
  await expect(theList(page).getByRole("heading", { name: EVERYTHING })).toBeVisible();
  await expect(field(page)).toHaveCount(0);
});
