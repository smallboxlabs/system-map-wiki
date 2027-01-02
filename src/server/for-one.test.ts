// The window that is only for whoever sits at this computer: who gets anything from it, and when it is over.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { type Deeds, type ForOne, openForOne } from "./for-one.ts";

let page: string;
beforeAll(() => {
  page = mkdtempSync(path.join(tmpdir(), "smw-page-"));
  mkdirSync(path.join(page, "assets"));
  writeFileSync(path.join(page, "you.html"), "<title>You</title>");
  writeFileSync(path.join(page, "send.html"), "<title>Send</title>");
  writeFileSync(path.join(page, "assets", "you-1.js"), "1;");
});
afterAll(() => rmSync(page, { recursive: true, force: true }));

const keyIn = (address: string) => address.split("#")[1]!;
const at = (address: string, to: string) => new URL(to, address).href;
const asks = (its: ForOne, deed: string, said?: object, key = keyIn(its.address)) =>
  fetch(at(its.address, `/you/${deed}`), { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, ...(said && { body: JSON.stringify(said) }) });
const isOver = async (its: ForOne, within: number) => Promise.race([its.over.then(() => true), new Promise<false>((done) => setTimeout(() => done(false), within))]);
/** The page as long as it is open. */
const isHere = async (its: ForOne) => {
  const leaves = new AbortController();
  const answer = await fetch(at(its.address, "/you/here"), { headers: { Authorization: `Bearer ${keyIn(its.address)}` }, signal: leaves.signal });
  expect(new TextDecoder().decode((await answer.body!.getReader().read()).value)).toBe("here\n");
  return () => leaves.abort();
};
const opens = (does: Deeds, how: { patience?: number; grace?: number; shows?: "send" } = {}) => openForOne(does, { page, ...how });

describe("a window for whoever sits at this computer [system-map: arrows/open-the-wiki]", () => {
  test("gives the page to everybody on this computer, and what stands in it only to whoever has its key. No page from elsewhere gets anything", async () => {
    const its = await opens({ show: async () => ({ spare: "S3CR-ET00" }) });
    expect(its.address).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/#[\w-]{22}$/);
    const html = await fetch(its.address);
    expect([html.status, await html.text(), html.headers.get("content-security-policy")]).toEqual([200, "<title>You</title>", expect.stringContaining("default-src 'none'")]);
    expect((await fetch(at(its.address, "/assets/you-1.js"))).status).toBe(200);

    const good = await asks(its, "show");
    expect([good.status, await good.json(), good.headers.get("cache-control")]).toEqual([200, { spare: "S3CR-ET00" }, "no-store"]);
    for (const wrong of ["", "x".repeat(22), keyIn(its.address).slice(1), `${keyIn(its.address)}x`]) {
      const no = await asks(its, "show", {}, wrong);
      expect([no.status, await no.text()]).toEqual([403, expect.not.stringContaining("S3CR")]);
    }
    expect((await fetch(at(its.address, "/you/here"))).status).toBe(403);
    // a name that was made to lead to this computer
    const status = await new Promise((done) => request(at(its.address, "/"), { headers: { Host: "evil.example" } }, (answer) => done((answer.resume(), answer.statusCode))).end());
    expect(status).toBe(403);
    its.close();
  });

  test("shows the page that it was opened for", async () => {
    const its = await opens({}, { shows: "send" });
    expect(await (await fetch(its.address)).text()).toBe("<title>Send</title>");
    its.close();
  });

  test("does what it was told to do, and nothing with another name. An error comes as a sentence", async () => {
    const heard: unknown[] = [];
    const its = await opens({ keep: async (said) => (heard.push(said), {}), no: async () => Promise.reject(new Error("That isn't it.")) });
    expect((await asks(its, "keep", { spare: "abc" })).status).toBe(200);
    expect((await asks(its, "keep")).status).toBe(200);
    expect(heard).toEqual([{ spare: "abc" }, {}]);
    const no = await asks(its, "no");
    expect([no.status, await no.json()]).toEqual([422, { cannot: "That isn't it." }]);
    for (const other of ["toString", "constructor", "else"]) expect((await asks(its, other)).status).toBe(404);
    expect((await asks(its, "keep", { spare: "x".repeat(5000) })).status).toBe(413);
    its.close();
  });

  test("is over when the page is closed, and not when it is loaded anew. Without a page it doesn't wait for good", async () => {
    const its = await opens({ look: async () => ({}) }, { grace: 150 });
    const leaves = await isHere(its);
    expect(await isOver(its, 300)).toBe(false);
    await asks(its, "nothing");
    await asks(its, "look");
    expect(await isOver(its, 300)).toBe(false); // also when something has been done there
    leaves();
    const again = await isHere(its);
    expect(await isOver(its, 300)).toBe(false);
    again();
    expect(await isOver(its, 1000)).toBe(true);
    await expect(fetch(its.address)).rejects.toThrow();

    expect(await isOver(await opens({}, { patience: 50 }), 1000)).toBe(true);
  });

  test("tells an open page when it is over, and lets nobody wait for that", async () => {
    const its = await opens({});
    const answer = await fetch(at(its.address, "/you/here"), { headers: { Authorization: `Bearer ${keyIn(its.address)}` } });
    const [ends, begins] = [answer.text(), Date.now()]; // it would complain if the line only broke off
    its.close();
    expect([await ends, await isOver(its, 1000)]).toEqual(["here\n", true]);
    expect(Date.now() - begins).toBeLessThan(400);
    await expect(fetch(its.address)).rejects.toThrow();
  });

  test("finishes what it is doing when somebody closes the page in the middle of it", async () => {
    let isDone: ((its: object) => void) | undefined;
    const its = await opens({ slow: () => new Promise((ends) => (isDone = ends)) }, { grace: 30 });
    const leaves = await isHere(its);
    void asks(its, "slow").catch(() => {});
    await expect.poll(() => isDone).toBeDefined();
    leaves();
    expect(await isOver(its, 700)).toBe(false);
    isDone!({});
    expect(await isOver(its, 5000)).toBe(true);
  });
});
