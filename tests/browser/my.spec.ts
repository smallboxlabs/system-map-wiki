// Somebody connects their phone, and all of their maps stand there. Two browsers take part: the one at their computer, with the window that a command has opened,
// and the one on their phone, with a page of the hub.

import { type Browser, devices, type Page } from "@playwright/test";
import { codeToScan, readKey, whatIsMine } from "../../src/links/index.ts";
import { aLogin, CLIENT } from "../a-company-login.ts";
import { inDays } from "../days.ts";
import { office, WITH_ITS_OWN } from "../inside.ts";
import { type Computer, fits, keptIn, NAME, news, part, press, test } from "./a-computer.ts";
import { expect, seesNothingWrong, theField } from "./open.ts";

const TITLE = "Your phone, and other browsers";
const IPHONE = "Safari on an iPhone";
const GOES_BY = { timeout: 20_000 }; // the page of a phone looks every few seconds
const FIELD = "An invitation, a link from your computer, or your spare key";

/** A phone of its own, with nothing in it. */
async function aPhone(browser: Browser, watched: (page: Page) => void): Promise<Page> {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["iPhone 13"];
  const page = await (await browser.newContext({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch })).newPage();
  watched(page);
  return page;
}
const theLink = (page: Page) => part(page, TITLE).locator(".key code");
const theNumber = (phone: Page) => phone.locator(".number code");
const theirMaps = (phone: Page) => phone.getByRole("list").getByRole("button");
const say = (phone: Page) => phone.getByRole("status").first();
/** They sit at their computer, and it shows a code. */
async function showsACode(page: Page, by: Computer) {
  const { ends } = by.types(["me"], { page });
  await page.getByRole("heading", { name: TITLE }).click();
  await press(page, "Connect a browser");
  await expect(theLink(page)).toBeFocused();
  return { ends, link: (await theLink(page).textContent())! };
}
/** They have it in their hand, and type its number at their computer. */
async function connects(page: Page, phone: Page, link: string) {
  await phone.goto(link);
  await press(phone, "Connect this browser");
  await expect(theNumber(phone)).toHaveText(/^\d{3} \d{3}$/);
  await expect(part(page, TITLE)).toContainText(`${IPHONE} has opened it, and shows a number with six digits.`, GOES_BY);
  await page.getByLabel("The number that your browser shows").fill((await theNumber(phone).textContent())!);
  await press(page, "Connect it");
  await expect(news(page)).toHaveText(`${IPHONE} is connected. All of your maps stand there now.`);
}

test("they scan a code, type a number, and all of their maps stand on a phone [system-map: parts/browser, parts/links, arrows/keep-this-locked-map]", async ({ page, browser, watched, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends, link } = await showsACode(page, patrick);
  expect(link).toMatch(/\/my#[1-9A-HJ-NP-Za-km-z]{44}$/);
  const squares = codeToScan(link);
  const code = page.getByRole("img", { name: "A code for the camera of a phone." });
  await expect(code).toHaveAttribute("viewBox", `0 0 ${squares.length + 8} ${squares.length + 8}`);
  expect((await code.locator("path").last().getAttribute("d"))!.split("M").length - 1).toBe(squares.flat().filter(Boolean).length);
  await seesNothingWrong(page, "a code");

  const phone = await aPhone(browser, watched);
  await phone.goto(link);
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("Your maps");
  await expect(phone.locator("main")).toContainText("Do that only with a code from your own computer, and only in a browser that nobody else uses.");
  await expect(phone.locator("main")).toContainText('On your home screen it stays. For that, tap Share and "Add to Home Screen" now, and connect it there.');
  expect(phone.url()).toBe(link); // and there it takes the whole address along
  await seesNothingWrong(phone, "before a click");
  await press(phone, "Connect this browser");
  await expect(theNumber(phone)).toHaveText(/^\d{3} \d{3}$/);
  expect(phone.url()).toBe(link.split("#")[0]);
  await seesNothingWrong(phone, "with a number");

  const number = (await theNumber(phone).textContent())!;
  const field = page.getByLabel("The number that your browser shows");
  await expect(field).toBeFocused(GOES_BY);
  await expect(part(page, TITLE)).toContainText("When your own browser shows no number, somebody else was faster. Then type nothing, and close this window.");
  await expect(page.locator("body")).not.toContainText(number);
  await field.fill(number.startsWith("9") ? "000 000" : "999 999");
  await field.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("That isn't the number which that browser shows. Look at it once more.");
  await seesNothingWrong(page, "with another number");
  await field.fill(number);
  await field.press("Enter");
  await expect(news(page)).toHaveText(`${IPHONE} is connected. All of your maps stand there now.`);
  await expect(part(page, TITLE)).toContainText(`${IPHONE}, connected on 31 December 2026`);
  await seesNothingWrong(page, "with a phone");

  await expect(theirMaps(phone)).toHaveText([NAME], GOES_BY);
  await seesNothingWrong(phone, "with a map");
  await fits(phone);
  expect(await phone.locator("main").innerHTML()).not.toContain("#~"); // and what opens a map can't be taken along
  await theirMaps(phone).click();
  await expect(phone).toHaveTitle(new RegExp(NAME));
  expect(phone.url()).not.toContain("~");
  await phone.goBack();
  await expect(theirMaps(phone)).toHaveText([NAME]);

  await page.close();
  const { status, said } = await ends;
  expect([status, said.includes(link.split("#")[1]!), said.includes(number.replace(" ", ""))]).toEqual([0, false, false]);
  await phone.context().close();
});

test("the phone follows what they do on their computer, and says what others have asked, on a phone [system-map: parts/links]", async ({ page, browser, watched, aComputer, sends }) => {
  const [patrick, marta] = [aComputer(), aComputer()];
  const first = await sends(patrick);
  const { ends, link } = await showsACode(page, patrick);
  const phone = await aPhone(browser, watched);
  await connects(page, phone, link);
  await page.close();
  await ends;
  await expect(theirMaps(phone)).toHaveText([NAME], GOES_BY);

  // somebody asks at a link, from a page of their own
  const [toAsk] = /http\S+/.exec((await patrick.types(["links", first, "--to-ask"]).ends).said)!;
  const reader = await (await browser.newContext()).newPage();
  watched(reader);
  await reader.goto(`${toAsk}/parts/desk`);
  await theField(reader).fill("Who sits there at night?");
  await reader.getByLabel("Asked by").fill("Ben");
  await press(reader, "Ask");
  await expect(reader.getByRole("status")).toContainText("Saved, and everybody who can ask here can read it.");
  await reader.context().close();
  await phone.reload();
  await expect(theirMaps(phone)).toHaveText([`${NAME}1 question, 1 new`]);
  await seesNothingWrong(phone, "with a question");

  // a second map, and one of somebody else
  await sends(patrick);
  const others = await sends(marta);
  const { said } = await marta.types(["people", others, "--invite", "Patrick", "--from", "Marta"]).ends;
  await patrick.types(["open", "--yes"], { pastes: /http\S+#\S+/.exec(said)![0] }).ends;
  await phone.reload();
  await expect(theirMaps(phone)).toHaveCount(3);
  await theirMaps(phone).first().click();
  await expect(phone).toHaveTitle(new RegExp(NAME));
  await phone.goBack();

  // she takes him off, and his phone says so. As soon as his computer has looked, it is gone
  await marta.types(["people", others, "--end", "Patrick", "--yes"]).ends;
  await phone.reload();
  await expect(theirMaps(phone)).toHaveCount(2);
  await expect(phone.getByRole("listitem").filter({ hasText: "It doesn't open here right now. When you look at your maps on your computer, it does again." })).toHaveCount(1);
  await seesNothingWrong(phone, "with a map that doesn't open");
  await patrick.types(["links"]).ends;
  await phone.reload();
  await expect(phone.getByRole("listitem")).toHaveCount(2);
  await phone.context().close();
});

test("a box of somebody's map leads to one in which they have a place themselves, and it opens from their own maps, on a phone [system-map: parts/browser]", async ({ page, browser, hub, watched, aComputer, sends }) => {
  const [patrick, marta] = [aComputer(), aComputer()];
  const rooms = await sends(marta);
  const { said } = await marta.types(["people", rooms, "--invite", "Patrick", "--from", "Marta"]).ends;
  await patrick.types(["open", "--yes"], { pastes: /http\S+#\S+/.exec(said)![0] }).ends;
  const at = [...hub.there.keys()].find((key) => key.startsWith(`maps/${rooms}`))!.slice("maps/".length);
  const outer = await sends(marta, office(`${hub.address}/${at}, version 1`));
  const [toRead] = /http\S+#\S+/.exec((await marta.types(["links", outer]).ends).said)!;
  const { ends, link } = await showsACode(page, patrick);
  const phone = await aPhone(browser, watched);
  await connects(page, phone, link);
  await page.close();
  await ends;
  await expect(theirMaps(phone)).toHaveText([NAME], GOES_BY);

  await phone.goto(toRead);
  await phone.locator(".picture .door").tap();
  await expect(phone.getByRole("article")).toContainText("There is no link to it in this box. Whoever has a place at that map opens it from their own maps.");
  await press(phone, "Open it from my maps");
  await expect(phone).toHaveTitle(NAME);
  expect(phone.url()).not.toContain("~");
  await phone.goBack(); // it leads to where they have clicked, and not to a page that sends them on again
  await expect(phone).toHaveTitle("The rooms · The office");
  await press(phone, "Open it from my maps");
  await expect(phone).toHaveTitle(NAME);
  await press(phone, "Back to The office");
  await expect(phone).toHaveTitle("The rooms · The office");

  await phone.goto(`${hub.address}/my#6Tn4GkBybTYQUi2Vr2ZREa`);
  await expect(say(phone)).toHaveText("That map isn't among yours. Whoever keeps it can invite you.");
  await expect(theirMaps(phone)).toHaveText([NAME]);
  expect(phone.url()).toBe(`${hub.address}/my`);
  await phone.context().close();
});

test("whoever looks inside a box from one of their own maps gets in with their own place, and with the link in the box when they have none, on a phone [system-map: parts/browser]", async ({ page, browser, hub, watched, aComputer, sends }) => {
  const [patrick, marta] = [aComputer(), aComputer()];
  const linkIn = (said: string) => /http\S+#\S+/.exec(said)![0];
  const invites = async (short: string) => {
    const { said } = await marta.types(["people", short, "--invite", "Patrick", "--from", "Marta"]).ends;
    await patrick.types(["open", "--yes"], { pastes: linkIn(said) }).ends;
    await patrick.types(["links"]).ends; // and his phone has it, too
  };
  const rooms = await sends(marta);
  const inner = linkIn((await marta.types(["links", rooms, "--new", "For the box"]).ends).said);
  const outer = await sends(marta, office(`${inner.split("#")[0]}, version 1`));
  const mine = whatIsMine((readKey(marta.fileOf()) as { key: string }).key, { address: hub.address });
  const its = (await mine.all()).find(({ address }) => address.startsWith(outer))!;
  await mine.send(its.address, its.name, { ...(await mine.get(its.address)), inside: { [WITH_ITS_OWN]: inner } }, { instead: 1 });
  await invites(outer);
  const { ends, link } = await showsACode(page, patrick);
  const phone = await aPhone(browser, watched);
  await connects(page, phone, link);
  await page.close();
  await ends;

  await theirMaps(phone).tap();
  await expect(phone).toHaveTitle("The office");
  await phone.locator(".picture .door").tap();
  await expect(phone).toHaveTitle(NAME);
  expect(phone.url()).toBe(inner);
  await phone.goto(`${inner}/parts/desk`);
  await expect(phone.locator("#title")).toHaveText("Desk");
  await expect(theField(phone)).toHaveCount(0); // that link is only to read
  await press(phone, "Back to The office");
  await expect(phone).toHaveTitle("The rooms · The office");

  await invites(rooms);
  await phone.locator(".picture .door").tap();
  await expect(phone).toHaveTitle(NAME);
  expect(phone.url()).not.toContain(inner.split("#")[1]!);
  await phone.goto(`${phone.url()}/parts/desk`);
  await expect(theField(phone)).toBeVisible();
  await press(phone, "Back to The office");

  await marta.types(["links", rooms, "--end", "For the box", "--yes"]).ends;
  await phone.locator(".picture .door").tap();
  await expect(phone.getByRole("alert").filter({ hasText: "It doesn't open from here any more." })).toBeInViewport();
  await press(phone, "Open it from my maps");
  await expect(phone).toHaveTitle(NAME);
  await phone.context().close();
});

test("somebody else's map asks for the login of their company from now on, and their phone says where, on a phone [system-map: parts/browser]", async ({ page, browser, hub, watched, aComputer, sends }) => {
  const [anna, marta] = [aComputer(), aComputer()];
  const short = await sends(anna);
  const invitation = /http\S+#\S+/.exec((await anna.types(["people", short, "--invite", "Marta"]).ends).said)![0];
  expect((await marta.types(["open", "--yes"], { pastes: invitation }).ends).status).toBe(0);
  await anna.types(["people", short]).ends;
  const { ends, link } = await showsACode(page, marta);
  const phone = await aPhone(browser, watched);
  await connects(page, phone, link);
  const one = phone.getByRole("listitem").filter({ hasText: NAME });
  await expect(one).toBeVisible(GOES_BY);
  await expect(one).not.toContainText("login");
  const company = aLogin();
  hub.logins.set(company.issuer, company);
  expect((await anna.types(["people", short, "--company-login", company.issuer, "--client", CLIENT, "--yes"]).ends).status).toBe(0);
  await expect(one).toContainText("Asks for the login at login.example.com", GOES_BY);
  await seesNothingWrong(phone, "a map that asks for a login");
  await page.close();
  await ends;
  await phone.context().close();
});

test("another spare key waits, and their phone says so until it is gone, on a phone [system-map: parts/browser, arrows/keep-this-locked-map]", async ({ page, browser, watched, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends, link } = await showsACode(page, patrick);
  const phone = await aPhone(browser, watched);
  await connects(page, phone, link);
  await expect(theirMaps(phone)).toHaveText([NAME], GOES_BY);
  const waits = phone.locator(".waits");
  await expect(waits).toHaveCount(0);

  await press(page, "Show it");
  const code = part(page, "Your spare key").locator(".key code");
  await expect(code).toBeFocused(); // or what is typed next goes nowhere
  const spare = (await code.textContent())!;
  await page.getByLabel("When you have it, look there, and type its last 4 letters").fill(spare.slice(-4));
  await press(page, "I have it");
  await page.getByRole("heading", { name: "I can't find my spare key" }).click();
  await press(page, "Make another one");
  await expect(news(page)).toHaveText("You have another spare key. Write it down now.");
  await phone.reload();
  await expect(waits).toContainText(`Another spare key of yours counts from ${inDays(30)}.`);
  await expect(waits).toContainText("If you haven't asked for it, somebody else has your key. Then lock them out now, with the spare key that you have. For that, type this on a computer of yours: npx system-map-wiki me");
  await seesNothingWrong(phone, "while another spare key waits");
  await fits(phone);

  await page.getByRole("heading", { name: `Another spare key counts from ${inDays(30)}` }).click();
  await page.getByLabel("Your spare key from before").fill(spare);
  await press(page, "I have found it");
  await expect(news(page)).toContainText("Good. The new one is gone");
  await phone.reload();
  await expect(theirMaps(phone)).toHaveText([NAME]);
  await expect(waits).toHaveCount(0);
  await page.close();
  await ends;
  await phone.context().close();
});

test("they disconnect it in their hand or at their computer, and it shows nothing any more, on a phone [system-map: parts/browser]", async ({ page, context, browser, watched, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends, link } = await showsACode(page, patrick);
  const phone = await aPhone(browser, watched);
  await connects(page, phone, link);
  await expect(theirMaps(phone)).toHaveCount(1, GOES_BY);

  await phone.goto(link); // the same code once more
  await phone.reload();
  await expect(say(phone)).toHaveText("This browser is connected already. For another code, disconnect it first.");
  await phone.getByRole("heading", { name: "This browser" }).click();
  await expect(part(phone, "This browser")).toContainText(`Your computer calls it "${IPHONE}", and you have connected it on 31 December 2026.`);
  await expect(part(phone, "This browser")).toContainText("When it hasn't come for thirty days, it isn't connected any more.");
  expect(await keptIn(phone)).toBe(1);
  await seesNothingWrong(phone, "what it is");
  await phone.goto(link.split("#")[0]!);
  await phone.getByRole("heading", { name: "This browser" }).click();
  await press(phone, "Disconnect it");
  await expect(say(phone)).toHaveText("This browser is disconnected, and has forgotten its key.");
  expect(await keptIn(phone)).toBe(0);
  await phone.reload();
  await expect(phone.getByLabel(FIELD)).toBeVisible();
  await seesNothingWrong(phone, "not connected");
  await page.close();
  await ends;

  // the next time their computer looks, it is gone from there as well. And one that they have lost they disconnect at the computer
  const there = await context.newPage();
  watched(there);
  const again = await showsACode(there, patrick);
  await expect(part(there, TITLE)).not.toContainText(IPHONE);
  await connects(there, phone, again.link);
  await expect(theirMaps(phone)).toHaveCount(1, GOES_BY);
  await press(there, `Disconnect ${IPHONE}`);
  await expect(news(there)).toHaveText(`${IPHONE} gets in nowhere any more, and each of your maps gets a new key.`);
  await phone.reload();
  await expect(say(phone)).toHaveText("This browser isn't connected any more.");
  expect(await keptIn(phone)).toBe(0);
  await there.close();
  await again.ends;
  await phone.context().close();
});

test("when a map can't be reached while they disconnect a browser, that is said, and the next look ends it there, too", async ({ page, hub, browser, watched, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends, link } = await showsACode(page, patrick);
  const phone = await aPhone(browser, watched);
  await connects(page, phone, link);
  await expect(theirMaps(phone)).toHaveCount(1, GOES_BY);
  const heal = hub.break("before", Infinity, (_, to) => to.startsWith("/api/maps/"));
  await press(page, `Disconnect ${IPHONE}`);
  await expect(news(page)).toContainText(`It still gets in at "${NAME}".`);
  await expect(part(page, TITLE)).toContainText(`${IPHONE} is out, but at some map that couldn't be reached. The next look at your maps ends it there, too.`);
  await expect(page.getByRole("button", { name: `Disconnect ${IPHONE}` })).toHaveCount(0);
  await seesNothingWrong(page, "with one that is on its way out");
  await page.close();
  await ends;
  heal();
  const lines = () => [...hub.there.values()].flatMap(({ ways }) => ways.filter(({ kind }) => kind === "browser")).length;
  expect(lines()).toBe(1);
  await patrick.types(["links"]).ends;
  expect(lines()).toBe(0);
  await phone.context().close();
});

test("a code is over after ten minutes, and the window makes a new one", async ({ page, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends, link } = await showsACode(page, patrick);
  const now = Date.now;
  try {
    Date.now = () => now() + 11 * 60_000; // the command runs in this program
    await expect(part(page, TITLE)).toContainText("This code isn't good any more. It was for ten minutes, and for one browser.", GOES_BY);
  } finally {
    Date.now = now;
  }
  await expect(theLink(page)).toHaveCount(0);
  await press(page, "Make a new code");
  await expect(theLink(page)).toHaveText(/./);
  expect(await theLink(page).textContent()).not.toBe(link);
  await page.close();
  await ends;
});

test("only the first one gets a number, and a page that is loaded again still has it", async ({ page, browser, watched, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends, link } = await showsACode(page, patrick);
  const [phone, stranger] = [await aPhone(browser, watched), await aPhone(browser, watched)];
  await phone.goto(link.split("#")[0]!);
  const field = phone.getByLabel(FIELD);
  await field.fill("https://systemmapwiki.me/");
  await press(phone, "Go on");
  await expect(phone.getByRole("alert")).toContainText("That is no invitation, no link from your computer, and no spare key.");
  await field.fill(` ${link} `);
  await press(phone, "Go on");
  await press(phone, "Connect this browser");
  const number = (await theNumber(phone).textContent())!;
  await phone.reload();
  await expect(theNumber(phone)).toHaveText(number);

  await stranger.goto(link);
  await press(stranger, "Connect this browser");
  await expect(say(stranger)).toContainText("Somebody has used this code already, and it is good only once.");
  await expect(theNumber(stranger)).toHaveCount(0);
  await seesNothingWrong(stranger, "too late");

  // they close the window, and the number is good for nothing any more
  await page.close();
  await ends;
  await expect(say(phone)).toHaveText("This code isn't good any more. Make a new one on your computer.", GOES_BY);
  await phone.reload();
  await expect(field).toBeVisible();
  await phone.context().close();
  await stranger.context().close();
});

test("a new code takes the place of the old one, on both sides", async ({ page, browser, watched, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const first = await showsACode(page, patrick);
  const phone = await aPhone(browser, watched);
  await phone.goto(first.link);
  await press(phone, "Connect this browser");
  await expect(theNumber(phone)).toHaveText(/\d/);
  await page.close();
  await first.ends;
  const there = await page.context().newPage();
  watched(there);
  const { ends, link } = await showsACode(there, patrick);
  await connects(there, phone, link);
  await expect(theirMaps(phone)).toHaveCount(1, GOES_BY);
  await there.close();
  await ends;
  await phone.context().close();
});

test("its key can be used there, and nobody can take it out, on a phone [system-map: parts/browser]", async ({ page, browser, watched, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends, link } = await showsACode(page, patrick);
  const phone = await aPhone(browser, watched);
  await connects(page, phone, link);
  await expect(theirMaps(phone)).toHaveCount(1, GOES_BY);
  const kept = await phone.evaluate(
    () =>
      new Promise((done) => {
        const opens = indexedDB.open("system-map-wiki");
        opens.onsuccess = () => {
          const asks = opens.result.transaction("this browser").objectStore("this browser").getAll();
          asks.onsuccess = async () => {
            const [{ key, ...more }] = asks.result as [{ key: CryptoKey }];
            opens.result.close();
            done([key.extractable, key.usages, more, await crypto.subtle.exportKey("raw", key).then(() => "out", () => "no"), localStorage.length, sessionStorage.length]);
          };
        };
      }),
  );
  expect(kept).toEqual([false, ["deriveBits"], {}, "no", 0, 0]);
  await page.close();
  await ends;
  await phone.context().close();
});

test("a browser that keeps nothing isn't connected, and the hub hears nothing of it", async ({ page, browser, hub, watched, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends, link } = await showsACode(page, patrick);
  const phone = await aPhone(browser, watched);
  await phone.addInitScript(() => Object.defineProperty(IDBObjectStore.prototype, "put", { value: () => { throw new DOMException("No", "DataCloneError"); } }));
  await phone.goto(link);
  hub.heard.length = 0;
  await press(phone, "Connect this browser");
  await expect(phone.getByRole("alert")).toContainText("This browser keeps no key, so it can't be connected.");
  expect(hub.heard.filter(({ method }) => method === "PUT")).toEqual([]);
  await seesNothingWrong(phone, "nothing kept");
  await page.close();
  await ends;
  await phone.context().close();
});

test("when the hub is silent, what stood there stays, and it goes on by itself", async ({ page, browser, hub, aComputer, sends }) => {
  const patrick = aComputer();
  await sends(patrick);
  const { ends, link } = await showsACode(page, patrick);
  const phone = await aPhone(browser, () => {}); // the browser itself says that nobody answers
  await phone.clock.install();
  const later = () => phone.clock.fastForward(16_000); // so nobody has to wait until it looks again
  await phone.goto(link);
  await press(phone, "Connect this browser");
  const number = (await theNumber(phone).textContent())!;
  const heal = hub.break("before", Infinity, (_, to) => to.startsWith("/api/"));
  await expect(async () => (await later(), await expect(phone.getByRole("status")).toContainText("The hub doesn't answer.", { timeout: 500 }))).toPass(GOES_BY);
  await expect(theNumber(phone)).toHaveText(number);
  heal();
  await expect(async () => (await later(), await expect(phone.getByRole("status")).toHaveText("", { timeout: 500 }))).toPass(GOES_BY);
  await expect(page.getByLabel("The number that your browser shows")).toBeFocused(GOES_BY);
  await page.keyboard.type(number);
  await press(page, "Connect it");
  await expect(theirMaps(phone)).toHaveCount(1, GOES_BY);
  const again = hub.break("before", Infinity, (_, to) => to.startsWith("/api/"));
  await expect(async () => (await later(), await expect(say(phone)).toContainText("The hub doesn't answer.", { timeout: 500 }))).toPass(GOES_BY);
  await expect(theirMaps(phone)).toHaveCount(1);
  again();
  await expect(async () => (await later(), await expect(say(phone)).toHaveText("", { timeout: 500 }))).toPass(GOES_BY);
  await page.close();
  await ends;
  await phone.context().close();
});
