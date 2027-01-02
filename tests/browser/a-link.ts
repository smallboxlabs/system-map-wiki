// Maps that somebody has sent, for the tests that open a link. The page is the built one. It stands on a hub that isn't on the internet, and says what it
// was asked.

import path from "node:path";
import { type Page, test as plain } from "@playwright/test";
import { type Mine, newKey, whatIsMine } from "../../src/links/index.ts";
import { aHub, type Hub } from "../a-hub.ts";
import { askedIn, roomBooking, root } from "../maps.ts";
import { watching } from "./open.ts";

export const PAGE = path.join(root, "dist/page");
/** The map that goes when a test names no other, and what people have asked about it. */
export const NAME = "An example: booking a meeting room";
export const rooms = askedIn("examples/room-booking");

export type Given = { map?: Record<string, string>; questions?: Record<string, string>; day?: string; toTry?: true };
export const test = plain.extend<{ hub: Hub; mine: Mine; send: (given?: Given) => Promise<string>; watched: (page: Page) => void }>({
  hub: async ({}, use) => {
    const hub = await aHub({ page: PAGE });
    await use(hub);
    await hub.close();
  },
  /** Whoever sends the maps here. */
  mine: async ({ hub }, use) => use(whatIsMine(newKey(), { address: hub.address })),
  /** Sends a map as the command does, and gives the link. */
  send: async ({ mine }, use) =>
    use(async ({ map = roomBooking, questions = rooms, day = "2026-12-28", ...toTry } = {}) => (await mine.send(await mine.newAddress(), "A map", { day, map, questions, ...toTry }, { instead: null })).link!),
  watched: watching,
  // the hub comes first, so it is closed last
  context: async ({ hub: _, context }, use) => use(context),
  page: async ({ page, watched }, use) => {
    watched(page);
    await use(page);
  },
});

/** Every page of a sent map has an address behind the #. That rule takes such a link for one that skips something on the same page. */
export const NO_SKIPPING = ["skip-link"];

/** Every address that the hub was asked for by now, and everything that came with it. */
export const everythingHeard = (hub: Hub) => hub.heard.map((h) => `${h.method} ${h.url} ${JSON.stringify(h.headers)} ${h.body.toString("latin1")}`);
/** The same without what is locked, because any few letters can stand in that by chance. */
export const heardInWords = (hub: Hub) => everythingHeard(hub).map((all) => all.replace(/[\w+/=-]{200,}/g, "…"));
/** A program that looks after the page says so. This is somebody. */
export const asSomebody = (page: Page) => page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
