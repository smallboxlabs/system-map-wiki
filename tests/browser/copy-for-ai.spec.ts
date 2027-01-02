// Copy for AI: somebody takes one picture of the map, and what it says, along to an AI of theirs. They see both before they copy them.

import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { explanationOf, fromOneFile, type InOneFile, partsIn, read, readQuestions, type Texts } from "../../src/core/index.ts";
import { askedIn, newspaper, oldAndNew, ownMap, roomBooking } from "../maps.ts";
import { expect, inThePicture, look, seesNothingWrong, test, theField } from "./open.ts";

const theButton = (page: Page) => page.getByRole("button", { name: "Copy AI" });
const theWindow = (page: Page) => page.getByRole("dialog", { name: "Take this picture to your AI" });
const theWords = (page: Page) => theWindow(page).getByRole("region", { name: "The explanation" });
const does = (page: Page, name: string) => theWindow(page).getByRole("button", { name, exact: true });
const COPIED = "Copied. Paste it into a chat.";
/** The buttons above the map stand on one line, one beside the other, and nothing stands out at the side. */
async function haveRoom(page: Page, buttons: number) {
  const all = await page.locator(".tools button:not(.share)").evaluateAll((all) => all.map((b) => b.getBoundingClientRect()).map(({ left, right, top, bottom }) => ({ left, right, middle: (top + bottom) / 2 })));
  expect(all).toHaveLength(buttons);
  const { width } = page.viewportSize()!;
  for (const [i, { left, right, middle }] of all.entries()) {
    expect(Math.abs(middle - all[0]!.middle)).toBeLessThan(2);
    if (i) expect(left).toBeGreaterThanOrEqual(all[i - 1]!.right);
    expect(right).toBeLessThan(width - 6);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const under = await page.locator("header nav, .tools button:not(.share)").evaluateAll((all) => {
    const its = document.querySelector(".share")?.getBoundingClientRect();
    return all.filter((e) => {
      const at = e.getBoundingClientRect();
      return its && at.left < its.right && its.left < at.right && at.top < its.bottom && its.top < at.bottom;
    }).map((e) => e.textContent);
  });
  expect(under).toEqual([]);
}
/** Only the last thing that somebody has copied is on the clipboard. So only that button says something, and the other one says nothing any more. */
async function says(page: Page, button: string, words: string | RegExp) {
  const beside = (name: RegExp) => theWindow(page).locator(".does", { has: page.getByRole("button", { name }) }).getByRole("status");
  const [its, other] = button.includes("explanation") ? [/explanation/, /picture/] : [/picture/, /explanation/];
  await expect(beside(its!)).toHaveText(words);
  await expect(beside(other!)).toBeEmpty();
  await expect(beside(its!)).toBeInViewport({ ratio: 1 }); // without a move of theirs
}

const DAY = "2026-12-03T12:00:00";
const explained = (texts: Texts, project: string, part: string, open = "") =>
  explanationOf(read(texts).map, project.startsWith("examples/") ? readQuestions(askedIn(project)).questions : [], { part, open, day: "3 December 2026" });

/** So far apart at most are two pictures that look the same. In Chrome not even the dashes around a question mark can be missing. Safari sets the letters of a name a dot further apart on the page, and on a Mac those of the copied picture are a little bolder. */
const SAME = { chromium: 12, webkit: process.platform === "darwin" ? 60 : 40, firefox: 0 };
type Its = { png: string; wide: number; high: number };
/** The copied picture, from the clipboard of this browser. */
const copied = (page: Page): Promise<Its> =>
  page.evaluate(async () => {
    const png = await (await navigator.clipboard.read())[0]!.getType("image/png");
    const { width: wide, height: high } = await createImageBitmap(png);
    return { png: btoa(Array.from(new Uint8Array(await png.arrayBuffer()), (n) => String.fromCharCode(n)).join("")), wide, high };
  });

/**
 * How far the copied picture is from the one on the page, at the place where they differ most: 0 is the same, and 255 is black for white. Both are cut
 * into small squares, because letters that are painted by hand have slightly softer edges. The page is opened once more for it: a screenshot brings a
 * style of its own along, and Safari complains about that. With sentences under it, the picture on the page is the one in the window.
 */
async function furthest(its: Page, { png }: Its, hasWords = false): Promise<number> {
  const page = await its.context().newPage();
  await page.goto(its.url());
  if (hasWords) await theButton(page).click();
  const clip = await page.locator(hasWords ? ".for-ai .picture svg" : ".left .picture svg").evaluate((svg: SVGSVGElement) => {
    const { width, height } = svg.viewBox.baseVal;
    Object.assign(svg.style, { position: "fixed", inset: "0 auto auto 0", zIndex: "9", width: `${width}px`, height: `${height}px`, minWidth: "0", maxWidth: "none", maxHeight: "none", background: "var(--paper)" });
    return { x: 0, y: 0, width, height };
  });
  const window = page.viewportSize()!; // it only grows, so it is the same picture
  await page.setViewportSize({ width: Math.max(window.width, Math.ceil(clip.width)), height: Math.max(window.height, Math.ceil(clip.height)) });
  await page.evaluate(() => document.fonts.ready);
  const seen = (await page.screenshot({ clip })).toString("base64");
  const most = await page.evaluate(
    async ([seen, copied]) => {
      const dots = async (png: string) => {
        const image = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (l) => l.charCodeAt(0))]));
        const pen = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d")!;
        pen.drawImage(image, 0, 0);
        return { wide: image.width, high: image.height, of: pen.getImageData(0, 0, image.width, image.height).data };
      };
      const [a, b] = [await dots(seen!), await dots(copied!)];
      if (a.wide !== b.wide || a.high !== b.high) throw new Error(`One is ${a.wide} by ${a.high}, and the copied one ${b.wide} by ${b.high}`);
      let most = 0;
      for (let y = 0; y + 16 <= a.high; y += 8)
        for (let x = 0; x + 16 <= a.wide; x += 8) {
          const sum = [0, 0, 0];
          for (let j = y; j < y + 16; j++) for (let i = x; i < x + 16; i++) for (const c of [0, 1, 2]) sum[c]! += a.of[(j * a.wide + i) * 4 + c]! - b.of[(j * a.wide + i) * 4 + c]!;
          most = Math.max(most, ...sum.map((s) => Math.abs(s) / 256));
        }
      return most;
    },
    [seen, png],
  );
  await page.close();
  return Math.round(most);
}

test.describe("in a wide window", () => {
  test.use({ from: "examples/old-and-new", viewport: { width: 1536, height: 760 }, permissions: ["clipboard-read", "clipboard-write"] });

  test("somebody sees the explanation and the picture before they copy them, and gets just that [system-map: arrows/what-can-i-count-on-here, parts/browser]", async ({ page, copy }) => {
    await page.clock.setFixedTime(DAY);
    await page.goto(`${copy.address}/arrows/this-cant-be-right?inside=pipeline`);
    await theButton(page).click();
    await expect(theWindow(page).getByRole("heading")).toBeFocused();
    await expect(theWindow(page)).toContainText("Copying sends nothing to anybody. Pasting does.");
    const words = explained(oldAndNew, "examples/old-and-new", "pipeline", "arrows/this-cant-be-right");
    expect(await theWords(page).textContent()).toBe(words);
    await expect(theWindow(page).locator("svg [aria-current=page]")).toHaveAttribute("href", "/arrows/this-cant-be-right");
    await seesNothingWrong(page, "copy for AI");

    await does(page, "Copy the explanation").click();
    await says(page, "Copy the explanation", COPIED);
    expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n")).toBe(words); // Windows has its own line ends
    await does(page, "Copy the picture").click();
    await says(page, "Copy the picture", COPIED);
    expect((await copied(page)).wide).toBeGreaterThan(1500); // sharp enough to read every word
    await does(page, "Close").click();
    await expect(theWindow(page)).toHaveCount(0);
    await expect(theButton(page)).toBeFocused();
    await expect(page).toHaveURL(`${copy.address}/arrows/this-cant-be-right?inside=pipeline`);
  });

  test("they save the whole map as one file, with all that people have said and without their names [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(copy.address);
    await theButton(page).click();
    const [file] = await Promise.all([page.waitForEvent("download"), does(page, "Save the whole map").click()]);
    expect(file.suggestedFilename()).toMatch(/^an-example-an-old-system-and-a-new-one-\d{4}-\d\d-\d\d\.systemmap\.txt$/);
    const its = fromOneFile(readFileSync(await file.path(), "utf8")) as InOneFile;
    const { "instructions.md": _, ...shown } = oldAndNew;
    expect(its.map).toEqual(shown);
    const all = readQuestions(askedIn("examples/old-and-new")).questions;
    expect(readQuestions(its.questions).questions.map((q) => [q.at, q.who, q.words, q.answers.map((a) => [a.who, a.words])])).toEqual(all.map((q) => [q.at, "Somebody", q.words, q.answers.map((a) => ["Somebody", a.words])]));
    await expect(theWindow(page).getByText("Saved. An AI can read the file as it is.")).toBeInViewport({ ratio: 1 });
    await seesNothingWrong(page, "the whole map is saved");
  });

  test("when the wiki doesn't answer, nothing is saved, and it says so [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(copy.address);
    await theButton(page).click();
    await page.route("**/api/file", (route) => route.fulfill({ status: 422, json: { cannot: "1 thing on this map is wrong." } }));
    await does(page, "Save the whole map").click();
    await expect(theWindow(page).getByText("1 thing on this map is wrong.")).toBeInViewport({ ratio: 1 });
  });

  test("everything in it works from the keyboard, and Escape closes only the window [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(`${copy.address}/parts/storage`);
    await theField(page).fill("For how long?");
    await page.getByRole("button", { name: "How to read this map" }).click(); // it stands beside the map now, and Escape would close it
    await theButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(theWindow(page).getByRole("heading")).toBeFocused();
    const asText = theWindow(page).getByRole("link", { name: "See it as text" });
    for (const its of [theWords(page), does(page, "Copy the explanation"), does(page, "Copy the picture"), does(page, "Save the whole map"), asText, does(page, "Make a PDF"), does(page, "Close")]) {
      await page.keyboard.press("Tab");
      await expect(its).toBeFocused();
    }
    await does(page, "Copy the picture").focus();
    await page.keyboard.press("Enter");
    await says(page, "Copy the picture", COPIED);
    await page.keyboard.press("Escape");
    await expect(theWindow(page)).toHaveCount(0);
    await expect(theButton(page)).toBeFocused();
    await expect(page.getByRole("heading", { level: 2 })).toHaveText("How to read this map");
    await page.keyboard.press("Escape");
    await expect(theField(page)).toHaveValue("For how long?");
  });

  test("everything in it has room, whatever the window is like", async ({ page, copy }) => {
    await page.goto(copy.address);
    await theButton(page).click();
    for (const [width, height] of [[1536, 760], [1200, 420], [820, 1100], [761, 420], [700, 900], [620, 600]] as const) {
      await page.setViewportSize({ width, height });
      expect([width, height, await theWindow(page).evaluate((w) => [w.scrollHeight - w.clientHeight, w.scrollWidth - w.clientWidth])]).toEqual([width, height, [0, 0]]);
      for (const name of ["Copy the explanation", "Copy the picture", "Make a PDF", "Save the whole map", "Close"]) await expect(does(page, name)).toBeInViewport({ ratio: 1 });
    }
  });

  test("it is about the picture also when the list or the questions stand in its place, and a click beside it closes it", async ({ page, copy }) => {
    for (const at of ["List", "Questions"] as const) {
      await page.goto(`${copy.address}/parts/check?inside=check`);
      await look(page, at);
      await theButton(page).click();
      await expect(theWindow(page).locator("svg")).toHaveAccessibleName(/^Check as a picture/);
      await expect(theWords(page)).toContainText("# Check\n");
      await page.mouse.click(20, 500);
      await expect(theWindow(page)).toHaveCount(0);
    }
    rmSync(path.join(copy.folder, "system-map/parts"), { recursive: true });
    await expect(theButton(page)).toHaveCount(0); // without a part there is no picture
  });
});

for (const [from, texts] of [["examples/newspaper", newspaper], ["examples/room-booking", roomBooking], ["examples/old-and-new", oldAndNew], [".", ownMap]] as const)
  test.describe(from, () => {
    test.use({ from, viewport: { width: 1536, height: 760 }, deviceScaleFactor: 2, permissions: ["clipboard-read", "clipboard-write"] });

    test("every picture is copied as it is seen, with its numbers, its marks and what is open [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy, browserName }) => {
      const { map } = read(texts);
      const [event] = map.events; // a story puts its numbers on the picture
      const far: [string, number][] = [];
      for (const address of [event?.page ?? "", ...map.parts.filter((p) => partsIn(map, p.name).length).map((p) => `parts/${p.name}?inside=${p.name}`)]) {
        await page.goto(`${copy.address}/${address}`);
        if (address.startsWith("parts/")) await page.locator(".picture a.arrow .say tspan, .picture a.box .name tspan").first().click(); // and what is open stands out
        await theButton(page).click();
        await does(page, "Copy the picture").click();
        await says(page, "Copy the picture", COPIED);
        far.push([page.url(), await furthest(page, await copied(page))]);
      }
      expect(far.filter(([, n]) => n >= SAME[browserName])).toEqual([]);
    });
  });

test.describe("a map that somebody sees in another way", () => {
  test.use({ from: "tests/maps/canteen", viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2, permissions: ["clipboard-read", "clipboard-write"] });

  test("the picture is copied as they see it, and the words say what that means. They stand under the picture, too, because it can go on alone [system-map: parts/browser]", async ({ page, copy, browserName }) => {
    const under = theWindow(page).locator("svg .under text");
    await page.goto(`${copy.address}/looks`);
    await theButton(page).click();
    await expect(theWindow(page).locator("svg .frame")).toBeVisible();
    await expect(under).toHaveCount(0); // nothing looks different yet
    await does(page, "Close").click();
    for (const name of ["Junctions", "Colours"]) await page.getByRole("switch", { name }).check();
    await page.getByRole("radio", { name: "Both" }).check();
    await theButton(page).click();
    await expect(theWindow(page).locator("svg .junction")).toHaveCount(1);
    await expect(theWords(page)).toContainText(
      '- In that picture: The line of a minus is dotted, too. Green boxes belong to the group "What guests notice". Pink boxes belong to the group "What it takes". Blue boxes belong to the group "What it brings in, and what it costs". A box with several colours belongs to several groups. Where arrows meet at a small black square, they go on to the same box as one.',
    );
    await expect(under).toHaveText([
      "The line of a minus is dotted, too.", 'Green boxes belong to the group "What guests notice".', 'Pink boxes belong to the group "What it takes".', 'Blue boxes belong to the group "What it brings in, and what it costs".',
      "A box with several colours belongs to several groups.", "Where arrows meet at a small black square, they go on to the same box as one.",
    ]);
    await does(page, "Copy the picture").click();
    await says(page, "Copy the picture", COPIED);
    expect(await furthest(page, await copied(page), true)).toBeLessThan(SAME[browserName]);
    await does(page, "Close").click();
    await page.getByRole("switch", { name: "Words at the arrows" }).uncheck(); // what they don't see isn't in the copy either
    await theButton(page).click();
    await expect(theWords(page)).toContainText("What an arrow with a plus or a minus is called doesn't stand in the picture.");
    await does(page, "Copy the picture").click();
    await says(page, "Copy the picture", COPIED);
    expect(await furthest(page, await copied(page), true)).toBeLessThan(SAME[browserName]);
    await does(page, "Close").click();
    await page.getByRole("button", { name: "Plain again" }).click();
    await theButton(page).click();
    await expect(theWords(page)).not.toContainText("In that picture");
    await does(page, "Close").click();

    // what is pale on the page is pale in the copy, and the words say what stands out
    await page.getByRole("radio", { name: "What is open" }).check();
    await theButton(page).click();
    await expect(theWords(page)).not.toContainText("In that picture"); // nothing is open
    await does(page, "Close").click();
    await page.goto(`${copy.address}/parts/hands`);
    await theButton(page).click();
    await expect(theWords(page)).toContainText('- In that picture: Only "Hands at the counter" and its arrows stand out. The rest is pale.');
    await expect(theWords(page)).toContainText("Where arrows lead back to where they began");
    await expect(theWindow(page).locator("svg a.arrow.pale")).toHaveCount(12);
    await expect(under).toHaveText(['Only "Hands at the counter" and its arrows stand out. The rest is pale.']);
    await does(page, "Copy the picture").click();
    await says(page, "Copy the picture", COPIED);
    expect(await furthest(page, await copied(page), true)).toBeLessThan(SAME[browserName]);
  });
});

test.describe("on a phone", () => {
  test.use({ from: "examples/old-and-new", viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  /** On Windows this Safari writes on the clipboard of the whole computer, and that belongs to whoever works there. So here is one of the page's own. */
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      let now: ClipboardItem[] = [];
      let words = "";
      const write = async (items: ClipboardItem[]) => void (await items[0]!.getType("image/png"), (now = items));
      const pretended = { write, read: async () => now, writeText: async (said: string) => void (words = said), readText: async () => words };
      Object.defineProperty(navigator, "clipboard", { value: pretended });
    }),
  );

  test("both can be copied with a finger, and the picture is the one that stands there", async ({ page, copy, browserName }) => {
    await page.clock.setFixedTime(DAY);
    await page.goto(`${copy.address}/parts/pipeline?inside=pipeline`);
    await theButton(page).tap();
    await expect(theWindow(page)).toBeInViewport({ ratio: 1 });
    await seesNothingWrong(page, "copy for AI on a phone");
    const before = await theWindow(page).boundingBox();
    await does(page, "Copy the explanation").tap();
    await says(page, "Copy the explanation", COPIED);
    expect(await theWindow(page).boundingBox()).toEqual(before); // and nothing jumps
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(explained(oldAndNew, "examples/old-and-new", "pipeline"));
    await does(page, "Copy the picture").tap();
    await says(page, "Copy the picture", COPIED);
    expect(await furthest(page, await copied(page))).toBeLessThan(SAME[browserName]);
    for (const name of ["Copy the explanation", "Copy the picture", "Make a PDF", "Save the whole map", "Close"]) expect((await does(page, name).boundingBox())!.height).toBeGreaterThan(35); // for a finger
    await does(page, "Close").tap();
    await expect(theWindow(page)).toHaveCount(0);

    await page.setViewportSize({ width: 375, height: 553 }); // on a small one too, nobody has to push the window to find a button
    await theButton(page).tap();
    await does(page, "Copy the explanation").tap();
    await says(page, "Copy the explanation", COPIED);
    expect(await theWindow(page).evaluate((w) => w.scrollHeight - w.clientHeight)).toBeLessThanOrEqual(0);
  });

  test("when the letters come late, the picture waits for them", async ({ page, copy, browserName }) => {
    let send = () => {};
    const sent = new Promise<void>((done) => (send = done));
    await page.route(/\.woff2$/, (letters) => sent.then(() => letters.continue()));
    await page.goto(`${copy.address}/parts/pipeline?inside=pipeline`, { waitUntil: "commit" });
    await theButton(page).tap();
    await does(page, "Copy the picture").tap();
    await does(page, "Copy the explanation").tap();
    await says(page, "Copy the explanation", COPIED); // and the picture, which they wanted first, isn't
    send();
    await says(page, "Copy the picture", COPIED);
    expect(await furthest(page, await copied(page))).toBeLessThan(SAME[browserName]);
  });

  test("when a browser on a phone refuses the picture, it says so, and the picture can be saved", async ({ page, copy }) => {
    await page.goto(`${copy.address}/parts/pipeline?inside=pipeline`);
    await page.evaluate(() => void (navigator.clipboard.write = () => Promise.reject(new Error("Not here"))));
    await theButton(page).tap();
    await does(page, "Copy the picture").tap();
    await says(page, "Copy the picture", "This browser doesn't let a page copy a picture. You can save it.");
    const [saved] = await Promise.all([page.waitForEvent("download"), does(page, "Save the picture").tap()]);
    expect(saved.suggestedFilename()).toBe("pipeline.png");
    await says(page, "Save the picture", "Saved as pipeline.png. Put it into a chat.");
  });

  test("the buttons above the map have room on one line, also on a small one and with many questions", async ({ page, copy }) => {
    for (let i = 0; i < 8; i++) await copy.program.ask("parts/storage", "Anna", `Question ${i}?`);
    const many = Object.keys(askedIn("examples/old-and-new")).length + 8;
    expect(many).toBeGreaterThan(9); // two digits
    for (const width of [320, 360, 375, 390]) {
      await page.setViewportSize({ width, height: 664 });
      await page.goto(copy.address);
      await expect(page.getByRole("button", { name: "Questions" })).toHaveText(`Questions ${many}`);
      await haveRoom(page, 6);
    }
  });

  test("what somebody taps in the picture is open in the copied text", async ({ page, copy }) => {
    await page.goto(copy.address);
    await inThePicture(page, "arrows/here-is-a-request").getByText("Here is a request").tap();
    await theButton(page).tap();
    await expect(theWords(page)).toContainText('Open right now: the arrow "Here is a request".');
  });
});

test.describe("on a phone, with a map that has one button more", () => {
  test.use({ from: "tests/maps/canteen", hasTouch: true, isMobile: true });

  test("the buttons have room on one line there, too", async ({ page, copy }) => {
    for (let i = 0; i < 12; i++) await copy.program.ask("parts/guests", "Anna", `Question ${i}?`);
    for (const width of [320, 360, 375, 390]) {
      await page.setViewportSize({ width, height: 664 });
      await page.goto(copy.address);
      await expect(page.getByRole("button", { name: "How it looks" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Questions" })).toHaveText("Questions 12");
      await haveRoom(page, 6);
    }
  });
});
