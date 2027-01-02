// What this app is for: somebody asks, somebody else answers, and a program reads both. The map's files belong to whoever changes them, and the
// wiki only reads them. The programs that run here find no git, and no other program either.

import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { opened } from "../a-copy.ts";
import { allQuestions, answerThere, asAProgram, askThere, expect, inThePicture, look, MAIN, test, theQuestion, within } from "./open.ts";

const READY = "arrows/which-articles-are-ready";
const DATE = "And if the date is wrong?";

/** The map's files, letter by letter. */
function filesOf(folder: string): Record<string, string> {
  const map = path.join(folder, "system-map");
  const files = readdirSync(map, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
  return Object.fromEntries(files.map((f) => path.join(f.parentPath, f.name)).map((f) => [path.relative(map, f), readFileSync(f, "base64")]));
}

test("somebody asks, somebody else answers, and nobody reloads the page [system-map: events/somebody-doesnt-understand-something, arrows/here-is-my-question, arrows/what-can-i-count-on-here]", async ({ page, context, copy, watched }) => {
  const before = filesOf(copy.folder);
  const ben = await context.newPage();
  watched(ben);
  await Promise.all([page.goto(copy.address), ben.goto(`${copy.address}/${READY}`)]);
  for (const p of [page, ben]) await p.evaluate(() => Object.assign(window, { stillTheSame: true }));

  // customer care clicks the arrow, and asks
  await inThePicture(page, READY).getByText("Which articles are ready?").click();
  await askThere(page, "customer care", DATE);
  await expect(theQuestion(page, DATE)).toContainText("Who would know: the backend's developer or the pipeline's developer.");

  // Ben sees it, and answers in the same place
  await expect(ben.getByRole("status")).toHaveText(`New: customer care asks. ${DATE}`, within(2));
  await expect(inThePicture(ben, READY).locator(".mark.new")).toBeVisible();
  await ben.getByRole("status").getByRole("link").click();
  await expect(ben).toHaveURL(new RegExp(`${copy.address}/questions/and-if-the-date-is-wrong-[0-9a-z]{8}$`));
  await expect(theQuestion(ben, DATE).getByText("An answer", { exact: true })).toBeVisible();
  await answerThere(ben, DATE, "Ben", "Then it isn't ready.\nIt waits with the problems.");
  await expect(theQuestion(ben, DATE).getByText("An answer, or a question back", { exact: true })).toBeVisible(); // everybody who tried it looked for that
  await expect(ben.getByLabel("Answered by")).toHaveCount(0); // the field is one line again
  await expect(theQuestion(ben, DATE)).not.toContainText("Who would know"); // somebody did

  // both see all of it. Whoever is somewhere else by now hears it too, and one click leads there
  await inThePicture(page, "parts/backend").click();
  await answerThere(ben, DATE, "Ben", "And somebody is told.");
  await expect(page.getByRole("status")).toHaveText(`New: Ben answers. ${DATE}`, within(2));
  await page.getByRole("status").getByRole("link").click();
  for (const p of [page, ben]) {
    await expect(theQuestion(p, DATE).locator(".answer .words")).toHaveText(["Then it isn't ready.\nIt waits with the problems.", "And somebody is told."], { useInnerText: true });
    await expect(theQuestion(p, DATE)).toContainText("customer care, ");
    expect(await p.evaluate(() => "stillTheSame" in window)).toBe(true);
  }

  // while it is open here, the news doesn't say its words once more
  await answerThere(ben, DATE, "Ben", "By mail, on the same day.");
  await expect(page.getByRole("status")).toHaveText("New: Ben answers this question.", within(2));
  await expect(page.getByRole("status").getByRole("link", { name: "this question" })).toHaveAttribute("href", /^\/questions\/and-if-the-date-is-wrong-/);
  expect(filesOf(copy.folder)).toEqual(before);
});

test("what somebody else does in the moment in which I save something is news to me all the same [system-map: arrows/is-there-anything-new]", async ({ page, copy }) => {
  const news = page.getByRole("status");
  /** The page hears of nothing until it is let go. So whatever is done in between has happened in one moment. */
  const held = async () => {
    let letGo = () => {};
    const free = new Promise<void>((go) => (letGo = go));
    await new Promise<void>((isHeld) => {
      void page.route("**/api/map", async (route) => {
        isHeld();
        await free;
        await route.continue();
      });
    });
    return letGo;
  };
  await page.goto(`${copy.address}/${READY}`);
  await askThere(page, "customer care", DATE);

  const answered = await held();
  await copy.program.ask("parts/backend", "Ben", "Who is told?");
  await theQuestion(page, DATE).getByLabel("An answer").fill("It waits.");
  await theQuestion(page, DATE).getByRole("button", { name: "Answer", exact: true }).click();
  answered();
  await expect(news).toHaveText("Saved.New: Ben asks. Who is told?", within(2)); // first what they have done, and then what others have
  await expect(theQuestion(page, DATE).locator(".answer .words")).toHaveText("It waits.");

  const deleted = await held();
  await copy.program.ask("parts/backend", "Ben", "And at night?");
  await theQuestion(page, DATE).getByRole("button", { name: "Delete this question" }).click();
  await theQuestion(page, DATE).getByRole("button", { name: "Delete it" }).click();
  deleted();
  await expect(news).toHaveText("Deleted.New: Ben asks. And at night?", within(2));
  await expect(theQuestion(page, DATE)).toHaveCount(0);
});

test("a program gets the same, and deletes nothing that it hasn't read [system-map: events/somebody-answers-while-claude-deletes, arrows/what-has-been-asked, arrows/this-is-on-the-map-now]", async ({ page, copy }) => {
  const { program } = copy;
  await page.goto(`${copy.address}/${READY}`);
  await askThere(page, "customer care", DATE);
  await askThere(page, "customer care", "Who is told?");
  const question = (await program.all()).find((q) => q.words === DATE)!;
  expect(question).toMatchObject({ at: READY, who: "customer care", answers: [] });
  await program.answer(question, "Claude", "I would let it wait with the problems.");
  await expect(theQuestion(page, DATE)).toContainText("I would let it wait with the problems.", within(2));

  // somebody adds something in that moment
  await answerThere(page, DATE, "customer care", "Then nobody reads it on Friday.");
  const no = await program.remove(question, 1);
  expect(no).toMatchObject({ status: 409, cannot: "Somebody has added something in the meantime, so the question stays. Read it again." });
  expect(no.question.answers.at(-1)).toMatchObject({ who: "customer care", words: "Then nobody reads it on Friday." });

  // it has read that, so now the question goes. The other one stays
  expect(await program.remove(question, 2)).toMatchObject({ status: 200 });
  await expect(page.getByRole("status")).toHaveText(`Gone: "${DATE}" at Which articles are ready? It was answered, so the map should say it now.`, within(2));
  await expect(theQuestion(page, DATE)).toHaveCount(0);
  await expect(theQuestion(page, "Who is told?")).toBeVisible();

  // and one that nobody has answered is only taken away
  await program.remove((await program.all()).find((q) => q.words === "Who is told?")!, 0);
  await expect(page.getByRole("status")).toContainText(`Gone: "Who is told?" at Which articles are ready? Nobody had answered it.`, within(2));
});

test("closed and opened again, it knows the same [system-map: parts/server]", async ({ page, copy }) => {
  const [before, { program }] = [filesOf(copy.folder), copy];
  await program.answer(await program.ask(READY, "Anna", DATE), "Ben", "It waits.");
  const all = await program.all();
  const again = await opened(copy.folder, [], MAIN); // a second one, on the same files
  expect(await asAProgram(again.address).all()).toEqual(all);
  await page.goto(`${again.address}/${READY}`);
  await expect(theQuestion(page, DATE)).toContainText("It waits.");
  await page.goto("about:blank");
  await again.close();
  expect(filesOf(copy.folder)).toEqual(before);
});

test("the map changes, and every question stays: where it stood, or in a list of its own [system-map: events/a-box-is-taken-off-the-map, arrows/what-does-the-map-say-now]", async ({ page, copy }) => {
  const file = (name: string) => path.join(copy.folder, "system-map", `${name}.md`);
  await copy.program.ask(READY, "Anna", DATE);
  await page.goto(`${copy.address}/${READY}`);
  const heading = page.getByRole("heading", { level: 2 });
  await expect(heading).toHaveText("Which articles are ready?"); // they have seen it as it was, so what changes now is new to them
  writeFileSync(file(READY), readFileSync(file(READY), "utf8").replace("# Which articles are ready?", "# What is ready for today?"));
  await expect(heading).toHaveText("New: What is ready for today?", within(2));
  await expect(theQuestion(page, DATE)).toBeVisible();
  await expect(page.getByRole("status")).toBeEmpty(); // nobody has said anything

  rmSync(file(READY));
  await expect(inThePicture(page, READY)).toHaveCount(0, within(2));
  await look(page, "Questions");
  await expect(allQuestions(page).getByRole("heading", { level: 3 }).last()).toHaveText("Their place isn't on the map any more");
  await allQuestions(page).getByRole("link", { name: DATE }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Its place isn't on the map any more" })).toBeVisible();
  await expect(page.getByRole("article")).toContainText(`It was asked at ${READY}.`);
  await answerThere(page, DATE, "Ben", "We ask the newspaper now."); // and it can still be answered
  await theQuestion(page, DATE).getByRole("button", { name: "Delete this question" }).click();
  await theQuestion(page, DATE).getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByRole("status")).toHaveText("Deleted.");
  await expect(allQuestions(page).getByRole("link", { name: DATE })).toHaveCount(0);
});
