// The example that everybody can try online. It is made of files, stands in a folder of a website, and has no server of ours behind it. What somebody
// writes there stays on their own page.

import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { type Page, test as plain } from "@playwright/test";
import { build } from "vite";
import { read, readQuestions } from "../../src/core/index.ts";
import { websiteWith } from "../a-website.ts";
import { askedIn, oldAndNew, root } from "../maps.ts";
import { allQuestions, expect, inThePicture, look, seesNothingWrong, theField, theQuestion, theWay, watching } from "./open.ts";

const AT = "/system-map-wiki/example";
const REQUEST = "arrows/here-is-a-request";
const ONLY_YOU = "This is an example. Nobody else sees what you write, and it is gone when you load this page again.";
const HERE_NOW = "It is here now, and only you can see it.";

const { map } = read(oldAndNew);
const { questions } = readQuestions(askedIn("examples/old-and-new"));
const EVERY = ["", ...[...map.parts, ...map.arrows, ...map.events].map((p) => `/${p.page}`), ...questions.map((q) => `/questions/${q.id}`), "/questions", "/about", "/instructions"];

type Website = Awaited<ReturnType<typeof websiteWith>> & { folder: string };
const test = plain.extend<{ watched: (page: Page) => void }, { website: Website }>({
  website: [
    async ({}, use) => {
      const folder = realpathSync.native(mkdtempSync(path.join(tmpdir(), "a website ")));
      await build({ configFile: path.join(root, "vite.to-try.config.ts"), logLevel: "warn", build: { outDir: path.join(folder, AT) } });
      const website = await websiteWith(folder);
      await use({ ...website, folder });
      await website.close();
      rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
    },
    { scope: "worker" },
  ],
  watched: watching,
  page: async ({ page, watched }, use) => {
    watched(page);
    await use(page);
  },
});

/** Every link that stands on the page now, but the ones that lead out of the wiki. */
const links = (page: Page) => page.locator("a[href]").evaluateAll((all) => all.map((a) => a.getAttribute("href")!).filter((to) => !/^https:/.test(to)));

test("every page of it opens under an address of its own, and every way on it leads to another one [system-map: parts/browser, arrows/what-can-i-count-on-here]", async ({ page, website }) => {
  const ways = new Set<string>();
  for (const address of EVERY) {
    const answer = await page.goto(website.address + AT + address);
    expect([address, answer?.status()]).toEqual([address, 200]);
    await expect(page.locator("#title")).toBeVisible();
    await expect(page.locator(".left .picture svg")).toHaveCount(address === "/questions" ? 0 : 1);
    for (const way of await links(page)) ways.add(way);
  }
  await look(page, "List");
  for (const way of await links(page)) ways.add(way);
  expect(ways.size).toBeGreaterThan(EVERY.length);
  expect([...ways].filter((way) => way !== AT && !way.startsWith(`${AT}/`) && !way.startsWith(`${AT}?`))).toEqual([]);
  for (const way of ways) expect([way, (await fetch(website.address + way)).status]).toEqual([way, 200]);
});

test("somebody clicks through it, goes back, loads it again, and opens a page in a second window", async ({ page, website }) => {
  await page.goto(website.address + AT);
  await expect(page).toHaveTitle("An example: an old system and a new one");
  await expect(theWay(page)).toHaveText("Systems›New system");
  await page.locator(".picture a.door").first().click();
  await expect(page).toHaveURL(`${website.address}${AT}/parts/pipeline?inside=pipeline`);
  await expect(theWay(page)).toHaveText("Systems›New system›Pipeline");
  await page.reload();
  await expect(theWay(page)).toHaveText("Systems›New system›Pipeline");
  await theWay(page).getByRole("link", { name: "Systems" }).click();
  await expect(page).toHaveURL(`${website.address}${AT}/parts/systems`);
  await page.goBack();
  await expect(theWay(page)).toHaveText("Systems›New system›Pipeline");
  await theWay(page).getByRole("link", { name: "New system" }).click();
  await expect(page).toHaveURL(website.address + AT);

  const second = page.context().waitForEvent("page");
  await page.getByRole("article").getByRole("link", { name: "sends a request" }).click({ modifiers: ["ControlOrMeta"] });
  await expect(await second).toHaveURL(`${website.address}${AT}/${REQUEST}`);
  await expect((await second).getByRole("heading", { name: "Here is a request" })).toBeVisible();

  await page.getByRole("button", { name: "How to read this map" }).click();
  await expect(page).toHaveURL(`${website.address}${AT}/about`);
  await page.getByRole("link", { name: "Read the instructions" }).click();
  await expect(page).toHaveURL(`${website.address}${AT}/instructions`);
  await page.getByRole("button", { name: "How to read this map" }).click();
  await expect(page).toHaveURL(website.address + AT);

  await page.goto(`${website.address}${AT}/`); // as somebody types it
  await expect(page.getByRole("heading", { name: "New system", level: 2 })).toBeVisible();
  await page.locator(".picture a.door").first().click();
  await expect(page).toHaveURL(`${website.address}${AT}/parts/pipeline?inside=pipeline`);
});

test("somebody asks, answers and deletes there. Nobody else sees it, and it is gone when the page is loaded again [system-map: parts/browser, arrows/here-is-my-question]", async ({ page, website }) => {
  await page.goto(website.address + AT);
  await expect(page.getByRole("group", { name: "What you see on the left" })).toContainText(`Questions ${questions.length}`);
  await page.waitForLoadState("networkidle");
  const before = website.asked.length;

  // they answer the question that the first page asks them about
  await page.getByRole("article").getByRole("link", { name: "sends the same request twice" }).click();
  const its = theQuestion(page, "Is that one request, or two?");
  await its.getByLabel("An answer").fill("One, when it came within an hour.");
  await expect(its.getByText(ONLY_YOU)).toBeVisible();
  await its.getByRole("button", { name: "Answer", exact: true }).click();
  await expect(its.getByRole("alert")).toHaveText("Say who you are. Without a name nothing is saved.");
  await its.getByLabel("Answered by").fill("a visitor");
  await its.getByRole("button", { name: "Answer", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText(HERE_NOW);
  await expect(its).toContainText("One, when it came within an hour.");
  await expect(its).toContainText("1 answer");

  // they ask something themselves, and it is seen on the map and in the list
  await inThePicture(page, `${AT.slice(1)}/parts/intake`).click();
  await theField(page).fill("What is an intake?");
  await expect(page.locator("form.ask").getByText(ONLY_YOU)).toBeVisible();
  await expect(page.getByLabel("Asked by")).toHaveValue("a visitor"); // their name is typed once
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText(HERE_NOW);
  await expect(theQuestion(page, "What is an intake?")).toContainText("Who would know: the architect.");
  await expect(inThePicture(page, `${AT.slice(1)}/parts/intake`).locator(".mark.new")).toBeVisible();
  await look(page, "Questions");
  await expect(allQuestions(page).getByRole("link")).toHaveCount(questions.length + 1);
  await allQuestions(page).getByRole("link", { name: "What is an intake?" }).click();
  await expect(page).toHaveURL(`${website.address}${AT}/parts/intake`); // its own address would lead nowhere, when somebody loads it again
  await expect(theQuestion(page, "What is an intake?")).toBeVisible();

  // they delete one that was there before them
  await allQuestions(page).getByRole("link", { name: "Will we still have it?" }).click();
  await page.getByRole("button", { name: "Delete this question" }).click();
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByRole("status")).toHaveText("Deleted.");
  await expect(allQuestions(page).getByRole("link")).toHaveCount(questions.length);

  expect(website.asked.slice(before).filter((its) => !/^GET \S+\.woff2$/.test(its))).toEqual([]); // nothing was sent. A letter that nobody has needed before is fetched
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, ""]); // and this browser remembers nothing of it
  await page.reload();
  await expect(allQuestions(page).or(page.locator(".left .picture"))).toBeVisible();
  await look(page, "Questions");
  await expect(allQuestions(page).getByRole("link")).toHaveCount(questions.length);
  await expect(allQuestions(page)).toContainText("Will we still have it?");
  await expect(allQuestions(page)).not.toContainText("What is an intake?");
});

test("it says that it is an example, and where the app is", async ({ page, website }) => {
  await page.goto(website.address + AT);
  const way = page.getByRole("article").getByRole("link", { name: "What System Map Wiki is, and how to get it" });
  await expect(way).toHaveAttribute("href", "https://smallboxlabs.me/system-map-wiki");
  await seesNothingWrong(page, "the first page of the example online");
  await page.goto(`${website.address}${AT}/about`);
  await expect(way).toBeVisible();
  await expect(page.getByText("This is an example, so nobody else sees what you write here. In a wiki of your own, whoever can open it can ask, answer and delete, under any name.")).toBeVisible();
  await seesNothingWrong(page, "how to read the map, in the example online");
});

test("a picture of it can be copied for an AI, and all of it becomes a PDF", async ({ page, website }) => {
  await page.addInitScript(() => (window.print = () => void (document.title = `Printed: ${document.title}`)));
  await page.goto(`${website.address}${AT}/parts/systems?inside=systems`);
  await page.getByRole("button", { name: "Copy AI" }).click();
  await expect(page.getByRole("region", { name: "The explanation" })).toContainText("Why there is no arrow between them");
  await page.getByRole("button", { name: "Make a PDF" }).click();
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText("7 of 7 pictures.");
  await page.getByRole("button", { name: "Save the PDF" }).click();
  await expect(page.locator(".paper article[id] h2")).toHaveText(["Systems", "Old system", "One large program", "New system", "Pipeline", "Check", "Subsystem 2"]);
  const inside = await page.locator(".paper a[href]").evaluateAll((all) => all.map((a) => a.getAttribute("href")!));
  expect(inside.length).toBeGreaterThan(20);
  expect(inside.filter((to) => !to.startsWith("#"))).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  test("somebody taps an arrow, and asks with a finger", async ({ page, website }) => {
    await page.goto(website.address + AT);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await inThePicture(page, `${AT.slice(1)}/${REQUEST}`).locator("text").first().tap();
    await expect(page).toHaveURL(`${website.address}${AT}/${REQUEST}`);
    await theField(page).tap();
    await theField(page).fill("How fast is that?");
    await page.getByLabel("Asked by").fill("a visitor");
    await expect(page.locator("form.ask").getByText(ONLY_YOU)).toBeVisible();
    await page.getByRole("button", { name: "Ask", exact: true }).tap();
    await expect(page.getByRole("status")).toHaveText(HERE_NOW);
    await expect(theQuestion(page, "How fast is that?")).toBeVisible();
    await seesNothingWrong(page, "the example online, on a phone");
  });
});

test("its files bring the licenses of everything in them, keep search engines away, and name nothing from the computer they were made on", async ({ website }) => {
  const folder = path.join(website.folder, AT);
  const files = readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((f) => statSync(path.join(folder, f)).isFile());
  const textOf = (file: string) => readFileSync(path.join(folder, file), "utf8").replaceAll("&#39;", "'");
  const pages = files.filter((f) => f.endsWith(".html"));
  expect(pages.length).toBe(EVERY.length);
  for (const page of pages) {
    expect(textOf(page)).toContain('<meta name="robots" content="noindex">');
    expect(textOf(page)).toMatch(/<meta http-equiv="Content-Security-Policy" content="default-src 'none'; [^"]*">/);
    expect(textOf(page)).not.toMatch(/connect-src/); // so a page of it can't send anything anywhere
  }
  expect(textOf("arrows/here-is-a-request.html")).toContain("<title>Here is a request · An example: an old system and a new one</title>");
  for (const its of ["react-dom", "Inter Project Authors", "Newsreader Project Authors", "SIL OPEN FONT LICENSE"]) expect(textOf("licenses.txt")).toContain(its);
  const here = [root, homedir(), "smallbox/", "/api/", "Hub-Pass"].flatMap((p) => [p, p.replaceAll("\\", "/"), JSON.stringify(p).slice(1, -1)]);
  for (const file of files.filter((f) => !f.endsWith(".woff2"))) for (const its of here) expect([file, textOf(file).includes(its) ? its : ""]).toEqual([file, ""]);
});
