import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "vite";
import { read, readQuestions } from "../../src/core/index.ts";
import { LOOKS, type Look, widthOf } from "../../src/drawing/index.ts";
import { openProject } from "../../src/files/index.ts";
import { openDoor } from "../../src/server/index.ts";
import { copyOf } from "../a-copy.ts";
import { askedIn, newspaper, oldAndNew, ownMap, roomBooking, root } from "../maps.ts";
import type { Page } from "@playwright/test";
import { allQuestions, answerThere, askThere, asAProgram, expect, inSight, inThePicture, look, seesNothingWrong, test, theField, theList, theQuestion, theWay } from "./open.ts";

const READY = "arrows/which-articles-are-ready";
const [NEWSPAPER, ROOMS] = ["Our system", "Room booking"]; // what stands on top of the first page
const HOW = "How to read this map";
const MAPS = [["examples/newspaper", newspaper], ["examples/room-booking", roomBooking], ["examples/old-and-new", oldAndNew], [".", ownMap]] as const;

test("everything works from the keyboard [system-map: parts/browser]", async ({ page, copy }) => {
  await page.goto(copy.address);
  const arrow = inThePicture(page, READY);
  await expect(arrow).toBeVisible();
  const tabTo = async (is: () => Promise<boolean>, key = "Tab") => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press(key);
      if (await is()) return;
    }
    throw new Error("The keyboard doesn't come there");
  };
  await tabTo(() => arrow.evaluate((a) => a === document.activeElement));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Which articles are ready?" })).toBeFocused();
  await tabTo(() => theField(page).evaluate((f) => f === document.activeElement));
  await page.keyboard.type("And if the date is wrong?");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Asked by")).toBeFocused();
  await page.keyboard.type("Anna");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText(/^Saved/);
  const question = theQuestion(page, "And if the date is wrong?");
  await expect(question).toBeFocused();
  await expect(question).toBeInViewport();

  // somebody can answer it, too. Escape leaves the field, and the words stay
  await tabTo(() => question.getByLabel("An answer").evaluate((f) => f === document.activeElement));
  await page.keyboard.type("It waits.");
  await page.keyboard.press("Escape");
  await expect(question).toBeFocused();
  await tabTo(() => question.getByLabel("An answer").evaluate((f) => f === document.activeElement));
  await page.keyboard.press("Control+Enter");
  await expect(question.locator(".answer")).toBeFocused();
  await expect(question.locator(".answer")).toContainText("It waits.");

  // Escape brings the keyboard back to the arrow in the picture, and takes nobody anywhere else
  await page.keyboard.press("Escape");
  await expect(arrow).toBeFocused();
  await expect(page.getByRole("heading", { name: "Which articles are ready?" })).toBeVisible();
  // the way back is the name above the picture: it says which one this is
  await tabTo(() => theWay(page).getByRole("link").evaluate((a) => a === document.activeElement), "Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 2, name: NEWSPAPER })).toBeFocused();
});

test("a part says where it stands: in the system, or around it [system-map: parts/browser]", async ({ page, copy }) => {
  for (const [part, above] of [["pipeline", "a part of Our system"], ["readers", "outside of Our system"], ["system", "the whole system"]] as const) {
    await page.goto(`${copy.address}/parts/${part}`);
    await expect(page.locator(".above")).toHaveText(above);
  }
});

test.describe("the first page", () => {
  test.use({ from: "examples/room-booking", viewport: { width: 1536, height: 730 } });

  test("says what the system is about, in the team's own words, and its steps have their numbers in the picture [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(copy.address);
    const article = page.getByRole("article");
    await expect(article.getByRole("heading", { level: 2, name: ROOMS })).toBeInViewport();
    await expect(article).toContainText("An example: an office has a few meeting rooms.");
    await expect(page.locator(".picture .step")).toHaveText(["1", "2", "3", "4"]);
    await expect(inThePicture(page, "arrows/can-they-have-this-room")).toHaveAccessibleName(/step 3\./);

    // whoever points at a step sees its arrow, and nothing else
    const lit = page.locator(".picture .lit");
    await article.getByRole("listitem").filter({ hasText: "whether they can have it" }).hover();
    await expect(lit).toHaveCount(1);
    await expect(lit).toHaveAttribute("href", "/arrows/can-they-have-this-room");
    await page.locator(".picture").hover({ position: { x: 5, y: 5 } });
    await expect(lit).toHaveCount(0);
    await article.getByRole("link", { name: "which rooms are free" }).focus(); // and from the keyboard
    await expect(lit).toHaveAttribute("href", "/arrows/which-rooms-are-free");

    // something that happens is a story too, with numbers of its own
    const { map } = read(roomBooking);
    const [event] = map.events;
    await page.goto(`${copy.address}/${event!.page}`);
    await expect.poll(async () => (await page.locator(".picture .step").allTextContents()).sort()).toEqual(event!.steps.map((_, i) => String(i + 1)));
  });

  test("how to read the map, and how it stays up to date, are one click away, and then everything is as it was [system-map: parts/browser]", async ({ page, copy }) => {
    const [info, article, open] = [page.getByRole("button", { name: HOW }), page.getByRole("article"), page.locator(".picture a[aria-current=page]")];
    await page.goto(copy.address);
    await inThePicture(page, "arrows/which-rooms-are-free").getByText("Which rooms are free?").click();
    await theField(page).fill("How often?");
    await info.click();
    await expect(page.getByRole("heading", { name: HOW })).toBeFocused();
    await expect(article).toContainText("Whoever can open this wiki can ask, answer and delete, under any name. Your team decides what the map says."); // who may do what
    await expect(article).toContainText("When the map has the answer, the question is deleted. Claude can help you with the map.");
    await expect(article).not.toContainText("The lead developer"); // the map is the team's, and the app is ours. One sentence about both was confusing
    const maker = article.getByRole("link", { name: "Smallbox Labs" });
    await expect(maker).toBeInViewport({ ratio: 1 }); // all of it is in sight
    await expect(maker).toHaveAttribute("href", "https://smallboxlabs.me");
    await expect(maker).toHaveAttribute("target", "_blank"); // the wiki stays open
    await expect(maker).toHaveAttribute("rel", "noreferrer"); // and nobody else hears where it stands
    await expect(open).toHaveAttribute("href", "/arrows/which-rooms-are-free"); // and the map is as it was
    await look(page, "List");
    await expect(page.getByRole("heading", { name: HOW })).toBeVisible(); // it stays, beside the list too
    await look(page, "Map");
    await seesNothingWrong(page, "how to read the map");

    // the instructions are a file of this map, and its own words
    await article.getByRole("link", { name: "Read the instructions" }).click();
    await expect(page.getByRole("heading", { name: "How this map is made and kept" })).toBeFocused();
    await expect(article).toContainText("If this changed tonight and nobody said a word, who would be surprised tomorrow?");
    await expect(open).toHaveCount(1);
    await seesNothingWrong(page, "the instructions");
    await expect(info).toHaveAttribute("aria-pressed", "true"); // they belong to it
    await article.getByRole("link", { name: "About this map" }).click();
    await expect(page.getByRole("heading", { name: HOW })).toBeVisible();

    // Escape or a second click on the button: what was open is there again, also what somebody had typed
    for (const leave of [() => page.keyboard.press("Escape"), () => info.click()]) {
      await leave();
      await expect(page).toHaveURL(`${copy.address}/arrows/which-rooms-are-free`);
      await expect(theField(page)).toHaveValue("How often?");
      await expect(info).toBeFocused();
      await info.click();
      await expect(page.getByRole("heading", { name: HOW })).toBeVisible();
    }
    // the name above the map leads to what this picture is about, and what somebody had typed at the arrow still stands there
    await theWay(page).getByRole("link", { name: ROOMS }).click();
    await expect(page.getByRole("heading", { level: 2, name: ROOMS })).toBeFocused();
    await inThePicture(page, "arrows/which-rooms-are-free").getByText("Which rooms are free?").click();
    await expect(theField(page)).toHaveValue("How often?");
    await info.click();
    await inThePicture(page, "parts/page").click(); // and the map can be used meanwhile
    await expect(page.getByRole("heading", { level: 2, name: "Page" })).toBeFocused();

    // it has an address of its own, for somebody who comes from elsewhere
    await page.goto(`${copy.address}/about`);
    await expect(page.getByRole("heading", { name: HOW })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { level: 2, name: ROOMS })).toBeVisible();

    // the first page of every map leads there, and says what a question mark is: the team's own words needn't do that
    await expect(article).toContainText("A question mark shows where somebody has asked something.");
    await article.getByRole("link", { name: HOW }).click();
    await expect(page.getByRole("heading", { name: HOW })).toBeFocused();
  });

  test("the map, the list and the questions show the same thing, one at a time [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(`${copy.address}/parts/desk`);
    await expect(theList(page)).toHaveCount(0);
    await look(page, "List");
    await expect(page.locator(".picture")).toHaveCount(0);
    await expect(theList(page).locator("[aria-current=page]")).toHaveText("Desk");
    await seesNothingWrong(page, "the list");
    await theList(page).getByRole("link", { name: "Calendar" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Calendar" })).toBeFocused();
    await expect(theList(page)).toBeVisible();
    await look(page, "Questions");
    await expect(page.getByRole("heading", { level: 2, name: "Calendar" })).toBeVisible();
    await look(page, "Map");
    await expect(inThePicture(page, "parts/calendar")).toHaveAttribute("aria-current", "page");
    await page.goBack();
    await expect(allQuestions(page)).toBeVisible(); // the browser's Back knows them too
  });
});

test.describe("a map that opens inside of something wider", () => {
  test.use({ from: "examples/room-booking" });

  test("opens at our system, and the names above the picture lead out, and in again [system-map: parts/browser, arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    const part = (name: string) => path.join(copy.folder, "system-map/parts", `${name}.md`);
    writeFileSync(part("office"), "---\nresponsible for: a house where people work\n---\n# The office\n");
    writeFileSync(part("system"), readFileSync(part("system"), "utf8").replace("---", "---\ninside: office"));
    await page.goto(copy.address);
    const above = page.locator(".above");
    await expect(page.getByRole("heading", { level: 2, name: ROOMS })).toBeVisible();
    await expect(inThePicture(page, "parts/bookings")).toBeVisible();
    await expect(above).toHaveText("start here");
    await expect(theWay(page)).toHaveText("The office›Room booking"); // the wider one was there from the beginning

    await theWay(page).getByRole("link", { name: "The office" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "The office" })).toBeFocused();
    await expect(theWay(page)).toHaveText("The office");
    await expect(inThePicture(page, "parts/system")).toBeVisible(); // out here our system is one box
    await expect(inThePicture(page, "parts/bookings")).toHaveCount(0);
    await expect(above).toHaveText("around Room booking");

    await inThePicture(page, "parts/system").click();
    await expect(above).toHaveText("a part of The office"); // and not "the whole system"
    await page.getByRole("article").getByRole("link", { name: "Look inside" }).click();
    await expect(page).toHaveURL(`${copy.address}/`);
    await expect(inThePicture(page, "parts/bookings")).toBeVisible();
  });
});

test.describe("a box with parts inside it", () => {
  test.use({ from: "examples/room-booking" });
  const ROOM = "arrows/can-they-have-this-room";
  const INSIDE = "/parts/bookings?inside=bookings";

  test("shows what is in it, opens, and has a way back [system-map: parts/browser, arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    await page.goto(copy.address);
    const door = page.getByRole("link", { name: "Bookings, look inside: Calendar, Desk" });
    await expect(inThePicture(page, "parts/desk")).toHaveCount(0);
    await door.click();
    await expect(page).toHaveURL(copy.address + INSIDE);
    await expect(page.getByRole("heading", { level: 2, name: "Bookings" })).toBeFocused();
    await expect(page.getByRole("article")).toContainText("Responsible for who has which room, and when.");
    await expect(inThePicture(page, "parts/desk")).toBeVisible();
    await expect(inThePicture(page, "parts/colleague")).toHaveCount(0);

    // whatever is seen in here opens here, also what stands around it, and somebody can ask in here
    await inThePicture(page, ROOM).getByText("Can they have this room?").click();
    await expect(page).toHaveURL(`${copy.address}/${ROOM}?inside=bookings`);
    await askThere(page, "Anna", "What does a no sound like?");
    await expect(inThePicture(page, ROOM).locator(".mark.new")).toBeVisible();
    await expect(inThePicture(page, "parts/desk")).toBeVisible();

    // Escape brings the keyboard back to the arrow, and leaves everything as it is
    await page.keyboard.press("Escape");
    await expect(inThePicture(page, ROOM)).toBeFocused();
    await expect(page).toHaveURL(`${copy.address}/${ROOM}?inside=bookings`);

    // above the picture stands which one it is, whatever is clicked in it. That is the way back: to the part one has looked inside, and then out of it
    const way = theWay(page);
    const isHere = way.locator("[aria-current=location]");
    await expect(way).toHaveText("Room booking›Bookings");
    await expect(isHere).toHaveText("Bookings");
    await isHere.click();
    await expect(page).toHaveURL(copy.address + INSIDE);
    await expect(page.getByRole("heading", { level: 2, name: "Bookings" })).toBeFocused();
    await expect(way).toHaveText("Room booking›Bookings");
    await expect(way.getByRole("link")).toHaveCount(1); // where one is, nobody has to go
    await way.getByRole("link").click();
    await expect(page.getByRole("heading", { level: 2, name: ROOMS })).toBeFocused();
    await expect(way).toHaveText("Room booking");
    await page.goBack(); // and the browser's Back leads in again
    await expect(inThePicture(page, "parts/desk")).toBeVisible();
    await page.goForward();

    // the line above the name of a part leads to the same place
    await inThePicture(page, "parts/page").click();
    await expect(way).toHaveText("Room booking"); // it is a box in this picture, and no picture of its own
    await expect(way.getByRole("link")).toHaveCount(1); // now there is a way back
    await page.getByRole("article").getByRole("link", { name: ROOMS }).click();
    await expect(page).toHaveURL(`${copy.address}/`);
    await expect(way.getByRole("link")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /close/i })).toHaveCount(0); // no cross: nobody could tell where it leads
  });

  test("the page of an arrow names the box at which it ends in the picture, also when it goes on inside [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    await page.goto(`${copy.address}/${ROOM}`);
    await expect(page.locator(".above")).toHaveText("Page → Desk, inside Bookings");
    await page.goto(`${copy.address}/${ROOM}?inside=bookings`);
    await expect(page.locator(".above")).toHaveText("Page → Desk"); // in here the desk is a box of its own
  });

  test("shows the names of what is in it, and each of them opens that part [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(copy.address);
    await page.locator(".picture").getByRole("link", { name: "Calendar, inside Bookings" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Calendar" })).toBeFocused();
    await expect(inThePicture(page, "parts/calendar")).toHaveAttribute("aria-current", "page");
    await expect(theWay(page)).toHaveText("Room booking›Bookings");
  });

  test.describe("with more of them than there is room for", () => {
    test.use({ from: "." });

    test("says how many there are, and that leads inside, like the words beside it", async ({ page, copy }) => {
      await page.goto(copy.address);
      await page.locator(".picture").getByText(/^[0-9]+ parts/).click();
      await expect(page).toHaveURL(`${copy.address}/parts/wiki?inside=wiki`);
      await expect(page.getByRole("heading", { level: 2, name: "The wiki" })).toBeFocused();
    });
  });

  test("opens by itself for a page that is only seen in there, and an address shows somebody else the same [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy, context, watched }) => {
    const inTheList = async (name: string) => {
      await look(page, "List");
      await theList(page).getByRole("link", { name, exact: true }).click();
      await look(page, "Map");
    };
    await page.goto(copy.address);
    await inTheList("Write this name down");
    await expect(inThePicture(page, "arrows/write-this-name-down")).toHaveAttribute("aria-current", "page");
    await expect(page).toHaveURL(`${copy.address}/arrows/write-this-name-down`);
    await inTheList("Page");
    await expect(inThePicture(page, "parts/desk")).toBeVisible(); // it is seen in here too, so the picture stays
    const colleague = await context.newPage();
    watched(colleague);
    await colleague.goto(page.url());
    await expect(inThePicture(colleague, "parts/page")).toHaveAttribute("aria-current", "page");
    await expect(inThePicture(colleague, "parts/desk")).toBeVisible();
    await inTheList("A colleague");
    await expect(inThePicture(page, "parts/desk")).toHaveCount(0);
  });

  test("is in sight when somebody looks inside in a narrow window", async ({ page, copy }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await page.goto(copy.address);
    await page.getByRole("link", { name: "Bookings, look inside" }).click(); // it stands at the bottom, so the picture was moved
    await expect(inThePicture(page, "parts/page")).toBeInViewport(); // and the next one begins at its top
  });
});

test.describe("an old system and a new one", () => {
  test.use({ from: "examples/old-and-new" });

  test("the names above the picture say which one it is, from the outermost box on, and each of them leads there [system-map: parts/browser]", async ({ page, copy }) => {
    const [way, title] = [theWay(page), (name: string) => page.getByRole("heading", { level: 2, name, exact: true })];
    const isHere = way.locator("[aria-current=location]");
    await page.goto(copy.address);
    await expect(way).toHaveText("Systems›New system"); // it opens in the middle, and that can be seen
    await expect(isHere).toHaveText("New system");
    await expect(isHere).toHaveCSS("font-weight", "600");
    await expect(way.getByRole("link")).toHaveText(["Systems"]);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/New system$/);

    await page.getByRole("link", { name: "Pipeline, look inside" }).click();
    await page.getByRole("link", { name: "Check, look inside" }).click();
    await expect(way).toHaveText("Systems›New system›Pipeline›Check");
    await inThePicture(page, "arrows/nothing-is-missing").getByText("Nothing is missing").click();
    await expect(way).toHaveText("Systems›New system›Pipeline›Check"); // an arrow is no picture
    await expect(isHere).toHaveText("Check");
    await expect(isHere).toHaveAttribute("href", "/parts/check?inside=check"); // but now this one leads back to what the picture is about

    await way.getByRole("link", { name: "Pipeline" }).click();
    await expect(title("Pipeline")).toBeFocused();
    await expect(way).toHaveText("Systems›New system›Pipeline");
    await way.getByRole("link", { name: "Systems" }).click();
    await expect(title("Systems")).toBeFocused();
    await expect(way).toHaveText("Systems");
    await expect(way.getByRole("link")).toHaveCount(0);
    await expect(page.locator(".picture .box")).toHaveCount(2);
    await expect(page.locator(".picture .frame")).toHaveCount(0); // it is only an overview, so no line goes around the two

    await page.getByRole("link", { name: "Old system, look inside" }).click();
    await expect(way).toHaveText("Systems›Old system");
    await expect(page.locator(".picture .frame")).toHaveCount(1);
    await look(page, "List"); // it leads to the map from there, too
    await way.getByRole("link", { name: "Systems" }).click();
    await expect(inThePicture(page, "parts/old-system")).toBeVisible();
    await expect(page).toHaveTitle("Systems · An example: an old system and a new one"); // the map's own name stands in the tab
  });
});

test.describe("in a narrow window", () => {
  test.use({ from: "examples/room-booking", viewport: { width: 760, height: 860 } });
  const TEN = "questions/nobody-comes-at-ten-mxmzv340";
  /** The line that the page folds into, and that opens it again. */
  const fold = (page: Page) => page.getByRole("button", { name: /^Under the map: / });
  const roomForTheMap = (page: Page) => page.locator(".left").evaluate((l) => l.clientHeight);

  test("the page stands under the map, folds away, and comes back with a click [system-map: parts/browser]", async ({ page, copy }) => {
    const [article, box] = [page.getByRole("article"), inThePicture(page, "parts/page")];
    await page.goto(copy.address);
    await expect(fold(page)).toHaveAttribute("aria-expanded", "true");
    const before = await roomForTheMap(page);
    await fold(page).click();
    await expect(article).toBeHidden();
    await expect(fold(page)).toBeFocused();
    await expect(fold(page)).toHaveAttribute("aria-expanded", "false");
    await expect(fold(page)).toHaveText(ROOMS); // it says what is open
    expect(await roomForTheMap(page)).toBeGreaterThan(before + 200);
    expect(await fold(page).evaluate((b) => Math.round(b.getBoundingClientRect().bottom))).toBe(860); // at the lower edge
    await seesNothingWrong(page, "the page is folded away");

    // looking inside and coming back is about the map, so it stays folded
    await page.getByRole("link", { name: "Bookings, look inside" }).click();
    await expect(fold(page)).toHaveText("Bookings");
    await expect(fold(page)).toBeFocused();
    await expect(article).toBeHidden();
    await theWay(page).getByRole("link").click();
    await expect(fold(page)).toHaveText(ROOMS);
    await expect(article).toBeHidden();

    // a click on something opens it, and folding it away changes nothing that is open
    await box.click();
    await expect(page.getByRole("heading", { level: 2, name: "Page" })).toBeFocused();
    await theField(page).fill("Which page?");
    await fold(page).click();
    await expect(theField(page)).toBeHidden();
    await expect(page).toHaveURL(`${copy.address}/parts/page`);
    await expect(box).toHaveAttribute("aria-current", "page");
    await fold(page).click();
    await expect(theField(page)).toHaveValue("Which page?");
    await fold(page).click();
    await box.click(); // the one that is open already
    await expect(page.getByRole("heading", { level: 2, name: "Page" })).toBeFocused();

    // Escape does the same from the keyboard
    await page.keyboard.press("Escape");
    await expect(article).toBeHidden();
    await expect(box).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(article).toBeVisible();
  });

  test("how to read the map opens there too, and goes again", async ({ page, copy }) => {
    const [article, info] = [page.getByRole("article"), page.getByRole("button", { name: HOW, exact: true })];
    await page.goto(copy.address);
    await fold(page).click();
    await info.click();
    await expect(page.getByRole("heading", { name: HOW })).toBeFocused();
    await info.click();
    await expect(article).toBeHidden(); // as it was
    await expect(info).toBeFocused();
    await look(page, "Questions");
    await page.getByRole("link", { name: /^Nobody comes at ten/ }).click();
    await expect(article).toBeVisible();
  });

  test("somebody hears what is new, also while the page is folded away", async ({ page, copy }) => {
    await page.goto(copy.address);
    await fold(page).click();
    const [ten] = await copy.program.all();
    await copy.program.answer(ten!, "Anna", "It is free at a quarter past.");
    const news = page.getByRole("status").getByRole("link", { name: /^Nobody comes at ten/ });
    await expect(news).toBeInViewport();
    await news.click();
    await expect(page.getByRole("article")).toContainText("It is free at a quarter past.");
  });

  test("a window that is low as well has room for the map alone", async ({ page, copy }) => {
    await page.setViewportSize({ width: 800, height: 480 });
    await page.goto(copy.address);
    await expect(page.getByRole("article")).toBeVisible();
    await fold(page).click();
    await expect(inThePicture(page, "parts/page")).toBeInViewport();
    await expect(fold(page)).toBeInViewport({ ratio: 1 });
    expect(await roomForTheMap(page)).toBeGreaterThan(300);
  });

  test("the names above the map stay on one line, so nothing jumps when something opens", async ({ page, copy }) => {
    for (const width of [390, 700, 760, 960]) {
      await page.setViewportSize({ width, height: 860 });
      await page.goto(copy.address);
      await expect(page.getByRole("article")).toBeVisible();
      const high = await page.locator("header").evaluate((h) => h.clientHeight);
      for (const address of [TEN, "parts/calendar", "arrows/write-this-name-down"]) {
        await page.goto(`${copy.address}/${address}`);
        await expect(theWay(page).locator("[aria-current]")).toBeVisible();
        expect(await page.locator("header").evaluate((h) => h.clientHeight)).toBe(high);
        for (const back of await theWay(page).getByRole("link").all()) expect((await back.boundingBox())!.width).toBeGreaterThan(44); // and there is room to click
      }
    }
  });

  test("and also when they are long and many: the last ones are in sight, and the others are pushed there", async ({ page, copy }) => {
    const part = (name: string, inside: string, title: string) => writeFileSync(path.join(copy.folder, "system-map/parts", `${name}.md`), `---\ninside: ${inside}\nresponsible for: something\n---\n# ${title}\n`);
    ["system", "a", "b", "c", "d", "e"].forEach((name, i, all) => all[i + 1] && part(all[i + 1]!, name, `A long name for number ${i + 1}`));
    for (const width of [320, 390, 1200]) {
      await page.setViewportSize({ width, height: 860 });
      await page.goto(copy.address);
      const high = await page.locator("header").evaluate((h) => h.clientHeight);
      await page.goto(`${copy.address}/parts/e`);
      const [way, links] = [theWay(page), theWay(page).getByRole("link")];
      await expect(links).toHaveCount(5);
      expect(await page.locator("header").evaluate((h) => h.clientHeight)).toBe(high);
      await expect(way.locator("[aria-current]")).toBeInViewport({ ratio: 1 });
      for (const its of await links.all()) {
        await its.focus();
        await expect(its).toBeInViewport({ ratio: 0.95 });
        expect((await its.boundingBox())!.width).toBeGreaterThan(44);
      }
    }
  });

  test("what is open is in sight on the map, also when somebody comes from elsewhere", async ({ page, copy }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [address, at] of [["arrows/can-they-have-this-room", "arrows/can-they-have-this-room"], ["parts/calendar", "parts/calendar"], [TEN, "arrows/i-need-a-room-at-ten"]] as const) {
      await page.goto(`${copy.address}/${address}`);
      await inSight(inThePicture(page, at).locator("text").first());
    }
  });
});

test.describe("on a phone", () => {
  test.use({ from: "examples/room-booking", viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
  const FREE = "arrows/which-rooms-are-free";
  const wide = (page: Page) => page.locator(".picture svg").evaluate((s) => (s as SVGSVGElement).viewBox.baseVal.width);

  test("somebody taps an arrow, reads what can be counted on, asks there, and sees it on the map [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(copy.address);
    await inThePicture(page, FREE).tap();
    await expect(page.getByRole("heading", { level: 2, name: "Which rooms are free?" })).toBeInViewport();
    await expect(theField(page)).toBeInViewport();
    await theField(page).tap();
    const CELLAR = "Also the one in the cellar, and the small one under the stairs that nobody likes?";
    await askThere(page, "Anna", CELLAR);
    await expect(theQuestion(page, CELLAR).getByRole("heading", { level: 4 })).toBeInViewport({ ratio: 1 }); // from its first word on
    await expect(inThePicture(page, FREE).locator(".mark.new")).toBeInViewport();
  });

  test("a finger leaves no frame around what it has opened, and the keyboard does", async ({ page, copy }) => {
    await page.goto(copy.address);
    const title = page.getByRole("heading", { level: 2, name: "Which rooms are free?" });
    await inThePicture(page, FREE).tap();
    await expect(title).toBeFocused();
    await expect(title).toHaveCSS("outline-style", "none");
    await inThePicture(page, "parts/page").focus();
    await page.keyboard.press("Enter");
    const next = page.getByRole("heading", { level: 2, name: "Page" });
    await expect(next).toBeFocused();
    await expect(next).toHaveCSS("outline-style", "solid");
  });

  test("the button that folds the page away stands between the map and the words, and covers none of them", async ({ page, copy }) => {
    await page.goto(`${copy.address}/${FREE}`);
    const button = (await page.getByRole("button", { name: /^Under the map: / }).boundingBox())!;
    const edge = (await page.locator(".page").boundingBox())!.y;
    expect(Math.abs(button.y + button.height / 2 - edge)).toBeLessThan(3);
    expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(30); // for a finger
    const words = await page.locator("article .above, article h2").evaluateAll((all) => all.map((e) => e.getBoundingClientRect().top));
    for (const top of words) expect(top).toBeGreaterThan(button.y + button.height - 2);
    await page.locator(".left").evaluate((left) => left.scrollTo(0, left.scrollHeight));
    const lowest = await page.locator(".picture svg").evaluate((s) => s.getBoundingClientRect().bottom);
    expect(lowest).toBeLessThanOrEqual(button.y); // and at its lower end the map has room for it
  });

  test("what somebody taps stays in sight on the map, and under it stands more than a title, also on a small one", async ({ page, copy }) => {
    for (const [width, height, says] of [[390, 664, "The page opens, or somebody picks another hour."], [375, 553, "When"]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(copy.address);
      await expect(page.getByRole("heading", { level: 2, name: ROOMS })).toBeInViewport();
      await inThePicture(page, FREE).tap();
      await expect(page.getByRole("heading", { level: 2, name: "Which rooms are free?" })).toBeInViewport();
      await expect(page.getByRole("article").getByText(says, { exact: true })).toBeInViewport({ ratio: 1 });
      await inSight(inThePicture(page, FREE).locator("text").first());
      await expect(theField(page)).toBeInViewport({ ratio: 1 });
    }
  });

  test("the field is one line that says what it is for, until somebody comes to it", async ({ page, copy }) => {
    await page.goto(`${copy.address}/${FREE}`);
    const says = page.locator(".ask label").first();
    await expect(theField(page)).toHaveAttribute("placeholder", "What else is not clear about this arrow?");
    expect((await says.boundingBox())!.height).toBeLessThan(2);
    await theField(page).tap();
    await expect(theField(page)).toHaveAttribute("placeholder", "I don't understand this arrow.");
    expect((await says.boundingBox())!.height).toBeGreaterThan(15);
    await seesNothingWrong(page, "the field on a phone");
  });

  test("when somebody turns it, the map is the wide one, and what they typed is still there", async ({ page, copy }) => {
    await page.goto(`${copy.address}/${FREE}`);
    await theField(page).fill("Also the one in the cellar?");
    const upright = await wide(page);
    await page.setViewportSize({ width: 750, height: 342 });
    await expect.poll(() => wide(page)).toBeGreaterThan(upright + 300);
    await expect(theField(page)).toHaveValue("Also the one in the cellar?");
    await page.setViewportSize({ width: 390, height: 664 });
    await expect.poll(() => wide(page)).toBe(upright);
    await expect(theField(page)).toHaveValue("Also the one in the cellar?");
  });
});

test("in a wide window the page always stands beside the map", async ({ page, copy }) => {
  await page.goto(copy.address);
  await expect(page.getByRole("article")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Under the map: / })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("article")).toBeVisible();
});

test("what somebody typed is never lost [system-map: parts/browser]", async ({ page }) => {
  const { folder, throwAway } = copyOf("examples/newspaper");
  const start = (port: number) => openDoor({ files: openProject(folder), today: () => "2026-12-27", port });
  const first = await start(47_700);
  const port = Number(new URL(first.addresses[0]!).port);
  page.removeAllListeners("console"); // a closed door is an error there, and here it is what we want to see
  await page.goto(`${first.addresses[0]!}/${READY}`);
  await theField(page).fill("And if the date is wrong?");

  // on another page, and back
  await inThePicture(page, "parts/backend").click();
  await expect(theField(page)).toHaveValue("");
  await page.goBack();
  await expect(theField(page)).toHaveValue("And if the date is wrong?");

  // the app stops
  await first.close();
  await expect(page.getByRole("alert").first()).toContainText("System Map Wiki doesn't answer. What you see is the map as it was.");
  await page.getByLabel("Asked by").fill("Anna");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText("System Map Wiki doesn't answer, so nothing is saved. Try it again when it runs.");
  await expect(theField(page)).toHaveValue("And if the date is wrong?");
  await expect(page.getByRole("status")).toBeEmpty();

  // and it is there again
  const second = await start(port);
  expect(second.addresses[0]!).toBe(first.addresses[0]!);
  await expect(page.locator(".trouble")).toHaveCount(0);
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText(/^Saved/);
  await expect(theField(page)).toHaveValue("");
  expect((await asAProgram(second.addresses[0]!).all()).map((q) => q.words)).toContain("And if the date is wrong?");
  await second.close();
  throwAway();
});

test("without a name nothing is saved, and it says so", async ({ page, copy }) => {
  await page.goto(`${copy.address}/${READY}`);
  await theField(page).fill("Why?");
  await page.getByLabel("Asked by").fill(" ");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText("Say who you are. Without a name nothing is saved.");
  await expect(page.getByLabel("Asked by")).toBeFocused();
  await expect(theField(page)).toHaveValue("Why?");
});

test("what people type is shown as words, and never run [system-map: parts/browser]", async ({ page, copy }) => {
  const [first, ...more] = [`<img src=x onerror="document.title='run'"> <script>document.title='run'</script>`, "# A heading?", "- 2026-01-01 Anna decides", "[here](javascript:alert(1)) and **bold**"];
  await page.goto(`${copy.address}/${READY}`);
  await askThere(page, "<b>Anna</b>", [first, ...more].join("\n"));
  await answerThere(page, first!, "<i>Ben</i>", more.join("\n"));
  const question = theQuestion(page, first!);
  await expect(question.getByRole("button", { name: first! })).toBeVisible();
  for (const words of await question.locator(".words").all()) await expect(words).toHaveText(more.join("\n"), { useInnerText: true }); // line by line, as it was typed
  await expect(question).toContainText("<b>Anna</b>");
  await expect(question).toContainText("<i>Ben</i>");
  await expect(question.locator("img, script, h1, strong, i, a")).toHaveCount(0);
  await expect(page).toHaveTitle("Which articles are ready? · An example: a newspaper");
});

test("a mistake in one file doesn't hide the rest [system-map: events/a-file-has-a-mistake, arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
  await page.goto(copy.address);
  await expect(inThePicture(page, "arrows/what-is-new")).toBeVisible();
  const file = path.join(copy.folder, "system-map/arrows/what-is-new.md");
  const before = readFileSync(file, "utf8");
  writeFileSync(file, before.replace("to: newspaper", "to: newspapers"));
  const mistakes = page.locator(".mistakes");
  await expect(mistakes).toContainText("Something here is wrong. Everything else is shown.");
  await expect(mistakes).toContainText("system-map/arrows/what-is-new.md, line 3");
  await expect(mistakes).toContainText("Did you mean newspaper?");
  await seesNothingWrong(page, "a mistake");
  await expect(inThePicture(page, READY)).toBeVisible();
  writeFileSync(file, before);
  await expect(mistakes).toHaveCount(0);
  const settings = path.join(copy.folder, "system-map/map.json");
  writeFileSync(settings, readFileSync(settings, "utf8").replace(`"format": 1`, `"format": 3`)); // a colleague has a newer version of the app
  await expect(mistakes).toContainText("This map was made with a newer version of System Map Wiki than this one, so something may be missing here.");
  await expect(mistakes).toContainText("The newest version shows all of it. On your own computer: npx system-map-wiki@latest");
  await expect(inThePicture(page, READY)).toBeVisible();
  rmSync(settings);
  await expect(mistakes).toContainText("system-map/map.json, line 1");
  await expect(inThePicture(page, READY)).toBeVisible();
});

test("what a word means here stands one click away, on every page that uses it [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
  await page.goto(`${copy.address}/${READY}`);
  const words = page.getByRole("article").locator("details", { hasText: "What some words mean here" });
  await expect(words.getByRole("listitem").first()).toBeHidden(); // whoever knows them isn't held up
  await words.locator("summary").click();
  await expect(words.getByRole("listitem").filter({ hasText: /^ready:/ })).toHaveText("ready: the pipeline found the article good enough, so it can go on to the backend. It doesn't say that readers can see it.");
  await seesNothingWrong(page, "a page with its words");
  await page.goto(copy.address); // the first page tells the story, and its words come with it
  await expect(words.locator("summary")).toBeVisible();
  await page.goto(`${copy.address}/parts/readers`);
  await expect(page.getByRole("article")).toBeVisible();
  rmSync(path.join(copy.folder, "system-map/words.md"));
  await page.goto(`${copy.address}/${READY}`);
  await expect(page.locator("#title")).toBeVisible();
  await expect(words).toHaveCount(0);
});

test("how somebody knows a sentence stands one click away at the foot of its page, and in nothing that is taken along [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
  await page.goto(`${copy.address}/${READY}`);
  const known = page.getByRole("article").locator("details", { hasText: "How we know this" });
  await expect(page.locator("#title")).toBeVisible();
  await expect(known).toHaveCount(0); // nobody has written it down there
  const file = path.join(copy.folder, "system-map", `${READY}.md`);
  writeFileSync(file, readFileSync(file, "utf8").replace(/^( {2}- Why: there has to be a newspaper)/m, "  - Known from: `src/pipeline/ready.ts`, at 4f2a9c1\n$1"));
  await expect(known.locator("summary")).toBeVisible();
  await expect(known.getByRole("listitem")).toBeHidden();
  await known.locator("summary").click();
  await expect(known.getByRole("listitem")).toContainText("An article comes as soon as it is ready");
  await expect(known.getByRole("listitem")).toContainText("src/pipeline/ready.ts, at 4f2a9c1");
  await expect(page.getByText("Known from:")).toHaveCount(0);
  await seesNothingWrong(page, "a page that says how somebody knows it");
  await page.getByRole("button", { name: "Copy AI" }).click();
  await expect(page.getByRole("region", { name: "The explanation" })).toContainText("An article comes as soon as it is ready");
  await expect(page.getByRole("region", { name: "The explanation" })).not.toContainText("4f2a9c1");
});

test("every page has an address of its own, and the browser's Back works [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
  await page.goto(copy.address);
  await inThePicture(page, READY).getByText("Which articles are ready?").click();
  await page.getByRole("article").getByRole("link", { name: "Backend" }).click();
  await expect(page).toHaveURL(`${copy.address}/parts/backend`);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Which articles are ready?" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 2, name: NEWSPAPER })).toBeVisible();
  await page.goto(`${copy.address}/arrows/which-articles-are-redy`);
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText("There is no arrows/which-articles-are-redy on this map. Did you mean arrows/which-articles-are-ready?");
});

test("on a narrow window one stands under the other, and nothing hangs out", async ({ page, copy }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(copy.address);
  await inThePicture(page, "parts/backend").click();
  await expect(page.getByRole("heading", { level: 2, name: "Backend" })).toBeInViewport();
  await expect(page.getByText("The pipeline knows articles and no readers.")).toBeInViewport(); // and not only its title, at the lower edge
  await askThere(page, "Anna", "What is a correction?");
  await expect(theQuestion(page, "What is a correction?")).toBeInViewport();
  await seesNothingWrong(page, "a narrow window");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

for (const [from, texts] of MAPS)
  test.describe(from, () => {
    test.use({ from });

    const { map } = read(texts);
    const asked = from.startsWith("examples/") ? readQuestions(askedIn(from)).questions.map((q) => `questions/${q.id}`) : [];
    const deeper = map.parts.filter((p) => p.inside && map.parts.some((x) => x.inside === p.name)).map((p) => `parts/${p.name}?inside=${p.name}`);

    test("every page of it can be opened, and every part and arrow is seen in a picture [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
      await page.goto(copy.address);
      for (const { page: address, title } of [...map.parts, ...map.arrows, ...map.events]) {
        await page.evaluate((to) => {
          history.pushState(null, "", `/${to}`);
          dispatchEvent(new PopStateEvent("popstate"));
        }, address);
        await expect(page).toHaveTitle(`${title} · ${map.name}`);
        await expect(page.locator("#title")).toBeVisible();
        if (/^(parts|arrows)/.test(address)) await expect(inThePicture(page, address).and(page.locator("[aria-current=page]"))).toHaveCount(1); // and it is seen in the picture
      }
    });

    test("somebody who can't see it can use every kind of page", async ({ page, copy }) => {
      for (const address of ["", "questions", "about", "instructions", ...deeper, ...asked, ...[map.parts, map.arrows, map.events].map((all) => all.at(-1)!.page)]) {
        await page.goto(`${copy.address}/${address}`);
        await expect(page.locator(address === "questions" ? ".list" : ".picture svg")).toBeVisible();
        if (await theField(page).count()) await theField(page).click();
        await seesNothingWrong(page, address);
      }
    });

    test("on a phone the boxes stand under each other, nobody has to push the picture to the side, and its letters can be read [system-map: arrows/where-does-it-all-stand]", async ({ page, copy }) => {
      await page.setViewportSize({ width: 390, height: 664 });
      for (const address of ["", ...deeper]) {
        await page.goto(`${copy.address}/${address}`);
        await expect(page.locator(".picture svg")).toBeVisible();
        const { toPush, letters, boxes } = await page.locator(".picture").evaluate((p) => ({
          toPush: p.scrollWidth - p.clientWidth,
          letters: 14.5 * p.querySelector("svg")!.getScreenCTM()!.a,
          boxes: [...p.querySelectorAll(".box > rect")].map((r) => r.getBoundingClientRect()).sort((a, b) => a.top - b.top).map(({ top, bottom }) => ({ top, bottom })),
        }));
        expect([address, toPush]).toEqual([address, 0]);
        const least = from === "." && address.startsWith("parts/wiki") ? 9 : 10.5; // tests/picture.test.ts says why
        expect([address, letters > least]).toEqual([address, true]);
        for (const [i, b] of boxes.entries()) if (i) expect(b.top).toBeGreaterThan(boxes[i - 1]!.bottom);
        await seesNothingWrong(page, `${address} on a phone`);
      }
    });

    test("on a phone whatever is open is in sight on the map, with all of its name", async ({ page, copy }) => {
      await page.setViewportSize({ width: 390, height: 664 });
      await page.goto(copy.address);
      for (const { page: address, title } of [...map.parts, ...map.arrows]) {
        await page.evaluate((to) => {
          history.pushState(null, "", `/${to}`);
          dispatchEvent(new PopStateEvent("popstate"));
        }, address);
        await expect(page).toHaveTitle(`${title} · ${map.name}`);
        const its = inThePicture(page, address);
        if (await its.evaluate((a) => a.classList.contains("title"))) continue; // the frame: all of the picture is about it
        await inSight(its.locator("text").first());
      }
    });

    test("a finger that comes down anywhere on the words of an arrow opens it", async ({ page, copy }) => {
      await page.setViewportSize({ width: 390, height: 664 });
      for (const address of ["", ...deeper]) {
        await page.goto(`${copy.address}/${address}`);
        const arrows = page.locator(".picture a.arrow");
        await expect(arrows.first()).toBeVisible();
        const beside = await arrows.evaluateAll((all) =>
          all.flatMap((a) => {
            const words = [...a.querySelectorAll("text:not(.mark text)")];
            words[0]!.scrollIntoView({ block: "center" });
            const areas = words.map((w) => w.getBoundingClientRect());
            const [left, right, top, bottom] = [Math.min(...areas.map((r) => r.left)), Math.max(...areas.map((r) => r.right)), Math.min(...areas.map((r) => r.top)), Math.max(...areas.map((r) => r.bottom))];
            // from the upper edge of the words to the lower one, near their beginning, and a little before it
            const spots = [0, 0.25, 0.5, 0.75, 1].flatMap((n) => [left - 2, left + Math.min(20, (right - left) / 2)].map((x) => [x, top + (bottom - top) * n] as const));
            return spots.filter(([x, y]) => document.elementFromPoint(x, y)?.closest("a") !== a).map(([x, y]) => `${a.getAttribute("href")} at ${Math.round(x - left)} ${Math.round(y - top)}`);
          }),
        );
        expect([address, beside]).toEqual([address, []]);
      }
    });

    test("words are as wide as drawing thinks", async ({ page, copy }) => {
      for (const address of ["", ...deeper]) {
        await page.goto(`${copy.address}/${address}`);
        await expect(page.locator(".picture svg")).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const real = await page.locator(".picture text:not(.mark text, .step text)").evaluateAll((all) =>
          all.flatMap((t) =>
            [...t.querySelectorAll("tspan")].map((s) => {
              const words = s.textContent.trimEnd();
              return { look: t.getAttribute("class")!, words, width: s.getSubStringLength(0, words.length) };
            }),
          ),
        );
        expect(real.length).toBeGreaterThan(8);
        expect(Object.keys(LOOKS)).toEqual(expect.arrayContaining(real.map((r) => r.look)));
        const more = (r: (typeof real)[number]) => widthOf(r.words, r.look as Look) - r.width; // never too narrow, and a little too wide where two letters move together
        expect(real.filter((r) => more(r) < -0.5 || more(r) > 2 + r.width * 0.02).map((r) => `${r.words}: ${r.width} wide, and drawing thinks ${more(r).toFixed(1)} more`)).toEqual([]);
      }
    });
  });

test("React has nothing to say about our code", async ({ page }) => {
  // the page that ships keeps quiet about such mistakes, so here is one that speaks
  const built = mkdtempSync(path.join(tmpdir(), "page "));
  process.env.NODE_ENV = "development";
  await build({ configFile: path.join(root, "vite.config.ts"), root: path.join(root, "src/browser"), mode: "development", logLevel: "error", build: { outDir: built, minify: false } });
  const { folder, throwAway } = copyOf("examples/room-booking");
  const app = await openDoor({ files: openProject(folder), today: () => "2026-12-27", page: built, port: 47_800 });
  const said: string[] = [];
  page.on("console", (m) => said.push(m.text()));
  await page.goto(app.addresses[0]!);
  const { map } = read(roomBooking);
  await page.getByRole("button", { name: HOW }).click();
  await page.getByRole("link", { name: "Read the instructions" }).click();
  await look(page, "List");
  for (const { title } of [...map.parts, ...map.arrows, ...map.events]) {
    await theList(page).getByRole("link", { name: title, exact: true }).click();
    await expect(page).toHaveTitle(`${title} · ${map.name}`);
  }
  await askThere(page, "Anna", "Why?");
  await answerThere(page, "Why?", "Ben", "Because.");
  await look(page, "Questions");
  await theQuestion(page, "Why?").getByRole("button", { name: "Delete this question" }).click();
  await theQuestion(page, "Why?").getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByRole("status")).toHaveText("Deleted.");
  expect(said.filter((s) => !/React DevTools/.test(s))).toEqual([]);
  expect(said.length).toBeGreaterThan(0); // so this is the one that speaks
  await app.close();
  throwAway();
  rmSync(built, { recursive: true, force: true });
});

