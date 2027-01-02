// A copy of a map, opened by the built app in a real browser. A test fails when the page complains about anything, or asks somebody else.

import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, test as plain, type Page } from "@playwright/test";
import type { Question } from "../../src/core/index.ts";
import { ISSUER } from "../a-company-login.ts";
import { copyOf, opened } from "../a-copy.ts";
import { root } from "../maps.ts";

export const MAIN = path.join(root, "dist/commands/main.js");

/** What a program does over the web address, such as Claude: it reads the questions, asks, answers and deletes. */
export function asAProgram(address: string) {
  const send = async (method: string, to: string, said?: object) => {
    const answer = await fetch(`${address}/api/questions${to}`, { method, ...(said && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(said) }) });
    return { status: answer.status, ...((await answer.json()) as { question: Question; questions: Question[]; cannot?: string }) };
  };
  return {
    all: async () => (await send("GET", "")).questions,
    ask: async (at: string, who: string, words: string) => (await send("POST", "", { at, who, words })).question,
    answer: async ({ id }: Question, who: string, words: string) => (await send("POST", `/${id}/answers`, { who, words })).question,
    /** "answers" is how many it has read. */
    remove: ({ id }: Question, answers: number) => send("DELETE", `/${id}?answers=${answers}`),
  };
}

/** The app and the hub of the tests, and the login of a company, where somebody goes to sign in. */
const MAY_BE_ASKED = ["127.0.0.1", new URL(ISSUER).hostname];
/** A test fails when a page that it watches complains about anything, or asks somebody else. */
export async function watching({}, use: (watched: (page: Page) => void) => Promise<void>) {
  const complaints: string[] = [];
  const fine = /status of (?:400|401|403|404|409|410|412|422|502|503)|is not cross-origin isolated/; // a no that the page shows, and what Safari says about every page that keeps to itself
  await use((page) => {
    page.on("console", (m) => ["error", "warning"].includes(m.type()) && !fine.test(m.text()) && complaints.push(m.text()));
    page.on("pageerror", (e) => complaints.push(e.message));
    page.on("request", (r) => !MAY_BE_ASKED.includes(new URL(r.url()).hostname) && complaints.push(`It asks ${r.url()}`));
  });
  if (complaints.length) throw new Error(`The page complains:\n${complaints.join("\n")}`);
}

export type Copy = { folder: string; address: string; program: ReturnType<typeof asAProgram> };

export const test = plain.extend<{ from: string; copy: Copy; watched: (page: Page) => void }>({
  from: ["examples/newspaper", { option: true }],
  copy: async ({ from }, use) => {
    const { folder, throwAway } = copyOf(from);
    const app = await opened(folder, [], MAIN);
    await use({ folder, address: app.address, program: asAProgram(app.address) });
    await app.close();
    throwAway();
  },
  watched: watching,
  // the copy comes first, so it is closed last: a page that is still open would ask an app that is gone
  context: async ({ copy: _, context }, use) => use(context),
  page: async ({ page, watched }, use) => {
    watched(page);
    await use(page);
  },
});

export { expect };

/** An open page follows within two seconds: the map promises it. A computer at GitHub stands still for longer now and then, so there it only has to follow. */
export const within = (seconds: number) => ({ timeout: (process.env.CI ? 20 : seconds) * 1000 });

/** And not its name in a closed box. An address can also say how the map looks. */
export const inThePicture = (page: Page, address: string) => page.locator(`.picture a:is(.title, .box, .arrow):is([href="/${address}"], [href^="/${address}?"])`);
/** All of it can be seen on the left. Safari can't say that about words in a drawing, so it is measured here. */
export const inSight = (its: Locator) =>
  expect
    .poll(() =>
      its.evaluate((e) => {
        const [at, left] = [e.getBoundingClientRect(), e.closest(".left")!.getBoundingClientRect()];
        return at.top > Math.max(left.top, 0) - 1 && at.bottom < Math.min(left.bottom, innerHeight) + 1;
      }),
    )
    .toBe(true);
/** What stands on the left: one of the three, and what was open stays open. */
export const look = (page: Page, at: "Map" | "List" | "Questions") => page.getByRole("group", { name: "What you see on the left" }).getByRole("button", { name: at }).click();
export const theList = (page: Page) => page.getByRole("navigation", { name: "The map as a list" });
export const allQuestions = (page: Page) => page.getByRole("navigation", { name: "All questions" });
/** The names above the picture: where somebody is, and the way back. */
export const theWay = (page: Page) => page.getByRole("navigation", { name: "Where you are on the map" });

/** The field at the foot of a page, for something that isn't clear there. */
/** Does the browser ask somebody before they leave this page, because something of theirs stands nowhere else? */
export const isHeldBack = (page: Page) => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
export const theField = (page: Page) => page.getByRole("textbox", { name: /^What (?:else )?is not clear/ });
export async function askThere(page: Page, who: string, words: string) {
  await theField(page).fill(words);
  await page.getByLabel("Asked by").fill(who);
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved. Nobody gets a message about it, so tell somebody who would know.");
}
/** A question on the page of its place, by the words it begins with. */
export const theQuestion = (page: Page, words: string) => page.getByRole("article").getByRole("group", { name: words });
export async function answerThere(page: Page, question: string, who: string, words: string) {
  await theQuestion(page, question).getByLabel("An answer").fill(words);
  await theQuestion(page, question).getByLabel("Answered by").fill(who);
  await theQuestion(page, question).getByRole("button", { name: "Answer", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
}

/** "but" are rules that this page can't keep, and whoever leaves one out says why. */
export async function seesNothingWrong(page: Page, where: string, but: string[] = []) {
  const { violations } = await new AxeBuilder({ page }).disableRules(but).setLegacyMode().analyze(); // without a second window, which only a page with others in it needs
  expect(violations.map((v) => `${where || "the first page"}: ${v.id}, ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
}
