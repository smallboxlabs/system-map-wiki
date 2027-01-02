// The window behind the button Share, in the wiki on somebody's own computer. The wiki runs here in the same program, so what would open in their own browser opens in the one of
// the test, and never on this computer.

import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Page } from "@playwright/test";
import { run } from "../../src/commands/run.ts";
import { sharing } from "../../src/commands/share.ts";
import { openProject } from "../../src/files/index.ts";
import { newKey, textOfKey } from "../../src/links/index.ts";
import { openDoor } from "../../src/server/index.ts";
import { copyOf } from "../a-copy.ts";
import { aHub, type Hub } from "../a-hub.ts";
import { fits } from "./a-computer.ts";
import { PAGE, test as plain } from "./a-link.ts";
import { expect, seesNothingWrong } from "./open.ts";

const NAME = "An example: booking a meeting room";
const [SEND, NEW_VERSION] = ["Send it, and get a link", "Send the new version"];
const INSIDE = 'They can also look inside "The rooms", because a link lies there.';
type Wiki = { folder: string; /** Changes a file of its map, as a colleague does. */ change: (file: string, from: string, to: string) => void; /** Somebody presses Share there, and this is the window that opens. */ share: () => Promise<Page>; types: (...args: string[]) => Promise<string>; close: () => Promise<void> };

const test = plain.extend<{ hub: Hub; wiki: Wiki }>({
  hub: async ({}, use) => {
    const hub = await aHub({ page: PAGE });
    await use(hub);
    await hub.close();
  },
  /** The wiki of their project stands open in this page. They have sent something before, so this computer has a key of theirs. */
  wiki: async ({ hub, context, page, watched }, use) => {
    const { folder, throwAway } = copyOf("examples/room-booking");
    const home = realpathSync.native(mkdtempSync(path.join(tmpdir(), "somebody's home ")));
    writeFileSync(path.join(home, ".system-map-wiki-key.json"), textOfKey(newKey(), hub.address));
    const around = { folder, home, today: () => "2026-12-31", paste: async () => "" };
    const browse = async (address: string) => {
      const window = await context.newPage();
      watched(window);
      await window.goto(address);
    };
    const silent = { say: () => {}, complain: () => {} };
    const files = openProject(folder);
    const door = await openDoor({ files, today: around.today, page: PAGE, share: sharing(files, { ...around, ...silent, browse, window: { grace: 50 } }) });
    await page.goto(door.addresses[0]!);
    await use({
      folder,
      change: (file, from, to) => {
        const at = path.join(folder, "system-map", file);
        const text = readFileSync(at, "utf8");
        if (!text.includes(from)) throw new Error(`${file} has no ${from}`);
        writeFileSync(at, text.replace(from, to));
      },
      share: async () => {
        const opens = context.waitForEvent("page");
        await theButton(page).click();
        return opens;
      },
      types: async (...args) => {
        const said: string[] = [];
        const status = await run(args, { ...around, say: (t) => void said.push(t), complain: (t) => void said.push(t) });
        if (status !== 0) throw new Error(said.join("\n"));
        return said.join("\n");
      },
      close: () => door.close(),
    });
    await door.close();
    throwAway();
    rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  },
});

const theButton = (page: Page) => page.getByRole("button", { name: "Share", exact: true });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const status = (page: Page) => page.locator("main > [role=status]");
const section = (page: Page, title: string) => page.locator("section", { has: page.getByRole("heading", { name: title, exact: true }) });
const fact = (page: Page, name: string) => page.locator("dl > div", { hasText: name }).locator("dd");
const part = (page: Page, title: string) => page.locator("details", { has: page.getByRole("heading", { name: title }) });

test("one click opens the window, one more sends the map, and then the link opens it [system-map: parts/browser, parts/commands, arrows/open-the-wiki]", async ({ page, hub, wiki, context, watched }) => {
  const window = await wiki.share();
  await expect(window.getByRole("heading", { level: 1 })).toHaveText(`Share "${NAME}"`);
  await expect(fact(window, "In it")).toHaveText("6 parts, 4 arrows, 1 event, 3 explained words and 2 questions");
  await expect(fact(window, "Who is named")).toContainText("the office manager");
  await expect(window.getByRole("heading", { name: "The link to read", exact: true })).toHaveCount(0);
  await seesNothingWrong(window, "what would go");
  expect(hub.there.size).toBe(0); // so far nothing has gone

  await press(window, SEND);
  await expect(status(window)).toContainText("The map stands there now.");
  await expect(status(window)).toBeFocused();
  await expect(window.getByRole("heading", { name: "What would go" })).toHaveCount(0);
  const link = (await section(window, "The link to read").locator(".link").textContent())!;
  await seesNothingWrong(window, "the links");

  const theirs = await context.newPage();
  watched(theirs);
  await theirs.goto(link);
  await expect(theirs).toHaveTitle(new RegExp(NAME));
  await expect(theButton(page)).toBeEnabled(); // and the wiki stays as it was
});

test("the link is copied, and a second one lets people ask, too [system-map: parts/browser, arrows/open-the-wiki]", async ({ wiki, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const window = await wiki.share();
  await press(window, SEND);
  const link = await section(window, "The link to read").locator(".link").textContent();
  await press(window, "Copy the link to read");
  await expect(section(window, "The link to read").getByRole("status")).toHaveText("Copied.");
  expect(await window.evaluate(() => navigator.clipboard.readText())).toBe(link);

  const toAsk = section(window, "The link to read and ask");
  await press(window, "Make this link: the link to read and ask");
  await expect(toAsk.locator(".link")).toBeFocused();
  const other = await toAsk.locator(".link").textContent();
  expect(other).not.toBe(link);
  await press(window, "Copy the link to read and ask");
  expect(await window.evaluate(() => navigator.clipboard.readText())).toBe(other);
  await seesNothingWrong(window, "both links");

  // the next time both stand there at once, and nothing has to go
  await window.close();
  const again = await wiki.share();
  await expect(again.getByText("Everybody who has a link to it sees the map as it is here: version 1, sent on 31 December 2026.")).toBeVisible();
  await expect(again.locator(".link")).toHaveText([link!, other!]);
  await expect(again.getByRole("button", { name: SEND })).toHaveCount(0);
  await part(again, "End a link, or take the map back").locator("summary").click();
  await expect(part(again, "End a link, or take the map back")).toContainText(`npx system-map-wiki take-back ${new URL(link!).pathname.slice(1, 8)}`);
  await seesNothingWrong(again, "when nothing is different");
});

test("the links can say how they saw the map when they pressed Share [system-map: parts/browser, arrows/open-the-wiki]", async ({ page, wiki, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const plain = await wiki.share();
  await press(plain, SEND);
  await expect(plain.locator(".link")).toHaveCount(1);
  await expect(plain.getByRole("checkbox")).toHaveCount(0); // they see it as everybody does
  const link = (await plain.locator(".link").textContent())!;
  await plain.close();

  await page.getByRole("button", { name: "How it looks" }).click();
  await page.getByRole("switch", { name: "Junctions" }).check();
  const window = await wiki.share();
  const box = window.getByRole("checkbox", { name: "They see it as I do now, with junctions.", exact: true });
  await expect(box).not.toBeChecked();
  await expect(window.locator(".link")).toHaveText(link);
  await press(window, "Copy the link to read");
  await expect(section(window, "The link to read").getByRole("status")).toHaveText("Copied.");
  await box.check();
  await expect(window.locator(".link")).toHaveText(`${link}?junctions=1`);
  await expect(section(window, "The link to read").getByRole("status")).toHaveText(""); // what they have copied is another one
  await seesNothingWrong(window, "links that say how somebody sees the map");
  await press(window, "Copy the link to read");
  expect(await window.evaluate(() => navigator.clipboard.readText())).toBe(`${link}?junctions=1`);
  await press(window, "Make this link: the link to read and ask");
  await expect(section(window, "The link to read and ask").locator(".link")).toHaveText(/#\w{22}\?junctions=1$/); // and every other one there says it, too

  const theirs = await context.newPage();
  await theirs.goto(`${link}?junctions=1`);
  await expect(theirs.locator(".picture .junction")).toHaveCount(1);
});

test("when people have to sign in first, when they can look inside a box, and when somebody can't make links to this map, it says so [system-map: parts/browser]", async ({ wiki, context }) => {
  const window = await wiki.share();
  await press(window, SEND);
  await expect(window.getByRole("button", { name: "Make this link: the link to read and ask" })).toBeVisible();
  await expect(window.locator("main")).not.toContainText("sign in");
  await expect(window.locator("main")).not.toContainText("look inside");
  await expect(part(window, "End a link, or take the map back")).toContainText("To see all links,");
  await expect(part(window, "End a link, or take the map back")).not.toContainText("Others can have made more.");

  // as the app answers somebody who is on the list and can change this map, when it asks for the login of a company
  await context.route("**/you/look", async (route) => {
    const response = await route.fetch();
    const its = (await response.json()) as { links: object };
    await route.fulfill({ response, json: { ...its, links: { ...its.links, signIn: "login.example.com", inside: INSIDE, canMake: false, seesAll: false } } });
  });
  const again = await wiki.share();
  const more = `${INSIDE} Before the map opens, they have to sign in at login.example.com.`;
  await expect(section(again, "The link to read")).toContainText(`Whoever has it can read the whole map, also when somebody passes it on. ${more}`);
  await expect(section(again, "The link to read and ask")).toContainText(`and reads what others have asked and answered. ${more}`);
  await expect(section(again, "The link to read and ask")).toContainText("You can't see whether there is one, and you can't make one. Whoever looks after the list of this map can give you one, or allow you to make your own.");
  await expect(part(again, "End a link, or take the map back")).toContainText("Here you see only the links that you have made. Others can have made more.");
  await expect(part(again, "End a link, or take the map back")).toContainText("To see your links,");
  await expect(again.getByRole("button", { name: /^Make this link/ })).toHaveCount(0);
});

test("a click counts for what they have seen. What has changed since then they see first, and the same link shows the new version [system-map: parts/commands, arrows/open-the-wiki]", async ({ wiki, hub }) => {
  const window = await wiki.share();
  await expect(fact(window, "In it")).toBeVisible();
  wiki.change("parts/desk.md", "# ", "# New ");
  await press(window, SEND);
  await expect(status(window)).toHaveText("Something is different than what you have seen here. So nothing was sent, and this is how it would go now.");
  await expect(status(window)).toBeFocused();
  expect(hub.there.size).toBe(0);
  await press(window, SEND);
  await expect(status(window)).toContainText("The map stands there now.");
  const link = await section(window, "The link to read").locator(".link").textContent();
  await window.close();

  wiki.change("parts/desk.md", "# New ", "# Newest ");
  const later = await wiki.share();
  await expect(section(later, "What would go")).toContainText("This takes the place of what you have sent before");
  await expect(section(later, "The link to read").locator(".link")).toHaveText(link!); // it is there before, too
  await press(later, NEW_VERSION);
  await expect(status(later)).toHaveText("Version 2 stands there now, for everybody who has a link to it.");
  await expect(section(later, "The link to read").locator(".link")).toHaveText(link!);
});

test("they choose what goes along of the questions, also when nothing else is different [system-map: parts/commands, arrows/open-the-wiki]", async ({ wiki }) => {
  const window = await wiki.share();
  const choice = (name: string) => window.getByRole("radio", { name });
  await expect(choice("The questions, without names and answers")).toBeChecked();
  await expect(fact(window, "What stays here")).toContainText("what people have answered");
  await choice("The questions, with who has asked them").check();
  await expect(fact(window, "What stays here")).toHaveText("the instructions for whoever keeps the map");
  await choice("No questions").check();
  await expect(fact(window, "In it")).toContainText("0 questions");
  await press(window, SEND);
  await expect(status(window)).toContainText("The map stands there now.");
  await part(window, "What goes along of the questions").locator("summary").click();
  await expect(choice("No questions")).toBeChecked(); // as they have sent it
  await choice("The questions, without names and answers").check();
  await expect(fact(window, "In it")).toContainText("2 questions");
  await press(window, NEW_VERSION);
  await expect(status(window)).toContainText("Version 2 stands there now");
});

test("when nothing can go, it says why, and looks again [system-map: parts/browser, arrows/open-the-wiki]", async ({ wiki, hub }) => {
  wiki.change("parts/desk.md", "responsible for:", "responsibel for:");
  const window = await wiki.share();
  const no = section(window, "It can't go now");
  await expect(no).toContainText("wrong, so it isn't sent");
  await expect(no.locator("code")).toHaveText("npx system-map-wiki check");
  await expect(window.getByRole("button")).toHaveText(["Try it again"]);
  await seesNothingWrong(window, "with a mistake on the map");
  wiki.change("parts/desk.md", "responsibel for:", "responsible for:");
  await press(window, "Try it again");
  await expect(section(window, "What would go")).toBeVisible();

  hub.close(); // and now they aren't online
  await press(window, SEND);
  await expect(window.getByRole("alert")).toContainText("The hub doesn't answer.");
  await expect(window.getByRole("button", { name: SEND })).toBeVisible();
});

test("the window is over when the wiki is closed, and shows no link any more [system-map: parts/server, arrows/open-the-wiki]", async ({ wiki, page }) => {
  const window = await wiki.share();
  await press(window, SEND);
  await expect(window.locator(".link")).toHaveCount(1);
  const newer = await wiki.share(); // there is one at a time
  await expect(newer.getByRole("heading", { level: 1 })).toHaveText(`Share "${NAME}"`);
  await expect(window.locator("main")).toHaveText("Share this mapThis window is over, and shows nothing any more. To open it again, press Share in the wiki.");
  await expect(theButton(page)).toBeEnabled();
});

test.describe("on a narrow window", () => {
  test.use({ viewport: { width: 390, height: 700 } });
  test("all of it fits, also on a phone [system-map: parts/browser]", async ({ wiki }) => {
    const window = await wiki.share();
    await expect(fact(window, "In it")).toBeVisible();
    await fits(window);
    await press(window, SEND);
    await expect(window.locator(".link")).toHaveCount(1);
    await fits(window);
    await part(window, "End a link, or take the map back").locator("summary").click();
    await fits(window);
  });
});

test("without a browser the wiki says what to type, and where nobody can send the map there is no button [system-map: parts/browser, parts/server, arrows/is-there-anything-new]", async ({ page, wiki }) => {
  await page.route("**/api/share", (route) => route.fulfill({ status: 503, json: { cannot: "No window has opened, so nothing was sent. To send the map from a terminal, type this in its folder: npx system-map-wiki link" } }));
  await theButton(page).click();
  const says = page.getByRole("dialog");
  await expect(says.getByRole("heading")).toHaveText("No window has opened");
  await expect(says.getByRole("heading")).toBeFocused();
  await expect(says.locator("code")).toHaveText("npx system-map-wiki link");
  await seesNothingWrong(page, "without a window");
  await page.keyboard.press("Escape");
  await expect(says).toHaveCount(0);
  await expect(theButton(page)).toBeFocused();

  const files = openProject(wiki.folder);
  const shared = await openDoor({ files, today: () => "2026-12-31", page: PAGE, shared: true, port: 0 });
  try {
    await page.goto(shared.addresses[0]!);
    await expect(page.getByRole("button", { name: "Copy for AI" }).or(page.getByRole("button", { name: /^Copy/ }))).toBeVisible();
    await expect(theButton(page)).toHaveCount(0);
  } finally {
    await page.goto("about:blank");
    await shared.close();
  }
});
