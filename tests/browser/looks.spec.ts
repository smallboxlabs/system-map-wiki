// How it looks: somebody chooses how they want to see the picture. Only what they see changes, and only for them. And what a map says in words that tells what changes what.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { canteen } from "../maps.ts";
import { asSomebody, everythingHeard, NO_SKIPPING, test as atTheHub } from "./a-link.ts";
import { expect, inThePicture, look, seesNothingWrong, test, theList, within } from "./open.ts";

const theButton = (page: Page) => page.getByRole("button", { name: "How it looks" });
const toTheMap = (page: Page) => page.getByRole("button", { name: "How to read this map" });
const theChoices = (page: Page) => page.getByRole("article", { name: "How it looks" });
const on = (page: Page, what: "Junctions" | "Colours" | "Words at the arrows" | "All names in the boxes" | "The whole picture at once") => theChoices(page).getByRole("switch", { name: what });
const seenAs = (page: Page, how: string) => theChoices(page).getByRole("group", { name: "How one thing changes another" }).getByRole("radio", { name: how });
const colourOf = (page: Page, group: string, colour: string) => theChoices(page).getByRole("group", { name: group }).getByRole("radio", { name: colour });

/** What can stand out, and which group or circle. */
const out = (page: Page, what: string) => theChoices(page).getByRole("group", { name: "What stands out" }).getByRole("radio", { name: what });
const circles = (page: Page) => theChoices(page).getByRole("group", { name: "Which circle" }).getByRole("radio");
const groups = (page: Page) => theChoices(page).getByRole("group", { name: "Which group" }).getByRole("radio");

const picture = (page: Page) => page.locator(".left .picture");
/** What is counted in the picture is counted when it is there. */
async function open(page: Page, address: string) {
  await page.goto(address);
  await expect(picture(page).locator("svg")).toBeVisible();
}
/** What the picture shows of a plus and a minus. */
const signs = (page: Page) => picture(page).locator(".changes text");
const dotted = async (page: Page) => (await picture(page).locator("a.dotted").evaluateAll((all) => all.map((a) => a.getAttribute("href")!.split("/").at(-1)!))).sort();
const GROUPS = ["What guests notice", "What it takes", "What it brings in, and what it costs"];
const MINUS = ["eat-outside", "keep-people-away", "shorten-the-line", "slow-people-down", "take-away"];
/** Where every box and every line stands, and every word at them. */
const whereItStands = (page: Page) =>
  picture(page).evaluate((its) => [...its.querySelectorAll("rect, .wire, .head, a > text")].map((e) => ["x", "y", "width", "height", "d"].map((name) => e.getAttribute(name) ?? "").join(" ")).join("\n"));
/** All of the picture. React leaves an empty style behind, and nobody sees that. */
const all = async (page: Page) => (await picture(page).innerHTML()).replaceAll(' style=""', "");
const filled = (box: Locator) => box.locator("rect, .slice").evaluateAll((all) => all.map((e) => getComputedStyle(e).fill).filter((fill) => fill !== "none"));
const [GREEN, PINK, BLUE, YELLOW, WHITE] = ["rgb(211, 230, 200)", "rgb(246, 214, 222)", "rgb(210, 225, 242)", "rgb(245, 230, 180)", "rgb(255, 255, 255)"];
const box = (page: Page, name: string) => inThePicture(page, `parts/${name}`);
/** With these, six stand in the kitchen. So many names have no room in one row. */
const MORE = Object.fromEntries([["Plates", "guests"], ["Stoves", "work"], ["Knives", "work"], ["Spoons and forks", "guests"]].map(([title, group]) =>
  [`parts/${title!.toLowerCase().replaceAll(" ", "-")}.md`, `---\ninside: kitchen\nwhat it is: how many there are\ngroup: ${group}\n---\n# ${title}\n`]));
/** Every box and arrow in the picture that isn't pale, by its name. */
const clear = async (page: Page) =>
  (await picture(page).locator("a.arrow:not(.pale), g:not(.pale) > a.box").evaluateAll((all) => all.map((a) => /^\/(?:parts|arrows)\/([^/?]+)/.exec(a.getAttribute("href")!.replace(/^.*#[^/]*/, ""))![1]!))).sort();
/** How much each word in a pale box stands out from that box, as the rules for the web count it. 4.5 is enough for small letters. */
const howClear = (page: Page) =>
  picture(page).locator("g.pale > a.box text").evaluateAll((all) =>
    all.filter((its) => getComputedStyle(its).visibility === "visible").map((its) => {
      const [dark, bright] = [its, its.closest("a")!.querySelector("rect")!].map((of) => {
        const [r, g, b] = getComputedStyle(of).fill.match(/\d+/g)!.map((n) => Number(n) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05;
      });
      return bright! / dark!;
    }));
/** Can somebody move the picture? Then they don't see all of it. */
const canBeMoved = (page: Page) => page.evaluate(() => [...document.querySelectorAll(".left, .left .picture")].some((its) => its.scrollWidth > its.clientWidth || its.scrollHeight > its.clientHeight));
const PALE = "rgb(213, 209, 200)";
const HANDS = ["are-paid", "get-plates-out", "hands", "pace", "wages"];
const [PACE, GUESTS] = [["pace", "slow-people-down", "tiredness", "wear-people-out"], ["fill-the-line", "guests", "keep-people-away", "make-everybody-wait", "queue", "waiting"]];
const inTheKitchen = (page: Page) => picture(page).getByRole("link", { name: /, inside Kitchen$/ });

test.describe("in a wide window", () => {
  test.use({ from: "tests/maps/canteen", viewport: { width: 1600, height: 900 } });

  test("a minus is a sign, a dotted line, or both, and nothing moves when somebody changes that [system-map: parts/browser]", async ({ page, copy }) => {
    await open(page, copy.address);
    const seen = await signs(page).allTextContents();
    expect([seen.filter((s) => s === "+").length, seen.filter((s) => s === "−").length]).toEqual([8, 5]);
    expect(await dotted(page)).toEqual([]);
    const before = await whereItStands(page);

    await theButton(page).click();
    await expect(page.getByRole("heading", { level: 2, name: "How it looks" })).toBeFocused();
    await expect(page).toHaveTitle("How it looks · A canteen at noon");
    await expect(seenAs(page, "Plus and minus")).toBeChecked();
    await seenAs(page, "Dotted lines").check();
    await expect(signs(page)).toHaveCount(0);
    expect(await dotted(page)).toEqual(MINUS);
    await expect(theChoices(page)).toContainText("A dotted line is a minus. Every other line is a plus, or its page says nothing of a plus or a minus.");
    expect(await whereItStands(page)).toBe(before);
    await seesNothingWrong(page, "dotted lines");

    await seenAs(page, "Both").check();
    await expect(signs(page)).toHaveCount(13);
    expect(await dotted(page)).toEqual(MINUS);
    expect(await whereItStands(page)).toBe(before);

    // whoever hears the page hears the same, however the picture looks
    await expect(inThePicture(page, "arrows/keep-people-away")).toHaveAccessibleName("Keeps people away. From Waiting to Guests: minus, and it takes time. step 3.");
  });

  test("the words of the arrows with a sign can be hidden. They come back where somebody points, and nothing moves [system-map: parts/browser, arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    await open(page, `${copy.address}/looks`);
    const before = await whereItStands(page);
    const words = (name: string) => inThePicture(page, `arrows/${name}`).locator("> text").first();
    await expect(on(page, "Words at the arrows")).toBeChecked();
    await on(page, "Words at the arrows").uncheck();
    for (const name of MINUS) await expect(words(name)).toBeHidden();
    await expect(words("fill-the-line")).toBeHidden();
    await expect(words("how-many-will-come")).toBeVisible(); // it has no sign, so nothing else says what it does
    await expect(signs(page)).toHaveCount(13);
    await expect(signs(page).first()).toBeVisible();
    expect(await whereItStands(page)).toBe(before);
    await seesNothingWrong(page, "without words at the arrows");

    // whoever points at it, or comes to it with the keyboard, reads them. And whoever hears the page hears them all the time
    const arrow = inThePicture(page, "arrows/keep-people-away");
    await arrow.locator("path.hit").first().hover({ force: true });
    await expect(words("keep-people-away")).toBeVisible();
    await expect(words("fill-the-line")).toBeHidden();
    await theChoices(page).hover();
    await expect(words("keep-people-away")).toBeHidden();
    await expect(arrow).toHaveAccessibleName("Keeps people away. From Waiting to Guests: minus, and it takes time. step 3.");
    await arrow.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(arrow).toBeFocused();
    await expect(words("keep-people-away")).toBeVisible();

    // and the one that is open has them, too
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 2, name: "Keeps people away" })).toBeFocused();
    await expect(words("keep-people-away")).toBeVisible();
    await toTheMap(page).click();
    await expect(page.getByRole("article")).toContainText("What an arrow with a plus or a minus is called doesn't stand in the picture.");
    await theButton(page).click();
    await on(page, "Words at the arrows").check();
    await expect(words("fill-the-line")).toBeVisible();
  });

  test("an address can say how the map looks. That counts there, and what somebody has chosen for themselves comes back without it [system-map: parts/browser, arrows/what-can-i-count-on-here]", async ({ page, copy, context }) => {
    const chosen = async (its = page) => [await picture(its).locator(".junction").count(), await signs(its).count(), (await dotted(its)).length, await filled(box(its, "queue")), await filled(box(its, "hands"))];
    await open(page, `${copy.address}/looks`);
    await on(page, "Junctions").check();
    const own = await chosen();
    expect(own).toEqual([1, 13, 0, [WHITE], [WHITE]]);

    const SAID = "signs=lines&green=work&blue=guests";
    await open(page, `${copy.address}/?${SAID}&red=money&yellow=nobody-knows-it&more=1`);
    const said = [0, 0, 5, [BLUE], [GREEN]];
    expect(await chosen()).toEqual(said); // only what stands there, and what is known
    await open(page, `${copy.address}/?${SAID}`);

    // it goes along to every place on this map, also into another window, and it is still there when the page is loaded again
    await inThePicture(page, "arrows/keep-people-away").locator("text").first().click();
    await expect(page).toHaveURL(`${copy.address}/arrows/keep-people-away?${SAID}`);
    expect(await chosen()).toEqual(said);
    await page.reload();
    await expect(page.getByRole("heading", { level: 2, name: "Keeps people away" })).toBeVisible();
    expect(await chosen()).toEqual(said);
    const another = await context.newPage();
    await open(another, new URL((await box(page, "queue").getAttribute("href"))!, copy.address).href);
    await expect(another.getByRole("heading", { level: 2, name: "Queue" })).toBeVisible();
    expect(await chosen(another)).toEqual(said);
    await another.close();
    await page.getByRole("link", { name: /^Kitchen, look inside/ }).click();
    await expect(page).toHaveURL(`${copy.address}/parts/kitchen?inside=kitchen&${SAID}`);
    await expect(page.getByRole("heading", { level: 2, name: "Kitchen" })).toBeVisible();

    // what they change then stands in the address as well, and Back leads to the place before, as they see it now
    await theButton(page).click();
    await expect(theChoices(page)).toContainText("The link that you have opened says how the map looks. You can change it here. Only what you see changes. The map stays the same.");
    await colourOf(page, "What guests notice", "pink").check();
    await expect(page).toHaveURL(`${copy.address}/looks?signs=lines&green=work&pink=guests`);
    await page.goBack();
    await page.goBack();
    await expect(page).toHaveURL(`${copy.address}/arrows/keep-people-away?signs=lines&green=work&pink=guests`);
    expect(await chosen()).toEqual([0, 0, 5, [PINK], [GREEN]]);
    await theButton(page).click();
    await theChoices(page).getByRole("button", { name: "Plain again" }).click();
    await expect(page).toHaveURL(`${copy.address}/looks?signs=signs`);
    expect(await chosen()).toEqual([0, 13, 0, [WHITE], [WHITE]]); // plain, and not their own way

    await open(page, `${copy.address}/looks`);
    expect(await chosen()).toEqual(own);
    await expect(theChoices(page)).not.toContainText("The link that you have opened");
  });

  test("each group of boxes can have a colour, and a box that belongs to two has both", async ({ page, copy }) => {
    await open(page, `${copy.address}/looks`);
    expect(await Promise.all(["queue", "hands", "weather"].map((name) => filled(box(page, name))))).toEqual([[WHITE], [WHITE], ["rgb(239, 236, 228)"]]);
    await on(page, "Colours").check();
    expect(await Promise.all(["queue", "pace", "takings", "hands", "weather", "kitchen"].map((name) => filled(box(page, name))))).toEqual([[GREEN], [PINK], [BLUE], [PINK, BLUE], ["rgb(239, 236, 228)"], [WHITE]]);
    expect(await filled(page.locator('.picture a.small[href="/parts/dishes"]'))).toEqual([PINK]); // and a box that stands in a closed one
    await expect(box(page, "hands")).toHaveAccessibleName(/In the group "What it takes" and "What it brings in, and what it costs"/);

    await colourOf(page, "What guests notice", "yellow").check();
    await colourOf(page, "What it takes", "no colour").check();
    expect(await Promise.all(["queue", "pace", "hands"].map((name) => filled(box(page, name))))).toEqual([[YELLOW], [WHITE], [BLUE]]);
    await seesNothingWrong(page, "colours");

    // what a colour means stands where somebody looks it up
    await toTheMap(page).click();
    const legend = page.getByRole("article", { name: "How to read this map" });
    await expect(legend).toContainText('Yellow boxes belong to the group "What guests notice".');
    await expect(legend).toContainText('Blue boxes belong to the group "What it brings in, and what it costs".');
    await expect(legend).not.toContainText("Pink boxes");
    await seesNothingWrong(page, "what a colour means");
    await legend.getByRole("link", { name: "Change how it looks" }).click();
    await on(page, "Colours").uncheck();
    expect(await filled(box(page, "queue"))).toEqual([WHITE]);
  });

  test("a box can have the names of everything in it, and each of them leads to its own page [system-map: arrows/what-can-i-count-on-here, arrows/where-does-it-all-stand]", async ({ page, copy }) => {
    await open(page, `${copy.address}/looks`);
    await expect(inTheKitchen(page)).toHaveText(["Dishes", "Full pots"]);
    await expect(on(page, "All names in the boxes")).toHaveCount(0); // every name stands there already

    for (const [file, text] of Object.entries(MORE)) writeFileSync(path.join(copy.folder, "system-map", file), text);
    await open(page, `${copy.address}/looks`);
    const door = page.getByRole("link", { name: /^Kitchen, look inside/ });
    await expect(door).toHaveAccessibleName("Kitchen, look inside: 6 parts");
    await expect(inTheKitchen(page)).toHaveCount(0);
    const before = await whereItStands(page);
    await on(page, "All names in the boxes").check();
    const ALL = ["Dishes", "Knives", "Plates", "Full pots", "Spoons and forks", "Stoves"]; // in the order of their files
    await expect(inTheKitchen(page)).toHaveText(ALL);
    await expect(theChoices(page)).not.toContainText("On this picture every box does that anyway.");
    const areas = await inTheKitchen(page).evaluateAll((all) => all.map((a) => a.querySelector("rect")!.getBoundingClientRect().toJSON() as DOMRect));
    expect(new Set(areas.map(({ y }) => y)).size).toBeGreaterThan(1);
    const kitchen = (await box(page, "kitchen").locator("rect").first().boundingBox())!;
    for (const { x, y, width, height } of areas) expect([x > kitchen.x, y > kitchen.y, x + width < kitchen.x + kitchen.width, y + height < kitchen.y + kitchen.height]).toEqual([true, true, true, true]);
    const way = (await door.locator(".hit").boundingBox())!; // where a click goes in: beside the names of the last row, and on none of them
    for (const { x, y, width, height } of areas) expect(x + width <= way.x || y + height <= way.y + 1).toBe(true);
    expect(way.width).toBeGreaterThan((await door.locator("> text").boundingBox())!.width);
    await seesNothingWrong(page, "all names in the boxes");

    await on(page, "Colours").check();
    expect(await Promise.all(["Plates", "Stoves"].map((name) => filled(inTheKitchen(page).filter({ hasText: name }))))).toEqual([[GREEN], [PINK]]);
    await on(page, "Colours").uncheck();

    // it stays. A click on a name opens its page, inside the kitchen, and so does the door without one
    await open(page, copy.address);
    await expect(inTheKitchen(page)).toHaveText(ALL);
    await inTheKitchen(page).first().click();
    await expect(page.getByRole("heading", { level: 2, name: "Dishes" })).toBeVisible();
    await expect(box(page, "knives")).toBeVisible();
    await page.goBack();
    await expect(inTheKitchen(page)).toHaveText(ALL);
    await door.click();
    await expect(page.getByRole("heading", { level: 2, name: "Kitchen" })).toBeVisible();
    await expect(box(page, "knives")).toBeVisible();
    await theButton(page).click();
    await expect(theChoices(page)).toContainText("On this picture every box does that anyway.");

    await open(page, copy.address);
    await theButton(page).click();
    await expect(inTheKitchen(page)).toHaveText(ALL);
    await on(page, "All names in the boxes").uncheck();
    await expect(inTheKitchen(page)).toHaveCount(0);
    expect(await whereItStands(page)).toBe(before);
  });

  test("whatever is open can stand out with what it deals with, and the rest gets pale. Nothing moves [system-map: parts/browser, arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    await open(page, `${copy.address}/looks`);
    const [before, everything] = [await whereItStands(page), await clear(page)];
    await expect(out(page, "Everything")).toBeChecked();
    await out(page, "What is open").check();
    await expect(theChoices(page).getByRole("status").last()).toHaveText("Open a box, an arrow or a story, and the rest gets pale.");
    expect(await clear(page)).toEqual(everything);

    await box(page, "hands").locator("text").first().click();
    await expect(page.getByRole("heading", { level: 2, name: "Hands at the counter" })).toBeVisible();
    expect(await clear(page)).toEqual(HANDS);
    const lineOf = (name: string) => inThePicture(page, `arrows/${name}`).locator(".wire").first();
    await expect(lineOf("fill-the-line")).toHaveCSS("stroke", PALE);
    await expect(lineOf("are-paid")).not.toHaveCSS("stroke", PALE);
    expect(await whereItStands(page)).toBe(before);
    await expect(box(page, "queue").locator(".name")).toBeVisible(); // every box can still be read
    await expect(box(page, "queue").locator(".duty")).toBeHidden();
    await seesNothingWrong(page, "what stands out");

    // what is pale gets clear again where somebody points, or comes with the keyboard. And whoever hears the page hears no difference
    const words = inThePicture(page, "arrows/keep-people-away").locator("> text").first();
    await expect(words).toBeHidden();
    await inThePicture(page, "arrows/keep-people-away").locator("path.hit").first().hover({ force: true });
    await expect(words).toBeVisible();
    await expect(lineOf("keep-people-away")).not.toHaveCSS("stroke", PALE);
    await page.getByRole("article").hover();
    await expect(words).toBeHidden();
    await box(page, "queue").focus();
    await expect(box(page, "queue").locator(".duty")).toBeVisible();
    await expect(inThePicture(page, "arrows/keep-people-away")).toHaveAccessibleName("Keeps people away. From Waiting to Guests: minus, and it takes time.");

    // it goes along with whatever is open: an arrow, a story, and not the part whose inside the picture shows, because everything there belongs to it
    await inThePicture(page, "arrows/fill-the-line").locator("path.hit").first().click({ force: true });
    await expect(page.getByRole("heading", { level: 2, name: "Fill the line" })).toBeVisible();
    expect(await clear(page)).toEqual(["fill-the-line", "guests", "queue"]);
    await open(page, `${copy.address}/events/somebody-is-hired`);
    expect(await clear(page)).toEqual(["are-paid", "get-plates-out", "hands", "pace", "queue", "shorten-the-line", "wages"]);
    await expect(picture(page).locator(".step")).toHaveCount(3);
    await expect(picture(page).locator(".step.pale")).toHaveCount(0);
    await open(page, `${copy.address}/parts/canteen`);
    expect(await clear(page)).toEqual(everything);
    await toTheMap(page).click();
    await expect(page.getByRole("article", { name: "How to read this map" })).toContainText("Whatever is open stands out, and the rest is pale then.");

    await open(page, `${copy.address}/looks`);
    await theChoices(page).getByRole("button", { name: "Plain again" }).click();
    await expect(out(page, "Everything")).toBeChecked();
    await open(page, `${copy.address}/parts/hands`);
    expect(await clear(page)).toEqual(everything);
  });

  test("a link can let one thing stand out, wherever somebody reads then [system-map: parts/browser]", async ({ page, copy }) => {
    await open(page, `${copy.address}/?focus=hands`);
    expect(await clear(page)).toEqual(HANDS);
    await box(page, "queue").locator("text").first().click();
    await expect(page.getByRole("heading", { level: 2, name: "Queue" })).toBeVisible();
    expect(await clear(page)).toEqual([...HANDS, "queue"].sort()); // what is open never gets pale
    await theButton(page).click();
    await expect(out(page, '"Hands at the counter"')).toBeChecked();
    await out(page, "Everything").check();
    await expect(page).toHaveURL(`${copy.address}/looks?signs=signs`);
    await expect(picture(page).locator(".pale")).toHaveCount(0);
    await out(page, '"Hands at the counter"').check();
    await expect(page).toHaveURL(`${copy.address}/looks?focus=hands`);

    await page.getByRole("link", { name: /^Kitchen, look inside/ }).click(); // there it isn't
    await expect(box(page, "dishes")).toBeVisible();
    await expect(picture(page).locator(".pale")).toHaveCount(0);
    await theButton(page).click();
    await expect(theChoices(page).getByRole("status").last()).toHaveText("It isn't in this picture, so nothing is pale here.");

    await open(page, `${copy.address}/looks?focus=nobody-has-drawn-it`);
    await expect(out(page, "Everything")).toBeChecked();
    await expect(picture(page).locator(".pale")).toHaveCount(0);
  });

  test("a whole group can stand out with what it deals with, for whoever chooses it, and for whoever gets a link that says it [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    const WITH_GUESTS = ["eat-outside", "fill-the-line", "guests", "how-many-will-come", "keep-people-away", "kitchen", "make-everybody-wait", "pace", "pay-for-their-lunch", "queue", "shorten-the-line", "takings", "waiting", "weather"];
    await open(page, `${copy.address}/looks`);
    const before = await whereItStands(page);
    await expect(groups(page)).toHaveCount(0);
    await out(page, "A group").check();
    await expect(groups(page)).toHaveCount(3);
    await expect(groups(page).first()).toBeChecked();
    for (const [i, name] of GROUPS.entries()) await expect(groups(page).nth(i)).toHaveAccessibleName(name);
    expect(await clear(page)).toEqual(WITH_GUESTS);
    expect(await whereItStands(page)).toBe(before);
    await seesNothingWrong(page, "a group that stands out");
    await page.keyboard.press("Tab");
    await expect(groups(page).first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(groups(page).nth(1)).toBeChecked();
    const WITH_WORK = await clear(page);
    expect([WITH_WORK.includes("tiredness"), WITH_WORK.includes("kitchen"), WITH_WORK.includes("waiting")]).toEqual([true, true, false]); // some of it stands in the kitchen
    await toTheMap(page).click();
    await expect(page.getByRole("article", { name: "How to read this map" })).toContainText('Only the group "What it takes" and its arrows stand out. The rest is pale.');

    // in the address, a group is never taken for the box that is called the same
    await open(page, `${copy.address}/?focus=groups/guests`);
    expect(await clear(page)).toEqual(WITH_GUESTS);
    await theButton(page).click();
    await expect(out(page, "A group")).toBeChecked();
    await expect(groups(page).first()).toBeChecked();
    await groups(page).last().check();
    await expect(page).toHaveURL(`${copy.address}/looks?focus=money`);
    await groups(page).first().check();
    await expect(page).toHaveURL(`${copy.address}/looks?focus=groups/guests`);

    // where none of its boxes is in the picture, nothing is pale
    await open(page, `${copy.address}/parts/kitchen?inside=kitchen&focus=money`);
    await expect(picture(page).locator(".pale")).toHaveCount(0);
    await theButton(page).click();
    await expect(theChoices(page).getByRole("status").last()).toHaveText("It isn't in this picture, so nothing is pale here.");
    await expect(groups(page)).toHaveCount(2);
    for (const [i, name] of GROUPS.slice(0, 2).entries()) await expect(groups(page).nth(i)).toHaveAccessibleName(name);
    await expect(groups(page).first()).not.toBeChecked();
    await out(page, "Everything").check();
    await expect(groups(page)).toHaveCount(0);
  });

  test("the app finds where arrows lead back to where they began, and one such circle can stand out [system-map: arrows/what-does-this-map-mean, parts/browser]", async ({ page, copy }) => {
    await open(page, `${copy.address}/looks`);
    const before = await whereItStands(page);
    await expect(circles(page)).toHaveCount(0);
    await out(page, "A circle").check();
    await expect(circles(page)).toHaveCount(2);
    await expect(circles(page).first()).toBeChecked();
    await expect(circles(page).first()).toHaveAccessibleName("Pace → Tiredness → Pace Balancing: more leads to less in the end, so it holds itself back.");
    await expect(circles(page).last()).toHaveAccessibleName("Guests → Queue → Waiting → Guests");
    expect(await clear(page)).toEqual(PACE);
    await seesNothingWrong(page, "a circle");
    await page.keyboard.press("Tab");
    await expect(circles(page).first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(circles(page).last()).toBeChecked();
    expect(await clear(page)).toEqual(GUESTS);
    expect(await whereItStands(page)).toBe(before);
    await on(page, "Junctions").check();
    await expect(picture(page).locator(".junction.pale")).toHaveCount(1); // neither of its arrows is on this circle
    await on(page, "Junctions").uncheck();

    // it stays, whatever is open, and the "i" says which one it is
    await box(page, "hands").locator("text").first().click();
    await expect(page.getByRole("heading", { level: 2, name: "Hands at the counter" })).toBeVisible();
    expect(await clear(page)).toEqual([...GUESTS, "hands"].sort());
    await toTheMap(page).click();
    await expect(page.getByRole("article", { name: "How to read this map" })).toContainText("Only one circle stands out: Guests → Queue → Waiting → Guests. The rest is pale.");

    await page.getByRole("link", { name: /^Kitchen, look inside/ }).click();
    await expect(box(page, "dishes")).toBeVisible();
    await theButton(page).click();
    await expect(out(page, "A circle")).toBeDisabled();
    await expect(theChoices(page)).toContainText("On this picture no arrows lead back to where they began.");
    await expect(picture(page).locator(".pale")).toHaveCount(0);
    await out(page, "Everything").check();
    await open(page, copy.address);
    await expect(picture(page).locator(".pale")).toHaveCount(0);

    // and without an arrow that closes it, there is none
    await open(page, `${copy.address}/looks?circle=fill-the-line`);
    expect(await clear(page)).toEqual(GUESTS);
    rmSync(path.join(copy.folder, "system-map/arrows/keep-people-away.md"));
    await expect(circles(page)).toHaveCount(0, within(4));
    await expect(picture(page).locator(".pale")).toHaveCount(0);
  });

  test("the names of pale boxes can still be read, on every colour, too", async ({ page, copy }) => {
    for (const colours of ["", "&green=guests&pink=work", "&blue=guests&yellow=work", "&violet=guests"]) {
      await open(page, `${copy.address}/parts/hands?focus=1&names=1${colours}`);
      await expect(picture(page).locator("g.pale > a.box").first()).toBeVisible();
      const clear = await howClear(page);
      expect([colours, clear.length > 5, clear.filter((its) => its < 4.5)]).toEqual([colours, true, []]);
    }
  });

  test("arrows that arrive at the same side of a box meet at a square, and each of them still opens its own page", async ({ page, copy }) => {
    await open(page, `${copy.address}/looks`);
    const square = picture(page).locator(".junction rect");
    await expect(square).toHaveCount(0);
    await on(page, "Junctions").check();
    await expect(square).toHaveCount(1);
    await expect(theChoices(page).getByRole("status").first()).toHaveText("1 junction on this picture.");
    await seenAs(page, "Dotted lines").check();
    const means = "A dotted line is a minus. Every other line is a plus, or its page says nothing of a plus or a minus.";
    await expect(theChoices(page).getByRole("group", { name: "How one thing changes another" }).locator(".quiet")).toHaveText(`${means} Behind a square, a line without dots can stand for both.`); // a plus and a minus can meet
    await seesNothingWrong(page, "junctions");
    await seenAs(page, "Plus and minus").check();

    // the square belongs to both of them, so a click on it opens neither
    const at = (await square.boundingBox())!;
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    await expect(page).toHaveURL(`${copy.address}/looks`);
    for (const [arrow, title] of [["get-plates-out", "Get more plates out"], ["nobody-waits-for-a-dish", "Nobody waits for a dish"]] as const) {
      await inThePicture(page, `arrows/${arrow}`).locator("text").first().click();
      await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
      await expect(picture(page).locator(".junction.current")).toHaveCount(1); // the last piece of its way is in there
    }
    await inThePicture(page, "arrows/fill-the-line").locator("text").first().click();
    await expect(picture(page).locator(".junction.current")).toHaveCount(0);

    await page.getByRole("link", { name: /^Kitchen, look inside/ }).click();
    await theButton(page).click();
    await expect(theChoices(page).getByRole("status").first()).toHaveText("On this picture no arrows meet.");
    await expect(picture(page).locator(".junction")).toHaveCount(0);
  });

  test("it is remembered in this browser, in every window of it, and nobody else hears of it [system-map: parts/browser]", async ({ page, copy, context, browser }) => {
    const sent: string[] = [];
    context.on("request", (r) => r.method() !== "GET" && sent.push(`${r.method()} ${r.url()}`));
    await open(page, copy.address);
    const plain = await all(page);
    await theButton(page).click();
    await on(page, "Junctions").check();
    await on(page, "Colours").check();
    await seenAs(page, "Both").check();
    const chosen = await all(page);
    expect(chosen).not.toBe(plain);
    await page.reload();
    await expect.poll(() => all(page)).toBe(chosen);
    await expect(seenAs(page, "Both")).toBeChecked();
    const another = await context.newPage();
    await another.goto(`${copy.address}/looks`);
    await expect.poll(() => all(another)).toBe(chosen);

    const somebodyElse = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    await somebodyElse.goto(copy.address);
    await expect.poll(() => all(somebodyElse)).toBe(plain);
    await somebodyElse.context().close();

    await theChoices(page).getByRole("button", { name: "Plain again" }).click();
    await expect(theChoices(page).getByRole("button", { name: "Plain again" })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 2, name: "How it looks" })).toBeFocused(); // the button that had the keyboard is gone
    await theButton(page).click();
    await expect.poll(() => all(page)).toBe(plain);
    expect(sent).toEqual([]);
  });

  test("what was open comes back when somebody closes it, and the keyboard stands on the button", async ({ page, copy }) => {
    const ARROW = `${copy.address}/arrows/fill-the-line`;
    await page.goto(ARROW);
    for (const close of [() => theButton(page).click(), () => page.keyboard.press("Escape")]) {
      await theButton(page).click();
      await expect(theButton(page)).toHaveAttribute("aria-pressed", "true");
      await expect(toTheMap(page)).toHaveAttribute("aria-pressed", "false");
      await expect(inThePicture(page, "arrows/fill-the-line")).toHaveAttribute("aria-current", "page"); // the map stays as it was
      await close();
      await expect(page).toHaveURL(ARROW);
      await expect(theButton(page)).toBeFocused();
      await expect(theButton(page)).toHaveAttribute("aria-pressed", "false");
    }
    // whoever wants to see the picture in another way needs the picture beside that
    for (const at of ["List", "Questions"] as const) {
      await look(page, at);
      await theButton(page).click();
      await expect(picture(page).locator("svg")).toBeVisible();
      await theButton(page).click();
    }
  });

  test("the pages, the list and the \"i\" say in words what the picture shows [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
    const says = page.getByRole("article");
    await page.goto(`${copy.address}/arrows/keep-people-away`);
    await expect(says).toContainText('Minus: when "Waiting" goes up or down, "Guests" goes the other way.');
    await expect(says).toContainText("It takes time: about a week, until people have told each other.");
    await expect(says).toContainText("Whoever has waited too long once brings something from home.");

    await page.goto(`${copy.address}/parts/hands`);
    await expect(says.locator(".duty")).toHaveText("How many people serve."); // nobody is responsible for that
    const group = (name: string) => says.locator("section", { has: page.getByRole("heading", { name: `In the group "${name}"` }) });
    await expect(group("What it takes").getByRole("link")).toHaveText(["Dishes", "Pace", "Full pots", "Tiredness"]);
    await expect(group("What it brings in, and what it costs").getByRole("link")).toHaveText(["What is left", "Takings", "Wages"]);
    await seesNothingWrong(page, "the groups of a box");

    await look(page, "List");
    const line = (name: string) => theList(page).getByRole("listitem").filter({ has: page.getByRole("link", { name, exact: true }) }).last();
    await expect(line("Keeps people away")).toHaveText("Keeps people away Waiting → Guests: minus, and it takes time");
    await expect(line("How many will come?")).toHaveText("How many will come? Kitchen → Guests");
    await expect(theList(page).getByRole("listitem").filter({ hasText: /^Dishes/ })).toContainText("how many different ones there are");
    await expect(theList(page)).toContainText("What guests notice Guests, Queue, Waiting");
    await seesNothingWrong(page, "the list with groups");

    await toTheMap(page).click();
    for (const what of ["A plus or a minus at an arrow says", "Two short strokes across an arrow say", "A group is a name for boxes"]) await expect(says).toContainText(what);

    // an open page follows when somebody gives a box another group
    const [map, weather] = ["map.json", "parts/weather.md"].map((file) => path.join(copy.folder, "system-map", file));
    await page.goto(`${copy.address}/parts/weather`);
    writeFileSync(map!, readFileSync(map!, "utf8").replace('"guests":', '"outside": "What nobody can change", "guests":'));
    writeFileSync(weather!, readFileSync(weather!, "utf8").replace("---", "---\ngroup: outside"));
    await expect(group("What nobody can change")).toContainText("Nothing else belongs to it.", within(4));
  });

  test("all of it works from the keyboard", async ({ page, copy }) => {
    await page.goto(copy.address);
    await theButton(page).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(on(page, "Junctions")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(on(page, "Junctions")).toBeChecked();
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowDown");
    await expect(seenAs(page, "Dotted lines")).toBeChecked();
    await page.keyboard.press("Tab");
    await expect(on(page, "Words at the arrows")).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await page.keyboard.press("Tab");
    await expect(colourOf(page, "What guests notice", "green")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(colourOf(page, "What guests notice", "pink")).toBeChecked();

    // whoever takes one colour after the other away is still there when the last one is gone
    for (const group of GROUPS) {
      await colourOf(page, group, "green").focus();
      await page.keyboard.press("ArrowLeft");
      await expect(colourOf(page, group, "no colour")).toBeFocused();
    }
    await expect(picture(page).locator(".coloured")).toHaveCount(0);
    await expect(on(page, "Colours")).toBeChecked();
    await page.keyboard.press("ArrowRight");
    await expect(colourOf(page, GROUPS.at(-1)!, "green")).toBeChecked();

    // and so is whoever comes back to it later
    await open(page, `${copy.address}/looks`);
    await colourOf(page, GROUPS.at(-1)!, "green").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(colourOf(page, GROUPS.at(-1)!, "no colour")).toBeFocused();
  });

  test("a colour for a group that isn't there any more is none", async ({ page, copy }) => {
    await open(page, `${copy.address}/looks`);
    await on(page, "Colours").check();
    for (const group of GROUPS.slice(1)) await colourOf(page, group, "no colour").check();
    const all = ["map.json", ...["guests", "queue", "waiting"].map((name) => `parts/${name}.md`)].map((file) => path.join(copy.folder, "system-map", file));
    for (const file of all) writeFileSync(file, readFileSync(file, "utf8").replace(/"guests":/, '"visitors":').replace("group: guests", "group: visitors"));
    await open(page, `${copy.address}/looks`);
    await expect(on(page, "Colours")).not.toBeChecked();
    await expect(theChoices(page).getByRole("group", { name: GROUPS[0]! })).toHaveCount(0);
    await expect(theChoices(page).getByRole("button", { name: "Plain again" })).toHaveCount(0);
  });

  test("the words of the page fit what the arrows say: whether one asks something, or changes something [system-map: arrows/what-does-this-map-mean]", async ({ page, copy }) => {
    const says = page.getByRole("article");
    const under = (heading: string) => says.locator("section", { has: page.getByRole("heading", { name: heading, exact: true }) }).getByRole("link");
    await page.goto(copy.address);
    await expect(says).toContainText("Click an arrow, and read what you can count on there, or why the one changes the other.");
    await toTheMap(page).click();
    await expect(says).toContainText("An arrow begins at whoever asks or does something, or at what changes something else. Its page says what both sides can count on, or why the one changes the other.");
    await page.goto(`${copy.address}/parts/guests`);
    await expect(under("What it changes")).toHaveText(["Fill the line", "Pay for their lunch"]);
    await expect(under("What changes it")).toHaveText(["Lets people eat outside", "Keeps people away"]);
    await expect(under("What it is asked or told")).toHaveText(["How many will come?"]);
    await expect(under("What it asks or tells")).toHaveCount(0);

    rmSync(path.join(copy.folder, "system-map/arrows/how-many-will-come.md")); // and now every arrow has a sign
    await page.goto(copy.address);
    await expect(says).toContainText("Click an arrow, and read why the one changes the other.");
    await toTheMap(page).click();
    await expect(says).toContainText("An arrow begins at what changes something, and points at what is changed. Its page says why.");
    await expect(says).not.toContainText("count on");
  });

  test("whoever looks inside a box sees no square of the picture before [system-map: arrows/where-does-it-all-stand]", async ({ page, copy }) => {
    // one arrow begins at four boxes: two of them stand above the one to which it goes, and two beside it. So it has two squares
    const its = path.join(copy.folder, "system-map");
    rmSync(its, { recursive: true });
    for (const folder of ["parts", "arrows"]) mkdirSync(path.join(its, folder), { recursive: true });
    const write = (file: string, text: string) => writeFileSync(path.join(its, file), text);
    const part = (name: string, inside: string) => write(`parts/${name}.md`, `---\ninside: ${inside}\nwhat it is: how much there is\n---\n# ${name[0]!.toUpperCase()}${name.slice(1)}\n`);
    write("map.json", JSON.stringify({ format: 2, name: "A yard", opens: "yard", responsible: "Ann", keptBy: "Claude" }));
    write("places.json", JSON.stringify({ yard: { rain: [22, 0], sun: [62, 0], seeds: [0, 30], care: [0, 50], garden: [44, 40], shed: [84, 40] }, shed: { tools: [0, 0], pots: [40, 0], room: [20, 30] } }));
    write("parts/yard.md", "---\nwhat it is: what grows, and why\n---\n# Yard\n");
    for (const name of ["rain", "sun", "seeds", "care", "garden", "shed"]) part(name, "yard");
    for (const name of ["tools", "pots", "room"]) part(name, "shed");
    write("arrows/let-it-grow.md", "---\nfrom: [rain, sun, seeds, care]\nto: garden\nsign: plus\n---\n# Let it grow\n\nWithout them nothing comes up.\n");
    write("arrows/take-room.md", "---\nfrom: [tools, pots]\nto: room\nsign: minus\n---\n# Take room\n\nThey stand on the floor.\n");
    await open(page, `${copy.address}/looks`);
    await on(page, "Junctions").check();
    await expect(picture(page).locator(".junction")).toHaveCount(2);
    await page.getByRole("link", { name: /^Shed, look inside/ }).click();
    await expect(box(page, "tools")).toBeVisible();
    await expect(picture(page).locator(".junction")).toHaveCount(1);
  });
});

test.describe("in a window that is smaller than the picture", () => {
  test.use({ from: "tests/maps/canteen", viewport: { width: 1000, height: 520 } });

  test("what an address lets stand out comes into sight, and so does a circle that somebody chooses [system-map: parts/browser]", async ({ page, copy }) => {
    await open(page, copy.address);
    const sees = (name: string) => box(page, name).locator("rect").first();
    const places = ["tiredness", "left-over", "weather", "guests", "takings", "waiting", "wages"];
    const away: string[] = [];
    for (const name of places) if (await sees(name).evaluate((its) => its.getBoundingClientRect().bottom > innerHeight)) away.push(name);
    expect(away.length).toBeGreaterThan(0);
    for (const name of away) {
      await page.goto("about:blank");
      await open(page, `${copy.address}/?focus=${name}`);
      await expect(sees(name)).toBeInViewport({ ratio: 1 });
    }
    await page.goto("about:blank");
    await open(page, `${copy.address}/looks`);
    await out(page, "A circle").check();
    for (const [nth, names] of [[1, ["guests", "queue", "waiting"]], [0, ["pace", "tiredness"]]] as const) {
      await circles(page).nth(nth).check();
      for (const name of names) await expect(sees(name)).toBeInViewport({ ratio: 1 });
    }
  });

  test("the whole picture can be there at once, and nobody has to move it", async ({ page, copy }) => {
    await open(page, `${copy.address}/looks`);
    expect(await canBeMoved(page)).toBe(true);
    const wide = (await picture(page).locator("svg").boundingBox())!.width;
    await on(page, "The whole picture at once").check();
    await expect.poll(() => canBeMoved(page)).toBe(false);
    const small = (await picture(page).locator("svg").boundingBox())!;
    expect(small.width).toBeLessThan(wide);
    await expect(on(page, "The whole picture at once")).toBeChecked(); // it is still there, so somebody can take it back
    await seesNothingWrong(page, "the whole picture at once");
    await page.setViewportSize({ width: 1000, height: 400 }); // and it follows the window
    await expect.poll(async () => (await picture(page).locator("svg").boundingBox())!.height).toBeLessThan(small.height);
    expect(await canBeMoved(page)).toBe(false);
    await page.setViewportSize({ width: 1000, height: 520 });
    await open(page, copy.address);
    expect(await canBeMoved(page)).toBe(false);
    await theButton(page).click();
    await on(page, "The whole picture at once").uncheck();
    await expect.poll(() => canBeMoved(page)).toBe(true);
    await on(page, "The whole picture at once").check();
    await theChoices(page).getByRole("button", { name: "Plain again" }).click();
    await expect.poll(() => canBeMoved(page)).toBe(true);

    // where all of it has room anyway, nobody needs to be asked
    await page.setViewportSize({ width: 1900, height: 1300 });
    await expect.poll(() => canBeMoved(page)).toBe(false);
    await expect(on(page, "The whole picture at once")).toHaveCount(0);
  });
});

const COLOURS_TOO = "Boxes can have colours, too: tell Claude which of them belong together as a group.";
test.describe("on a map without signs and groups", () => {
  test.use({ from: "examples/room-booking" });

  test("only what there is can be chosen, and it says how boxes get a colour", async ({ page, copy }) => {
    await open(page, copy.address);
    await theButton(page).click();
    await expect(theChoices(page).getByRole("switch")).toHaveCount(1);
    await expect(theChoices(page).getByRole("radio")).toHaveCount(0);
    await expect(theChoices(page)).toContainText(COLOURS_TOO);
    await toTheMap(page).click();
    await expect(page.getByRole("article", { name: "How to read this map" })).not.toContainText("Boxes can have colours"); // it stands behind the button already
    await theButton(page).click();
    await on(page, "Junctions").check();
    await expect(theChoices(page).getByRole("status")).toHaveText("1 junction on this picture."); // two questions of the page to the bookings
    await seesNothingWrong(page, "two arrows from the same box");
  });

  test("where no arrows meet, it says so, and the picture stays as it is", async ({ page, copy }) => {
    await open(page, copy.address);
    await page.getByRole("link", { name: /^Bookings, look inside/ }).click();
    await expect(box(page, "calendar")).toBeVisible();
    const before = await whereItStands(page);
    await theButton(page).click();
    await on(page, "Junctions").check();
    await expect(theChoices(page).getByRole("status")).toHaveText("On this picture no arrows meet.");
    expect(await whereItStands(page)).toBe(before);
  });

  test.describe("and on which no two arrows can meet", () => {
    test.use({ from: "examples/newspaper" });
    test("there is nothing to choose, so the button isn't there", async ({ page, copy }) => {
      await open(page, copy.address);
      await expect(toTheMap(page)).toBeVisible();
      await expect(theButton(page)).toHaveCount(0);
      await page.goto(`${copy.address}/looks`); // somebody can still have that address
      await expect(theChoices(page).getByRole("switch")).toHaveCount(0);
      await expect(theChoices(page)).toContainText(COLOURS_TOO);
    });
    test("how to read the map says that boxes can have colours, too, because nobody finds the button that would [system-map: parts/browser]", async ({ page, copy }) => {
      await open(page, `${copy.address}/about`);
      await expect(page.getByRole("article", { name: "How to read this map" })).toContainText(COLOURS_TOO);
      const map = path.join(copy.folder, "system-map/map.json");
      writeFileSync(map, readFileSync(map, "utf8").replace(/"format": 1/, '"format": 2').replace(/"keptBy": "([^"]+)"/, '"keptBy": "$1",\n  "groups": { "inside": "Who makes it" }'));
      await expect(theButton(page)).toBeVisible(within(4)); // and there it stands, as soon as there is a group
      await expect(page.getByRole("article")).not.toContainText("Boxes can have colours");
    });
    test("when a link says how it looks, the button is there, and somebody can change it [system-map: parts/browser]", async ({ page, copy }) => {
      await open(page, `${copy.address}/?focus=readers`);
      await expect(picture(page).locator(".pale").first()).toBeVisible();
      await theButton(page).click();
      await out(page, "Everything").check();
      await expect(picture(page).locator(".pale")).toHaveCount(0);
      await theButton(page).click();
      await expect(theButton(page)).toHaveCount(0); // with nothing left to choose it goes again, and the keyboard comes to the page
      await expect(page.locator(".page h2")).toBeFocused();
    });
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });

  test.describe("with signs and groups", () => {
    test.use({ from: "tests/maps/canteen" });
    test("somebody chooses with a finger, and sees it above that", async ({ page, copy }) => {
      await page.goto(copy.address);
      await theButton(page).tap();
      await expect(on(page, "Junctions")).toHaveCount(0); // there the boxes stand under each other
      await seenAs(page, "Dotted lines").tap();
      expect(await dotted(page)).toEqual(MINUS);
      await on(page, "Colours").tap();
      await colourOf(page, "What guests notice", "blue").tap();
      expect(await filled(box(page, "queue"))).toEqual([BLUE]);
      for (const colour of await theChoices(page).getByRole("group", { name: "What guests notice" }).getByRole("radio").all()) {
        const { width, height } = (await colour.boundingBox())!;
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(34); // for a finger
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      await seesNothingWrong(page, "how it looks on a phone");

      // there everybody moves the picture, and one thing can stand out as well
      await expect(on(page, "The whole picture at once")).toHaveCount(0);
      await out(page, "What is open").tap();
      await box(page, "hands").locator("text").first().tap();
      await expect(page.getByRole("heading", { level: 2, name: "Hands at the counter" })).toBeVisible();
      expect(await clear(page)).toEqual(HANDS);
      await seesNothingWrong(page, "what stands out on a phone");
      const tall = (await picture(page).locator("svg").boundingBox())!.height;
      await open(page, `${copy.address}/?whole=1`);
      expect((await picture(page).locator("svg").boundingBox())!.height).toBe(tall);
    });
    test("and every name in a box, when they want that", async ({ page, copy }) => {
      for (const [file, text] of Object.entries(MORE)) writeFileSync(path.join(copy.folder, "system-map", file), text);
      await page.goto(copy.address);
      await expect(page.getByRole("link", { name: "Kitchen, look inside: 6 parts" })).toBeVisible();
      await theButton(page).tap();
      await on(page, "All names in the boxes").tap();
      await expect(inTheKitchen(page)).toHaveCount(6);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      await seesNothingWrong(page, "all names on a phone");
      await inTheKitchen(page).filter({ hasText: "Knives" }).tap();
      await expect(page.getByRole("heading", { level: 2, name: "Knives" })).toBeInViewport();
    });
  });

  test.describe("without them", () => {
    test.use({ from: "examples/room-booking" });
    test("there is nothing to choose on a phone, so the button isn't there", async ({ page, copy }) => {
      await page.goto(copy.address);
      await expect(toTheMap(page)).toBeVisible();
      await expect(theButton(page)).toHaveCount(0);
      await page.setViewportSize({ width: 1200, height: 664 });
      await expect(theButton(page)).toBeVisible();
    });

    test("with many arrows on a picture one thing can stand out, so there the button is [system-map: parts/browser]", async ({ page, copy }) => {
      const ENDS = [["colleague", "page"], ["page", "colleague"], ["colleague", "bookings"], ["bookings", "colleague"], ["bookings", "page"]];
      const more = (all: string[][]) => all.forEach(([from, to]) => writeFileSync(path.join(copy.folder, "system-map/arrows", `${from}-to-${to}.md`), `---\nfrom: ${from}\nto: ${to}\ngets: an answer\n---\n# Ask ${to}\n`));
      more(ENDS.slice(0, 3));
      await page.goto(copy.address);
      await expect(picture(page).locator("a.arrow")).toHaveCount(6);
      await expect(theButton(page)).toHaveCount(0);
      more(ENDS);
      await expect(picture(page).locator("a.arrow")).toHaveCount(8, within(4));
      await theButton(page).tap();
      await expect(theChoices(page).getByRole("switch")).toHaveCount(0);
      await out(page, "What is open").tap();
      await expect(out(page, "What is open")).toBeChecked();
    });
  });
});

atTheHub("a map that somebody has sent can be seen in another way, too, and the hub never hears of it [system-map: arrows/open-this-link]", async ({ page, hub, send }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await asSomebody(page);
  const link = await send({ map: canteen, questions: {} });
  const another = await send({ map: canteen, questions: {} });
  await open(page, link);
  const plain = await all(page);
  await theButton(page).click();
  await expect(page).toHaveURL(`${link}/looks`);
  hub.heard.length = 0;
  await on(page, "Junctions").check();
  await on(page, "Colours").check();
  await seenAs(page, "Dotted lines").check();
  await expect(picture(page).locator(".junction")).toHaveCount(1);
  expect(await dotted(page)).toEqual(MINUS);
  expect(everythingHeard(hub).filter((all) => /looks|green|junction|dotted/i.test(all))).toEqual([]);
  await seesNothingWrong(page, "how a sent map looks", NO_SKIPPING);
  await page.reload();
  await expect(picture(page).locator(".junction")).toHaveCount(1);
  await page.goto(another); // another map with the same name
  await expect(picture(page).locator("svg")).toBeVisible();
  await expect(picture(page).locator(".junction, .dotted, .coloured")).toHaveCount(0);
  await page.goto(link);
  await expect(picture(page).locator(".junction")).toHaveCount(1);
  expect(plain).not.toBe(await all(page));

  // what stands out there is in its address, too, and nobody else hears which one it is
  await page.setViewportSize({ width: 1000, height: 520 });
  hub.heard.length = 0;
  await page.goto("about:blank");
  await open(page, `${link}?circle=fill-the-line&whole=1`);
  expect(await clear(page)).toEqual(GUESTS);
  await expect(page.locator(".made")).toBeVisible();
  expect(await canBeMoved(page)).toBe(false);
  expect(everythingHeard(hub).filter((all) => /circle=|whole=/i.test(all))).toEqual([]);
  await page.setViewportSize({ width: 1600, height: 900 });

  // its pictures were drawn beside the page, and that one wasn't: a box with all of its names
  const full = await send({ map: { ...canteen, ...MORE }, questions: {} });
  await open(page, full);
  await expect(inTheKitchen(page)).toHaveCount(0);
  hub.heard.length = 0;
  await open(page, `${full}?names=1`);
  await expect(inTheKitchen(page)).toHaveCount(6);
  expect(everythingHeard(hub).filter((all) => /names=/i.test(all))).toEqual([]);
});
