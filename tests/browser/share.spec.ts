// The button with which somebody gives the map to others. At a link it gives on that link, and nothing else of whoever presses it.

import type { Page } from "@playwright/test";
import { inOneFile, read } from "../../src/core/index.ts";
import { type Link, MAY, newKey, readLink, whatIsMine } from "../../src/links/index.ts";
import { openDoor } from "../../src/server/index.ts";
import { pretend } from "../a-project.ts";
import { canteen, roomBooking } from "../maps.ts";
import { everythingHeard, NAME, NO_SKIPPING, PAGE, rooms, test as plain } from "./a-link.ts";
import { expect, seesNothingWrong } from "./open.ts";

type Links = { address: string; toRead: string; toAsk: string; /** As the list of their own maps opens it. */ toOpen: string };
const test = plain.extend<{ sendsAll: () => Promise<Links> }>({
  sendsAll: async ({ mine, send }, use) =>
    use(async () => {
      const toRead = await send();
      const address = new URL(toRead).pathname.slice(1);
      return { address, toRead, toAsk: (await mine.usualLink(address, true))!, toOpen: (await mine.linkToOpen(address)).link };
    }),
});

const theButton = (page: Page) => page.getByRole("button", { name: "Share", exact: true });
const theWindow = (page: Page) => page.getByRole("dialog");
const title = (page: Page) => theWindow(page).getByRole("heading");
const press = (page: Page, name: string) => theWindow(page).getByRole("button", { name, exact: true }).click();
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const asISeeIt = (page: Page, how: string) => theWindow(page).getByRole("checkbox", { name: `They see it as I do now, ${how}.`, exact: true });
/** What they choose beside the map. */
async function sees(page: Page, { on = [], how }: { on?: string[]; how?: string }) {
  for (const name of on) await page.getByRole("switch", { name }).check();
  if (how) await page.getByRole("radio", { name: how }).check();
}
/** The picture, as far as somebody can choose how it looks. */
const looksNow = (page: Page) =>
  page.locator(".left .picture").evaluate((its) => ({
    junctions: its.querySelectorAll(".junction").length,
    signs: its.querySelectorAll(".changes text").length,
    dotted: its.querySelectorAll("a.dotted").length,
    colours: [...its.querySelectorAll<SVGElement>(".coloured > .box > rect, .coloured .slice")].map((e) => e.style.fill).join(" "),
  }));
const [COPIED, READS] = ["The link is copied", "Whoever has it can read the whole map, also when somebody passes it on."];

/** The phone's own list of ways to send something. Here it says what it was given, and "ends" is how it goes: somebody has sent it, has closed that list, or it doesn't open. */
const aPhonesList = (page: Page, ends: "sent" | "AbortError" | "NotAllowedError") =>
  page.addInitScript((ends) => {
    const given: unknown[] = [];
    Object.assign(window, { given });
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", { value: async (its: unknown) => (given.push(its), ends === "sent" ? undefined : Promise.reject(new DOMException("no", ends))) });
  }, ends);
const given = (page: Page) => page.evaluate(() => (window as unknown as { given: unknown[] }).given);

test.describe("at a link", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("one click copies the link, and says what whoever gets it can do [system-map: parts/browser, arrows/what-can-i-count-on-here]", async ({ page, send }) => {
    const link = await send();
    await page.goto(link);
    await theButton(page).click();
    await expect(title(page)).toHaveText(COPIED);
    await expect(title(page)).toBeFocused();
    await expect(theWindow(page).getByRole("paragraph")).toHaveText([READS]);
    await expect(theWindow(page).locator(".link")).toHaveText(link);
    expect(await clipboard(page)).toBe(link);
    await expect(theWindow(page).getByRole("button")).toHaveText(["Close"]); // nothing is open, so there is no other place
    await seesNothingWrong(page, "the window with the link", NO_SKIPPING);
    await press(page, "Close");
    await expect(theWindow(page)).toHaveCount(0);
    await expect(theButton(page)).toBeFocused();

    // what is open has a link of its own, for whoever wants to show exactly that
    await page.goto(`${link}/arrows/which-rooms-are-free`);
    await theButton(page).click();
    await expect(title(page)).toHaveText(COPIED);
    expect(await clipboard(page)).toBe(link);
    await press(page, 'Copy the link to "Which rooms are free?"');
    await expect(theWindow(page).getByRole("status")).toHaveText("Copied. It opens the map exactly there.");
    await expect(theWindow(page).locator(".link")).toHaveText(`${link}/arrows/which-rooms-are-free`);
    expect(await clipboard(page)).toBe(`${link}/arrows/which-rooms-are-free`);
    await press(page, "Close");
    await expect(page).toHaveURL(`${link}/arrows/which-rooms-are-free`);

    // Escape closes the window, and nothing under it
    await page.getByRole("button", { name: "How to read this map" }).click();
    await theButton(page).click();
    await expect(title(page)).toHaveText(COPIED);
    await page.keyboard.press("Escape");
    await expect(theWindow(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "How to read this map" })).toBeVisible();
  });

  test("it can say how they see the map, when they want that. Then it opens like that for everybody, and the other one doesn't [system-map: parts/browser, arrows/what-can-i-count-on-here]", async ({ page, send, hub, browser }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const link = await send({ map: canteen, questions: {} });
    await page.goto(`${link}/looks`);
    await sees(page, { on: ["Junctions", "Colours"], how: "Dotted lines" });
    const seen = await looksNow(page);
    expect(seen).toMatchObject({ junctions: 1, signs: 0, dotted: 5 });
    await theButton(page).click();
    await expect(title(page)).toHaveText(COPIED);
    expect(await clipboard(page)).toBe(link); // so far it says nothing of it
    const box = asISeeIt(page, "with junctions, dotted lines and colours");
    await expect(box).not.toBeChecked();
    await box.check();
    const other = `${link}?junctions=1&signs=lines&green=guests&pink=work&blue=money`;
    await expect(theWindow(page).getByRole("status").first()).toHaveText("Copied, with that.");
    expect([await clipboard(page), await theWindow(page).locator(".link").textContent()]).toEqual([other, other]);
    await seesNothingWrong(page, "a link that says how somebody sees the map", NO_SKIPPING);
    await box.uncheck();
    await expect(theWindow(page).getByRole("status").first()).toHaveText("Copied, without that.");
    expect(await clipboard(page)).toBe(link);
    await box.check();
    await expect.poll(() => clipboard(page)).toBe(other);
    await press(page, "Close");

    // the same goes for a place on the map
    await page.goto(`${link}/parts/queue`);
    await theButton(page).click();
    await press(page, 'Copy the link to "Queue"');
    await expect(theWindow(page).getByRole("status").last()).toHaveText("Copied. It opens the map exactly there.");
    expect(await clipboard(page)).toBe(`${link}/parts/queue`);
    await box.check();
    const there = other.replace("?", "/parts/queue?");
    await expect(theWindow(page).locator(".link")).toHaveText(there);
    await expect.poll(() => clipboard(page)).toBe(there);

    // somebody else likes to see it in another way. Only the link that says it changes that, and only as long as it is open
    const theirs = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    await theirs.goto(`${link}/looks`);
    await sees(theirs, { how: "Both" });
    const own = await looksNow(theirs);
    await theirs.goto("about:blank");
    await theirs.goto(other);
    await expect(theirs.locator(".left .picture svg")).toBeVisible();
    expect(await looksNow(theirs)).toEqual(seen);
    await theirs.goto(link); // in the same window
    await expect.poll(() => looksNow(theirs)).toEqual(own);
    await theirs.goto(there);
    await expect.poll(() => looksNow(theirs)).toEqual(seen);
    await expect(theirs.getByRole("heading", { level: 2, name: "Queue" })).toBeVisible();
    await theirs.goto("about:blank");
    await theirs.goto(link);
    await expect(theirs.locator(".left .picture svg")).toBeVisible();
    expect(await looksNow(theirs)).toEqual(own);
    await theirs.context().close();
    expect(everythingHeard(hub).filter((all) => /junction|signs|guests/i.test(all))).toEqual([]);
  });

  test("whoever has come with such a link gives on how they see it, without being asked", async ({ page, send }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const link = await send({ map: canteen, questions: {} });
    await page.goto(`${link}?signs=both`);
    await theButton(page).click();
    await expect(title(page)).toHaveText(COPIED);
    expect(await clipboard(page)).toBe(`${link}?signs=both`);
    await expect(asISeeIt(page, "with dotted lines")).toBeChecked();
    await press(page, "Close");
    await page.getByRole("button", { name: "How it looks" }).click();
    await sees(page, { on: ["Junctions"] });
    await theButton(page).click();
    await expect.poll(() => clipboard(page)).toBe(`${link}?junctions=1&signs=both`);
    await press(page, "Close");
    await page.getByRole("button", { name: "Plain again" }).click();
    await theButton(page).click();
    await expect.poll(() => clipboard(page)).toBe(link);
    await expect(theWindow(page).getByRole("checkbox")).toHaveCount(0);
  });

  test("on a computer it copies the link, also when the browser there has a list of ways to send something", async ({ page, send }) => {
    await aPhonesList(page, "sent");
    const link = await send();
    await page.goto(link);
    await theButton(page).click();
    await expect(title(page)).toHaveText(COPIED);
    expect([await clipboard(page), await given(page)]).toEqual([link, []]);
  });

  test("with a link to ask, it says that others can ask with it, too", async ({ page, sendsAll }) => {
    const { toAsk } = await sendsAll();
    await page.goto(toAsk);
    await theButton(page).click();
    await expect(theWindow(page)).toContainText("Whoever has it can read the whole map, and ask and answer there, also when somebody passes it on.");
    expect(await clipboard(page)).toBe(toAsk);
  });

  test("in a map that is there to try, it says that what others write stays with them", async ({ page, send }) => {
    await page.goto(await send({ toTry: true }));
    await theButton(page).click();
    await expect(theWindow(page)).toContainText("Whoever has it can read the whole map, and try to ask and answer there. That stays on their own page.");
  });

  test("whoever has opened their own map gives on the link to read, and never their own way in. They read how others can ask, too [system-map: parts/browser]", async ({ page, sendsAll }) => {
    const { address, toRead, toOpen } = await sendsAll();
    await page.goto(toOpen);
    await theButton(page).click();
    await expect(title(page)).toHaveText(COPIED);
    expect(await clipboard(page)).toBe(toRead);
    await expect(theWindow(page)).toContainText(READS);
    await expect(theWindow(page)).toContainText(`For a link with which they can also ask, press Share in the wiki on your own computer, or type this there: npx system-map-wiki links ${address.slice(0, 7)} --to-ask`);
    await seesNothingWrong(page, "the window of whoever keeps the map", NO_SKIPPING);
    await page.setViewportSize({ width: 320, height: 664 });
    expect(await theWindow(page).evaluate((its) => its.scrollWidth - its.clientWidth)).toBe(0); // nothing in it stands out at the side
  });

  test("whoever stands on the list and knows no link reads who can give one, and nothing is copied", async ({ page, hub, mine, sendsAll }) => {
    const { address } = await sendsAll();
    const marta = whatIsMine(newKey(), { address: hub.address });
    await marta.sayYes(readLink((await mine.invite(address, { name: "Marta", may: MAY.read | MAY.ask, from: "Anna", called: NAME, place: null }))!) as Link);
    await mine.people(address);
    await page.goto((await marta.linkToOpen(address)).link);
    await page.evaluate(() => navigator.clipboard.writeText("from before"));
    await theButton(page).click();
    await expect(title(page)).toHaveText("This window knows no link");
    await expect(theWindow(page)).toContainText("You have opened this map from your own list, and not with a link. Whoever keeps the map can give you one.");
    expect(await clipboard(page)).toBe("from before");
  });

  test("when the link has ended in the meantime, it copies nothing, and says so", async ({ page, mine, sendsAll }) => {
    const { address, toAsk } = await sendsAll();
    await page.clock.install();
    await page.goto(toAsk);
    await expect(theButton(page)).toBeVisible();
    await mine.endLink(address, (await mine.links(address)).find(({ link }) => link === toAsk)!.way, { withQuestions: false });
    await page.clock.fastForward(6_000);
    await expect(page.locator(".page")).toContainText("This link has ended");
    await page.evaluate(() => navigator.clipboard.writeText("from before"));
    await theButton(page).click();
    await expect(title(page)).toHaveText("This link has ended");
    await expect(theWindow(page)).toContainText("It opens nothing any more, so nothing was copied. Whoever has sent the map can give you a new one.");
    expect(await clipboard(page)).toBe("from before");
  });

  test("a browser that lets no page copy anything has the link marked", async ({ page, send }) => {
    const link = await send();
    await page.goto(link);
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error("Not here"));
      document.execCommand = () => false;
    });
    await theButton(page).click();
    await expect(title(page)).toHaveText("The link to this map");
    await expect(theWindow(page)).toContainText("This browser doesn't let a page copy anything. The link is marked, so you can copy it yourself.");
    expect(await page.evaluate(() => String(getSelection()))).toBe(link);
  });

  test("there is no such button where nobody has a link: at a map from a file, and at one that somebody has sent and the app has opened", async ({ page, hub }) => {
    const text = inOneFile({ day: "2026-12-28", map: roomBooking, questions: rooms }, { isWhole: true, meaning: read(roomBooking).map });
    await page.goto(`${hub.address}/open`);
    await page.evaluate((words) => navigator.clipboard.writeText(words), text);
    await page.keyboard.press("ControlOrMeta+V");
    await expect(page.getByRole("button", { name: "Copy AI" })).toBeVisible();
    await expect(theButton(page)).toHaveCount(0);

    const app = await openDoor({ files: pretend(roomBooking, rooms), today: () => "2026-12-30", sent: { day: "2026-12-28" }, page: PAGE, port: 47_970 });
    try {
      await page.goto(app.addresses[0]!);
      await expect(page.getByRole("button", { name: "Copy AI" })).toBeVisible();
      await expect(theButton(page)).toHaveCount(0);
    } finally {
      await page.goto("about:blank");
      await app.close();
    }
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 664 }, hasTouch: true, isMobile: true });

  test("the phone's own list of ways to send something opens with the link, and nothing else of ours [system-map: parts/browser]", async ({ page, send }) => {
    await aPhonesList(page, "sent");
    const link = await send();
    await page.goto(`${link}/parts/desk`);
    await theButton(page).tap();
    await expect.poll(() => given(page)).toEqual([{ title: NAME, url: link }]);
    await expect(theWindow(page)).toHaveCount(0);
  });

  test("when they have chosen how they see the map, they say first whether the link should say that [system-map: parts/browser]", async ({ page, send }) => {
    await aPhonesList(page, "sent");
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async (words: string) => void Object.assign(window, { copied: words }) } })); // on Windows this Safari writes on the clipboard of the whole computer
    const link = await send({ map: canteen, questions: {} });
    await page.goto(`${link}/looks`);
    await page.getByRole("radio", { name: "Dotted lines" }).tap();
    await theButton(page).tap();
    await expect(title(page)).toHaveText(COPIED);
    expect(await given(page)).toEqual([]);
    await asISeeIt(page, "with dotted lines").tap();
    await expect(theWindow(page).locator(".link")).toHaveText(`${link}?signs=lines`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await theWindow(page).getByRole("button", { name: "Send it" }).tap();
    await expect.poll(() => given(page)).toEqual([{ title: "A canteen at noon", url: `${link}?signs=lines` }]);

    // and whoever has come with a link that says it sends that one on at once
    await page.goto("about:blank");
    await page.goto(`${link}?signs=both`);
    await theButton(page).tap();
    await expect.poll(() => given(page)).toEqual([{ title: "A canteen at noon", url: `${link}?signs=both` }]);
    await expect(theWindow(page)).toHaveCount(0);
  });

  test("when somebody closes that list again, nothing happens", async ({ page, send }) => {
    await aPhonesList(page, "AbortError");
    await page.goto(await send());
    await theButton(page).tap();
    await expect.poll(async () => (await given(page)).length).toBe(1);
    await expect(theWindow(page)).toHaveCount(0);
  });

  test("when it doesn't open there, the link is copied", async ({ page, send }) => {
    await aPhonesList(page, "NotAllowedError");
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async (words: string) => void Object.assign(window, { copied: words }) } })); // on Windows this Safari writes on the clipboard of the whole computer
    const link = await send();
    await page.goto(link);
    await theButton(page).tap();
    await expect(title(page)).toHaveText(COPIED);
    expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(link);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await expect(theWindow(page).getByRole("button", { name: "Close" })).toBeInViewport({ ratio: 1 });
  });
});
