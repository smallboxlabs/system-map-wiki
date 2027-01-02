// A map that asks for the login of a company, in a real browser: somebody goes there, signs in, and comes back to where they were. The login isn't on the
// internet, and its page has one link for each of its people.

import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { BrowserContext, Page } from "@playwright/test";
import { comesBackTo, type Link, linkAndBack, type Login, type Mine, newKey, readLink, whatIsMine } from "../../src/links/index.ts";
import { aLogin, type ALogin, CLIENT } from "../a-company-login.ts";
import type { Hub } from "../a-hub.ts";
import { office, WITH_ITS_OWN } from "../inside.ts";
import { type Computer, fits, news, press, test as computers } from "./a-computer.ts";
import { everythingHeard, NAME, test as plain } from "./a-link.ts";
import { expect, seesNothingWrong, theField, theQuestion, within } from "./open.ts";

const WHERE = "login.example.com";
const [FIRST, SIGN_IN, ANOTHER] = ["Sign in to open this map", "Sign in", "Use another account"];
const PRIVACY = /^127\.0\.0\.1:\d+ only checks that you belong there\. It keeps neither your name nor your mail address\.$/;
const WORDS = "And for a whole day?";
const ASKS = "This map was opened from the computer of Marta. Should your sign-in count there, too?";
const [YES, ONLY_HERE] = ["Yes, I am Marta", "No, only here"];
const above = (page: Page) => page.locator(".trouble");

/** In this browser the login of the company can be found. */
const finds = (context: BrowserContext, company: ALogin) =>
  context.route(`https://${WHERE}/**`, async (route) => {
    const request = route.request();
    await route.fulfill(company.answers(request.method(), request.url(), request.postData() ?? ""));
  });
const asksFor = async (hub: Hub, company: ALogin, its: Partial<Login> = {}): Promise<Login> => {
  company.pages.push(await comesBackTo(hub.address, company.issuer));
  hub.logins.set(company.issuer, company);
  return { issuer: company.issuer, client: CLIENT, scope: "openid", type: "code", only: {}, ...its };
};
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const pick = (page: Page, name: string) => page.getByRole("link", { name, exact: true }).click();
async function signsIn(page: Page, name: string) {
  await press(page, SIGN_IN);
  await expect(title(page)).toHaveText("Sign in at the company");
  await pick(page, name);
}
/** Somebody gets a place on the list, on a computer of their own, and only to read. */
async function getsIn(name: string, { mine, hub, address }: { mine: Mine; hub: Hub; address: string }): Promise<Mine> {
  const theirs = whatIsMine(newKey(), { address: hub.address });
  await theirs.sayYes(readLink((await mine.invite(address, { name, may: 1, from: "Anna", called: NAME, place: null }))!) as Link);
  await mine.people(address);
  return theirs;
}
/** They were in another window for a while, and come back to this one. */
const comesBack = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));

type Its = { address: string; toRead: string; toAsk: string };
const test = plain.extend<{ company: ALogin; sendsIt: (its?: Partial<Login>) => Promise<Its> }>({
  company: async ({ context }, use) => {
    const company = aLogin();
    await finds(context, company);
    await use(company);
  },
  /** Somebody sends a map, and it asks for the login from then on. */
  sendsIt: async ({ hub, mine, send, company }, use) =>
    use(async (its) => {
      const toRead = await send();
      const address = new URL(toRead).pathname.slice(1);
      const toAsk = (await mine.usualLink(address, true))!;
      await mine.askForLogin(address, await asksFor(hub, company, its));
      return { address, toRead, toAsk };
    }),
});

test.describe("with a link [system-map: parts/browser, parts/links, arrows/open-this-link, arrows/what-stands-at-this-address]", () => {
  test("somebody signs in and comes back to the page of the map that they wanted, and every other window of theirs opens it, too, on a phone", async ({ page, context, browser, hub, company, sendsIt }) => {
    const { toRead, address } = await sendsIt();
    const wanted = `${toRead}/parts/desk`;
    await page.goto(wanted);
    await expect(title(page)).toHaveText(FIRST);
    await expect(page.locator("main")).toContainText(`It asks for the login of a company. You sign in at ${WHERE}, and then you come back here. That counts for twelve hours.`);
    await expect(page.getByText(PRIVACY)).toBeVisible();
    await expect(page.locator("body")).not.toContainText(NAME); // nothing of it stands here yet
    await expect(page.getByRole("button", { name: ANOTHER })).toHaveCount(0);
    await seesNothingWrong(page, "the sign-in");
    await fits(page);

    await signsIn(page, "Maria");
    await expect(page).toHaveTitle(`Desk · ${NAME}`, within(15));
    expect(page.url()).toBe(wanted);
    const [went, redeemed] = company.heard.map(({ url, body }) => `${url.href} ${body}`);
    for (const secret of [address, toRead.split("#")[1]!]) expect(`${went} ${redeemed}`).not.toContain(secret);
    const code = new URLSearchParams(redeemed!.split(" ")[1]).get("code")!;
    expect(everythingHeard(hub).join("\n")).not.toContain(code); // what the login has sent along stands behind the #, and only this browser reads it
    expect(await page.evaluate(() => JSON.stringify(Object.entries(sessionStorage)))).not.toMatch(/verifier|token/); // and nothing of it lies around

    await page.goBack(); // many people do that, and come by the login once more
    await pick(page, "Maria");
    await expect(page.getByRole("alert")).toHaveText("This sign-in wasn't begun in this window, or it is over already. Open the map once more, and sign in there.");
    await press(page, "Back to the map");
    await expect(page).toHaveTitle(`Desk · ${NAME}`, within(15));

    const other = await context.newPage();
    await other.goto(toRead);
    await expect(other).toHaveTitle(NAME);
    const elsewhere = await (await browser.newContext()).newPage();
    await elsewhere.goto(toRead);
    await expect(title(elsewhere)).toHaveText(FIRST);
    await elsewhere.context().close();
  });

  test("whoever gives a link on reads where others have to sign in, also when they didn't have to do it themselves, because the map is theirs", async ({ page, context, mine, sendsIt }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const { toRead, toAsk, address } = await sendsIt();
    const [read, ask] = ["Whoever has it can read the whole map, also when somebody passes it on.", "Whoever has it can read the whole map, and ask and answer there, also when somebody passes it on."];
    for (const [link, says, gives] of [[toRead, read, toRead], [toAsk, ask, toAsk], [(await mine.linkToOpen(address)).link, read, toRead]] as const) {
      await page.goto("about:blank");
      await page.goto(link);
      if (link === gives) await signsIn(page, "Maria");
      await expect(page).toHaveTitle(NAME, within(15));
      await press(page, "Share");
      await expect(page.getByRole("dialog")).toContainText(`${says} Before the map opens, they have to sign in at ${WHERE}.`);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(gives);
    }
  });

  test("when the twelve hours are over while somebody reads the map as text, they sign in from there, and come back to it", async ({ page, hub, sendsIt }) => {
    const { toAsk } = await sendsIt();
    await page.goto(`${toAsk}/sm`);
    await signsIn(page, "Maria");
    await expect(page).toHaveTitle(`As text · ${NAME}`, within(15));
    await expect(above(page)).toHaveCount(0);
    hub.later(12);
    await expect(above(page)).toContainText(`Nothing new comes here, and nothing that you write is sent, until you have signed in at ${WHERE}.`, within(15));
    await seesNothingWrong(page, "the text, when the hours are over", ["skip-link"]);
    await signsIn(page, "Maria");
    await expect(page.locator("pre")).toContainText("system map in one file", within(15));
    await expect(above(page)).toHaveCount(0);
  });

  test("when it doesn't work, they read why, and get back to the map to try it again, on a phone", async ({ page, company, sendsIt }) => {
    const { toRead } = await sendsIt({ only: { department: "Books" } });
    await page.goto(toRead);
    await press(page, SIGN_IN);
    await pick(page, "I don't want to");
    await expect(title(page)).toHaveText("You aren't signed in");
    await expect(page.getByRole("alert")).toHaveText(`${WHERE} says: They didn't want to.`);
    expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe("/back/");
    await seesNothingWrong(page, "a no of the login");
    await press(page, "Back to the map");
    await expect(title(page)).toHaveText(FIRST);

    await signsIn(page, "Ben");
    const NOT_FOR_THEM = "This map is only for people of whom the login says department = Books, and it doesn't say that of you.";
    await expect(page.getByRole("alert")).toContainText(NOT_FOR_THEM, within(15));
    for (let looks = 0; looks < 2; looks++) {
      const looked = page.waitForResponse((answer) => answer.url().includes("/api/maps/")); // whether they have signed in in another window. The page also does that by itself, every few seconds
      await comesBack(page);
      await looked;
    }
    await expect(page.getByRole("alert")).toContainText(NOT_FOR_THEM); // somebody who reads slowly can still read it
    company.people.set("Maria", { sub: "maria-7f3a", department: "Books" });
    await press(page, ANOTHER);
    await expect(page.locator("#asks")).toHaveText("select_account");
    await pick(page, "Maria");
    await expect(page).toHaveTitle(NAME, within(15));
  });

  test("whoever comes to the page of the login by themselves hears where to begin", async ({ page, hub }) => {
    await page.goto(`${hub.address}/back/XnSsDRmTpJ65RafmEvFUar#code=1&state=2`);
    await expect(page.getByRole("alert")).toHaveText("This sign-in wasn't begun in this window, or it is over already. Open the map once more, and sign in there.");
    await expect(page.getByRole("button")).toHaveCount(0);
  });

  test("when the twelve hours are over, the map stays, and what they have typed is there again after they have signed in, on a phone", async ({ page, hub, company, sendsIt }) => {
    const { toAsk } = await sendsIt();
    const asked: string[] = []; // whether they really want to leave, because something that they have typed would be gone
    page.on("dialog", (dialog) => void (asked.push(dialog.type()), dialog.accept()));
    const isHeldBack = () => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
    await page.goto(`${toAsk}/parts/desk`);
    await signsIn(page, "Maria");
    await theField(page).fill(WORDS, within(15));
    hub.later(12);
    await page.getByLabel("Asked by").fill("Maria");
    await press(page, "Ask");
    const over = page.locator(".trouble");
    await expect(over).toContainText(`Nothing new comes here, and nothing that you write is sent, until you have signed in at ${WHERE}. That counts for twelve hours. What you have typed waits for you.`);
    await expect(page.locator(".cannot")).toHaveText("This map asks you to sign in first. Do that above the map, and then send this.");
    await expect(title(page)).toBeVisible();
    await seesNothingWrong(page, "the hours are over", ["skip-link"]);
    await fits(page);

    company.isSilent = true;
    await press(page, SIGN_IN);
    await expect(over.locator(".cannot")).toContainText(`${WHERE} doesn't say right now how somebody signs in there.`);
    expect(await isHeldBack()).toBe(true); // they are still here
    company.isSilent = false;
    await signsIn(page, "Maria");
    await expect(theField(page)).toHaveValue(WORDS, within(15));
    expect(asked).toEqual([]);
    await expect(over).toHaveCount(0);
    await press(page, "Ask");
    await expect(theQuestion(page, WORDS)).toContainText("Maria");
  });

  test("whoever signs in in another window goes on in this one, too: before the map was open here, and when the twelve hours are over", async ({ page, context, hub, sendsIt }) => {
    const { toAsk } = await sendsIt();
    const other = await context.newPage();
    for (const one of [page, other]) {
      await one.goto(toAsk);
      await expect(title(one)).toHaveText(FIRST);
    }
    for (const round of ["the first time", "the next day"]) {
      await signsIn(other, "Maria");
      await expect(other, round).toHaveTitle(NAME, within(15));
      await comesBack(page);
      await expect(page, round).toHaveTitle(NAME, within(15));
      await expect(page.getByRole("button", { name: SIGN_IN })).toHaveCount(0, within(15));
      hub.later(12);
      for (const one of [page, other]) await expect(one.getByRole("button", { name: SIGN_IN })).toBeVisible(within(15));
    }
  });

  test("in a browser that keeps nothing for long it counts for this window, and in one that keeps nothing they hear that before they go, on a phone", async ({ page, company, sendsIt }) => {
    const { toRead } = await sendsIt();
    const keepsNothing = (where: string) => page.addInitScript((its) => Object.defineProperty(window, its, { get: () => { throw new DOMException("No", "SecurityError"); } }), where);
    await keepsNothing("localStorage");
    await page.goto(toRead);
    await signsIn(page, "Maria");
    await expect(page).toHaveTitle(NAME, within(15));
    await keepsNothing("sessionStorage");
    await page.reload();
    company.heard.length = 0;
    await press(page, SIGN_IN);
    await expect(page.getByRole("alert")).toHaveText("This browser keeps nothing for this page, so nobody can sign in here. In another one it goes.");
    expect(company.heard).toEqual([]);
  });

  test("a colleague who gets somebody else's window reads whose computer has opened it, and lets in nobody but themselves [system-map: arrows/keep-this-locked-map]", async ({ page, browser, hub, mine, sendsIt }) => {
    const { address } = await sendsIt();
    const marta = await getsIn("Marta", { mine, hub, address });
    const heard: string[] = [];
    const hers = createServer((asked, answer) => (heard.push(asked.url!), void answer.end())).listen(0, "127.0.0.1");
    await new Promise((done) => hers.once("listening", done));
    const { link } = await marta.linkToOpen(address);
    await page.goto(linkAndBack(link, `http://127.0.0.1:${(hers.address() as AddressInfo).port}/${"a".repeat(22)}`));
    await signsIn(page, "Ben");
    await expect(page).toHaveTitle(NAME, within(15));
    await expect(above(page).locator("p")).toHaveText(ASKS);
    const herBrowser = await (await browser.newContext()).newPage();
    await herBrowser.goto(link);
    await expect(title(herBrowser)).toHaveText(FIRST);
    await expect(marta.get(address)).rejects.toThrow("This map asks for the login of a company");
    await press(page, ONLY_HERE);
    await expect(above(page)).toHaveCount(0);
    expect(heard).toEqual([]);
    await herBrowser.context().close();
    hers.close();
  });

  test("whoever has two links to one map, and a place on its list, signs in with each of them once, and then each of them opens it", async ({ page, hub, mine, sendsIt }) => {
    const { address, toRead, toAsk } = await sendsIt();
    const { link } = await (await getsIn("Ben", { mine, hub, address })).linkToOpen(address);
    for (const isSignedIn of [false, true])
      for (const one of [toRead, toAsk, link]) {
        await page.goto("about:blank");
        await page.goto(one);
        if (!isSignedIn) await signsIn(page, "Ben");
        await expect(page).toHaveTitle(NAME, within(15));
      }
  });

  test("when the computer that has opened it doesn't wait any more, the page doesn't ask any more, and the map stays open", async ({ page, hub, mine, sendsIt }) => {
    const { address } = await sendsIt();
    const { link } = await (await getsIn("Marta", { mine, hub, address })).linkToOpen(address);
    const opens = linkAndBack(link, `http://127.0.0.1:9/${"a".repeat(22)}`);
    await page.clock.install();
    await page.goto(opens);
    await signsIn(page, "Ben");
    await expect(above(page).locator("p")).toHaveText(ASKS, within(15));
    await page.clock.fastForward("18:00");
    await expect(above(page)).toHaveCount(1);
    await page.clock.fastForward("02:00");
    await expect(above(page)).toHaveCount(0);
    await expect(page).toHaveTitle(NAME);

    await page.goto("about:blank");
    await page.goto(opens); // and now they look at something else in this window, and come back too late
    await expect(above(page).locator("p")).toHaveText(ASKS, within(15));
    await page.goto("about:blank");
    await page.clock.fastForward("20:00");
    await page.goBack();
    await expect(page).toHaveTitle(NAME, within(15));
    await expect(page.getByRole("article")).toBeVisible(within(15));
    await expect(above(page)).toHaveCount(0);
  });

  test("a box leads to a map that asks for a login, and they sign in there, and come back to the first one", async ({ page, hub, mine, send, company }) => {
    const inner = await send();
    const address = new URL(inner).pathname.slice(1);
    await mine.askForLogin(address, await asksFor(hub, company));
    const outer = await mine.newAddress();
    const at = inner.split("#")[0]!;
    const { link } = await mine.send(outer, "The office", { day: "2026-12-28", map: office(at), questions: {}, inside: { [WITH_ITS_OWN]: inner } }, { instead: null });
    await page.goto(`${link}/${WITH_ITS_OWN}`);
    await press(page, "Look inside");
    await expect(title(page)).toHaveText(FIRST);
    await signsIn(page, "Maria");
    await expect(page).toHaveTitle(NAME, within(15));
    await page.getByRole("button", { name: "Back to The office" }).click();
    await expect(page).toHaveTitle(/The office$/);
  });
});

computers.describe("on the list of the map [system-map: parts/browser, parts/commands, arrows/open-this-link]", () => {
  /** Marta stands on the list of Anna's map, and it asks for the login. Nothing that Marta types gets anything of it yet. */
  async function onItsList({ hub, context, aComputer, sends }: { hub: Hub; context: BrowserContext; aComputer: () => Computer; sends: (by: Computer) => Promise<string> }) {
    const company = aLogin();
    await finds(context, company);
    const [anna, marta] = [aComputer(), aComputer()];
    const short = await sends(anna);
    const link = /http\S+#\S+/.exec((await anna.types(["people", short, "--invite", "Marta"]).ends).said)![0];
    expect((await marta.types(["open", "--yes"], { pastes: link }).ends).status).toBe(0);
    await anna.types(["people", short]).ends;
    const { issuer, client } = await asksFor(hub, company);
    expect((await anna.types(["people", short, "--company-login", issuer, "--client", client, "--yes"]).ends).status).toBe(0);
    const opens = (page: Page, signsIn?: number) => marta.types(["links", short, "--open"], { page, ...(signsIn && { signsIn }) }).ends;
    const isIn = async () => {
      const { status, said } = await marta.types(["questions", "--of", short]).ends;
      if (status) expect(said).toContain(`It asks for the login of a company. Open it in your browser, and sign in at ${WHERE} there.`);
      return status === 0;
    };
    expect(await isIn()).toBe(false);
    return { opens, isIn };
  }

  computers("they sign in in the window that their computer has opened, and say once that it counts there, too. What they have typed by then stays, on a phone", async ({ page, context, hub, aComputer, sends }) => {
    const { opens, isIn } = await onItsList({ hub, context, aComputer, sends });
    const ends = opens(page);
    await expect(title(page)).toHaveText(FIRST);
    expect(page.url()).not.toContain("~"); // neither what opens this window, nor where the computer waits
    await signsIn(page, "Maria");
    await expect(page).toHaveTitle(NAME, within(15));
    await expect(above(page).locator("p")).toHaveText(ASKS);
    await expect(page.getByRole("article")).toContainText("You ask and answer here as Marta, and nobody else can use that name.");
    await seesNothingWrong(page, "whether it counts there, too", ["skip-link"]);
    await fits(page);
    expect(await isIn()).toBe(false);

    await page.locator('.picture a[href$="/parts/desk"]').first().click();
    await theField(page).fill(WORDS, within(15));
    await press(page, YES);
    expect(await ends).toEqual({ status: 0, said: expect.stringContaining(`sign in at ${WHERE} there. That counts for twelve hours.`) });
    await expect(above(page)).toHaveCount(0, within(15));
    await page.locator('.picture a[href$="/parts/desk"]').first().click();
    await expect(theField(page)).toHaveValue(WORDS, within(15));
    await expect(above(page)).toHaveCount(0);
    expect([await isIn(), page.url().includes("~")]).toEqual([true, false]);

    hub.later(12); // the next day, in the same window
    await page.reload();
    await signsIn(page, "Maria");
    await expect(theField(page)).toBeVisible(within(15));
    await expect(above(page)).toHaveCount(0);
    expect(await isIn()).toBe(true);
    const shown = [...hub.there.values()].flatMap(({ signedIn = [] }) => signedIn.flatMap(({ browser }) => browser || []));
    expect([shown.length, new Set(shown).size]).toEqual([2, 2]); // whoever has seen what the browser showed the day before gets in with that no more
    hub.later(12);
    await page.reload();
    await signsIn(page, "Ben"); // somebody else of the same company sits there
    await expect(page.getByRole("alert")).toContainText("Somebody else has signed in for this place on the list before, so it belongs to them.", within(15));
    await expect(page.getByRole("button", { name: ANOTHER })).toBeVisible();
  });

  computers("whoever has said that it counts only in this browser is asked once more when their computer opens the map again, and when that doesn't work they read why", async ({ page, context, hub, aComputer, sends }) => {
    const { opens, isIn } = await onItsList({ hub, context, aComputer, sends });
    const first = opens(page, 500);
    await signsIn(page, "Maria");
    await expect(page).toHaveTitle(NAME, within(15));
    await press(page, ONLY_HERE);
    await expect(above(page)).toHaveCount(0);
    await page.reload();
    await expect(page).toHaveTitle(NAME, within(15));
    await expect(above(page)).toHaveCount(0);
    expect([await isIn(), (await first).status]).toEqual([false, 0]);

    const late = opens(page, 500);
    await expect(above(page).locator("p")).toHaveText(ASKS, within(15));
    hub.later(12); // with a sign-in that is over nobody lets a computer in
    await comesBack(page);
    await expect(above(page).getByRole("button", { name: SIGN_IN })).toBeVisible(within(15));
    await expect(above(page)).toHaveCount(1);
    await signsIn(page, "Maria");
    await expect(above(page).locator("p")).toHaveText(ASKS, within(15));
    await press(page, ONLY_HERE);
    await expect(above(page)).toHaveCount(0);
    await late;

    for (const isBusy of [true, false]) {
      const again = opens(page);
      await expect(above(page).locator("p")).toHaveText(ASKS, within(15)); // in this browser they have signed in already
      if (isBusy) hub.answers = { status: 409, type: "application/json", body: JSON.stringify({ cannot: "Not right now." }), to: (method, path) => method === "POST" && path.endsWith("/login") };
      await press(page, YES);
      await again;
      if (isBusy) {
        await expect(page.locator("body")).toHaveText(/^127\.0\.0\.1:\d+ says: Not right now\.\s+You come to the map again with the way back of your browser\.$/);
        hub.answers = null;
        await page.goBack();
      }
      await expect(page).toHaveTitle(NAME, within(15));
      await expect(above(page)).toHaveCount(0);
      expect(await isIn()).toBe(!isBusy);
    }
  });

  computers("whoever owns the map doesn't sign in, and when their window is over, they read that, and nothing of a login", async ({ page, hub, aComputer, sends }) => {
    const [anna, { issuer, client }] = [aComputer(), await asksFor(hub, aLogin())];
    const short = await sends(anna);
    expect((await anna.types(["people", short, "--company-login", issuer, "--client", client, "--yes"]).ends).status).toBe(0);
    await anna.types(["links", short, "--open"], { page }).ends;
    await expect(page).toHaveTitle(NAME, within(15));
    for (const { ways } of hub.there.values()) for (const one of ways) if (one.kind === "window") one.until = 1; // a week later
    await page.reload();
    await expect(page.locator("main")).toContainText("In this window the map doesn't open any more. It was good for a week, or until something changed about your place at this map. Open it from your own list again.", within(15));
    await expect(page.getByRole("button", { name: SIGN_IN })).toHaveCount(0);
  });

  computers("whoever has only a browser sees among their maps which one asks for a login, and signs in there, on a phone", async ({ page, context, hub }) => {
    const company = aLogin();
    await finds(context, company);
    const mine = whatIsMine(newKey(), { address: hub.address });
    const address = await mine.newAddress();
    await mine.send(address, NAME, { day: "2026-12-28", map: { "map.json": `{ "name": "${NAME}" }`, "parts/desk.md": "# The desk\n\nIt says yes once.\n" }, questions: {} }, { instead: null });
    await mine.askForLogin(address, await asksFor(hub, company));
    const invited = (await mine.invite(address, { name: "Maria", may: 3, from: "Anna", called: NAME, place: null }))!;
    await page.goto(invited);
    await expect(page.locator("main")).toContainText(`The map also asks for the login of a company. So before it opens, you sign in at ${WHERE}, in a browser.`);
    await press(page, "Say yes in this browser");
    await expect(news(page).first()).toHaveText(`You are on the list of "${NAME}" now, as "Maria". The map stands here from now on.`);
    await mine.people(address);
    await page.goto(`${hub.address}/my`);
    const one = page.getByRole("listitem").filter({ hasText: NAME });
    await expect(one).toContainText(`Asks for the login at ${WHERE}`, within(20));
    await seesNothingWrong(page, "their maps");
    await one.getByRole("button").click();
    await signsIn(page, "Maria");
    await expect(page).toHaveTitle(NAME, within(15));
    await expect(above(page)).toHaveCount(0); // no computer has opened it
    await page.goto(`${hub.address}/my`);
    await expect(one).toContainText(`Asks for the login at ${WHERE}`, within(20)); // here nobody knows that they have signed in
    await one.getByRole("button").click();
    await expect(page).toHaveTitle(NAME, within(15));
  });
});
