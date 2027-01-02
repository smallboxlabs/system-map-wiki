// How somebody sees a map, as a small file: they save it, and they open one that an AI or somebody else has written, at the map itself or where a map from a file opens.

import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { inOneFile, NO_FILE, type Texts } from "../../src/core/index.ts";
import { canteen, roomBooking, webShop } from "../maps.ts";
import { heardInWords, NO_SKIPPING, test as atTheHub } from "./a-link.ts";
import { expect, seesNothingWrong, test } from "./open.ts";

const NAME = "A canteen at noon";
/** As an AI writes it in a chat, with its words around it. */
const written = (its: object = {}, appearance: object = { junctions: true, arrowStyle: "dotted-lines", groupColours: { guests: "blue" }, focus: "work" }) =>
  `This is how whoever works there sees it:\n\n\`\`\`json\n${JSON.stringify({ ...its, appearance }, null, 2)}\n\`\`\`\n\nShall I do the same for the guests?`;
const LOOKS = "?junctions=1&signs=lines&focus=work&blue=guests";
const ONLY_HOW = "No map is in this file, so paste the link to that map here now, or the map itself.";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const place = (page: Page) => page.getByRole("textbox", { name: "Paste all of it here, and it opens" });
const theChoices = (page: Page) => page.getByRole("article", { name: "How it looks" });
const field = (page: Page) => theChoices(page).getByRole("textbox", { name: "Paste one here, and the map looks like that" });
const says = (page: Page) => theChoices(page).locator(".as-a-file").getByRole("status");
const picture = (page: Page) => page.locator(".left .picture");
const isOn = (page: Page, what: string) => expect(theChoices(page).getByRole("switch", { name: what })).toBeChecked();
/** Somebody pastes with their keyboard, wherever it stands. */
async function pastes(page: Page, words: string) {
  await page.evaluate((words) => navigator.clipboard.writeText(words), words);
  await page.keyboard.press("ControlOrMeta+V");
}
const chooses = async (page: Page, name: string, its: string) => {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button(page, "Choose a file").click()]);
  await chooser.setFiles({ name, mimeType: "application/octet-stream", buffer: Buffer.from(its) });
};
const saves = async (page: Page, does: string) => {
  const [file] = await Promise.all([page.waitForEvent("download"), button(page, does).click()]);
  return { name: file.suggestedFilename(), text: readFileSync(await file.path(), "utf8") };
};
const asAMap = (map: Texts) => inOneFile({ day: "2027-01-02", map, questions: {} });

test.describe("where somebody chooses how the map looks", () => {
  test.use({ from: "tests/maps/canteen", permissions: ["clipboard-read", "clipboard-write"] });
  const open = async (page: Page, address: string) => {
    await page.goto(`${address}/looks`);
    await theChoices(page).getByText("As a file", { exact: true }).click();
  };

  test("one that an AI has written counts there as if they had chosen all of it themselves [system-map: arrows/what-can-i-count-on-here, parts/browser]", async ({ page, copy }) => {
    await open(page, copy.address);
    await seesNothingWrong(page, "how it looks, as a file");
    await field(page).focus();
    await pastes(page, written());
    await expect(says(page)).toHaveText("The map looks as this file says.");
    await expect(field(page)).toHaveValue("");
    await isOn(page, "Junctions");
    await expect(theChoices(page).getByRole("radio", { name: "Dotted lines" })).toBeChecked();
    await expect(theChoices(page).getByRole("radio", { name: "What it takes" })).toBeChecked();
    await expect(picture(page).locator("a.arrow.pale").first()).toBeVisible();
    await expect(page).toHaveURL(`${copy.address}/looks`); // it is theirs, and not the one of whoever gets this address
    await theChoices(page).getByRole("switch", { name: "Junctions" }).uncheck();
    await expect(says(page)).toBeEmpty(); // that isn't true any more

    await page.goto(`${copy.address}/looks`); // and this browser remembers it
    await expect(theChoices(page).getByRole("radio", { name: "Dotted lines" })).toBeChecked();
  });

  test("one for another map is used all the same, and it says which one that was. And what says nothing of that is no such file", async ({ page, copy }) => {
    await open(page, copy.address);
    await chooses(page, "shop.smv", written({ name: "The web shop", map: "https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa" }, { junctions: true, groupColours: { shelves: "pink" } }));
    await expect(says(page)).toHaveText('The map looks as this file says. It was made for "The web shop", and what this map hasn\'t got is passed over.');
    await isOn(page, "Junctions");
    await chooses(page, "a.txt", asAMap(canteen));
    await expect(theChoices(page).getByRole("alert")).toHaveText("This file doesn't say how a map looks.");
    await expect(says(page)).toBeEmpty();
    await isOn(page, "Junctions"); // nothing else has changed
    await field(page).focus();
    await pastes(page, "junctions, please");
    await expect(field(page)).toHaveValue("junctions, please");
    await expect(theChoices(page).getByRole("alert")).toHaveText("This doesn't say how a map looks.");
    await field(page).fill("");
    await expect(theChoices(page).getByRole("alert")).toHaveCount(0);
  });

  test("they save how they see it, and whoever opens that file sees it in the same way [system-map: arrows/what-can-i-count-on-here]", async ({ page, copy, browser }) => {
    await page.goto(`${copy.address}/looks${LOOKS}`);
    await theChoices(page).getByText("As a file", { exact: true }).click();
    const saved = await saves(page, "Save how it looks");
    expect(saved.name).toBe("a-canteen-at-noon.smv");
    expect(JSON.parse(saved.text)).toEqual({
      map: copy.address, name: NAME,
      appearance: { junctions: true, arrowStyle: "dotted-lines", arrowWords: true, boxNames: false, groupColours: { guests: "blue" }, focus: "work", circle: null, wholePicture: false },
    });
    await theChoices(page).getByRole("link", { name: "See it as text" }).click();
    await expect(page).toHaveURL(`${copy.address}/smv${LOOKS}`);
    await expect(page.locator("pre")).toHaveText(saved.text, { useInnerText: false });
    expect(await saves(page, "Save it")).toEqual(saved);

    const other = await (await browser.newContext()).newPage();
    await open(other, copy.address);
    await chooses(other, saved.name, saved.text);
    await expect(says(other)).toHaveText("The map looks as this file says.");
    await isOn(other, "Junctions");
    await other.context().close();
  });

  test("where a map from a file opens, such a file opens the map of this wiki in that way, and nothing of it is remembered [system-map: parts/browser]", async ({ page, copy }) => {
    await page.goto(`${copy.address}/open`);
    await expect(place(page)).toBeFocused();
    await pastes(page, written({ name: NAME }));
    await expect(page).toHaveURL(`${copy.address}/${LOOKS}`);
    await expect(page).toHaveTitle(NAME);
    await expect(picture(page).locator("a.arrow.pale").first()).toBeVisible();
    await page.goto(copy.address);
    await expect(picture(page).locator("a.arrow").first()).toBeVisible();
    await expect(picture(page).locator(".pale")).toHaveCount(0);

    await page.goto(`${copy.address}/open`);
    await chooses(page, "shop.smv", written({ name: "The web shop" }));
    await expect(page.getByRole("alert")).toHaveText(`This file is for "The web shop", and the map here is "${NAME}". Open that one first, and then the file there, under "How it looks".`);
    await expect(page).toHaveURL(`${copy.address}/open`);
  });
});

atTheHub.describe("at the hub, where a map from a file opens", () => {
  atTheHub.use({ permissions: ["clipboard-read", "clipboard-write"] });

  atTheHub("a file with a whole link opens that map, and it looks as the file says [system-map: parts/browser]", async ({ page, hub, send }) => {
    const link = await send({ map: canteen, questions: {} });
    await page.goto(`${hub.address}/open`);
    await pastes(page, written({ map: link }));
    await expect(page).toHaveURL(`${link}${LOOKS}`);
    await expect(page).toHaveTitle(NAME);
    await expect(picture(page).locator("a.arrow.pale").first()).toBeVisible();
  });

  atTheHub("when only the key to the map is missing, it asks for the link, and the hub hears nothing of the file [system-map: parts/browser, arrows/what-can-i-count-on-here]", async ({ page, hub, send }) => {
    const link = await send({ map: canteen, questions: {} });
    const [address] = link.split("#");
    await page.goto(`${hub.address}/open`);
    await pastes(page, written({ map: `${address}/sm`, name: NAME }));
    await expect(page.getByRole("status").filter({ hasText: ONLY_HOW })).toHaveText(`This is how somebody sees "${NAME}". ${ONLY_HOW}`);
    await expect(place(page)).toBeFocused();
    await expect(place(page)).toHaveValue("");
    await seesNothingWrong(page, "the place to open a map, with a file that says how it looks");
    await pastes(page, address!);
    await expect(page.getByRole("alert")).toHaveText("This link isn't complete. The key is missing, which stands behind the #. Ask for the whole link again.");
    await place(page).fill("");
    await pastes(page, `Here it is: ${link}`);
    await expect(page).toHaveURL(`${link}${LOOKS}`);
    await expect(page).toHaveTitle(NAME);
    await seesNothingWrong(page, "the map, as the file says", NO_SKIPPING);
    expect(heardInWords(hub).filter((all) => /canteen|junctions|guests/i.test(all))).toEqual([]);
  });

  atTheHub("a map from a file looks like that, too, when it comes before the small file or after it. The next one doesn't", async ({ page, hub }) => {
    await page.goto(`${hub.address}/open`);
    await pastes(page, asAMap(canteen));
    await expect(page).toHaveTitle(NAME);
    await button(page, "Open another map").click();
    await pastes(page, written({ map: null, name: NAME }));
    await expect(page).toHaveURL(`${hub.address}/open#map${LOOKS}`);
    await expect(picture(page).locator("a.arrow.pale").first()).toBeVisible();
    await button(page, "Open another map").click();
    await pastes(page, asAMap(roomBooking));
    await expect(page).toHaveURL(`${hub.address}/open#map`);

    await button(page, "Open another map").click();
    await place(page).fill(written({ name: "The web shop" }, { arrowStyle: "both" })); // typed, or dropped there by a program
    await button(page, "Open it").click();
    await expect(page.getByRole("status").filter({ hasText: ONLY_HOW })).toBeVisible();
    await expect(place(page)).toHaveValue("");
    await pastes(page, asAMap(webShop));
    await expect(page).toHaveURL(`${hub.address}/open#map?signs=both`);
  });

  atTheHub("a link alone opens its map, and nobody is led to another website", async ({ page, hub, send }) => {
    const link = await send();
    const isHere = () => expect(page).toHaveURL(`${hub.address}/open`);
    await page.goto(`${hub.address}/open`);
    await chooses(page, "team.smv", written({ map: "https://map.our-team.example/looks", name: "The web shop" }));
    await expect(page.getByRole("alert")).toHaveText('This file is for a map at https://map.our-team.example. Open that map first, and then the file there, under "How it looks".');
    await isHere();
    await pastes(page, link.replace(hub.address, "https://hub.our-team.example"));
    await expect(page.getByRole("alert")).toHaveText("This is a link to a map at https://hub.our-team.example. Open the link itself, and the map is there.");
    await isHere();
    await place(page).fill("");
    await pastes(page, "Nothing of that");
    await expect(page.getByRole("alert")).toContainText(NO_FILE);
    await place(page).fill("");
    await pastes(page, link);
    await expect(page).toHaveURL(link);
  });
});
