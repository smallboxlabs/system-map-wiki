// Questions on the page: how they stand at their place, how somebody answers and deletes them, and what the browser remembers.

import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { allQuestions, answerThere, askThere, expect, inThePicture, isHeldBack, look, seesNothingWrong, test, theField, theList, theQuestion, within } from "./open.ts";

test.use({ from: "examples/room-booking" });

const TEN = { at: "arrows/i-need-a-room-at-ten", id: "nobody-comes-at-ten-mxmzv340", says: "Nobody comes at ten. Is the room still theirs at a quarter past?" };
const FREE = { at: "arrows/which-rooms-are-free", id: "room-2-was-free-and-somebody-sat-in-it-mxor0qyo", says: "Room 2 was free, and somebody sat in it. What does \"free\" mean?" };
const BOOK = "arrows/can-they-have-this-room";

const line = (page: Page, says: string) => theQuestion(page, says).getByRole("button", { name: says });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

test("one that stands alone is open, and several are one line each [system-map: parts/browser]", async ({ page, copy }) => {
  await page.goto(`${copy.address}/${TEN.at}`);
  await expect(page.getByRole("article")).toContainText("A question here");
  await expect(line(page, TEN.says)).toHaveAttribute("aria-expanded", "true");
  await expect(theQuestion(page, TEN.says)).toContainText("the office manager, 14 December 2026");
  await expect(theQuestion(page, TEN.says).getByText("Nobody comes at ten")).toHaveCount(1); // its first line isn't said twice
  await expect(theQuestion(page, TEN.says)).toContainText("Room 4 is booked for ten.");

  // a second one comes while somebody answers the first. Nothing moves away from them
  await theQuestion(page, TEN.says).getByLabel("An answer").fill("It is free ag");
  const second = await copy.program.ask(TEN.at, "Ben", "And if they are ill?\n\nThen they can't press anything.");
  await expect(line(page, "And if they are ill?")).toHaveAttribute("aria-expanded", "false", within(2));
  await expect(line(page, "And if they are ill?")).toContainText("no answer yet");
  await expect(line(page, "And if they are ill?").locator(".mark.new")).toBeVisible();
  await expect(line(page, TEN.says).locator(".mark.new")).toHaveCount(0);
  await copy.program.answer((await copy.program.all())[0]!, "Ben", "Until a quarter past.");
  await expect(line(page, TEN.says).locator(".mark.new")).toBeVisible(within(2)); // an answer that comes fills the mark too
  await expect(theQuestion(page, TEN.says).getByLabel("An answer")).toHaveValue("It is free ag");
  await line(page, TEN.says).click(); // folded away, and opened again, the words are still there
  await expect(page.getByLabel("An answer")).toHaveCount(0);
  await line(page, TEN.says).click();
  await expect(theQuestion(page, TEN.says).getByLabel("An answer")).toHaveValue("It is free ag");
  await theQuestion(page, TEN.says).getByLabel("An answer").fill("");

  // an address opens the one that it names, in sight also in a low window, and the others stay one line
  await page.setViewportSize({ width: 1200, height: 480 });
  await page.goto(`${copy.address}/questions/${second.id}`);
  await expect(page.getByRole("heading", { level: 2, name: "I need a room at ten" })).toBeAttached();
  await expect(inThePicture(page, TEN.at)).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Then they can't press anything.")).toBeInViewport();
  await expect(line(page, TEN.says)).toHaveAttribute("aria-expanded", "false");
  await seesNothingWrong(page, "two questions, and one of them open");
});

test("in a low window the buttons come into sight by themselves, for whoever answers or deletes", async ({ page, copy }) => {
  await page.setViewportSize({ width: 1536, height: 730 });
  for (const [press, then] of [["An answer", "Answer"], ["Delete this question", "Delete it"]] as const) {
    await page.goto(`${copy.address}/${TEN.at}`);
    await expect(line(page, TEN.says)).toBeVisible();
    const what = page.getByLabel(press).or(page.getByRole("button", { name: press }));
    await what.evaluate((e) => e.scrollIntoView({ block: "end" })); // somebody scrolls until they see it, and no further
    const { x, y, height } = (await what.boundingBox())!;
    await page.mouse.click(x + 20, y + height / 2);
    const button = await page.getByRole("button", { name: then, exact: true }).boundingBox();
    const [article, foot] = [await page.getByRole("article").boundingBox(), 30]; // the soft edge
    expect(button!.y + button!.height).toBeLessThanOrEqual(article!.y + article!.height - foot);
  }
});

test("while somebody types a long answer, its button stays in sight", async ({ page, copy }) => {
  await page.setViewportSize({ width: 1295, height: 646 }); // a browser's window on a small laptop
  await page.goto(`${copy.address}/${TEN.at}`);
  await page.getByLabel("An answer").click();
  await page.keyboard.type("From a quarter past, yes. We decided on Friday that the room belongs to whoever has booked it until then, because most people who are late come within ten minutes. After that it is free again, and somebody else can take it. It isn't built yet: today it works from the first minute on.");
  const button = (await page.getByRole("button", { name: "Answer", exact: true }).boundingBox())!;
  const article = (await page.getByRole("article").boundingBox())!;
  expect(button.y + button.height).toBeLessThanOrEqual(article.y + article.height - 30);
});

test("the field at the foot is for something new, and it says so when a question stands above [system-map: arrows/here-is-my-question]", async ({ page, copy }) => {
  await page.goto(`${copy.address}/${TEN.at}`);
  await expect(page.getByLabel("What else is not clear about this arrow?")).toBeVisible();
  await page.goto(`${copy.address}/parts/calendar`);
  await expect(page.getByLabel("What is not clear about this part?")).toBeVisible();
  await expect(page.getByText("It stays on this computer.")).toHaveCount(0); // one line, until somebody comes to it
  await theField(page).focus();
  await expect(page.getByText("It stays on this computer.")).toBeVisible();
});

test("a closed box has the mark for what is asked inside it, the list has it at the page itself, and one new question fills it [system-map: parts/browser]", async ({ page, copy }) => {
  await copy.program.ask("parts/calendar", "a new colleague", "Who writes in it?");
  await page.goto(copy.address);
  const box = inThePicture(page, "parts/bookings");
  await expect(box).toHaveAccessibleName(/ 1 question\.$/);
  await expect(box.locator(".mark:not(.new)")).toBeVisible(); // it was there before
  await copy.program.ask("parts/calendar", "a new colleague", "And who reads it?");
  await expect(box.locator(".mark.new")).toBeVisible(within(2));
  await expect(box).toHaveAccessibleName(/ 2 questions\.$/);
  await look(page, "List");
  const entry = (name: string) => theList(page).getByRole("listitem").filter({ has: page.getByRole("link", { name, exact: true }) }).last();
  await expect(entry("Calendar").getByRole("img", { name: "2 questions" })).toHaveClass("mark new");
  await expect(theList(page).getByRole("img")).toHaveCount(3); // the calendar, and the two arrows
});

test("a question about the part that stands open has its mark beside the name above the picture [system-map: parts/browser]", async ({ page, copy }) => {
  await page.goto(`${copy.address}/parts/bookings?inside=bookings`);
  await askThere(page, "a new colleague", "Who looks after the bookings?");
  await expect(page.locator(".picture .title .mark.new")).toBeVisible();
  await expect(page.locator(".picture .title")).toHaveAccessibleName("Bookings. 1 question.");
});

test("one that is told as a story stands in the list with the sentence that asks, and the whole line leads there [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
  const story = "Yesterday room 4 was booked from ten to eleven, and nobody came. At a quarter past ten three colleagues stood outside and needed a room. May they go in? I would say yes.";
  await copy.program.ask(TEN.at, "Nora", story);
  await page.goto(`${copy.address}/questions`);
  const its = allQuestions(page).getByRole("listitem").filter({ hasText: "May they go in?" });
  await expect(its).toHaveText(/^\?\s*May they go in\? at I need a room at ten$/);
  const { x, y, width, height } = (await its.boundingBox())!;
  await page.mouse.click(x + width - 12, y + height - 4); // beside its words
  await expect(theQuestion(page, "May they go in?")).toBeFocused();
  await expect(theQuestion(page, "May they go in?")).toContainText(story); // and there all of it stands
});

test("one list has all of them: what waits for people, what waits for the map, and how that gets there [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy }) => {
  await page.goto(copy.address);
  await expect(page.getByRole("article")).toContainText(`1 question has an answer: ${FREE.says}`);
  await page.getByRole("article").getByRole("link", { name: FREE.says }).click();
  await expect(theQuestion(page, FREE.says)).toBeFocused();
  await page.goto(`${copy.address}/questions`);
  await expect(page.getByRole("button", { name: "Questions" })).toHaveText("Questions 2");
  await expect(allQuestions(page).getByRole("heading", { level: 3 })).toHaveText(["Nobody has answered yet", "Somebody has answered"]);
  await expect(allQuestions(page).getByRole("listitem")).toHaveText([/^\?\s*Nobody comes at ten.* at I need a room at ten$/, /^\?\s*Room 2 was free.* 1 answer, at Which rooms are free\?$/]);
  await expect(allQuestions(page)).toContainText("These are deleted when the map has the answer. For that, a developer asks Claude to bring the map up to date, such as with /update-map, and says yes to what would change. Where nobody has decided, the question stays.");
  await copy.program.answer((await copy.program.all())[0]!, "Ben", "Until a quarter past.");
  await expect(allQuestions(page).getByRole("heading", { level: 3 })).toHaveText(["Somebody has answered"], within(2));
  await expect(allQuestions(page)).toContainText("These are deleted when the map has the answer.");
  await expect(page.getByRole("article")).toContainText("2 questions have an answer."); // the first page stands beside the list

  // each leads to its place, and stays the one that is open, in the list too
  await allQuestions(page).getByRole("link", { name: /^Room 2/ }).click();
  await expect(theQuestion(page, FREE.says)).toBeFocused();
  await expect(theQuestion(page, FREE.says)).toContainText("That nobody has booked it.");
  await expect(allQuestions(page).locator("[aria-current=page]")).toHaveText(FREE.says);
  await line(page, FREE.says).click(); // folded away by hand, it opens again for whoever follows a link to it
  await expect(line(page, FREE.says)).toHaveAttribute("aria-expanded", "false");
  await allQuestions(page).getByRole("link", { name: /^Room 2/ }).click();
  await expect(line(page, FREE.says)).toHaveAttribute("aria-expanded", "true");
  await look(page, "Map");
  await expect(inThePicture(page, FREE.at)).toHaveAttribute("aria-current", "page");
  await page.goBack();
  await expect(allQuestions(page)).toBeVisible();
});

test("when nobody has asked anything, the list says how to begin", async ({ page, copy }) => {
  for (const q of await copy.program.all()) await copy.program.remove(q, q.answers.length);
  await page.goto(`${copy.address}/questions`);
  await expect(allQuestions(page)).toHaveText("Nobody has asked anything yetClick something on the map. At the foot of its page you can ask.");
  await expect(page.getByRole("button", { name: "Questions" })).toHaveText("Questions");
  await expect(page.getByRole("article")).not.toContainText("an answer");
});

test("whoever deletes a question hears first whose it is, and that its answers go too [system-map: arrows/here-is-my-question]", async ({ page, copy }) => {
  const question = theQuestion(page, FREE.says);
  await page.goto(`${copy.address}/${FREE.at}`);
  await press(page, "Delete this question");
  const asks = question.getByText("a new colleague asked this, and its answer goes with it. What isn't on the map yet is lost.");
  await expect(asks).toBeFocused(); // on the sentence, so nobody deletes by pressing twice
  await page.keyboard.press("Enter");
  await expect(asks).toBeVisible();
  await seesNothingWrong(page, "somebody is about to delete a question");

  // back, with a button or with Escape
  await press(page, "Keep it");
  await expect(page.getByRole("button", { name: "Delete this question" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(asks).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Delete this question" })).toBeFocused();

  // somebody answers in between, so it begins again
  await page.keyboard.press("Enter");
  const [asked] = (await copy.program.all()).filter((q) => q.id === FREE.id);
  await copy.program.answer(asked!, "Ben", "It means that nobody has asked for it.");
  await expect(question).toContainText("It means that nobody has asked for it.", within(2));
  await expect(page.getByRole("button", { name: "Delete it" })).toHaveCount(0);
  await press(page, "Delete this question");
  await expect(question).toContainText("a new colleague asked this, and its 2 answers go with it.");
  await press(page, "Delete it");
  await expect(page.getByRole("status")).toHaveText("Deleted.");
  await expect(question).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Which rooms are free?" })).toBeFocused();
  expect((await copy.program.all()).map((q) => q.id)).toEqual([TEN.id]);
});

test("a page that hasn't heard yet deletes nothing that somebody has added", async ({ page, copy }) => {
  await page.goto(`${copy.address}/${FREE.at}`);
  await press(page, "Delete this question");
  await page.route("**/api/map", (route) => route.abort());
  page.removeAllListeners("console"); // it doesn't hear of it by itself, and says so there
  const [asked] = (await copy.program.all()).filter((q) => q.id === FREE.id);
  await copy.program.answer(asked!, "Ben", "It means that nobody has asked for it.");
  await press(page, "Delete it");
  await expect(theQuestion(page, FREE.says).getByRole("alert")).toHaveText("Somebody has added something in the meantime, so the question stays. Read it again.");
  await page.unroute("**/api/map");
  await expect(theQuestion(page, FREE.says)).toContainText("It means that nobody has asked for it.");
});

test("two people answer at the same time, and both answers stand there [system-map: arrows/save-this]", async ({ page, copy, context, watched }) => {
  const ben = await context.newPage();
  watched(ben);
  for (const [p, who, words] of [[page, "Anna", "It is free again."], [ben, "Ben", "It stays theirs."]] as const) {
    await p.goto(`${copy.address}/${TEN.at}`);
    await p.getByLabel("An answer").fill(words);
    await p.getByLabel("Answered by").fill(who);
  }
  await Promise.all([press(page, "Answer"), press(ben, "Answer")]);
  for (const p of [page, ben]) await expect(theQuestion(p, TEN.says).locator(".answer")).toHaveCount(2);
  for (const words of ["It is free again.", "It stays theirs."]) await expect(theQuestion(page, TEN.says)).toContainText(words);
});

test("somebody answers a question that has just been deleted, and their words stay [system-map: parts/browser]", async ({ page, copy }) => {
  await page.goto(`${copy.address}/questions/${TEN.id}`);
  await page.getByLabel("An answer").fill("After fifteen minutes it is free again.");
  const [asked] = (await copy.program.all()).filter((q) => q.id === TEN.id);
  await copy.program.remove(asked!, 0);
  const question = theQuestion(page, TEN.says);
  await expect(question.getByRole("alert")).toContainText("Somebody has deleted this question in the meantime, so your answer can't be saved here. These are your words:", within(2));
  await expect(question.getByRole("blockquote")).toHaveText("After fifteen minutes it is free again.");
  await expect(page.getByRole("button", { name: "Delete this question" })).toHaveCount(0);
  await expect(page.getByRole("article")).not.toContainText("isn't there any more"); // it is said once
  await seesNothingWrong(page, "an answer that came too late");
  await press(page, "Throw them away");
  await expect(question).toHaveCount(0);
  await expect(page.getByRole("article")).toContainText(`"${TEN.says}" isn't there any more. A question is deleted when the map has its answer, or when it doesn't matter any more.`);
});

test("while it saves, nobody can type something there that would be gone a moment later [system-map: parts/browser]", async ({ page, copy }) => {
  await page.goto(`${copy.address}/${BOOK}`);
  await theField(page).fill("And at noon?");
  await page.getByLabel("Asked by").fill("Anna");
  // the wiki takes its time with both: with saving it, and with what stands there now
  const isHeld = { asked: Promise.withResolvers<void>(), read: Promise.withResolvers<void>() };
  await page.route("**/api/questions", (route) => isHeld.asked.promise.then(() => route.continue()));
  await press(page, "Ask");
  const saving = page.getByRole("button", { name: "Saving" });
  const isLocked = async () => {
    await expect(saving).toHaveAttribute("aria-disabled", "true");
    await expect(theField(page)).toHaveValue("And at noon?");
    for (const its of [theField(page), page.getByLabel("Asked by")]) await expect(its).not.toBeEditable();
  };
  await isLocked();
  await inThePicture(page, FREE.at).click(); // somebody goes elsewhere meanwhile, and there it goes as always
  await expect(theField(page)).toBeEditable();
  await page.goBack();
  await isLocked();

  await page.route("**/api/map", (route) => isHeld.read.promise.then(() => route.continue()));
  isHeld.asked.resolve();
  await expect.poll(async () => (await copy.program.all()).map((q) => q.words)).toContain("And at noon?");
  await isLocked(); // it is saved, and the page hasn't heard yet what stands there now
  isHeld.read.resolve();
  await expect(theQuestion(page, "And at noon?")).toBeVisible();
  await expect(theField(page)).toHaveValue("");
  await expect(theField(page)).toBeEditable();

  // and when it can't be saved, they can go on typing
  await page.unroute("**/api/questions");
  await page.route("**/api/questions", (route) => route.abort());
  page.removeAllListeners("console"); // nobody answers, and the browser says so there
  await theField(page).fill("And at night?");
  await press(page, "Ask");
  await expect(page.locator("form").getByRole("alert")).toHaveText(/so nothing is saved/);
  await expect(theField(page)).toBeEditable();
  await expect(theField(page)).toHaveValue("And at night?");
});

test("what somebody has typed at a place that goes from the map stays on their page, wherever they go [system-map: parts/browser, events/a-box-is-taken-off-the-map]", async ({ page, copy }) => {
  const file = path.join(copy.folder, "system-map", `${BOOK}.md`);
  const its = readFileSync(file, "utf8");
  const late = page.locator(".late");
  const WORDS = "And when the page is closed in between?\n\nI have lost one like that.";
  await page.goto(`${copy.address}/${BOOK}`);
  await theField(page).fill(WORDS);
  rmSync(file);
  await expect(late).toContainText(`What you have typed at ${BOOK} isn't sent, because that isn't on the map any more. These are your words:`, within(4));
  await expect(late.getByRole("blockquote")).toHaveText(WORDS);
  await expect(page.getByRole("heading", { level: 2 }).first()).toContainText(`There is no ${BOOK} on this map.`);
  await seesNothingWrong(page, "something typed at a place that has gone");
  expect(await isHeldBack(page)).toBe(true);

  await inThePicture(page, FREE.at).click(); // on every other page, too, because nobody would look for it where nothing is
  await expect(late.getByRole("blockquote")).toHaveText(WORDS);
  await theField(page).fill("And here?");
  await expect(late).toHaveCount(1); // what stands in its own field is nothing of that kind
  await theField(page).fill("");

  writeFileSync(file, its); // somebody brings it back, and the words are in their field again
  await expect(late).toHaveCount(0, within(4));
  await inThePicture(page, BOOK).click();
  await expect(theField(page)).toHaveValue(WORDS);

  rmSync(file);
  await expect(late).toHaveCount(1, within(4));
  await press(page, "Throw them away");
  await expect(late).toHaveCount(0);
  expect(await isHeldBack(page)).toBe(false);
});

test("an answer that somebody was typing stays on their page, when its question goes while they are elsewhere [system-map: parts/browser]", async ({ page, copy }) => {
  await page.goto(`${copy.address}/${TEN.at}`);
  await page.getByLabel("An answer").fill("After fifteen minutes it is free again.");
  await inThePicture(page, FREE.at).click();
  const [asked] = (await copy.program.all()).filter((q) => q.id === TEN.id);
  await copy.program.remove(asked!, 0);
  const late = page.locator(".late");
  await expect(late).toContainText(`Somebody has deleted the question "${TEN.says}" in the meantime, so your answer isn't sent. These are your words:`, within(4));
  await expect(late.getByRole("blockquote")).toHaveText("After fifteen minutes it is free again.");
  await page.goBack(); // where the question stood it says so itself, and once is enough
  await expect(theQuestion(page, TEN.says).getByRole("blockquote")).toHaveText("After fifteen minutes it is free again.");
  await expect(late).toHaveCount(1);
  await press(page, "Throw them away");
  await expect(late).toHaveCount(0);
});

test("the browser remembers a name, and which questions somebody has asked [system-map: parts/browser, arrows/here-is-my-question]", async ({ page, copy }) => {
  await page.goto(`${copy.address}/${BOOK}`);
  await askThere(page, "Anna", "And for a whole day?");
  await askThere(page, "Anna", "And for a week?");
  await page.reload();
  await theField(page).focus();
  await expect(page.getByLabel("Asked by")).toHaveValue("Anna");
  await line(page, "And for a week?").click();
  await answerThere(page, "And for a week?", "Ben", "One hour after the other."); // Ben sits down at the same computer
  await page.goto(copy.address);
  await expect(page.getByRole("article")).not.toContainText("isn't there any more");

  // on Thursday one of them is gone
  const [day, week] = ["And for a whole day?", "And for a week?"].map((words) => ({ words }));
  const all = await copy.program.all();
  await copy.program.remove(all.find((q) => q.words === week!.words)!, 1);
  await page.reload();
  const lost = page.getByRole("article").locator(".note");
  await expect(lost).toHaveText(`Your question isn't there any more. If it was answered, the map should say it now: ${week!.words}`);
  await seesNothingWrong(page, "somebody comes back, and their question is gone");
  await lost.getByRole("link").click();
  await expect(page.getByRole("heading", { level: 2, name: "Can they have this room?" })).toBeFocused();
  await expect(page.getByRole("article")).toContainText(`"${week!.words}" isn't there any more. A question is deleted when the map has its answer, or when it doesn't matter any more.`);
  await expect(theQuestion(page, day!.words)).toBeVisible();
  await page.goto(copy.address);
  await expect(page.getByRole("article")).toContainText("An example: an office has a few meeting rooms.");
  await expect(lost).toHaveCount(0); // they know it now
});

test("whoever deletes their own question isn't told that it is gone", async ({ page, copy }) => {
  await page.goto(`${copy.address}/${BOOK}`);
  await askThere(page, "Anna", "And for a whole day?");
  await press(page, "Delete this question");
  await expect(theQuestion(page, "And for a whole day?")).toContainText("Anna asked this. Nobody has answered yet.");
  await press(page, "Delete it");
  await expect(page.getByRole("status")).toHaveText("Deleted.");
  await page.goto(copy.address);
  await expect(page.getByRole("article")).toContainText("An example: an office has a few meeting rooms.");
  await expect(page.getByRole("article")).not.toContainText("isn't there any more");
});

test("an address that somebody was sent leads nowhere wrong when its question is gone", async ({ page, copy }) => {
  await page.goto(`${copy.address}/questions/who-knows-this-12ab`);
  await expect(page.getByRole("heading", { level: 2, name: "This question isn't there any more" })).toBeVisible();
  await expect(page.getByRole("article")).toContainText("A question is deleted when the map has its answer, or when it doesn't matter any more.");
});

test("a browser that remembers nothing can do everything else", async ({ page, copy }) => {
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get: () => { throw new Error("not here"); } }));
  await page.goto(`${copy.address}/${BOOK}`);
  await askThere(page, "Anna", "And for a whole day?");
  await answerThere(page, "And for a whole day?", "Anna", "Hour by hour.");
  await page.reload();
  await expect(theQuestion(page, "And for a whole day?")).toContainText("Hour by hour.");
});
