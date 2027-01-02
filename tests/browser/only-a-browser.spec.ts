// Somebody who has only a browser. Anna has the app on her computer and invites Marta, who installs nothing: she opens the link on her phone, says yes there, and
// comes back with her spare key when she has lost it.

import { type Browser, devices, type Page } from "@playwright/test";
import { fromPaper, newestFrom, ownList } from "../../src/links/index.ts";
import { itsMapOf, office } from "../inside.ts";
import { type Computer, fits, keptIn, NAME, news, part, press, test } from "./a-computer.ts";
import { expect, seesNothingWrong as andHearsNothingWrong, theField } from "./open.ts";

const GOES_BY = { timeout: 20_000 }; // the page looks every few seconds
const SPARE = /^(?:[0-9A-Z]{4}-){6}[0-9A-Z]{4}$/;
const LOST = "I have lost a phone or a computer";
const THIS = "This browser";
const LOCKED = "Every other browser is locked out, also the one that you have lost.";

/** A browser of their own, with nothing in it. */
async function anew(browser: Browser, watched: (page: Page) => void, onAPhone = true): Promise<Page> {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["iPhone 13"];
  const page = await (await browser.newContext(onAPhone ? { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } : {})).newPage();
  watched(page);
  return page;
}
const seesNothingWrong = async (page: Page, where: string) => (await fits(page), andHearsNothingWrong(page, where));
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const theirMaps = (page: Page) => page.getByRole("list").getByRole("button");
const theAlert = (page: Page) => page.getByRole("alert");
const open = (page: Page, name: string) => page.getByRole("heading", { name }).click();
const mine = async (page: Page, hub: { address: string }) => page.goto(`${hub.address}/my`);

/** Anna sends her map and invites somebody. */
async function invites(anna: Computer, short: string, name: string, may = "ask"): Promise<string> {
  const { said } = await anna.types(["people", short, "--invite", name, "--from", "Anna", "--may", may]).ends;
  return /http\S+#\S+/.exec(said)![0];
}
/** They open it, and say yes with one click. */
async function saysYes(page: Page, link: string) {
  await page.goto(link);
  await press(page, "Say yes in this browser");
  await expect(news(page).first()).toContainText("You are on the list of");
}
/** They look at their spare key, copy it by hand, and show that they have it. */
async function writesItDown(page: Page): Promise<string> {
  await press(page, "Show it");
  const spare = (await page.locator(".key code").textContent())!;
  await page.getByLabel("When you have it, look there, and type its last 4 letters").fill(spare.slice(-4));
  await press(page, "I have it");
  await expect(news(page).first()).toContainText("Your spare key isn't in this browser any more.");
  return spare;
}
async function typesIt(page: Page, spare: string) {
  await page.getByLabel("An invitation, a link from your computer, or your spare key").fill(spare);
  await press(page, "Go on");
}

test("they open an invitation, say yes, and read and ask under their own name, on a phone [system-map: parts/browser, parts/links, arrows/open-this-link]", async ({ browser, hub, watched, aComputer, sends }) => {
  const anna = aComputer();
  const short = await sends(anna);
  const link = await invites(anna, short, "Marta", "ask, change");
  const phone = await anew(browser, watched);
  hub.heard.length = 0;
  await phone.goto(link);
  await expect(title(phone)).toHaveText("An invitation");
  const page = phone.locator("main");
  await expect(page).toContainText(`Anna invites you to the map "${NAME}", as "Marta". Then you can read it and ask and answer, and nobody else there can use that name.`);
  await expect(page).toContainText("Somebody has typed these names, and nobody has checked them.");
  await expect(page).toContainText("It would also let you change it. In a browser nobody can do that.");
  await expect(page).toContainText('On your home screen it stays. For that, tap Share and "Add to Home Screen" now, and say yes there.');
  expect(phone.url()).toBe(`${hub.address}/my#${link}`); // on the home screen all of it goes along
  expect(hub.heard.filter(({ method }) => method !== "GET")).toEqual([]); // nobody hears that they have looked
  await seesNothingWrong(phone, "before a click");

  await press(phone, "Say yes in this browser");
  await expect(news(phone).first()).toHaveText(`You are on the list of "${NAME}" now, as "Marta". The map stands here from now on.`);
  expect([await title(phone).textContent(), phone.url()]).toEqual(["Your maps", `${hub.address}/my`]);
  await expect(theirMaps(phone)).toHaveText([NAME]);
  await seesNothingWrong(phone, "after the yes");

  await press(phone, "Show it");
  await expect(phone.locator(".key code")).toHaveText(SPARE);
  await expect(phone.locator(".key code")).toBeFocused();
  await expect(part(phone, "Your spare key")).toContainText(`You type it on this page, so write down where that is, too: ${hub.address.replace("http://", "")}/my`);
  await seesNothingWrong(phone, "with the spare key");
  const last = phone.getByLabel("When you have it, look there, and type its last 4 letters");
  await last.fill("0000");
  await press(phone, "I have it");
  await expect(theAlert(phone)).toContainText("That isn't how it ends.");
  const spare = (await phone.locator(".key code").textContent())!;
  await last.fill(spare.slice(-4).toLowerCase());
  await press(phone, "I have it");
  await expect(news(phone).first()).toContainText("nobody can show it to you again.");
  await expect(phone.locator("body")).not.toContainText(spare);

  await theirMaps(phone).click();
  await expect(phone).toHaveTitle(new RegExp(NAME));
  expect(phone.url()).not.toContain("~");
  await phone.goto(`${phone.url().split("/").slice(0, 4).join("/")}/parts/desk`);
  await theField(phone).fill("Who sits there at night?");
  await press(phone, "Ask");
  await expect(phone.getByRole("status")).toContainText("Saved, and everybody who can ask here can read it.");
  await expect(phone.getByRole("article")).toContainText("Marta");
  await mine(phone, hub);
  await expect(theirMaps(phone)).toHaveText([`${NAME}1 question`]);

  await phone.goto(link); // people look for the message in which it came
  await expect(phone).toHaveTitle(new RegExp(NAME));
  const { said } = await anna.types(["people", short]).ends;
  expect(said).toContain("Marta has said yes in a browser, and is on the list now. There they can read it and ask and answer, and no more.");
  expect(said).toContain("Marta: can read it and ask and answer. They have only a browser. 1 question came from them");
  await phone.context().close();
});

test("their spare key brings everything back in another browser, and locks out a phone that they have lost, on a phone [system-map: parts/links]", async ({ browser, hub, watched, aComputer, sends }) => {
  const anna = aComputer();
  const short = await sends(anna);
  const [phone, laptop] = [await anew(browser, watched), await anew(browser, watched, false)];
  await saysYes(phone, await invites(anna, short, "Marta"));
  const spare = await writesItDown(phone);
  hub.listsAreOlder(31); // and that is long ago

  await mine(laptop, hub);
  await expect(laptop.locator("main")).toContainText("This browser doesn't know you yet.");
  await seesNothingWrong(laptop, "a browser that knows nothing");
  await typesIt(laptop, "5QSF-DR7K");
  await expect(theAlert(laptop)).toContainText("This is no spare key.");
  await typesIt(laptop, "https://systemmapwiki.me/");
  await expect(theAlert(laptop)).toContainText("That is no invitation, no link from your computer, and no spare key.");
  await typesIt(laptop, "https://maps.our-team.example/6Tn4GkBybTYQUi2Vr2ZREa#HVLfr4vSYubBJVVwoCBLqf48Eu2YJeajgLVTLaGK5VQ1");
  await expect(theAlert(laptop)).toContainText("This invitation belongs to another place, maps.our-team.example. Open its own link.");
  await typesIt(laptop, spare.toLowerCase().replaceAll("-", " "));
  await expect(laptop.locator("main")).toContainText("Your spare key is right. Have you lost a phone or a computer on which your maps stood?");
  await seesNothingWrong(laptop, "the question");
  await press(laptop, "No, only show them here");
  await expect(news(laptop).first()).toHaveText("Your maps stand here again.");
  await expect(theirMaps(laptop)).toHaveText([NAME]);
  await phone.reload();
  await expect(theirMaps(phone)).toHaveText([NAME]); // nobody goes out by that
  await seesNothingWrong(laptop, "back again");

  await open(laptop, THIS);
  await press(laptop, "Take my key out of this browser");
  await expect(news(laptop).first()).toHaveText("This browser has forgotten your key. Your spare key brings it back.");
  expect(await keptIn(laptop)).toBe(0);
  await laptop.reload();
  await typesIt(laptop, spare);
  await press(laptop, "Yes, lock it out");
  await expect(news(laptop).first()).toHaveText(LOCKED);
  await expect(theirMaps(laptop)).toHaveText([NAME]);
  await phone.reload();
  await expect(news(phone).first()).toContainText("This browser was locked out on");
  await expect(theirMaps(phone)).toHaveCount(0);
  expect(await keptIn(phone)).toBe(0);
  await seesNothingWrong(phone, "locked out");
  await typesIt(phone, spare); // they have found it again
  await press(phone, "No, only show them here");
  await expect(theirMaps(phone)).toHaveText([NAME]);
  expect((await anna.types(["people", short]).ends).said).toContain("They have only a browser");
  for (const page of [phone, laptop]) await page.context().close();
});

test("as long as their spare key lies there, locking out gives them a new one, and the old one opens nothing any more", async ({ browser, hub, watched, aComputer, sends }) => {
  const anna = aComputer();
  const short = await sends(anna);
  const [phone, other] = [await anew(browser, watched, false), await anew(browser, watched, false)];
  await saysYes(phone, await invites(anna, short, "Marta"));
  await press(phone, "Show it");
  const before = (await phone.locator(".key code").textContent())!;
  await open(phone, THIS);
  await expect(part(phone, THIS)).toContainText("To take your key out of this browser, write down your spare key first.");
  await expect(phone.getByRole("button", { name: "Take my key out of this browser" })).toHaveCount(0);
  await open(phone, LOST);
  await seesNothingWrong(phone, "all of it open");
  await press(phone, "Lock all others out");
  await expect(news(phone).first()).toHaveText(`${LOCKED} You have a new spare key, too. The one from before opens nothing any more, so write down the new one now.`);
  await expect(theirMaps(phone)).toHaveText([NAME]);
  await expect(phone.locator("body")).not.toContainText(before);
  const now = await writesItDown(phone);
  hub.listsAreOlder(31);
  expect(now).not.toBe(before);
  await mine(other, hub);
  await typesIt(other, before);
  await expect(theAlert(other)).toContainText("This spare key opens nothing any more. Another one has taken its place");
  await typesIt(other, now);
  await press(other, "No, only show them here");
  await expect(theirMaps(other)).toHaveText([NAME]);

  // and from there they lock out the first one. It stands open in two windows, and none of them loses the key that comes next
  const twice = await other.context().newPage();
  watched(twice);
  await twice.clock.install();
  await mine(twice, hub);
  await expect(theirMaps(twice)).toHaveText([NAME]);
  await open(other, LOST);
  await other.getByLabel("Your spare key").fill(now);
  await press(other, "Lock all others out");
  await expect(news(other).first()).toHaveText(LOCKED);
  await expect(other.getByLabel("Your spare key")).toHaveValue("");
  for (const page of [other, twice]) await expect(theirMaps(page)).toHaveText([NAME]);
  await expect(async () => {
    await twice.clock.fastForward(16_000); // by itself it looks every few seconds, and then it finds the next key
    if (await theirMaps(twice).count()) await theirMaps(twice).click({ timeout: 500 }); // on a slow computer the map can open later than this waits, and then there is no list any more
    await expect(twice).toHaveTitle(new RegExp(NAME), { timeout: 1_000 });
  }).toPass(GOES_BY);
  await phone.reload();
  await expect(news(phone).first()).toContainText("This browser was locked out on");
  for (const page of [phone, other]) await page.context().close();
});

test("after locking out the page says at which maps they don't get in any more, and where something isn't right [system-map: parts/links]", async ({ browser, hub, aComputer, sends }) => {
  const anna = aComputer();
  const [first, second, third] = [await sends(anna), await sends(anna), await sends(anna)];
  const phone = await anew(browser, () => {}); // the browser itself says that somebody doesn't get in
  for (const short of [first, second, third]) await saysYes(phone, await invites(anna, short, "Marta"));
  await expect(theirMaps(phone)).toHaveText([NAME, NAME, NAME]);
  expect((await anna.types(["people", second, "--end", "Marta", "--yes"]).ends).status).toBe(0);
  const line = [...hub.there.entries()].find(([at]) => at.startsWith(`maps/${third}`))![1].ways.find(({ kind }) => kind === "person")!;
  line.box = Buffer.alloc(200).toString("base64"); // somebody with Marta's key has broken what lay there
  await open(phone, LOST);
  await press(phone, "Lock all others out");
  await expect(news(phone).first()).toHaveText(
    `${LOCKED} You have a new spare key, too. The one from before opens nothing any more, so write down the new one now. You don't get in any more at "${NAME}". When you haven't left there yourself, somebody has done that with your key, or whoever looks after the map has taken you off. They can invite you again. Something isn't right at "${NAME}": What stands there can't be opened with your key. Whoever looks after the list of this map can invite you to your place once more.`,
  );
  await expect(theirMaps(phone)).toHaveCount(2);
  await fits(phone);
  await phone.context().close();
});

test("locking out goes on by itself when the page was closed in the middle of it, and when a map couldn't be reached [system-map: parts/links]", async ({ browser, hub, aComputer, sends }) => {
  const anna = aComputer();
  const [first, second] = [await sends(anna), await sends(anna)];
  const phone = await anew(browser, () => {}); // the browser itself says that nobody answers
  await phone.clock.install();
  await saysYes(phone, await invites(anna, first, "Marta"));
  const spare = await writesItDown(phone);
  hub.listsAreOlder(31);
  await saysYes(phone, await invites(anna, second, "Marta"));
  const locksOut = async () => {
    await open(phone, LOST);
    await phone.getByLabel("Your spare key").fill(spare);
    await press(phone, "Lock all others out");
  };
  // the hub has given one map the new key, and nobody here hears of it any more
  const heal = hub.break("after", Infinity, (_, to) => to.endsWith("/keys"));
  hub.heard.length = 0;
  await locksOut();
  await expect.poll(() => hub.heard.some(({ path }) => path.endsWith("/keys"))).toBe(true);
  await phone.reload();
  heal();
  await expect(news(phone).first()).toHaveText(LOCKED, GOES_BY);
  await expect(theirMaps(phone)).toHaveText([NAME, NAME]);

  const goesOn = hub.break("before", Infinity, (_, to) => to.startsWith(`/api/maps/${second}`));
  await locksOut();
  await expect(news(phone).first()).toHaveText("The others get a new key now, as soon as they can be reached.", GOES_BY);
  await expect(phone.locator(".waits")).toContainText(`The browser that you have locked out still gets in at "${NAME}", because that couldn't be reached. This page tries it again by itself.`);
  await seesNothingWrong(phone, "with one that waits");
  goesOn();
  await expect(async () => (await phone.clock.fastForward(16_000), await expect(news(phone).first()).toHaveText(LOCKED, { timeout: 500 }))).toPass(GOES_BY); // so nobody has to wait until it looks again
  await expect(phone.locator(".waits")).toHaveCount(0);
  await phone.context().close();
});

test("a map that says no to their new key waits for thirty days. Then the page says so, and what helps [system-map: parts/links]", async ({ browser, hub, aComputer, sends }) => {
  const anna = aComputer();
  const [first, second] = [await sends(anna), await sends(anna, office(itsMapOf("7Hc3mQkBybTYQUi2Vr2ZRE"), "The canteen"))];
  const phone = await anew(browser, () => {}); // the browser itself says that somebody doesn't get in
  await phone.clock.install();
  for (const short of [first, second]) await saysYes(phone, await invites(anna, short, "Marta"));
  const line = [...hub.there.entries()].find(([at]) => at.startsWith(`maps/${second}`))![1].ways.find(({ kind }) => kind === "person")!;
  line.guard = "0".repeat(64); // no spare key fits there any more
  await open(phone, LOST);
  await press(phone, "Lock all others out");
  await expect(phone.locator(".waits")).toContainText('still gets in at "The canteen"');
  const went = `${LOCKED} For thirty days "The canteen" couldn't be given your new key, and isn't on this page any more. Tell whoever looks after it that they take you off the list, and invite you again.`;
  await phone.clock.fastForward(31 * 24 * 60 * 60 * 1000);
  let moved = 0;
  await expect(async () => {
    await phone.mouse.move(10 + (moved += 5), 10); // nobody was here for a month, so it looks again when somebody comes back
    await phone.clock.fastForward(16_000);
    await expect(news(phone).first()).toHaveText(went, { timeout: 1_000 });
  }).toPass(GOES_BY);
  await expect(theirMaps(phone)).toHaveText([NAME]);
  await expect(phone.locator(".waits")).toHaveCount(0);
  await fits(phone);
  await phone.context().close();
});

test("a box of another map leads to theirs, and a browser that doesn't know them says what helps, on a phone [system-map: parts/browser]", async ({ browser, hub, watched, aComputer, sends }) => {
  const anna = aComputer();
  const short = await sends(anna);
  const at = [...hub.there.keys()].find((key) => key.startsWith(`maps/${short}`))!.slice("maps/".length);
  const outer = await sends(anna, office(`${hub.address}/${at}`));
  const [toRead] = /http\S+#\S+/.exec((await anna.types(["links", outer]).ends).said)!;
  const phone = await anew(browser, watched);
  await saysYes(phone, await invites(anna, short, "Marta"));
  const spare = await writesItDown(phone);
  await phone.goto(toRead);
  await phone.locator(".picture .door").tap();
  await press(phone, "Open it from my maps");
  await expect(phone).toHaveTitle(NAME);
  await press(phone, "Back to The office");
  await expect(phone).toHaveTitle("The rooms · The office");
  await phone.context().close();

  const other = await anew(browser, watched);
  await other.goto(toRead);
  await other.locator(".picture .door").tap();
  await press(other, "Open it from my maps");
  await expect(news(other).first()).toHaveText("That map opens here for whoever has a place at it.");
  await expect(other.locator("main")).toContainText(`When you have System Map Wiki on a computer, you open it with this: npx system-map-wiki links ${short} --open`);
  await seesNothingWrong(other, "nobody they know wants a map");
  await typesIt(other, spare);
  await press(other, "No, only show them here");
  await expect(other).toHaveTitle(NAME); // that is what they wanted
  await other.context().close();

  // somebody who has a place at the outer map alone
  const ben = await anew(browser, watched);
  await saysYes(ben, await invites(anna, outer, "Ben"));
  await ben.goto(toRead);
  await ben.locator(".picture .door").tap();
  await press(ben, "Open it from my maps");
  await expect(news(ben).first()).toHaveText("That map isn't among yours. Whoever keeps it can invite you.");
  await expect(theirMaps(ben)).toHaveText(["The office"]);
  await ben.context().close();
});

test("an invitation that somebody has used says so, and whoever that was comes back with their spare key", async ({ browser, watched, aComputer, sends }) => {
  const anna = aComputer();
  const short = await sends(anna);
  const [marta, other] = [await anew(browser, watched), await anew(browser, watched, false)];
  const link = await invites(anna, short, "Marta");
  await saysYes(marta, link);
  await marta.goto(link); // their spare key still waits to be written down, so the map doesn't open by itself
  await expect(title(marta)).toHaveText("Your maps");
  await expect(theirMaps(marta)).toHaveText([NAME]);
  const spare = await writesItDown(marta);
  await other.goto(link);
  await expect(other.getByRole("status")).toContainText("Somebody has said yes to this invitation already, so it opens nothing any more.");
  await open(other, "I have maps already");
  await seesNothingWrong(other, "used");
  await other.getByLabel("Your spare key").fill(spare);
  await press(other, "Go on");
  await press(other, "No, only show them here");
  await expect(other).toHaveTitle(new RegExp(NAME)); // and with that the link leads them to the map

  // a second one, for whoever has maps already
  const second = await sends(anna);
  await marta.goto(await invites(anna, second, "Marta"));
  await expect(marta.locator("main")).toContainText("Anna invites you to the map");
  await expect(part(marta, "I have maps already")).toHaveCount(0);
  await press(marta, "Say yes in this browser");
  await expect(theirMaps(marta)).toHaveText([NAME, NAME]);
  await marta.goto(await invites(anna, second, "Ben"));
  await press(marta, "To your maps");
  await expect(theirMaps(marta)).toHaveCount(2);
  for (const page of [marta, other]) await page.context().close();
});

test("whoever has their maps somewhere else reads how all of them stay together, on a phone", async ({ page, context, browser, watched, aComputer, sends }) => {
  const [anna, patrick] = [aComputer(), aComputer()];
  const short = await sends(anna);
  await sends(patrick);
  const link = await invites(anna, short, "Patrick");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {}); // Safari has no such thing
  await page.goto(link);
  await open(page, "I have maps already");
  await expect(part(page, "I have maps already")).toContainText("Then say yes where they are, and all of them stay together.");
  await seesNothingWrong(page, "with maps already");
  await press(page, "Copy the link");
  await expect(part(page, "I have maps already").getByRole("status")).toContainText("Copied. It is good once, so give it to nobody else.");

  // a browser that his computer has let in can't say yes for him
  const { ends } = patrick.types(["me"], { page });
  await page.getByRole("heading", { name: "Your phone, and other browsers" }).click();
  await press(page, "Connect a browser");
  const code = (await page.locator(".key code").textContent())!;
  const phone = await anew(browser, watched);
  await phone.goto(code);
  await press(phone, "Connect this browser");
  await page.getByLabel("The number that your browser shows").fill((await phone.locator(".number code").textContent())!, GOES_BY);
  await press(page, "Connect it");
  await expect(theirMaps(phone)).toHaveCount(1, GOES_BY);
  await phone.goto(link);
  await expect(phone.locator("main")).toContainText("A computer of yours has let this browser in, so only that one says yes for you.");
  await expect(phone.getByRole("button", { name: "Say yes in this browser" })).toHaveCount(0);
  await seesNothingWrong(phone, "connected, with an invitation");
  await page.close();
  await ends;
  expect((await patrick.types(["open", "--yes"], { pastes: phone.url() }).ends).status).toBe(0); // the address of that page has the invitation in it, too
  await press(phone, "To your maps");
  await expect(theirMaps(phone)).toHaveCount(2, GOES_BY);
  await phone.goto(link);
  await expect(phone).toHaveTitle(new RegExp(NAME)); // and now it leads to the map
  await phone.context().close();
});

test("when they get the app later, it takes the place of their browser, and that one is connected from there [system-map: parts/commands]", async ({ page, browser, watched, aComputer, sends }) => {
  const [anna, martas] = [aComputer(), aComputer()];
  const short = await sends(anna);
  const phone = await anew(browser, watched);
  await saysYes(phone, await invites(anna, short, "Marta", "ask, change"));
  const spare = await writesItDown(phone);
  const hub = new URL(phone.url()).origin;
  await phone.goto(`${hub}/my#HVLfr4vSYubBJVVwoCBLqf48Eu2YJeajgLVTLaGK5VQ1`); // a code from a computer, as long as their own key lies here
  await phone.reload();
  await expect(news(phone).first()).toHaveText("Your own key lies in this browser, so no computer can let it in. Type your spare key on that computer first. Then this browser is out, and you connect it there.");
  await expect(phone.getByRole("button", { name: "Connect this browser" })).toHaveCount(0);
  const { ends } = martas.types(["me", "--hub", hub], { page });
  await part(page, "Let this computer in").getByLabel("Your spare key").fill(spare);
  await press(page, "Let it in");
  await expect(news(page)).toContainText("This computer is in.");
  await expect(news(page)).toContainText("The browser in which you had your maps until now is out. When you want them there, too, connect it here.");
  await seesNothingWrong(page, "taken over");
  await open(page, "Your phone, and other browsers");
  await press(page, "Connect a browser");
  const code = (await part(page, "Your phone, and other browsers").locator(".key code").textContent())!;
  await phone.goto(code); // the page there finds out by itself that its key is over
  await press(phone, "Connect this browser");
  await page.getByLabel("The number that your browser shows").fill((await phone.locator(".number code").textContent())!, GOES_BY);
  await press(page, "Connect it");
  await expect(theirMaps(phone)).toHaveCount(1, GOES_BY);
  await page.close();
  await ends;
  const { status, said } = await anna.types(["people", short, "--change", "Marta", "--may", "ask, change", "--yes"]).ends;
  expect([status, said.includes("They have only a browser")]).toEqual([0, false]);
  await phone.context().close();
});

test("where they don't get in any more, the page says so, and the map can go from there", async ({ browser, hub, watched, aComputer, sends }) => {
  const anna = aComputer();
  const short = await sends(anna);
  const marta = await anew(browser, watched, false);
  await saysYes(marta, await invites(anna, short, "Marta"));
  await anna.types(["people", short, "--end", "Marta", "--yes"]).ends;
  await marta.reload();
  await expect(marta.getByRole("listitem").first()).toContainText("You don't get in there any more. Somebody has taken you off its list, or the map is gone.");
  await seesNothingWrong(marta, "off the list");
  await expect(theirMaps(marta).filter({ hasText: NAME })).toHaveCount(0);
  await press(marta, "Take it off this page");
  await expect(marta.locator("main")).toContainText("There is no map yet.");
  await mine(marta, hub);
  await expect(part(marta, "Another invitation").getByLabel("Open its link in this browser, or paste it here")).toBeVisible();
  await seesNothingWrong(marta, "no map");
  await marta.context().close();
});

test("a map at another hub can't be opened there, and everything else goes on. It can go from there, too", async ({ browser, hub, aComputer, sends }) => {
  const anna = aComputer();
  const short = await sends(anna);
  const marta = await anew(browser, () => {}, false); // the browser itself says that this page may ask only its own hub
  await saysYes(marta, await invites(anna, short, "Marta"));
  const { own } = (await newestFrom((await fromPaper(await writesItDown(marta))) as string, hub))!;
  await ownList(own, hub).change((maps) => [...maps, { address: "x".repeat(22), name: "The orchard", day: "2026-12-30", as: "Marta", hub: "https://maps.our-team.example" }]);
  await marta.reload();
  const orchard = marta.getByRole("listitem").filter({ hasText: "The orchard" });
  await expect(orchard).toContainText("It stands at another hub, and a page like this one can't ask there.", GOES_BY);
  await expect(theirMaps(marta).filter({ hasText: NAME })).toHaveCount(1);
  await press(marta, "Take it off this page");
  await expect(orchard).toHaveCount(0);
  await marta.context().close();
});

test("a browser that keeps nothing says no yes, and one whose hub is silent says it with the next click", async ({ browser, hub, watched, aComputer, sends }) => {
  const anna = aComputer();
  const short = await sends(anna);
  const link = await invites(anna, short, "Marta");
  const [forgets, marta] = [await anew(browser, watched, false), await anew(browser, () => {}, false)]; // the browser itself says that nobody answers
  await forgets.addInitScript(() => Object.defineProperty(IDBObjectStore.prototype, "put", { value: () => { throw new DOMException("No", "DataCloneError"); } }));
  await forgets.goto(link);
  await press(forgets, "Say yes in this browser");
  await expect(theAlert(forgets)).toContainText("This browser keeps no key, so nobody can say yes in it.");
  await marta.goto(link);
  await expect(marta.getByRole("button", { name: "Say yes in this browser" })).toBeVisible();
  const heal = hub.break("after", 1, (_, path) => path.endsWith("/yes")); // the hub has heard it, and nobody hears that
  await press(marta, "Say yes in this browser");
  await expect(theirMaps(marta).or(theAlert(marta))).toBeVisible();
  heal();
  if (await theAlert(marta).isVisible()) await press(marta, "Say yes in this browser");
  await expect(theirMaps(marta)).toHaveText([NAME]);
  expect(hub.there.size).toBeGreaterThan(0);
  const goesOn = hub.break("before", Infinity, (_, path) => path.startsWith("/api/"));
  await theirMaps(marta).click();
  await expect(theAlert(marta)).toContainText("The hub doesn't answer.", GOES_BY);
  goesOn();
  await theirMaps(marta).click();
  await expect(marta).toHaveTitle(new RegExp(NAME));
  for (const page of [forgets, marta]) await page.context().close();
});
