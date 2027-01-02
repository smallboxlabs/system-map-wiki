// How wide the page beside the map is. Somebody can pull its edge.

import type { Page } from "@playwright/test";
import { expect, inThePicture, look, seesNothingWrong, test } from "./open.ts";

const edge = (page: Page) => page.getByRole("separator", { name: "How wide the page is" });
const width = (page: Page) => page.locator(".page").evaluate((its) => Math.round(its.getBoundingClientRect().width));
const room = (page: Page) => page.locator(".left").evaluate((its) => Math.round(its.getBoundingClientRect().width));
async function pull(page: Page, by: number, button: "left" | "right" = "left") {
  const its = (await edge(page).boundingBox())!;
  const [x, y] = [its.x + its.width / 2, its.y + 300];
  await page.mouse.move(x, y);
  await page.mouse.down({ button });
  await page.mouse.move(x - by / 2, y + 20);
  await page.mouse.move(x - by, y + 40);
  await page.mouse.up({ button });
}

test.use({ viewport: { width: 1400, height: 800 } });

test("somebody pulls the edge, and the page is as wide as that, also the next time and in every window. Two clicks put it back [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy, context, watched }) => {
  await page.goto(copy.address);
  await expect(inThePicture(page, "arrows/which-articles-are-ready")).toBeVisible();
  const usual = await width(page);
  await edge(page).click();
  await pull(page, 2); // a hand isn't always still when it clicks
  await pull(page, 200, "right");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("how wide");
  expect(await width(page)).toBe(usual);
  await pull(page, 200);
  expect(await width(page)).toBe(usual + 200);
  expect((await width(page)) + (await room(page))).toBe(1400);
  await seesNothingWrong(page, "a wider page");

  await inThePicture(page, "arrows/which-articles-are-ready").click();
  await expect(page.getByRole("heading", { name: "Which articles are ready?" })).toBeVisible();
  expect(await width(page)).toBe(usual + 200);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Which articles are ready?" })).toBeVisible();
  expect(await width(page)).toBe(usual + 200);
  const other = await context.newPage();
  watched(other);
  await other.goto(copy.address);
  await expect(edge(other)).toBeVisible();
  expect(await width(other)).toBe(usual + 200);
  await other.close();

  await pull(page, 900); // it ends where a line would be too long to read
  expect(await width(page)).toBe(760);
  await pull(page, -900);
  expect(await width(page)).toBe(300);
  await edge(page).dblclick();
  expect(await width(page)).toBe(usual);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Which articles are ready?" })).toBeVisible();
  expect(await width(page)).toBe(usual);
});

test("what stands in the browser can be anything, and the page is never wider or narrower than somebody can pull it", async ({ page, copy }) => {
  await page.goto(copy.address);
  const usual = await width(page);
  for (const [its, now] of [["99999", 760], ["-4", 300], ['"wide"', usual], ["{", usual]] as const) {
    await page.evaluate((text) => localStorage.setItem("system-map-wiki: how wide the page is", text), its);
    await page.reload();
    await expect(edge(page)).toBeVisible();
    expect([its, await width(page)]).toEqual([its, now]);
  }
});

test("it goes from the keyboard, and the map keeps its room in every window [system-map: parts/browser]", async ({ page, copy }) => {
  await page.goto(copy.address);
  await edge(page).focus();
  const usual = await width(page);
  for (const [key, now] of [["ArrowLeft", usual + 20], ["ArrowLeft", usual + 40], ["ArrowRight", usual + 20], ["End", 760], ["Home", 300], ["End", 760]] as const) {
    await page.keyboard.press(key);
    await expect.poll(() => width(page)).toBe(now);
    await expect(edge(page)).toHaveAttribute("aria-valuenow", String(now));
  }
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect.poll(() => width(page)).toBe(580);
  await look(page, "List");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1000);
  await page.keyboard.press("Tab");
  await page.setViewportSize({ width: 900, height: 800 }); // here the page stands under the map
  await expect(edge(page)).toHaveCount(0);
  await expect.poll(() => width(page)).toBe(900);
  await page.setViewportSize({ width: 1400, height: 800 });
  await expect.poll(() => width(page)).toBe(760);
});
