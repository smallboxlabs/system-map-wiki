// What is different on the map since somebody was here last. The browser remembers it, so a page that is loaded again stands here for somebody who comes back.

import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { type Copy, expect, inThePicture, look, seesNothingWrong, test, theList, theWay, within } from "./open.ts";

test.use({ from: "examples/room-booking" });

const [BOOKINGS, CAN] = ["parts/bookings", "arrows/can-they-have-this-room"];
const RULE = "- For a room and an hour there is one yes, also when two people ask in the same moment.";
const GUESS = "If no answer comes, the page says so, and doesn't guess.";
const SINCE = "since earlier today";

const fileOf = (copy: Copy, file: string) => path.join(copy.folder, "system-map", file);
/** Somebody else changes the map, and nobody sits in front of this page. */
function change(copy: Copy, file: string, old: string, now: string) {
  const text = readFileSync(fileOf(copy, file), "utf8");
  if (!text.includes(old)) throw new Error(`${file} doesn't say "${old}"`);
  writeFileSync(fileOf(copy, file), text.replace(old, now));
}
const addDoor = (copy: Copy) => writeFileSync(fileOf(copy, "parts/door.md"), "---\ninside: system\nresponsible for: who comes in\n---\n# Door\n\nIt opens at eight.\n");

/** Somebody sits there, and moves the mouse. */
async function moves(page: Page) {
  await page.mouse.move(7, 7);
  await page.mouse.move(12, 9);
}
/** They have the map open, and see all of it as it is. */
async function wasHere(page: Page, copy: Copy) {
  await page.goto(copy.address);
  await expect(page.locator(".left .picture svg")).toBeVisible();
  await moves(page);
}
const different = (page: Page) => page.locator(".different");
/** Everything in the list on the first page. */
const listed = (page: Page) => different(page).getByRole("listitem");
/** The words on the page that have a line beside them, as somebody hears them. */
const isNew = (page: Page) => page.locator("article .is-new");
const says = (page: Page) => page.locator("article .what-is-new");
const toTheFirstPage = async (page: Page, copy: Copy) => {
  await theWay(page).getByRole("link", { name: "Room booking" }).click();
  await expect(page).toHaveURL(`${copy.address}/`);
};

test("whoever comes back reads on the first page what is different, and goes there. What they have opened is off the list [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
  await wasHere(page, copy);
  await expect(different(page)).toHaveCount(0); // whoever is here for the first time hasn't missed anything
  await page.reload();
  await expect(page.getByRole("article")).toContainText("Now try it");
  await expect(different(page)).toHaveCount(0);

  change(copy, `${BOOKINGS}.md`, RULE, "- For a room and an hour there is one yes, and everybody else hears a no.");
  change(copy, `${CAN}.md`, GUESS, `${GUESS}\n\nAfter ten seconds it asks once more.`);
  addDoor(copy);
  await page.reload();
  await expect(different(page).locator("summary")).toHaveText(`3 things have changed ${SINCE}`);
  await expect(listed(page)).toHaveText(["Bookings", "Door (new)", "Can they have this room? Page → Desk"]);
  await seesNothingWrong(page, "the first page with what is different");

  await listed(page).getByRole("link", { name: "Bookings" }).click();
  await expect(page).toHaveURL(`${copy.address}/${BOOKINGS}`);
  await expect(says(page)).toHaveText(`A line marks what is new ${SINCE}.`);
  await expect(isNew(page)).toHaveText(["New: For a room and an hour there is one yes, and everybody else hears a no."]);
  await seesNothingWrong(page, "a page with something new");

  await toTheFirstPage(page, copy);
  await expect(different(page).locator("summary")).toHaveText(`2 things have changed ${SINCE}`);
  await listed(page).getByRole("link", { name: "Door" }).click();
  await expect(says(page)).toHaveText(`This page is new ${SINCE}.`);
  await expect(isNew(page)).toHaveCount(0);

  await page.goto(copy.address); // and when they come the next time, only the last one is left
  await expect(listed(page)).toHaveText(["Can they have this room? Page → Desk"]);
  await expect(different(page).locator("summary")).toHaveText(`1 thing has changed ${SINCE}`);
  await page.goto(`${copy.address}/${BOOKINGS}`);
  await expect(page.getByRole("heading", { name: "Bookings" })).toBeVisible();
  await expect(isNew(page)).toHaveCount(0); // they have read it
});

test("a page that stands open shows at once what is new on it. Only when somebody moves something there, they have seen it [system-map: parts/browser]", async ({ page, copy }) => {
  await wasHere(page, copy);
  await page.goto(`${copy.address}/${CAN}`);
  await expect(page.getByRole("heading", { name: "Can they have this room?" })).toBeVisible();
  await expect(says(page)).toHaveCount(0);

  change(copy, `${CAN}.md`, GUESS, "If no answer comes, the page says so.");
  await expect(isNew(page)).toHaveText(["New: If no answer comes, the page says so."], within(2));
  await page.goto(copy.address);
  await expect(listed(page)).toHaveText(["Can they have this room? Page → Desk"]); // nobody was there

  await page.goto(`${copy.address}/${CAN}`);
  await expect(isNew(page)).toHaveCount(1);
  await moves(page);
  await expect(isNew(page)).toHaveCount(1); // it stays until they come the next time
  await page.goto(copy.address);
  await expect(page.getByRole("article")).toContainText("Now try it");
  await expect(different(page)).toHaveCount(0);
});

test("what is only gone, a fact that says something else, and a whole section [system-map: parts/browser]", async ({ page, copy }) => {
  await wasHere(page, copy);
  change(copy, `${CAN}.md`, "  - Turned down: hold a room for everybody who looks at it. Then people who only look keep it from the others.\n", "");
  change(copy, `${BOOKINGS}.md`, "talk to: the bookings developer", "talk to: Nora");
  change(copy, `${BOOKINGS}.md`, RULE, `${RULE}\n  - Why: two people can't sit on one chair.\n\n## When it is full\n\nSomebody hears what is free at eleven.`);
  await page.goto(`${copy.address}/${CAN}`);
  await expect(says(page)).toHaveText(`Something has been taken out here ${SINCE}.`);
  await expect(isNew(page)).toHaveCount(0);
  await page.goto(`${copy.address}/${BOOKINGS}`);
  await expect(isNew(page)).toHaveText(["New: Why: two people can't sit on one chair.", "New: When it is full", "New: Somebody hears what is free at eleven.", "New: Nora."]);
});

test("what the words of the map mean now, and that a place is gone, they read right there. The next time it isn't said again", async ({ page, copy }) => {
  writeFileSync(fileOf(copy, "words.md"), "- **confirmed**: the room is theirs.\n");
  await wasHere(page, copy);
  writeFileSync(fileOf(copy, "words.md"), "- **confirmed**: the room is theirs for that hour.\n");
  rmSync(fileOf(copy, "arrows/write-this-name-down.md"));
  await page.goto(copy.address);
  const both = ["confirmed: the room is theirs for that hour.", "A place isn't on the map any more"];
  await expect(listed(page)).toHaveText(both);
  await page.goto(copy.address);
  await expect(listed(page)).toHaveText(both); // nobody has moved anything yet
  await moves(page);
  await expect(listed(page)).toHaveText(both); // it doesn't go while they read it
  await page.goto(copy.address);
  await expect(page.getByRole("article")).toContainText("Now try it");
  await expect(different(page)).toHaveCount(0);
});

test("when much is different, one line says so, and a click shows all of it. They can also say that they know it all", async ({ page, copy }) => {
  writeFileSync(fileOf(copy, "words.md"), "- **confirmed**: the room is theirs.\n");
  await wasHere(page, copy);
  writeFileSync(fileOf(copy, "words.md"), "- **confirmed**: the room is theirs for that hour.\n");
  for (const part of ["page", "desk", "calendar", "colleague"]) writeFileSync(fileOf(copy, `parts/${part}.md`), `${readFileSync(fileOf(copy, `parts/${part}.md`), "utf8")}\nOne thing more.\n`);
  await page.goto(copy.address);
  await expect(different(page).locator("summary")).toHaveText(`5 things have changed ${SINCE}`);
  await expect(listed(page).first()).toBeHidden();
  await moves(page);
  await page.goto(copy.address);
  await expect(different(page).locator("summary")).toHaveText(`5 things have changed ${SINCE}`); // what they haven't unfolded they haven't read
  await different(page).locator("summary").click();
  await expect(listed(page)).toHaveText(["Calendar", "A colleague", "Desk", "Page", "confirmed: the room is theirs for that hour."]);
  await moves(page);
  await page.goto(`${copy.address}/parts/desk`);
  await expect(isNew(page)).toHaveText(["New: One thing more."]);
  await page.goto(copy.address);
  await different(page).locator("summary").click();
  await expect(listed(page)).toHaveText(["Calendar", "A colleague", "Desk", "Page"]); // a page on which nobody has moved anything is still there
  await page.getByRole("button", { name: "I have seen them all" }).click();
  await expect(different(page)).toHaveCount(0);
  await inThePicture(page, "parts/page").click();
  await expect(page.getByRole("heading", { name: "Page", exact: true })).toBeVisible();
  await expect(isNew(page)).toHaveCount(0);
  await page.goto(copy.address);
  await expect(page.getByRole("article")).toContainText("Now try it");
  await expect(different(page)).toHaveCount(0);
});

test("it says since which day, and after an hour away somebody is here anew", async ({ page, copy }) => {
  await page.clock.install({ time: new Date(2026, 11, 28, 10) });
  await wasHere(page, copy);
  await page.clock.setSystemTime(new Date(2027, 0, 2, 9));
  change(copy, `${BOOKINGS}.md`, RULE, "- One yes.");
  await page.goto(copy.address);
  await expect(different(page).locator("summary")).toHaveText("1 thing has changed since 28 December 2026");
  await listed(page).getByRole("link", { name: "Bookings" }).click();
  await expect(says(page)).toHaveText("A line marks what is new since 28 December 2026.");

  await page.clock.fastForward("50:00");
  await moves(page);
  await expect(isNew(page)).toHaveCount(1); // they have only read for long
  await page.clock.fastForward("01:01:00");
  await expect(isNew(page)).toHaveCount(1); // and as long as nobody comes, nothing changes
  await moves(page);
  await expect(isNew(page)).toHaveCount(0);
  change(copy, `${BOOKINGS}.md`, "- One yes.", "- One yes, and many a no.");
  await page.clock.fastForward(3_000);
  await expect(says(page)).toHaveText("A line marks what is new since earlier today.");
});

test("what is different lights up in the picture when somebody points at it, and stands in the list, too", async ({ page, copy }) => {
  await wasHere(page, copy);
  change(copy, `${BOOKINGS}.md`, RULE, "- One yes.");
  addDoor(copy);
  await page.goto(copy.address);
  await listed(page).getByRole("link", { name: "Bookings" }).hover();
  await expect(inThePicture(page, BOOKINGS)).toHaveClass(/\blit\b/);
  await look(page, "List");
  await expect(theList(page).locator(".fresh")).toHaveText(["changed", "new"]);
  await theList(page).getByRole("link", { name: "Bookings" }).click();
  await expect(theList(page).locator(".fresh")).toHaveText(["new"]);
  await page.getByRole("button", { name: "How to read this map" }).click();
  await expect(page.getByRole("article")).toContainText(`A line beside some words says that they are new ${SINCE}, when you were here last.`);
});

test("what people have asked and answered since then is new, too [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
  const old = await copy.program.ask(CAN, "Ben", "Who says no?");
  await wasHere(page, copy);
  const mark = (at: string) => inThePicture(page, at).locator(".mark");
  await expect(mark(CAN)).toBeVisible();
  await expect(mark(CAN)).not.toHaveClass(/\bnew\b/);
  await copy.program.answer(old, "Nora", "The desk.");
  await copy.program.ask(BOOKINGS, "Marta", "For how long?");
  await page.goto(copy.address);
  await expect(page.getByRole("status")).toHaveText("New: Marta asks. For how long?New: Nora answers. Who says no?");
  for (const at of [CAN, BOOKINGS]) await expect(mark(at)).toHaveClass(/\bnew\b/);
  await moves(page);
  await page.goto(copy.address);
  await expect(mark(CAN)).toBeVisible();
  for (const at of [CAN, BOOKINGS]) await expect(mark(at)).not.toHaveClass(/\bnew\b/);
  await expect(page.getByRole("status")).toBeEmpty();
});

test("with two windows, what somebody has seen in the one is seen in the other. And no word of the map stands in what the browser keeps", async ({ page, copy, context, watched }) => {
  await wasHere(page, copy);
  change(copy, `${BOOKINGS}.md`, RULE, "- One yes.");
  change(copy, `${CAN}.md`, GUESS, "It asks once more.");
  const other = await context.newPage();
  watched(other);
  for (const its of [page, other]) await its.goto(copy.address);
  for (const its of [page, other]) await expect(listed(its)).toHaveCount(2);
  await listed(page).getByRole("link", { name: "Bookings" }).click();
  await listed(other).getByRole("link", { name: "Can they have this room?" }).click();
  await expect(isNew(page)).toHaveCount(1);
  await expect(isNew(other)).toHaveCount(1);
  await page.goto(copy.address);
  await expect(page.getByRole("article")).toContainText("Now try it");
  await expect(different(page)).toHaveCount(0);

  const kept = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  expect(kept).toContain("An example: booking a meeting room"); // it has to know which map it is
  for (const word of ["bookings", "desk", "yes", "asks once more", "parts/"]) expect(kept).not.toContain(word);
});
