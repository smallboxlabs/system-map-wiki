// A PDF: somebody takes several pictures of the map along, each with its words, for people who can't open the wiki. Their own browser prints it.

import { appendFileSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { inflateSync } from "node:zlib";
import type { Locator, Page } from "@playwright/test";
import { inOneRow, paperOf, picturesFrom, read, readQuestions, wayTo } from "../../src/core/index.ts";
import { askedIn, newspaper, oldAndNew, ownMap, roomBooking } from "../maps.ts";
import { expect, seesNothingWrong, test, within } from "./open.ts";

const theWindow = (page: Page) => page.getByRole("dialog", { name: "What should be in the PDF?" });
const does = (page: Page, name: string) => page.getByRole("dialog").getByRole("button", { name, exact: true });
const its = (page: Page, picture: string) => theWindow(page).getByRole("checkbox", { name: new RegExp(`^${picture}\\b`) });
const counts = (page: Page) => theWindow(page).getByRole("status");
const ticked = (page: Page) => theWindow(page).getByRole("checkbox", { checked: true }).evaluateAll((all) => all.map((box) => box.closest("label")!.querySelector("b")!.textContent));

/** From here on nothing is really printed. What the page is like when the browser is told to do it stands in "printed", once for each time. */
type Printed = { isLocked: boolean; file: string; foot: string; letters: string; pictures: string[] };
declare global {
  var printed: Printed[];
}
const pretends = (page: Page) =>
  page.addInitScript(() => {
    globalThis.printed = [];
    window.print = () => {
      const [its, paper] = [document.querySelector("dialog")!, [...document.querySelectorAll(".paper article[id] h2")]];
      globalThis.printed.push({ isLocked: its.open, file: document.title, foot: document.documentElement.style.getPropertyValue("--foot"), letters: document.fonts.status, pictures: paper.map((h) => h.textContent!) });
      its.dispatchEvent(new Event("close")); // not every browser stands still while it prints, so the page can hear of it now already
    };
  });
/** It is told only when every letter is there, and that can take a moment. */
async function printed(page: Page, times: number) {
  await expect.poll(() => page.evaluate(() => globalThis.printed.length)).toBe(times);
  return page.evaluate(() => globalThis.printed);
}

/** How many lines stand on each page of a PDF, the one at its foot too. A line is everything at one height. */
function linesOnEachPage(file: Buffer): number[] {
  const raw = file.toString("latin1");
  return [...raw.matchAll(/\/Type \/Page\b[^]*?\/Contents (\d+) 0 R/g)].map(([, its]) => {
    const { index, 0: head, 1: length } = new RegExp(`\\n${its} 0 obj\\s*<<[^>]*?/Length (\\d+)[^>]*>>\\s*stream\\n`).exec(raw)!;
    const drawn = inflateSync(file.subarray(index + head.length, index + head.length + Number(length))).toString("latin1");
    return new Set([...drawn.matchAll(/ (-?[\d.]+) Tm/g)].map(([, height]) => Math.round(Number(height)))).size;
  });
}

/** What reaches beyond the paper, or is cut off because it can't be pushed there. */
const tooWide = (paper: Element) => [...paper.querySelectorAll("*:not(svg *)")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline")).map((e) => `${e.tagName} ${e.className}`);

async function toThePdf(page: Page, address: string) {
  await page.goto(address);
  await page.getByRole("button", { name: "Copy AI" }).click();
  await does(page, "Make a PDF").click();
}

test.describe("a map that somebody sees in another way", () => {
  test.use({ from: "tests/maps/canteen", viewport: { width: 1536, height: 760 } });
  test.beforeEach(({ page }) => pretends(page));

  test("looks like that on paper, too, and the first page says what it means [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    const itself = path.join(copy.folder, "system-map/parts/canteen.md");
    writeFileSync(itself, readFileSync(itself, "utf8").replace("---", "---\ngroup: work")); // the part whose inside the first picture shows
    await page.goto(`${copy.address}/looks`);
    for (const name of ["Junctions", "Colours"]) await page.getByRole("switch", { name }).check();
    await page.getByRole("radio", { name: "Dotted lines" }).check();
    await page.getByRole("switch", { name: "Words at the arrows" }).uncheck();
    await page.getByRole("button", { name: "Copy AI" }).click();
    await does(page, "Make a PDF").click();
    await does(page, "Save the PDF").click();
    expect(await printed(page, 1)).toMatchObject([{ pictures: ["Canteen", "Kitchen"] }]);
    const [first, canteen, kitchen] = [".first", '[id="parts/canteen"]', '[id="parts/kitchen"]'].map((its) => page.locator(`.paper ${its}`)) as [Locator, Locator, Locator];
    for (const says of ["A plus or a minus at an arrow says", "Two short strokes across an arrow say", "A dotted line is a minus.", 'Green boxes belong to the group "What guests notice".', "Where arrows meet at a small black square", "What an arrow with a plus or a minus is called doesn't stand in the picture."]) await expect(first).toContainText(says);
    await expect(canteen.locator("svg a.unsaid > text").filter({ visible: true })).toHaveCount(0);
    await expect(canteen.locator("svg a.unsaid")).toHaveCount(13);
    await expect(canteen.locator("svg .junction")).toHaveCount(1);
    await expect(canteen.locator("svg a.dotted")).toHaveCount(5);
    await expect(canteen.locator("svg .changes text")).toHaveCount(0);
    await expect(canteen.locator("svg .coloured")).toHaveCount(9);
    await expect(kitchen.locator("svg .coloured")).toHaveCount(4); // two inside it, and two around it
    await expect(canteen).toContainText('Minus: when "Waiting" goes up or down, "Guests" goes the other way.');
    await expect(canteen.locator('[id="parts/queue"]')).toContainText('It belongs to the group "What guests notice".');
    const back = (of: Locator) => of.locator("h3").filter({ hasText: "Where arrows lead back to where they began" });
    await expect(back(canteen)).toHaveCount(1);
    for (const says of ["Balancing: more leads to less in the end, so it holds itself back.", "Guests → Queue → Waiting → Guests (balancing)"]) await expect(canteen).toContainText(says);
    await expect(back(kitchen)).toHaveCount(0);
    await expect(canteen.locator(".duty + p")).toHaveText('It belongs to the group "What it takes".');
    await expect(canteen.locator("h3").filter({ hasText: "The arrows, and what they say" })).toHaveCount(1); // some ask, and some change something
  });
});

test.describe("in a wide window", () => {
  test.use({ from: "examples/old-and-new", viewport: { width: 1536, height: 760 }, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36" });
  test.beforeEach(({ page }) => pretends(page));

  test("somebody sees which pictures there are, leaves some out, and their browser prints the others [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    await page.clock.setFixedTime("2026-12-03T12:00:00");
    await toThePdf(page, `${copy.address}/parts/systems?inside=systems`);
    await expect(theWindow(page).getByRole("heading")).toBeFocused();
    expect(await ticked(page)).toEqual(["Systems", "Old system", "One large program", "New system", "Pipeline", "Check", "Subsystem 2"]);
    await expect(counts(page)).toHaveText("7 of 7 pictures.");
    await seesNothingWrong(page, "what should be in the PDF");

    await its(page, "Old system").uncheck();
    await its(page, "Check").uncheck();
    expect(await ticked(page)).toEqual(["Systems", "New system", "Pipeline", "Subsystem 2"]);
    await expect(counts(page)).toHaveText("4 of 7 pictures.");
    await does(page, "Save the PDF").click();
    const foot = JSON.stringify("An example: an old system and a new one, 3 December 2026");
    expect(await printed(page, 1)).toEqual([{ isLocked: false, file: "Systems, 3 December 2026", foot, letters: "loaded", pictures: ["Systems", "New system", "Pipeline", "Subsystem 2"] }]);
    await expect(theWindow(page)).toBeVisible(); // and it is there again
    await expect(page.locator(".paper h1")).toBeHidden(); // nobody sees it on the screen
    await expect(page.locator(".paper svg").getByText("look inside")).toHaveCount(3); // at the new system, the pipeline and Subsystem 2, and not at what was left out
    await expect(does(page, "Save the PDF")).toBeFocused();

    await its(page, "Systems").uncheck();
    await expect(counts(page)).toHaveText("0 of 7 pictures.");
    await expect(does(page, "Save the PDF")).toBeDisabled();
    await does(page, "Save the PDF").click({ force: true }); // and nothing happens
    await its(page, "Pipeline").check();
    expect(await ticked(page)).toEqual(["Pipeline", "Check"]);
    await does(page, "Save the PDF").click();
    expect((await printed(page, 2))[1]).toMatchObject({ file: "Pipeline, 3 December 2026", pictures: ["Pipeline", "Check"] });

    await does(page, "Back").click();
    await expect(does(page, "Make a PDF")).toBeFocused();
    await expect(page).toHaveTitle("Systems · An example: an old system and a new one");
    await does(page, "Close").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".paper")).toHaveCount(0);
  });

  test("it begins at the picture somebody is in, and works from the keyboard [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    await toThePdf(page, `${copy.address}/parts/check?inside=pipeline`);
    expect(await ticked(page)).toEqual(["Pipeline", "Check"]);
    for (const next of [its(page, "Pipeline"), its(page, "Check"), does(page, "Save the PDF"), does(page, "Back")]) {
      await page.keyboard.press("Tab");
      await expect(next).toBeFocused();
    }
    await its(page, "Check").focus();
    await page.keyboard.press("Space");
    await expect(counts(page)).toHaveText("1 of 2 pictures.");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    expect(await printed(page, 1)).toMatchObject([{ pictures: ["Pipeline"] }]);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copy AI" })).toBeFocused();

    await toThePdf(page, `${copy.address}/parts/check?inside=check`);
    await expect(counts(page)).toHaveText("1 of 1 picture.");
    await expect(theWindow(page)).toContainText("There is no other one inside it.");
  });

  test("on Windows somebody reads which printer not to take", async ({ page, copy }) => {
    await toThePdf(page, `${copy.address}/parts/check?inside=check`);
    await expect(theWindow(page)).toContainText('Choose "Save as PDF" there. With "Microsoft Print to PDF" nobody can search the file or follow its links.');
  });

  test.describe("on a Mac", () => {
    test.use({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36" });
    test("nobody reads about a printer that only Windows has", async ({ page, copy }) => {
      await toThePdf(page, `${copy.address}/parts/check?inside=check`);
      await expect(theWindow(page)).toContainText('Choose "Save as PDF" there.');
      await expect(theWindow(page)).not.toContainText("Microsoft");
    });
  });

  test("everything in it has room, whatever the window is like", async ({ page, copy }) => {
    await toThePdf(page, `${copy.address}/parts/systems?inside=systems`);
    for (const [width, height] of [[1536, 760], [1200, 420], [820, 1100], [761, 420], [700, 900], [620, 600]] as const) {
      await page.setViewportSize({ width, height });
      expect([width, height, await theWindow(page).evaluate((w) => [w.scrollHeight - w.clientHeight, w.scrollWidth - w.clientWidth])]).toEqual([width, height, [0, 0]]);
      for (const name of ["Save the PDF", "Back"]) await expect(does(page, name)).toBeInViewport({ ratio: 1 });
    }
  });

  test("when the map changes in the meantime, it goes on with the pictures that are there now", async ({ page, copy }) => {
    await toThePdf(page, `${copy.address}/parts/systems?inside=systems`);
    await its(page, "Old system").uncheck();
    await does(page, "Save the PDF").click();
    await printed(page, 1);
    rmSync(path.join(copy.folder, "system-map/parts/pipeline.md")); // and the check stands around everything now, because its box is gone
    await expect(counts(page)).toHaveText("4 of 6 pictures.", within(5));
    await does(page, "Save the PDF").click();
    expect((await printed(page, 2))[1]!.pictures).toEqual(["Systems", "New system", "Subsystem 2", "Check"]);
  });
});

for (const [from, texts] of [["examples/newspaper", newspaper], ["examples/room-booking", roomBooking], ["examples/old-and-new", oldAndNew], [".", ownMap]] as const)
  test.describe(from, () => {
    test.use({ from, viewport: { width: 1536, height: 760 } });

    test("what comes out of the printer: every picture with its words, everything once, and nothing that has to stay in the wiki [system-map: arrows/what-can-i-count-on-here, parts/browser]", async ({ page, copy }) => {
      const { map } = read(texts);
      const questions = from === "." ? [] : readQuestions(askedIn(from)).questions;
      const outermost = wayTo(map, map.opens)[0]!;
      const pictures = inOneRow(picturesFrom(map, outermost.name)).map((p) => p.name);
      const { where, title } = paperOf(map, questions, pictures);
      await pretends(page);
      await toThePdf(page, `${copy.address}/parts/${outermost.name}?inside=${outermost.name}`);
      await does(page, "Save the PDF").click();
      await printed(page, 1);
      await page.emulateMedia({ media: "print" });
      await page.setViewportSize({ width: 680, height: 960 }); // as wide as the words can be on A4

      await expect(page.locator("#app")).toBeHidden();
      await expect(page.locator(".paper h1")).toHaveText(title);
      await expect(page.locator(".paper h1")).toBeVisible();
      const [ids, links] = await page.locator(".paper").evaluate((paper) => [
        [...paper.querySelectorAll("[id]")].map((e) => e.id),
        [...paper.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")!),
      ]);
      expect(ids.filter((id) => id.startsWith("parts/")).filter((id) => pictures.includes(id.slice(6)))).toEqual(pictures.map((p) => `parts/${p}`));
      expect(ids.toSorted()).toEqual([...where.keys()].filter((page) => page.includes("/")).sort());
      expect(links.length).toBeGreaterThan(10);
      expect(links.filter((to) => !/^https?:/.test(to) && !(to.startsWith("#") && ids.includes(to.slice(1))))).toEqual([]);

      const words = await page.locator(".paper").innerText();
      for (const { words: asked, answers } of questions) for (const said of [asked, ...answers.map((a) => a.words)]) expect(words.split(said.split("\n")[0]!).length - 1).toBe(1);
      const said = Object.values(texts).map((text) => text.replace(/^---[\s\S]*?\n---\n/, "")).join("\n"); // what the pages say themselves, below their facts
      const secret = [...questions.flatMap((q) => [q.who, ...q.answers.map((a) => a.who)]), ...map.parts.flatMap((p) => [p.talkTo, ...p.code])].filter((s) => s && !said.includes(s));
      expect(secret.length).toBeGreaterThan(3);
      expect(secret.filter((s) => words.includes(s))).toEqual([]);

      // a question mark stands only in the picture that has its words
      const asked = page.locator(".paper article", { has: page.locator(".words") });
      await expect(page.locator(".paper article", { has: page.locator(".mark") })).toHaveCount(await asked.count());
      await expect(asked.locator(".mark")).toHaveCount(await page.locator(".paper .mark").count());
      expect((await asked.count()) > 0).toBe(questions.length > 0);

      // nothing is wider than the paper, and the letters of a picture aren't smaller than small print
      expect(await page.locator(".paper").evaluate(tooWide)).toEqual([]);
      for (const svg of await page.locator(".paper svg").all()) {
        const { width, scale } = await svg.evaluate((svg: SVGSVGElement) => ({ width: svg.getBoundingClientRect().width, scale: svg.getBoundingClientRect().width / svg.viewBox.baseVal.width }));
        expect(width).toBeLessThanOrEqual(680);
        expect(scale).toBeGreaterThan(0.45);
      }
    });
  });

test.describe("on paper", () => {
  test.use({ from: "examples/room-booking", viewport: { width: 1536, height: 760 } });

  test("a long line, a wide table and a word without an end stay on it, and nothing is cut off", async ({ page, copy }) => {
    const long = "wide".repeat(60);
    const row = (of: string) => `| ${Array.from({ length: 12 }, () => of).join(" | ")} |`;
    const more = ["", `\`${long}\` ${long}`, "", "```", `first ${long} last`, "```", "", row("a longer word"), row("---"), row("something in it"), ""].join("\n");
    appendFileSync(path.join(copy.folder, "system-map/parts/desk.md"), more);
    await pretends(page);
    await toThePdf(page, `${copy.address}/parts/bookings?inside=bookings`);
    await does(page, "Save the PDF").click();
    await page.emulateMedia({ media: "print" });
    await page.setViewportSize({ width: 680, height: 960 });
    await expect(page.locator(".paper pre")).toBeVisible();
    await expect(page.locator(".paper td").last()).toBeVisible();
    expect(await page.locator(".paper").evaluate(tooWide)).toEqual([]);
  });
});

test.describe("the file", () => {
  test.use({ from: "examples/old-and-new", viewport: { width: 1536, height: 760 } });

  test("somebody can find their way in it, and the address of the wiki stands nowhere", async ({ page, copy }) => {
    await pretends(page);
    await toThePdf(page, `${copy.address}/parts/new-system?inside=new-system`);
    await does(page, "Save the PDF").click();
    await printed(page, 1);
    // while a browser prints, the window is closed, and the page takes it for open
    await page.evaluate(() => {
      const its = document.querySelector("dialog")!;
      its.close();
      Object.defineProperty(its, "open", { value: true });
    });
    const file = (await page.pdf({ preferCSSPageSize: true, outline: true, tagged: true, displayHeaderFooter: true })).toString("latin1");
    expect(file).not.toContain(new URL(copy.address).host);
    const headings = [...file.matchAll(/\/Title \(([^)]*)\)/g)].map((m) => m[1]);
    for (const heading of ["New system", "Pipeline", "Check", "Subsystem 2", "The boxes in it", "Here is a request"]) expect(headings).toContain(heading);
    expect(file.match(/\/Dest /g)!.length).toBeGreaterThan(50);
  });

  // The paper is cut so that it ends in the gap above such a line. There a browser doesn't listen when it is told not to break a page.
  for (const [picture, what] of [["subsystem-2", "names"], ["check", "names, and a heading that has nothing else"]] as const)
    test(`${what}: they are never alone on a page, and go with what is said before them`, async ({ page, copy }) => {
      await pretends(page);
      await toThePdf(page, `${copy.address}/parts/new-system?inside=new-system`);
      await does(page, "Save the PDF").click();
      await printed(page, 1);
      await page.emulateMedia({ media: "print" });
      await page.setViewportSize({ width: 680, height: 960 });
      const ends = await page.locator(`.paper [id="parts/${picture}"]`).evaluate((article: HTMLElement) => {
        for (const other of article.parentElement!.children) if (other !== article) (other as HTMLElement).style.display = "none";
        const all = [...article.querySelectorAll("section, h3, .elsewhere")];
        const said = [...article.querySelectorAll("p, li, h3, h4, h5")];
        const isBefore = (one: Element, other: Element) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) > 0;
        const bottomAbove = (it: Element) => Math.max(...said.filter((one) => isBefore(one, it)).map((one) => one.getBoundingClientRect().bottom));
        return all.slice(all.findLastIndex((one) => one.matches("section")) + 1).map((it) => bottomAbove(it) - article.getBoundingClientRect().top);
      });
      expect(ends.length).toBe(picture === "check" ? 5 : 1);
      await page.emulateMedia({ media: null });
      for (const end of ends) {
        const lines = linesOnEachPage(await page.pdf({ width: "210mm", height: `${(end / 96) * 25.4 + 33 + 1}mm`, preferCSSPageSize: true }));
        expect(lines).toHaveLength(2);
        expect(lines[1]).toBeGreaterThan(ends.length + 1 + 3); // more than the names, and the foot of the page
      }
    });
});

test.describe("on a phone", () => {
  test.use({ from: "examples/old-and-new", viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  test.beforeEach(({ page }) => pretends(page));

  test("the pictures can be chosen with a finger, and on paper they look like on a large screen", async ({ page, copy }) => {
    await page.goto(`${copy.address}/parts/systems?inside=systems`);
    await page.getByRole("button", { name: "Copy AI" }).tap();
    await does(page, "Make a PDF").tap();
    await seesNothingWrong(page, "what should be in the PDF, on a phone");
    for (const [width, height] of [[390, 664], [375, 553]] as const) {
      await page.setViewportSize({ width, height });
      expect(await theWindow(page).evaluate((w) => [w.scrollHeight - w.clientHeight, w.scrollWidth - w.clientWidth])).toEqual([0, 0]);
      for (const name of ["Save the PDF", "Back"]) await expect(does(page, name)).toBeInViewport({ ratio: 1 });
    }
    for (const line of await theWindow(page).locator("label").all()) expect((await line.boundingBox())!.height).toBeGreaterThan(32);
    await theWindow(page).getByText("Old system").tap();
    await expect(counts(page)).toHaveText("5 of 7 pictures.");
    await does(page, "Save the PDF").tap();
    expect(await printed(page, 1)).toMatchObject([{ isLocked: false, pictures: ["Systems", "New system", "Pipeline", "Check", "Subsystem 2"] }]);
    await expect(theWindow(page)).toBeVisible();
    const { width, height } = await page.locator('.paper [id="parts/new-system"] svg').evaluate((svg: SVGSVGElement) => ({ width: svg.viewBox.baseVal.width, height: svg.viewBox.baseVal.height }));
    expect(width).toBeGreaterThan(height * 1.4);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("#app")).toBeHidden();
    await expect(page.locator(".paper h1")).toBeVisible();
  });

  test("when the letters of the paper come late, the browser prints only when they are there", async ({ page, copy }) => {
    appendFileSync(path.join(copy.folder, "system-map/parts/check-1.md"), "\n## Rules\n\n- Что здесь происходит?\n"); // letters that only the paper needs
    await page.goto(`${copy.address}/parts/pipeline?inside=pipeline`);
    await page.getByRole("button", { name: "Copy AI" }).tap();
    await does(page, "Make a PDF").tap();
    await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe("loaded"); // the window has its own
    let send = () => {};
    const sent = new Promise<void>((done) => (send = done));
    await page.route(/\.woff2$/, (letters) => sent.then(() => letters.continue()));
    await does(page, "Save the PDF").tap();
    await expect(page.locator(".paper")).toHaveCount(1);
    await page.waitForTimeout(300);
    await printed(page, 0);
    send();
    expect(await printed(page, 1)).toMatchObject([{ letters: "loaded", pictures: ["Pipeline", "Check"] }]);
  });
});
