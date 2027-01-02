// One wiki that a whole team shares. The network is made up here: a name leads to this computer, as the team's own name leads to theirs.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page, test as plain } from "@playwright/test";
import { copyOf, opened } from "../a-copy.ts";
import { loginInFront, NAME_IN } from "../a-login.ts";
import { answerThere, asAProgram, askThere, inThePicture, look, MAIN, seesNothingWrong, theField, theQuestion, within } from "./open.ts";

const TEAM = "map.our-team.example";
const BOOK = "arrows/can-they-have-this-room";
const LATE = "And if they come late?";
const EVERYBODY = "Everybody who can open this wiki can see it.";
const SILENT = "The wiki doesn't answer. What you see is the map as it was, and this page goes on by itself when it does. If your team has a login, open the wiki in another window and sign in again.";

/** Writes into the map of a folder where the team's wiki is. */
function setWiki(folder: string, address: string) {
  const file = path.join(folder, "system-map", "map.json");
  writeFileSync(file, readFileSync(file, "utf8").replace(/"format": 1,(?: "wiki": "[^"]*",)?/, `"format": 1, "wiki": "${address}",`));
}

type Shared = { folder: string; /** Where the program listens. */ listens: string; /** Where the team opens it. */ address: string };
const test = plain.extend<{ /** What stands behind "share", when names come from the login. */ names: string[]; team: Shared; login: Awaited<ReturnType<typeof loginInFront>>; person: () => Promise<Page> }>({
  names: [[], { option: true }],
  team: async ({ names }, use) => {
    const { folder, throwAway } = copyOf("examples/room-booking");
    const wiki = await opened(folder, ["share", "127.0.0.1:0", ...names], MAIN);
    const address = `http://${TEAM}:${new URL(wiki.address).port}`;
    setWiki(folder, address);
    await use({ folder, listens: wiki.address, address });
    await wiki.close();
    throwAway();
  },
  login: async ({ team }, use) => {
    const login = await loginInFront();
    login.leadsTo(team.listens);
    setWiki(team.folder, `http://${TEAM}:${login.port}`);
    await use(login);
    await login.close();
  },
  /** Somebody at a computer of their own: nothing that one browser remembers is known to the other. */
  person: async ({ browser, team: _ }, use) => {
    const complaints: string[] = [];
    const all: Page[] = [];
    await use(async () => {
      const page = await (await browser.newContext()).newPage();
      page.on("pageerror", (e) => complaints.push(e.message));
      page.on("request", (r) => new URL(r.url()).hostname !== TEAM && complaints.push(`It asks ${r.url()}`));
      all.push(page);
      return page;
    });
    for (const page of all) await page.context().close();
    expect(complaints).toEqual([]);
  },
});
test.use({ launchOptions: { args: [`--host-resolver-rules=MAP ${TEAM} 127.0.0.1`] } });

test("two people at two computers ask and answer in the same wiki, with nothing but a browser [system-map: parts/wiki, arrows/here-is-my-question]", async ({ team, person }) => {
  const [anna, ben] = [await person(), await person()];
  await Promise.all([anna.goto(`${team.address}/${BOOK}`), ben.goto(team.address)]);
  expect(await anna.evaluate(() => isSecureContext)).toBe(false); // without https a browser gives a page less, and it has to do without that
  await theField(anna).focus();
  await expect(anna.getByText(EVERYBODY)).toBeVisible();
  await expect(anna.getByText("It stays on this computer")).toHaveCount(0);
  await askThere(anna, "Anna", LATE);

  await expect(ben.getByRole("status")).toHaveText(`New: Anna asks. ${LATE}`, within(2));
  await ben.getByRole("status").getByRole("link").click();
  await theQuestion(ben, LATE).getByLabel("An answer").focus();
  await expect(ben.getByLabel("Answered by")).toHaveValue(""); // his browser doesn't know her name
  await answerThere(ben, LATE, "Ben", "Then the room is still theirs.");
  await expect(theQuestion(anna, LATE)).toContainText("Then the room is still theirs.", within(2));

  // and a program at a third one, by the address that stands in the map
  const said = (await asAProgram(team.listens).all()).find((q) => q.words === LATE)!;
  expect(said).toMatchObject({ at: BOOK, who: "Anna", answers: [{ who: "Ben" }] });
  await seesNothingWrong(ben, "a shared wiki");

  // anybody could have typed "Ben", so the page says that, and that there is another way
  await ben.getByRole("button", { name: "How to read this map" }).click();
  await expect(ben.getByText("Whoever can open this wiki can ask, answer and delete, under any name. The names can come from your team's login instead. Your team decides what the map says.")).toBeVisible();
});

test("without https a page gets no clipboard: the words for an AI are copied all the same, and the picture is saved [system-map: arrows/what-can-i-count-on-here]", async ({ team, person }) => {
  const anna = await person();
  await anna.goto(team.address);
  await anna.getByRole("button", { name: "Copy AI" }).click();
  const its = anna.getByRole("dialog");
  const says = its.locator(".does").getByRole("status").filter({ hasText: /./ }); // the other one says nothing
  await its.getByRole("button", { name: "Copy the explanation" }).click();
  await expect(says).toHaveText("Copied. Paste it into a chat.");
  const words = await its.getByRole("region", { name: "The explanation" }).textContent();
  const [saved] = await Promise.all([anna.waitForEvent("download"), its.getByRole("button", { name: "Save the picture" }).click()]);
  expect(saved.suggestedFilename()).toBe("system.png");
  expect(readFileSync(await saved.path()).subarray(1, 4).toString()).toBe("PNG");
  await expect(says).toHaveText("Saved as system.png. Put it into a chat.");
  await its.getByRole("button", { name: "Close" }).click();
  await expect(anna.locator("dialog")).toHaveCount(0); // it has a picture too, with the same boxes, and is still on the page for a moment when nobody sees it any more
  await inThePicture(anna, "parts/page").click();
  await theField(anna).focus();
  await anna.keyboard.press("ControlOrMeta+V");
  await expect(theField(anna)).toHaveValue(words!.trimEnd());
  await theField(anna).fill("");
});

test("with the team's own login in front nobody comes in without it, and when it has run out no word is lost [system-map: parts/server, parts/browser]", async ({ team, login, person }) => {
  const [address, anna] = [`http://${TEAM}:${login.port}`, await person()];
  await anna.goto(`${address}/${BOOK}`);
  await expect(anna.getByRole("heading")).toHaveText("Who are you?");
  expect(await (await fetch(`http://127.0.0.1:${login.port}/api/questions`)).text()).not.toContain("questions");

  // through it, everything is as it is without one. Names are typed too, although this login would know them
  await anna.getByRole("link", { name: "Anna" }).click();
  await inThePicture(anna, "arrows/which-rooms-are-free").getByText("Which rooms are free?").click();
  await askThere(anna, "Anna from the desk", "Also on Sundays?");

  // it runs out in the middle of a question
  await theField(anna).fill(LATE);
  login.runOut();
  await expect(anna.getByRole("alert").first()).toHaveText(SILENT, within(3));
  await anna.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(anna.locator("form").getByRole("alert")).toHaveText("System Map Wiki doesn't answer, so nothing is saved. Try it again when it runs.");
  await expect(theField(anna)).toHaveValue(LATE);

  const second = await anna.context().newPage();
  await second.goto(address);
  await second.getByRole("link", { name: "Anna" }).click();
  await expect(anna.getByRole("alert").first()).toBeEmpty(within(3));
  await anna.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(theQuestion(anna, LATE)).toBeVisible();
  const by = (await asAProgram(team.listens).all()).map((q) => [q.who, q.words]);
  expect(by).toEqual(expect.arrayContaining([["Anna from the desk", "Also on Sundays?"], ["Anna from the desk", LATE]]));
});

test.describe("names come from the team's login", () => {
  test.use({ names: ["--names-from", NAME_IN] });
  const signIn = async (page: Page, port: number, name: string) => {
    await page.goto(`http://${TEAM}:${port}`);
    await page.getByRole("link", { name }).click();
    await page.goto(`http://${TEAM}:${port}/${BOOK}`);
  };

  test("nobody types one, and everybody's own stands at what they write [system-map: parts/server, arrows/here-is-my-question]", async ({ login, person }) => {
    const [anna, ben] = [await person(), await person()];
    await Promise.all([signIn(anna, login.port, "Anna"), signIn(ben, login.port, "Ben")]);
    await theField(anna).fill(LATE);
    await expect(anna.locator("form")).toContainText("Asked by Anna");
    await expect(anna.getByLabel("Asked by")).toHaveCount(0);
    await seesNothingWrong(anna, "a question under the login's name");
    await anna.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(anna.getByRole("status")).toHaveText("Saved. Nobody gets a message about it, so tell somebody who would know.");
    await expect(theQuestion(anna, LATE)).toContainText("Anna, ");

    await expect(ben.getByRole("status")).toHaveText(`New: Anna asks. ${LATE}`, within(2));
    await ben.getByRole("status").getByRole("link").click();
    await theQuestion(ben, LATE).getByLabel("An answer").fill("Then the room is still theirs.");
    await expect(theQuestion(ben, LATE)).toContainText("Answered by Ben");
    await theQuestion(ben, LATE).getByRole("button", { name: "Answer", exact: true }).click();
    await expect(theQuestion(anna, LATE).locator(".answer")).toHaveText(/^Ben, .*Then the room is still theirs\.$/, within(2));

    expect(await anna.evaluate(() => localStorage.getItem("system-map-wiki: name"))).toBeNull(); // it is the login's, and not this browser's
    await ben.getByRole("button", { name: "How to read this map" }).click();
    await expect(ben.getByText("Whoever can open this wiki can ask, answer and delete, under the name from your team's login. Your team decides what the map says.")).toBeVisible();
  });

  test("somebody else signs in at the same computer: what was typed stays, and it goes out under their name [system-map: parts/browser]", async ({ team, login, person }) => {
    const page = await person();
    await signIn(page, login.port, "Anna");
    await theField(page).fill(LATE);
    await expect(page.locator("form")).toContainText("Asked by Anna");
    login.runOut();
    await expect(page.getByRole("alert").first()).toHaveText(SILENT, within(3));
    await signIn(await page.context().newPage(), login.port, "Ben");
    await expect(page.locator("form")).toContainText("Asked by Ben", within(3));
    await expect(theField(page)).toHaveValue(LATE);
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(theQuestion(page, LATE)).toContainText("Ben, ");
    expect(readFileSync(path.join(team.folder, "system-map", "map.json"), "utf8")).toContain(TEAM); // and nothing of it stands in the map
  });

  test("nobody can write as somebody else, or go around the login. What Claude writes says for whom [system-map: parts/server, arrows/what-has-been-asked]", async ({ team, login }) => {
    const ask = async (address: string, headers: Record<string, string>, who?: string) => {
      const answer = await fetch(`${address}/api/questions`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify({ at: BOOK, words: LATE, ...(who && { who }) }), redirect: "manual" });
      return { status: answer.status, who: ((await answer.json()) as { question?: { who: string } }).question?.who };
    };
    const [through, asBen] = [`http://127.0.0.1:${login.port}`, { Cookie: "round=1.Ben" }];
    expect(await ask(through, asBen, "Anna")).toEqual({ status: 201, who: "Ben" });
    expect(await ask(through, { ...asBen, [NAME_IN]: "Anna" }, "Anna")).toEqual({ status: 201, who: "Ben" }); // the login puts its own in place of that
    expect(await ask(through, asBen, "Claude")).toEqual({ status: 201, who: "Claude, for Ben" });
    expect(await ask(through, { [NAME_IN]: "Anna" }, "Anna")).toEqual({ status: 401, who: undefined });
    expect(await ask(team.listens, {}, "Anna")).toEqual({ status: 403, who: undefined });
    expect(await (await fetch(team.listens)).text()).toContain("Open it through the login.");
  });
});

plain("on somebody's own computer the page says that the team can't see it, and leads to the team's wiki [system-map: parts/wiki]", async ({ page }) => {
  const { folder, throwAway } = copyOf("examples/room-booking");
  setWiki(folder, "https://map.our-team.example");
  const mine = await opened(folder, [], MAIN);
  await page.goto(`${mine.address}/${BOOK}`);
  await theField(page).fill(LATE);
  await expect(page.locator("form").getByText("It stays on this computer. To reach your team, write it in your team's wiki.")).toBeVisible();
  const link = page.locator("form").getByRole("link", { name: "your team's wiki" });
  expect([await link.getAttribute("href"), await link.getAttribute("target")]).toEqual([`https://${TEAM}/${BOOK}`, "_blank"]);
  await page.getByRole("button", { name: "How to read this map" }).click();
  await expect(page.getByText("Whoever can open this wiki can ask, answer and delete, under any name. Your team decides what the map says.")).toBeVisible(); // nobody else is there
  await look(page, "Questions");
  await expect(page.getByText("Here stands only what was asked on this computer. What your team asks stands in your team's wiki.")).toBeVisible();
  await seesNothingWrong(page, "a wiki of one's own beside the team's");
  await mine.close();
  throwAway();
});
