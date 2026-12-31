// A box of a map has a map of its own, which somebody else keeps. Whoever has a link to the outer one looks inside, and comes back.

import type { Page } from "@playwright/test";
import { itsMapOf, office, WITH_ITS_OWN } from "../inside.ts";
import { roomBooking } from "../maps.ts";
import { NAME, NO_SKIPPING, rooms, test } from "./a-link.ts";
import { expect, seesNothingWrong, theField } from "./open.ts";

const DAY = "2027-01-02";
const NO_LINK = "There is no link to it in this box. Whoever has a place at that map opens it from their own maps.";
const HAS_ENDED = "It doesn't open from here any more. Whoever keeps that map has ended the link in this box, or has taken the map back. Ask them, or whoever has sent you this one.";

const theDoor = (page: Page) => page.locator(".picture .door");
const lookInside = (page: Page) => page.getByRole("button", { name: "Look inside" });
const theWayBack = (page: Page) => page.getByRole("button", { name: "Back to The office" });
const title = (page: Page) => page.locator("#title");

/** Two maps of the same person: the rooms, and an office with a box for them. What lies in that box, the test says. */
const inTwo = test.extend<{ two: (inside?: (link: string) => string, mayAsk?: boolean) => Promise<{ outer: string; inner: string; at: string; ends: () => Promise<unknown> }> }>({
  two: async ({ mine, hub }, use) =>
    use(async (inside = (link) => link, mayAsk = false) => {
      const at = await mine.newAddress();
      await mine.send(at, NAME, { day: DAY, map: roomBooking, questions: rooms }, { instead: null });
      const inner = (await mine.newLink(at, { name: `Inside "The rooms" of "The office"`, mayAsk, until: null }))!;
      const way = (await mine.links(at)).find(({ link }) => link === inner)!.way;
      const lies = inside(inner);
      const its = await mine.newAddress();
      const { link } = await mine.send(its, "The office", { day: DAY, map: office(`${hub.address}/${at}, version 1`), questions: {}, ...(lies && { inside: { [WITH_ITS_OWN]: lies } }) }, { instead: null });
      return { outer: link!, inner, at, ends: () => mine.endLink(at, way, { withQuestions: false }) };
    }),
});

inTwo("somebody looks inside a box that has a map of its own, and comes back, on a phone [system-map: parts/browser, arrows/what-can-i-count-on-here, arrows/open-this-link]", async ({ page, hub, two }) => {
  const { outer, inner, at } = await two();
  hub.heard.length = 0;
  await page.goto(outer);
  await expect(page).toHaveTitle("The office");
  await expect(theDoor(page)).toHaveAttribute("aria-label", "The rooms, look inside: a map of its own");
  const asked = () => hub.heard.filter(({ url, body }) => `${url} ${body}`.includes(at));
  expect(asked()).toEqual([]); // before a click nobody hears anything of it

  await theDoor(page).click();
  await expect(page).toHaveTitle(NAME);
  expect(page.url()).toBe(inner);
  expect(new Set(asked().map(({ method, path }) => `${method} ${path}`))).toEqual(new Set([`GET /api/maps/${at}`, `GET /${at}`])); // the map, and the page for it
  await expect(theWayBack(page)).toBeInViewport();
  await seesNothingWrong(page, "inside", NO_SKIPPING);

  // where somebody goes there, the way back stays, also when the page is loaded again
  await page.goto(`${inner}/parts/desk`);
  await expect(title(page)).toHaveText("Desk");
  await page.reload();
  await theWayBack(page).click();
  await expect(page).toHaveTitle("The rooms · The office");
  expect(page.url()).toBe(`${outer}/${WITH_ITS_OWN}`);
  await expect(theWayBack(page)).toHaveCount(0);

  // on the page of the box it goes the same way, and the browser's own Back leads there again
  await expect(page.getByRole("article")).toContainText("A map of its own, which somebody else keeps. This box was drawn from version 1 of it.");
  await seesNothingWrong(page, "a box with a map of its own", NO_SKIPPING);
  await lookInside(page).click();
  await expect(page).toHaveTitle(NAME);
  await page.goBack();
  await expect(page).toHaveTitle("The rooms · The office");
  await expect(lookInside(page)).toBeEnabled();
  await expect(lookInside(page)).not.toHaveAttribute("aria-disabled", "true");
  await page.goBack();
  await expect(page).toHaveTitle(`Desk · ${NAME}`); // so nothing has opened by itself
});

inTwo("everything goes from the keyboard, and the map inside can be one in which people ask", async ({ page, two }) => {
  const { outer, inner } = await two((link) => link, true);
  await page.goto(outer);
  await theDoor(page).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveTitle(NAME);
  await page.goto(`${inner}/parts/desk`);
  await expect(theField(page)).toBeVisible();
  await theWayBack(page).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveTitle("The rooms · The office");
});

inTwo("when the link in the box has ended, the page stays as it was, and says whom to ask [system-map: parts/browser]", async ({ page, two }) => {
  const { outer, ends } = await two();
  await page.goto(outer);
  await ends();
  await theDoor(page).click();
  await expect(page.getByRole("alert").filter({ hasText: HAS_ENDED })).toBeInViewport();
  await expect(title(page)).toHaveText("The rooms");
  await expect(page.getByRole("article")).toContainText("Whoever books the rooms, in the front office.");
  await seesNothingWrong(page, "a link that has ended", NO_SKIPPING);
});

inTwo("when only the line is broken, it says that, and a second click tries it once more", async ({ browser, hub, two }) => {
  const { outer } = await two();
  const page = await (await browser.newContext()).newPage(); // a browser complains about such a line, too
  await page.goto(outer);
  await expect(page).toHaveTitle("The office");
  const heals = hub.break("before", 9, (_, path) => path.startsWith("/api/"));
  await theDoor(page).click();
  await expect(page.locator(".cannot")).toHaveText("The hub doesn't answer. Look whether you are online, and try it again in a moment.");
  await expect(title(page)).toHaveText("The rooms");
  heals();
  await lookInside(page).click();
  await expect(page).toHaveTitle(NAME);
  await page.context().close();
});

inTwo("whoever has typed something is asked before they leave, and it stays when they do", async ({ page, mine, two }) => {
  await two();
  const its = (await mine.all()).find(({ name }) => name === "The office")!;
  const toAsk = (await mine.newLink(its.address, { name: "To ask", mayAsk: true, until: null }))!;
  await page.goto(`${toAsk}/${WITH_ITS_OWN}`);
  await theField(page).pressSequentially("Who has the keys?");
  const asks = page.waitForEvent("dialog");
  await lookInside(page).click();
  const dialog = await asks;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
  await expect(theField(page)).toHaveValue("Who has the keys?");
  await expect(lookInside(page)).toBeVisible();
  await expect(page).toHaveTitle("The rooms · The office");
});

inTwo("only a link that leads where the box says can be clicked. Everything else that a stranger puts there isn't seen [system-map: arrows/open-this-link]", async ({ page, two }) => {
  const other = "6Tn4GkBybTYQUi2Vr2ZREa";
  for (const lies of [
    (link: string) => link.replace(/\/[^/#]+#/, `/${other}#`),
    (link: string) => link.replace(/^http:\/\/[^/]+/, "https://a-stranger.example"),
    (link: string) => `${link}~${link.split("#")[1]!}`,
    () => "javascript:alert(1)",
    () => "",
  ]) {
    const { outer } = await two(lies);
    await page.goto(outer);
    await theDoor(page).click();
    await expect(page.getByRole("article")).toContainText(NO_LINK);
    await expect(lookInside(page)).toHaveCount(0);
    expect(await page.locator("body").innerHTML()).not.toMatch(/a-stranger|javascript:/);
  }
});

inTwo("a map that stands in another hub opens nowhere from here, and the page says where it is", async ({ page, mine, hub }) => {
  const at = "https://maps.example/6Tn4GkBybTYQUi2Vr2ZREa";
  const { link } = await mine.send(await mine.newAddress(), "The office", { day: DAY, map: office(at), questions: {}, inside: { [WITH_ITS_OWN]: `${at}#${"7".repeat(22)}` } }, { instead: null });
  await page.goto(link!);
  await theDoor(page).click();
  await expect(page.getByRole("article")).toContainText("A map of its own, which somebody else keeps.");
  await expect(page.getByRole("article")).toContainText("It stands at maps.example, and from here nobody gets there. Ask whoever keeps it for a link.");
  await expect(page.getByRole("article").getByRole("button")).toHaveCount(0);
  expect(hub.heard.every(({ headers }) => !headers.host?.includes("maps.example"))).toBe(true);
});

inTwo("two maps that lead to each other: nothing opens by itself, and every way back leads where somebody was", async ({ page, mine, hub }) => {
  const [a, b] = [await mine.newAddress(), await mine.newAddress()];
  const sent = (at: string, name: string, inside?: string) => ({ day: DAY, map: office(`${hub.address}/${at}`, name), questions: {}, ...(inside && { inside: { [WITH_ITS_OWN]: inside } }) });
  const first = (await mine.send(a, "The office", sent(b, "The office"), { instead: null })).link!;
  const second = (await mine.send(b, "The other house", sent(a, "The other house", first), { instead: null })).link!;
  await mine.send(a, "The office", sent(b, "The office", second), { instead: 1 });

  await page.goto(first);
  await theDoor(page).click();
  await expect(page).toHaveTitle("The other house");
  await theDoor(page).click();
  await expect(page).toHaveTitle("The office");
  await page.getByRole("button", { name: "Back to The other house" }).click();
  await expect(page).toHaveTitle("The rooms · The other house");
  await theWayBack(page).click();
  await expect(page).toHaveTitle("The rooms · The office");
});

inTwo("another version of the outer map brings its own links, and the page that stands open uses those", async ({ page, mine, two }) => {
  const { outer, inner } = await two(() => "");
  await page.goto(outer);
  await theDoor(page).click();
  await expect(page.getByRole("article")).toContainText(NO_LINK);
  const its = (await mine.all()).find(({ name }) => name === "The office")!;
  await mine.send(its.address, "The office", { ...(await mine.get(its.address)), inside: { [WITH_ITS_OWN]: inner } }, { instead: 1 });
  await page.reload();
  await lookInside(page).click();
  await expect(page).toHaveTitle(NAME);
});

test("how to read this map says it, when a box has a map of its own", async ({ page, send }) => {
  const says = "Some boxes have a map of their own, which somebody else keeps.";
  const about = async (map: Record<string, string>) => {
    await page.goto(await send({ map }));
    await page.getByRole("link", { name: "How to read this map" }).click();
    return page.getByRole("article");
  };
  await expect(await about(office(itsMapOf("6Tn4GkBybTYQUi2Vr2ZREa")))).toContainText(says);
  await expect(await about(roomBooking)).not.toContainText(says);
});
