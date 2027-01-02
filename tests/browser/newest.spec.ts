// Somebody has the page open, and in the meantime the wiki, or the hub, becomes a newer one. Then the page makes room for the newer page, and nobody loses anything.

import { mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Page } from "@playwright/test";
import { openProject } from "../../src/files/index.ts";
import { openDoor } from "../../src/server/index.ts";
import { copyFolder, copyOf } from "../a-copy.ts";
import { aHub } from "../a-hub.ts";
import { but, roomBooking } from "../maps.ts";
import { NAME, PAGE, rooms, test as atAHub } from "./a-link.ts";
import { news, press, test as withComputers } from "./a-computer.ts";
import { expect, look, seesNothingWrong, test as plain, theField, theQuestion, watching } from "./open.ts";

const WAITS = "There is a newer version of this page. It comes as soon as you have sent or deleted what you have typed.";
const RULE = "- For a room and an hour there is one yes, also when two people ask in the same moment.";
const DESK = "parts/desk";

/** The built page in a folder of its own. "becomesNewer": everything that it says stays the same, and its files have other names, as after a change. The older ones are gone. */
function aPage(): { folder: string; becomesNewer: () => void; throwAway: () => void } {
  const folder = mkdtempSync(path.join(tmpdir(), "a page "));
  copyFolder(PAGE, folder);
  let nth = 1;
  return {
    folder,
    becomesNewer: () => {
      const assets = path.join(folder, "assets");
      nth++;
      const names = readdirSync(assets).filter((f) => /\.(?:js|css)$/.test(f));
      const next = (name: string) => name.replace(/(?:-newer\d+)?\.(js|css)$/, `-newer${nth}.$1`);
      const all = [...readdirSync(folder).filter((f) => f.endsWith(".html")).map((f) => path.join(folder, f)), ...names.map((f) => path.join(assets, f))];
      for (const file of all) writeFileSync(file, names.reduce((text, name) => text.replaceAll(name, next(name)), readFileSync(file, "utf8")));
      for (const name of names) renameSync(path.join(assets, name), path.join(assets, next(name)));
    },
    throwAway: () => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }),
  };
}
/** Which page stands in this window: the first one, or the one after it, and so on. */
const isNow = (page: Page, nth: number) => expect(page.locator("script[type=module]")).toHaveAttribute("src", nth > 1 ? new RegExp(`-newer${nth}\\.js$`) : /^(?!.*-newer)/);
/** Somebody sits there. What is written down here is gone as soon as the page is loaded anew. */
const marks = (page: Page) => page.evaluate(() => void Object.assign(window, { isStillTheSame: true }));
const isStillTheSame = (page: Page) => page.evaluate(() => "isStillTheSame" in window);

type Wiki = { folder: string; address: string; /** Somebody stops it, and starts it again. */ startsAgain: (page?: string) => Promise<void>; stops: () => Promise<void>; change: (file: string, from: string, to: string) => void };
const test = plain.extend<{ its: ReturnType<typeof aPage>; wiki: Wiki; watched: (page: Page) => void }>({
  its: async ({}, use) => {
    const its = aPage();
    await use(its);
    its.throwAway();
  },
  /** A wiki that runs in this program, with a page that can become a newer one. */
  wiki: async ({ its, from }, use) => {
    const { folder, throwAway } = copyOf(from);
    const open = (page: string, port?: number) => openDoor({ files: openProject(folder), today: () => "2026-12-31", page, ...(port && { port }) });
    let door = await open(its.folder, 47_900 + (process.pid % 90));
    const address = door.addresses[0]!;
    await use({
      folder,
      address,
      stops: () => door.close(),
      startsAgain: async (page = its.folder) => {
        await door.close();
        door = await open(page, Number(new URL(address).port));
        if (door.addresses[0] !== address) throw new Error("It has come up at another address.");
      },
      change: (file, from, to) => {
        const at = path.join(folder, "system-map", file);
        const text = readFileSync(at, "utf8");
        if (!text.includes(from)) throw new Error(`${file} has no ${from}`);
        writeFileSync(at, text.replace(from, to));
      },
    });
    await door.close();
    throwAway();
  },
  context: async ({ wiki: _, context }, use) => use(context),
  page: async ({ page }, use) => {
    page.removeAllListeners("console"); // the browser says each time that nobody answers, and that is what is tried here
    await use(page);
  },
});

test.describe("the wiki becomes a newer one", () => {
  test.use({ from: "examples/room-booking" });

  test("an open page does, too, and goes on from there [system-map: arrows/what-can-i-count-on-here, arrows/is-there-anything-new]", async ({ page, wiki, its }) => {
    await page.goto(`${wiki.address}/${DESK}?junctions=1`);
    await expect(page.locator("#title")).toHaveText("Desk");
    its.becomesNewer();
    await wiki.startsAgain();
    await isNow(page, 2);
    await expect(page.locator("#title")).toHaveText("Desk");
    await expect(page).toHaveURL(`${wiki.address}/${DESK}?junctions=1`);
    await marks(page);
    wiki.change(`${DESK}.md`, "# Desk", "# The desk");
    await expect(page.locator("#title")).toContainText("The desk");
    expect(await isStillTheSame(page)).toBe(true);
    its.becomesNewer();
    await wiki.startsAgain();
    await isNow(page, 3); // also the next time
    await expect(page.locator("#title")).toContainText("The desk");
  });

  test("when it is the same wiki that starts again, nothing on the page moves [system-map: arrows/is-there-anything-new]", async ({ page, wiki }) => {
    await page.goto(wiki.address);
    await expect(page.locator(".picture svg")).toBeVisible();
    await marks(page);
    await wiki.stops();
    await expect(page.getByRole("alert")).toContainText("System Map Wiki doesn't answer.");
    await wiki.startsAgain();
    await expect(page.getByRole("alert")).toBeEmpty();
    wiki.change("parts/bookings.md", RULE, "- One yes.");
    await expect(page.locator(".different summary")).toContainText("1 thing has changed");
    expect(await isStillTheSame(page)).toBe(true);
  });

  test("what somebody has typed comes first: the page waits until it is sent, and says so [system-map: arrows/what-can-i-count-on-here, parts/browser]", async ({ page, wiki, its }) => {
    await page.goto(`${wiki.address}/${DESK}`);
    await theField(page).fill("Who sits");
    its.becomesNewer();
    await wiki.startsAgain();
    await expect(page.getByRole("alert")).toHaveText(WAITS);
    await seesNothingWrong(page, "a page that waits");
    await theField(page).pressSequentially(" there?");
    await expect(theField(page)).toHaveValue("Who sits there?");
    await isNow(page, 1);
    await page.getByLabel("Asked by").fill("Marta");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await isNow(page, 2);
    await expect(theQuestion(page, "Who sits there?")).toBeVisible();
    await expect(page.getByRole("alert")).toBeEmpty();
    await expect(theField(page)).toHaveValue("");
  });

  test("so does a window that stands open in it [system-map: parts/browser]", async ({ page, wiki, its }) => {
    await page.goto(wiki.address);
    await page.getByRole("button", { name: "Copy AI" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await marks(page);
    its.becomesNewer();
    await wiki.startsAgain();
    await page.waitForResponse((r) => r.url().endsWith("/api/map") && r.status() === 200);
    await page.waitForResponse((r) => r.url().endsWith("/api/map"));
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.locator("[role=alert]")).toBeEmpty(); // nobody has typed anything, so nobody has to do something
    expect(await isStillTheSame(page)).toBe(true);
    await page.keyboard.press("Escape");
    await isNow(page, 2);
  });

  test("when something on the way still gives out the older page, it tries that once and no more [system-map: parts/browser]", async ({ page, wiki, its }) => {
    const older = readFileSync(path.join(its.folder, "index.html"), "utf8");
    let times = 0;
    await page.route(`${wiki.address}/`, (route) => (route.request().resourceType() === "document" ? (times++, route.fulfill({ body: older, contentType: "text/html" })) : route.continue()));
    const both = aPage(); // here the older files are still there, beside the newer ones
    try {
      both.becomesNewer();
      copyFolder(path.join(its.folder, "assets"), path.join(both.folder, "assets"));
      await page.goto(wiki.address);
      await expect(page.locator(".picture svg")).toBeVisible();
      await wiki.startsAgain(both.folder);
      await expect.poll(() => times).toBe(2);
      wiki.change("parts/bookings.md", RULE, "- One yes.");
      await expect(page.locator(".different summary")).toContainText("1 thing has changed");
      await expect(page.getByRole("alert")).toBeEmpty();
      wiki.change("parts/bookings.md", "- One yes.", "- Only one yes.");
      await page.waitForTimeout(2_500);
      expect(times).toBe(2);
      await isNow(page, 1);
    } finally {
      both.throwAway();
    }
  });

  test("a page that something else gives out in its place, such as a login, isn't a newer one [system-map: parts/browser]", async ({ page, wiki }) => {
    await page.goto(wiki.address);
    await expect(page.locator(".picture svg")).toBeVisible();
    await marks(page);
    let asked = 0;
    await page.route(`${wiki.address}/`, (route) => (asked++, route.fulfill({ body: '<title>Sign in</title><script src="/assets/index-login.js"></script>', contentType: "text/html" })));
    await wiki.startsAgain();
    await expect.poll(() => asked).toBe(1);
    wiki.change("parts/bookings.md", RULE, "- One yes.");
    await expect(page.locator(".different summary")).toContainText("1 thing has changed");
    expect(await isStillTheSame(page)).toBe(true);
  });
});

test.describe("on a large map", () => {
  test.use({ from: "examples/old-and-new" });
  /** How far each of these was moved: to the side, and down. Null: it isn't there yet. */
  const moved = (page: Page, ...of: string[]) => page.evaluate((of) => of.map((its) => document.querySelector(its)).map((its) => its && [its.scrollLeft, its.scrollTop].map(Math.round)), of);

  test("everybody stays where they were, also when they have moved the picture or the page [system-map: arrows/what-can-i-count-on-here]", async ({ page, wiki, its }) => {
    await page.setViewportSize({ width: 1000, height: 360 });
    await page.goto(wiki.address);
    await expect(page.locator(".picture svg")).toBeVisible();
    await page.evaluate(() => (document.querySelector(".left")!.scrollTo(0, 120), document.querySelector(".picture")!.scrollTo(60, 0), document.querySelector("article")!.scrollTo(0, 300)));
    const places = [".left", ".picture", "article"];
    expect(await moved(page, ...places)).toEqual([[0, 120], [60, 0], [0, 300]]);
    its.becomesNewer();
    await wiki.startsAgain();
    await isNow(page, 2);
    await expect.poll(() => moved(page, ...places)).toEqual([[0, 120], [60, 0], [0, 300]]);
    await page.reload(); // and whoever loads it themselves begins at the top again
    await expect(page.locator(".picture svg")).toBeVisible();
    expect(await moved(page, ...places)).toEqual([[0, 0], [0, 0], [0, 0]]);

    await page.setViewportSize({ width: 800, height: 400 }); // there the page stands under the map, and all of it moves together
    await page.evaluate(() => document.documentElement.scrollTo(0, 500));
    its.becomesNewer();
    await wiki.startsAgain();
    await isNow(page, 3);
    await expect.poll(() => moved(page, "html")).toEqual([[0, 500]]);
  });

  test("what somebody looks for in the list comes first [system-map: parts/browser]", async ({ page, wiki, its }) => {
    await page.goto(wiki.address);
    await look(page, "List");
    await page.getByRole("searchbox").fill("order");
    await expect(page.locator(".found")).toBeVisible();
    its.becomesNewer();
    await wiki.startsAgain();
    await expect(page.getByRole("alert")).toHaveText(WAITS);
    await expect(page.getByRole("searchbox")).toHaveValue("order");
    await isNow(page, 1);
    await page.getByRole("searchbox").fill("");
    await isNow(page, 2);
    await expect(page.getByRole("searchbox")).toBeVisible(); // it is still the list that they see
  });
});

const atALink = atAHub.extend<{ its: ReturnType<typeof aPage> }>({
  its: async ({}, use) => {
    const its = aPage();
    await use(its);
    its.throwAway();
  },
  hub: async ({ its }, use) => {
    const hub = await aHub({ page: its.folder });
    await use(hub);
    await hub.close();
  },
  watched: watching,
  page: async ({ page }, use) => {
    await page.clock.install({ time: new Date("2026-12-31T10:00:00") });
    await use(page);
  },
});
const OTHER = { map: but(roomBooking, "parts/desk.md", "# Desk", "# The desk"), day: "2026-12-30", questions: rooms };

atALink.describe("the hub becomes a newer one", () => {
  const addressOf = (link: string) => new URL(link).pathname.slice(1);

  atALink("with a link to ask, a new version of the map comes with the newer page, and nobody reads that a part is missing [system-map: arrows/what-can-i-count-on-here]", async ({ page, mine, send, its }) => {
    const address = addressOf(await send());
    await page.goto(`${await mine.usualLink(address, true)}/${DESK}`);
    await expect(theField(page)).toBeVisible();
    its.becomesNewer();
    await mine.send(address, NAME, OTHER, { instead: 1 });
    await page.clock.fastForward(6_000);
    await expect(page.locator("#title")).toHaveText("The desk");
    await isNow(page, 2);
    await expect(page.getByRole("alert")).toBeEmpty();
  });

  atALink("it asks for a newer page once in an hour, as long as somebody is there [system-map: arrows/what-can-i-count-on-here]", async ({ page, mine, send }) => {
    const address = addressOf(await send());
    await page.goto((await mine.usualLink(address, true))!);
    await expect(page.locator(".picture svg")).toBeVisible();
    let times = 0;
    page.on("request", (r) => r.resourceType() === "fetch" && new URL(r.url()).pathname === `/${address}` && times++);
    for (let nth = 1; nth <= 31; nth++) {
      await page.mouse.move(10 * nth, 200);
      await page.clock.fastForward("05:00");
      await page.waitForTimeout(30);
    }
    expect(times).toBe(2);
  });

  atALink("as long as something typed stands there, the page waits, and the map stays as it was [system-map: arrows/what-can-i-count-on-here]", async ({ page, mine, send, its }) => {
    const address = addressOf(await send());
    await page.goto(`${await mine.usualLink(address, true)}/${DESK}`);
    await theField(page).fill("Who sits there?");
    its.becomesNewer();
    await mine.send(address, NAME, OTHER, { instead: 1 });
    await page.clock.fastForward(6_000);
    await expect(page.getByRole("alert")).toHaveText(WAITS);
    await expect(page.locator("#title")).toHaveText("Desk");
    await page.getByLabel("Asked by").fill("Marta");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await isNow(page, 2);
    await expect(page.locator("#title")).toContainText("The desk");
    await expect(theQuestion(page, "Who sits there?")).toBeVisible();
  });

  atALink("with a link only to read, whoever comes back after an hour sees the newest version, and the newest page [system-map: arrows/what-can-i-count-on-here]", async ({ page, mine, send, its }) => {
    const link = await send();
    await page.goto(`${link}/${DESK}`);
    await expect(page.locator("#title")).toHaveText("Desk");
    await marks(page);
    await mine.send(addressOf(link), NAME, OTHER, { instead: 1 });
    const comesBack = () => page.evaluate(() => void window.dispatchEvent(new Event("focus")));
    await page.clock.fastForward("50:00");
    await comesBack();
    await page.waitForTimeout(300);
    await expect(page.locator("#title")).toHaveText("Desk"); // that was no hour
    await page.clock.fastForward("01:01:00");
    await comesBack();
    await expect(page.locator("#title")).toHaveText("The desk");
    expect(await isStillTheSame(page)).toBe(true); // it is the same page, and only the map is another one

    its.becomesNewer();
    await page.clock.fastForward("01:01:00");
    await comesBack();
    await isNow(page, 2);
    await expect(page.locator("#title")).toHaveText("The desk");
  });

  atALink("whoever comes back after an hour and isn't online keeps the map that they have [system-map: arrows/what-can-i-count-on-here]", async ({ page, context, mine, send }) => {
    page.removeAllListeners("console"); // the browser says each time that nobody answers
    const link = await send();
    await page.goto(`${link}/${DESK}`);
    await expect(page.locator("#title")).toHaveText("Desk");
    await marks(page);
    await mine.send(addressOf(link), NAME, OTHER, { instead: 1 });
    await context.setOffline(true);
    const asked = page.waitForEvent("requestfailed");
    await page.clock.fastForward("01:01:00");
    await page.evaluate(() => void window.dispatchEvent(new Event("focus")));
    await asked;
    await page.waitForTimeout(300);
    await expect(page.locator("#title")).toHaveText("Desk");
    expect(await isStillTheSame(page)).toBe(true);
    await expect(page.getByRole("alert")).toBeEmpty();
  });

  atALink("a map that is there to try stays with everything that somebody has asked on it [system-map: parts/browser]", async ({ page, send, its }) => {
    await page.goto(`${await send({ toTry: true })}/${DESK}`);
    await theField(page).fill("Who sits there?");
    await page.getByLabel("Asked by").fill("Marta");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(theQuestion(page, "Who sits there?")).toBeVisible();
    its.becomesNewer();
    await page.clock.fastForward("01:01:00");
    await page.evaluate(() => void window.dispatchEvent(new Event("focus")));
    await page.waitForTimeout(500);
    await expect(theQuestion(page, "Who sits there?")).toBeVisible();
    await isNow(page, 1);
  });
});

const atTheirMaps = withComputers.extend<{ its: ReturnType<typeof aPage> }>({
  its: async ({}, use) => {
    const its = aPage();
    await use(its);
    its.throwAway();
  },
  hub: async ({ its }, use) => {
    const hub = await aHub({ page: its.folder });
    await use(hub);
    await hub.close();
  },
});

atTheirMaps("the page with all maps of somebody does, too, after an hour, as long as they have typed nothing there [system-map: arrows/what-can-i-count-on-here]", async ({ page, aComputer, sends, its }) => {
  const anna = aComputer();
  const { said } = await anna.types(["people", await sends(anna), "--invite", "Marta", "--from", "Anna", "--may", "ask"]).ends;
  await page.clock.install({ time: new Date("2026-12-31T10:00:00") });
  await page.goto(/http\S+#\S+/.exec(said)![0]);
  await press(page, "Say yes in this browser");
  await expect(news(page).first()).toContainText("You are on the list of");
  const maps = page.getByRole("list").getByRole("button");
  await expect(maps).toHaveText([NAME]);
  its.becomesNewer();
  let times = 0;
  page.on("request", (r) => r.resourceType() === "fetch" && new URL(r.url()).pathname === "/my" && times++);
  const minutes = async (many: number) => {
    await page.mouse.move(200, 10 + many);
    await page.clock.fastForward(many * 60_000);
    await page.waitForTimeout(300);
  };
  await minutes(4);
  await press(page, "Show it");
  const field = page.getByLabel("When you have it, look there, and type its last 4 letters");
  await field.fill("ABCD");
  await minutes(59);
  await page.mouse.move(300, 300); // somebody comes back to what they have typed
  await page.waitForTimeout(300);
  await expect(field).toHaveValue("ABCD");
  expect(times).toBe(0);
  await isNow(page, 1);
  await field.fill("");
  await minutes(2);
  await isNow(page, 2);
  await expect(maps).toHaveText([NAME]);
});
