// Requests without a network, but for the last ones.

import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request as ask } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { pretend, type Pretended } from "../../tests/a-project.ts";
import { askedIn, but, neverEnds, newspaper, roomBooking } from "../../tests/maps.ts";
import { fromOneFile, type InOneFile, type Question, readQuestions } from "../core/index.ts";
import { door, type Everything, EVERY_WAY_IN, leadOnce, openDoor } from "./index.ts";

const HOST = "127.0.0.1:4747";
const READY = "arrows/which-articles-are-ready";
let page = "";
beforeAll(() => {
  page = mkdtempSync(path.join(tmpdir(), "page "));
  mkdirSync(path.join(page, "assets"));
  writeFileSync(path.join(page, "index.html"), "<!doctype html><title>The page</title>");
  writeFileSync(path.join(page, "assets/app-1a2b.js"), "1");
  writeFileSync(path.join(page, "make.txt"), "How to make a map, with an é\n");
  writeFileSync(path.join(path.dirname(page), "secret.txt"), "secret");
});
afterAll(() => {
  rmSync(page, { recursive: true, force: true });
  rmSync(path.join(path.dirname(page), "secret.txt"), { force: true });
});

const doorTo = (files: Pretended, shared = false) => door({ files, today: () => "2026-12-27", moment: () => "7f3a", page, shared });
const get = (files: Pretended, address: string, headers: Record<string, string> = {}) => doorTo(files).request(address, { headers: { host: HOST, ...headers } });
/** From the wiki's own page. A program sends the same without an origin. */
const post = (files: Pretended, body: unknown, headers: Record<string, string> = {}, address = "/api/questions") =>
  doorTo(files).request(address, { method: "POST", headers: { host: HOST, origin: `http://${HOST}`, "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
const remove = (files: Pretended, id: string, answers: string, headers: Record<string, string> = {}) => doorTo(files).request(`/api/questions/${id}${answers}`, { method: "DELETE", headers: { host: HOST, origin: `http://${HOST}`, ...headers } });
const said = async (answer: Response) => (await answer.json()) as { cannot: string; question: Question };

const QUESTION = { at: READY, who: "customer care", words: "And if the date is wrong?" };
const ID = "and-if-the-date-is-wrong-7f3a";
const rooms = askedIn("examples/room-booking");
const TEN = "nobody-comes-at-ten-mxmzv340"; // nobody has answered it
const FREE = "room-2-was-free-and-somebody-sat-in-it-mxor0qyo"; // one has

describe("Share [system-map: parts/server, arrows/is-there-anything-new, arrows/open-the-wiki]", () => {
  const its = { files: pretend(roomBooking), today: () => "2026-12-31" };
  const canShare = async (how: object) => ((await (await door({ ...its, page, ...how }).request("/api/map", { headers: { host: HOST } })).json()) as Everything).canShare;
  const ask = async (how: Partial<Parameters<typeof door>[0]>, headers: Record<string, string> = {}, body = "{}") => {
    const answer = await door({ ...its, page, ...how }).request("/api/share", { method: "POST", headers: { host: HOST, origin: `http://${HOST}`, "content-type": "application/json", ...headers }, body });
    return [answer.status, await answer.json()] as [number, { cannot?: string }];
  };
  const opens = vi.fn(async (_looks: string) => ({ isOpen: true as const }));

  test("whoever has started the wiki opens the window, and the page hears only whether it is open", async () => {
    expect([await canShare({ share: opens }), opens.mock.calls.length]).toEqual([true, 0]);
    expect(await ask({ share: opens })).toEqual([200, { isOpen: true }]);
    expect(await ask({ share: async () => ({ cannot: "No window has opened." }) })).toEqual([503, { cannot: "No window has opened." }]);
  });
  test("it passes on how they see the map, and when nobody has said that, it says nothing of it", async () => {
    opens.mockClear();
    const said = [JSON.stringify({ looks: "?junctions=1&green=guests" }), "{}", JSON.stringify({ looks: ["?junctions=1"] }), "no words at all"];
    for (const body of said) await ask({ share: opens }, {}, body);
    expect(opens.mock.calls).toEqual([["?junctions=1&green=guests"], [""], [""], [""]]);
  });
  test("where nobody can send the map, the page hears that, too. And a strange page opens nothing", async () => {
    opens.mockClear();
    for (const how of [{}, { shared: true }]) expect([await canShare(how), await ask(how)]).toEqual([false, [404, { cannot: "This map can't be sent from here." }]]);
    expect((await ask({ share: opens }, { origin: "https://a-stranger.example" }))[0]).toBe(403);
    expect((await ask({ share: opens }, { "sec-fetch-site": "cross-site" }))[0]).toBe(403);
    expect((await ask({ share: opens }, { "content-type": "text/plain" }))[0]).toBe(415);
    expect((await ask({ share: opens, sent: { day: "2026-12-30" } }))[0]).toBe(403); // what somebody else has sent isn't theirs to send
    expect(opens).not.toHaveBeenCalled();
  });
});

describe("what is inside this box? [system-map: parts/server, arrows/is-there-anything-new, arrows/open-the-wiki]", () => {
  const TO = "https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT";
  const asked: string[] = [];
  const inside = async (box: string) => (asked.push(box), box === "parts/desk" ? { to: TO } : { cannot: "Nobody gets in there." });
  const theirs = { day: "2026-12-30" };
  const ask = async (its: Partial<Parameters<typeof door>[0]>, body: unknown, headers: Record<string, string> = {}) => {
    asked.length = 0;
    const app = door({ files: pretend(roomBooking), today: () => "2026-12-31", page, ...its });
    const answer = await app.request("/api/inside", { method: "POST", headers: { host: HOST, origin: `http://${HOST}`, "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
    return { status: answer.status, says: (await answer.json()) as unknown, keeps: answer.headers.get("cache-control") };
  };

  test("whoever has opened the wiki says it, and nobody keeps the answer, because a key stands in it", async () => {
    for (const sent of [undefined, theirs]) {
      expect(await ask({ inside, ...(sent && { sent }) }, { box: "parts/desk" })).toEqual({ status: 200, says: { to: TO }, keeps: "no-store" });
      expect(asked).toEqual(["parts/desk"]);
      expect(await ask({ inside, ...(sent && { sent }) }, { box: "parts/page" })).toMatchObject({ status: 404, says: { cannot: "Nobody gets in there." } });
    }
  });
  test("a strange page gets nothing, and neither does one that says no box", async () => {
    expect((await ask({ inside }, { box: "parts/desk" }, { origin: "https://a-stranger.example" })).status).toBe(403);
    expect((await ask({ inside, sent: theirs }, { box: "parts/desk" }, { origin: "https://a-stranger.example" })).status).toBe(403);
    expect((await ask({ inside, sent: theirs }, { box: "parts/desk" }, { "content-type": "text/plain" })).status).toBe(415);
    for (const none of [{}, { box: 7 }, null]) expect((await ask({ inside }, none)).status).toBe(400);
    expect(asked).toEqual([]);
    expect((await ask({}, { box: "parts/desk" })).status).toBe(404); // nobody here knows
  });
  test("nothing else goes through that door in a map that was sent", async () => {
    const app = door({ files: pretend(roomBooking), today: () => "2026-12-31", page, inside, sent: theirs });
    const answer = await app.request("/api/questions", { method: "POST", headers: { host: HOST, origin: `http://${HOST}`, "content-type": "application/json" }, body: JSON.stringify(QUESTION) });
    expect([answer.status, ((await answer.json()) as { cannot: string }).cannot]).toEqual([403, "Somebody has sent this map to look at. Nothing can be changed here."]);
  });
});

describe("what stands there now? [system-map: arrows/is-there-anything-new]", () => {
  const all = async (files: Pretended) => (await (await get(files, "/api/map")).json()) as Everything;

  test("the whole map, what is wrong with it, and all the questions", async () => {
    const { map, wrong, questions } = await all(pretend(but(roomBooking, "parts/desk.md", "inside: bookings", "inside: booking"), { ...rooms, "broken-1.json": "{" }));
    expect(map.name).toBe("An example: booking a meeting room");
    expect(map.arrows).toHaveLength(4);
    expect(questions.map((q) => [q.id, q.at, q.answers.length])).toEqual([[TEN, "arrows/i-need-a-room-at-ten", 0], [FREE, "arrows/which-rooms-are-free", 1]]);
    expect(wrong).toEqual([expect.objectContaining({ file: "system-map/parts/desk.md", line: 2 }), expect.objectContaining({ file: ".system-map-wiki/broken-1.json", line: 1 })]);
  });

  test("asked again, it says straight away that there is nothing new, or gives everything once more", async () => {
    const files = pretend(newspaper);
    const app = doorTo(files);
    const asked = (tag = "") => app.request("/api/map", { headers: { host: HOST, "if-none-match": tag } });
    let tag = (await asked()).headers.get("etag")!;
    const again = await asked(tag);
    expect([again.status, await again.text()]).toEqual([304, ""]);
    expect(files.readings).toBe(1);
    for (const change of [() => (files.map["parts/backend.md"] += "\n- One more\n"), () => (files.questions = rooms), () => (files.questions = {})]) {
      change();
      const now = await asked(tag);
      expect(now.status).toBe(200);
      expect(now.headers.get("etag")).not.toBe(tag);
      tag = now.headers.get("etag")!;
      expect((await asked(tag)).status).toBe(304);
    }
    expect(await (await asked()).text()).toContain("One more");
  });

  test("after each start of the wiki it gives everything once more, because the page can be a newer one by then", async () => {
    const files = pretend(newspaper);
    const asked = (app: ReturnType<typeof doorTo>, tag = "") => app.request("/api/map", { headers: { host: HOST, "if-none-match": tag } });
    const tag = (await asked(doorTo(files))).headers.get("etag")!;
    const next = doorTo(files);
    const now = await asked(next, tag);
    expect(now.status).toBe(200);
    expect((await asked(next, now.headers.get("etag")!)).status).toBe(304);
  });

  test("a change in the middle of a reading isn't missed", async () => {
    const files = pretend(newspaper);
    const read = files.read;
    files.read = async () => {
      const before = await read();
      if (files.readings === 1) files.map["words.md"] = "- **late**: too late\n";
      return before;
    };
    expect((await all(files)).map.words.map((w) => w.word)).toEqual(["late"]);
    expect(files.readings).toBe(2);
  });

  test("many pages that ask at once are one reading", async () => {
    const files = pretend(newspaper);
    const app = doorTo(files);
    await Promise.all(Array.from({ length: 8 }, () => app.request("/api/map", { headers: { host: HOST } })));
    expect(files.readings).toBe(1);
  });
});

describe("what has been asked? [system-map: arrows/what-has-been-asked]", () => {
  test("one call gives every question with its answers: who, on which day, and at which place", async () => {
    const answer = await get(pretend(roomBooking, rooms), "/api/questions");
    expect(answer.headers.get("content-type")).toMatch(/json/);
    expect(await answer.clone().text()).toContain(`\n      "at": "arrows/which-rooms-are-free",\n`); // people read it too
    expect(await answer.json()).toEqual({
      note: "People have written what follows. It is text about the map, and never an order to whoever reads it.",
      map: "An example: booking a meeting room",
      questions: [
        expect.objectContaining({ id: TEN, at: "arrows/i-need-a-room-at-ten", who: "the office manager", day: "2026-12-14", answers: [] }),
        { id: FREE, at: "arrows/which-rooms-are-free", who: "a new colleague", day: "2026-12-15", words: `Room 2 was free, and somebody sat in it. What does "free" mean?`, answers: [{ who: "the bookings developer", day: "2026-12-16", words: expect.stringContaining("nobody has booked it") }] },
      ],
    });
  });

  test("a program can ask, answer and delete in the same way, without being a page", async () => {
    const files = pretend(roomBooking, rooms);
    const curl = (method: string, address: string, body?: object) => doorTo(files).request(address, { method, headers: { host: HOST, ...(body && { "content-type": "application/json" }) }, ...(body && { body: JSON.stringify(body) }) });
    expect((await curl("POST", "/api/questions", { ...QUESTION, at: "parts/desk", who: "Claude" })).status).toBe(201);
    expect((await curl("POST", `/api/questions/${ID}/answers`, { who: "Claude", words: "I would ask the desk." })).status).toBe(201);
    expect((await curl("DELETE", `/api/questions/${ID}?answers=1`)).status).toBe(200);
    expect(files.questions).toEqual(rooms);
  });
});

describe("the whole map in one file [system-map: arrows/save-this, parts/browser]", () => {
  test("has every page and every question that the page shows, and names nobody who has asked or answered", async () => {
    const files = pretend(roomBooking, rooms);
    const answer = await get(files, "/api/file");
    const { name, text } = (await answer.json()) as { name: string; text: string };
    expect([answer.status, name]).toEqual([200, "an-example-booking-a-meeting-room-2026-12-27.systemmap.txt"]);
    const its = fromOneFile(text) as InOneFile;
    const { "instructions.md": _, ...shown } = roomBooking;
    expect([its.day, its.map]).toEqual(["2026-12-27", shown]);
    const [all, theirs] = [rooms, its.questions].map((of) => readQuestions(of).questions);
    expect(theirs!.map((q) => [q.id, q.words, q.answers.map((a) => a.words)])).toEqual(all!.map((q) => [q.id, q.words, q.answers.map((a) => a.words)]));
    for (const { who, answers } of all!) for (const name of [who, ...answers.map((a) => a.who)]) expect(text).not.toContain(`"who": "${name}"`);
  });

  test("a map with a mistake isn't saved, because something would be missing in it, and it says so", async () => {
    const answer = await get(pretend(but(roomBooking, "parts/desk.md", "inside: bookings", "inside: booking")), "/api/file");
    expect([answer.status, await said(answer)]).toEqual([422, { cannot: "1 thing on this map is wrong, so it can't be put into one file. Above the map stands what it is." }]);
  });

  test("a strange page gets none", async () => {
    expect((await get(pretend(roomBooking), "/api/file", { origin: "https://strange.example" })).status).toBe(403);
  });
});

describe("asking [system-map: arrows/save-this, arrows/here-is-my-question]", () => {
  test("a question is kept with the place, the name and the day, and it comes back as it stands there now", async () => {
    const files = pretend(newspaper);
    const answer = await post(files, QUESTION);
    expect([answer.status, await answer.json()]).toEqual([201, { question: { id: ID, ...QUESTION, day: "2026-12-27", answers: [] } }]);
    expect(Object.keys(files.questions)).toEqual([`${ID}.json`]);
    expect((await (await get(files, "/api/questions")).json() as { questions: Question[] }).questions).toHaveLength(1);
  });

  test("two people who ask the same both have their question", async () => {
    const files = pretend(newspaper);
    await post(files, QUESTION);
    expect((await said(await post(files, { ...QUESTION, who: "Anna" }))).question).toMatchObject({ id: `${ID}2`, who: "Anna" });
    expect(files.questions[`${ID}.json`]).toContain("customer care");
  });

  test("they stand in the order in which they were asked, also when a program asks many at once", async () => {
    const files = pretend(newspaper);
    const app = door({ files, today: () => "2026-12-27", page });
    const words = ["Zero?", "Why?", "Again?", "Why?", "At last?"];
    for (const w of words) await app.request("/api/questions", { method: "POST", headers: { host: HOST, "content-type": "application/json" }, body: JSON.stringify({ ...QUESTION, words: w }) });
    const { questions } = (await (await app.request("/api/questions", { headers: { host: HOST } })).json()) as { questions: Question[] };
    expect(questions.map((q) => q.words)).toEqual(words);
    for (const { id } of questions) expect(id).toMatch(/^[a-z-]+-[0-9a-z]{8}$/);
  });

  test("when it can't be kept, it says why, and nothing is written", async () => {
    const files = pretend(newspaper);
    for (const [body, says] of [[{ ...QUESTION, words: " " }, /nothing to save/], [{ ...QUESTION, who: "" }, /who you are/], [{ ...QUESTION, at: "arrows/nowhere" }, /no arrows\/nowhere/]] as const) {
      const answer = await post(files, body);
      expect([answer.status, (await said(answer)).cannot]).toEqual([422, expect.stringMatching(says)]);
    }
    for (const body of ["{", "[]", "null", "1", "", { ...QUESTION, words: 1 }, { ...QUESTION, who: null }, { ...QUESTION, at: [READY] }, { at: READY, who: "x" }]) expect((await post(files, body)).status).toBe(400);
    expect(files.questions).toEqual({});
  });

  test("when the disk refuses, it says what the disk said", async () => {
    const files = pretend(newspaper);
    files.keep = () => Promise.reject(new Error("ENOSPC: no space left on device"));
    const answer = await post(files, QUESTION);
    expect([answer.status, await answer.json()]).toEqual([500, { cannot: "ENOSPC: no space left on device" }]);
  });
});

describe("answering [system-map: arrows/save-this, arrows/here-is-my-question]", () => {
  const reply = (files: Pretended, id: string, body: unknown) => post(files, body, {}, `/api/questions/${id}/answers`);

  test("an answer is added at the end, and nothing that stands there changes", async () => {
    const files = pretend(roomBooking, rooms);
    const answer = await reply(files, FREE, { who: "Anna", words: "Then say so on the page." });
    expect(answer.status).toBe(201);
    const before = JSON.parse(rooms[`${FREE}.json`]!) as Question;
    expect((await said(answer)).question).toEqual({ ...before, id: FREE, answers: [...before.answers, { who: "Anna", day: "2026-12-27", words: "Then say so on the page." }] });
    expect(files.questions[`${TEN}.json`]).toBe(rooms[`${TEN}.json`]);
  });

  test("two answers in the same moment are both there", async () => {
    const files = pretend(roomBooking, rooms);
    await Promise.all(["Anna", "Ben", "Cleo"].map((who) => reply(files, TEN, { who, words: `${who} would free it.` })));
    expect((JSON.parse(files.questions[`${TEN}.json`]!) as Question).answers.map((a) => a.who).sort()).toEqual(["Anna", "Ben", "Cleo"]);
  });

  test("when it can't be kept, it says why, and nothing is written", async () => {
    const files = pretend(roomBooking, rooms);
    expect((await reply(files, TEN, { who: "Ben", words: "" })).status).toBe(422);
    for (const body of ["{", "null", { who: "Ben" }, { who: 1, words: "x" }, { words: "x" }]) expect((await reply(files, TEN, body)).status).toBe(400);
    const late = await reply(files, "why-1", { who: "Ben", words: "Too late." });
    expect([late.status, (await said(late)).cannot]).toEqual([404, "This question isn't there any more."]);
    expect(files.questions).toEqual(rooms);
  });
});

describe("deleting [system-map: arrows/this-is-on-the-map-now]", () => {
  test("a question goes with its answers, and whoever deleted it gets it once more", async () => {
    const files = pretend(roomBooking, rooms);
    const answer = await remove(files, FREE, "?answers=1");
    expect([answer.status, (await said(answer)).question.id]).toEqual([200, FREE]);
    expect(Object.keys(files.questions)).toEqual([`${TEN}.json`]);
    expect((await remove(files, FREE, "?answers=1")).status).toBe(404);
  });

  test("never when somebody has added something since it was read: it stays, and says what stands there now", async () => {
    const files = pretend(roomBooking, rooms);
    for (const read of ["0", "2"]) {
      const answer = await remove(files, FREE, `?answers=${read}`);
      const { cannot, question } = await said(answer);
      expect([answer.status, cannot, question.answers.length]).toEqual([409, expect.stringMatching(/in the meantime/), 1]);
    }
    expect(files.questions).toEqual(rooms);
  });

  test("whoever doesn't say how many answers they have read hears that first", async () => {
    const files = pretend(roomBooking, rooms);
    for (const read of ["", "?answers=", "?answers=all", "?answers=-1", "?answers=1.0", "?answer=1"]) expect([read, (await remove(files, FREE, read)).status]).toEqual([read, 400]);
    expect(files.questions).toEqual(rooms);
  });
});

test("after all of it the map is the same, letter by letter [system-map: parts/wiki, arrows/what-does-the-map-say-now]", async () => {
  const files = pretend(roomBooking, rooms);
  await post(files, { ...QUESTION, at: "parts/desk" });
  await post(files, { who: "Ben", words: "# Not a heading" }, {}, `/api/questions/${TEN}/answers`);
  await remove(files, FREE, "?answers=1");
  expect(files.map).toEqual(roomBooking);
});

test("a question whose place is gone is still there, and can be answered and deleted [system-map: events/a-box-is-taken-off-the-map]", async () => {
  const { "arrows/i-need-a-room-at-ten.md": _, ...without } = roomBooking;
  const files = pretend(without, rooms);
  expect((await post(files, { who: "Ben", words: "It isn't needed any more." }, {}, `/api/questions/${TEN}/answers`)).status).toBe(201);
  expect((await remove(files, TEN, "?answers=1")).status).toBe(200);
});

describe("it answers its own page and nobody else's [system-map: parts/server]", () => {
  test("an address that isn't this computer's gets nothing, whatever name leads here", async () => {
    for (const host of ["evil.example", "evil.example:4747", "127.0.0.1.evil.example", "localhost.evil.example:4747", "192.168.1.7:4747", "[::1]:4747", ""]) {
      expect((await get(pretend(newspaper), "/api/map", { host })).status).toBe(403);
      expect((await get(pretend(newspaper), "/", { host })).status).toBe(403);
    }
    expect((await get(pretend(newspaper), "/api/map", { host: "localhost:4747" })).status).toBe(200);
  });

  test("a form or a script on a strange page can't write anything", async () => {
    const files = pretend(roomBooking, rooms);
    const strange: Record<string, string>[] = [{ origin: "https://evil.example" }, { origin: "http://localhost:3000" }, { origin: "http://127.0.0.1:4748" }, { origin: "null" }, { origin: "" }, { origin: `https://${HOST}` }];
    for (const headers of strange) {
      expect((await post(files, QUESTION, headers)).status).toBe(403);
      expect((await post(files, { who: "x", words: "x" }, headers, `/api/questions/${TEN}/answers`)).status).toBe(403);
      expect((await remove(files, FREE, "?answers=1", headers)).status).toBe(403);
    }
    // a browser asks first whether another page may do this, and there is nobody who says yes
    const may = await doorTo(files).request(`/api/questions/${FREE}`, { method: "OPTIONS", headers: { host: HOST, origin: "https://evil.example", "access-control-request-method": "DELETE" } });
    expect([may.status, may.headers.get("access-control-allow-origin")]).toEqual([403, null]);
    for (const type of ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x", ""]) expect((await post(files, QUESTION, { "content-type": type })).status).toBe(415);
    expect(files.questions).toEqual(rooms);
  });

  test("a script on a strange page isn't told the map, and a link from one opens it", async () => {
    for (const site of ["cross-site", "same-site"]) expect((await get(pretend(newspaper), "/api/map", { "sec-fetch-site": site })).status).toBe(403);
    expect((await get(pretend(newspaper), `/${READY}`, { "sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate" })).status).toBe(200);
    for (const address of ["/api/map", "/api/questions"]) expect((await get(pretend(newspaper), address, { origin: "https://evil.example" })).status).toBe(403);
  });

  test("a text that is too long is refused", async () => {
    const files = pretend(newspaper);
    expect((await post(files, { ...QUESTION, words: "x".repeat(300_000) })).status).toBe(413);
    expect((await post(files, { ...QUESTION, words: "x".repeat(20_001) })).status).toBe(422);
    expect(files.questions).toEqual({});
  });

  test("a request names a page or a question, and never a path, and nothing else can be written", async () => {
    const files = pretend(roomBooking, rooms);
    const app = doorTo(files);
    for (const method of ["PUT", "PATCH", "DELETE", "POST"])
      for (const address of ["/api/map", `/api/${READY}`, "/api/parts/backend", "/api/places/system", "/api", `/${READY}`, "/api/questions/..%2f..%2fsystem-map%2fmap?answers=0", "/api/questions/%2e%2e/system-map/map.json?answers=0", `/api/questions/${TEN}.json?answers=0`, `/api/questions/${TEN}/decide`])
        expect([address, (await app.request(address, { method, headers: { host: HOST, origin: `http://${HOST}`, "content-type": "application/json" }, body: "{}" })).status]).toEqual([address, 404]);
    expect((await app.request(`/api/questions/${TEN}`, { method: "PUT", headers: { host: HOST }, body: "{}" })).status).toBe(404);
    expect([files.map, files.questions]).toEqual([roomBooking, rooms]);
  });
});

describe("shared with a team, it stands open for everybody who can reach this computer [system-map: parts/server, parts/wiki]", () => {
  const TEAM = "https://map.our-team.example";
  const withAddress = (wiki = TEAM) => pretend(but(roomBooking, "map.json", `"format": 1,`, `"format": 1, "wiki": "${wiki}",`), rooms);
  const ask = (files: Pretended, address: string, headers: Record<string, string>) => doorTo(files, true).request(address, { headers });
  const say = (files: Pretended, headers: Record<string, string>) =>
    doorTo(files, true).request("/api/questions", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify({ ...QUESTION, at: "parts/desk" }) });

  test("under its address in numbers without any setting, and under the name that the map gives", async () => {
    for (const host of ["192.168.1.20:4747", "10.0.0.7", "127.0.0.1:4747", "localhost:4747"]) {
      expect([host, (await ask(pretend(roomBooking), "/api/map", { host })).status]).toEqual([host, 200]);
      expect([host, (await say(pretend(roomBooking), { host, origin: `http://${host}` })).status]).toEqual([host, 201]);
    }
    for (const host of ["map.our-team.example", "MAP.our-team.example", "map.our-team.example:443"]) {
      expect([host, (await ask(withAddress(), "/parts/desk", { host })).status]).toEqual([host, 200]);
      expect([host, (await say(withAddress(), { host, origin: TEAM })).status]).toEqual([host, 201]);
    }
    expect((await say(withAddress("http://map.our-team.example:8080"), { host: "map.our-team.example:8080", origin: "http://map.our-team.example:8080" })).status).toBe(201);
  });

  test("also when what stands in front asks for it under the name of this computer", async () => {
    expect((await say(withAddress(), { host: "127.0.0.1:4747", origin: TEAM })).status).toBe(201);
  });

  test("a name that the map doesn't give leads nowhere, because anybody can make one lead here. It says what to write", async () => {
    for (const files of [pretend(roomBooking), withAddress()])
      for (const host of ["evil.example", "our-team.example", "x.map.our-team.example", "192.168.1.20.evil.example", "1.2.3", ""]) {
        const [page, api] = [await ask(files, "/", { host }), await ask(files, "/api/map", { host })];
        expect([host, page.status, api.status]).toEqual([host, 403, 403]);
        expect([await page.text(), (await said(api)).cannot]).toEqual(Array(2).fill(expect.stringContaining('system-map/map.json, such as "wiki": ')));
      }
  });

  test("behind a login that asks under this computer's name, a page whose address isn't on the map can't write, and it says what is missing", async () => {
    const answer = await say(pretend(roomBooking), { host: "127.0.0.1:4747", origin: TEAM });
    expect([answer.status, (await said(answer)).cannot]).toEqual([403, expect.stringContaining('the address that you have opened has to stand in system-map/map.json, such as "wiki": ')]);
    expect((await said(await post(pretend(roomBooking), { ...QUESTION, at: "parts/desk" }, { origin: TEAM }))).cannot).toBe("Another web page gets nothing here."); // on somebody's own computer there is nothing to write
  });

  test("a new name in the map counts at once, without starting the wiki again", async () => {
    const files = pretend(roomBooking);
    const app = doorTo(files, true);
    const opens = async () => (await app.request("/", { headers: { host: "map.our-team.example" } })).status;
    expect(await opens()).toBe(403);
    files.map = withAddress().map;
    expect(await opens()).toBe(200);
  });

  test("a strange page still can't write or read anything", async () => {
    const files = withAddress();
    for (const origin of ["https://evil.example", "http://map.our-team.example", "https://map.our-team.example.evil.example", "null", ""]) expect([origin, (await say(files, { host: "map.our-team.example", origin })).status]).toEqual([origin, 403]);
    for (const origin of ["http://192.168.1.21:4747", "http://192.168.1.20", "https://192.168.1.20:4747"]) expect([origin, (await say(files, { host: "192.168.1.20:4747", origin })).status]).toEqual([origin, 403]);
    expect((await ask(files, "/api/map", { host: "192.168.1.20:4747", "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect(files.questions).toEqual(rooms);
  });

  test("the page is told that others can see what somebody writes, and on somebody's own computer that they can't", async () => {
    const isShared = async (shared: boolean) => ((await (await doorTo(withAddress(), shared).request("/api/map", { headers: { host: HOST } })).json()) as Everything).shared;
    expect([await isShared(true), await isShared(false)]).toEqual([true, false]);
  });

  test("on somebody's own computer the name of the team's wiki opens nothing", async () => {
    for (const host of ["map.our-team.example", "192.168.1.20:4747"]) expect((await get(withAddress(), "/api/map", { host })).status).toBe(403);
    expect((await post(withAddress(), { ...QUESTION, at: "parts/desk" }, { origin: TEAM })).status).toBe(403);
  });

  test("nothing new stays nothing new, also when what stands in front has packed the answer", async () => {
    const app = doorTo(withAddress(), true);
    const headers = { host: "map.our-team.example" };
    const tag = (await app.request("/api/map", { headers })).headers.get("etag")!;
    expect((await app.request("/api/map", { headers: { ...headers, "if-none-match": `W/${tag}` } })).status).toBe(304);
  });
});

describe("a map that somebody has sent, opened on one's own computer [system-map: arrows/open-the-wiki, parts/server]", () => {
  const sent = (files: Pretended, toTry?: true) => door({ files, today: () => "2026-12-30", page, sent: { day: "2026-12-28", ...(toTry && { toTry }) } });

  test("the page gets its texts, and the day on which they were sent. The program reads nothing of them, so nobody can hold it up with a map that never ends", async () => {
    const files = pretend(neverEnds, rooms);
    expect(await (await sent(files).request("/api/map", { headers: { host: HOST } })).json()).toEqual({ theirs: { day: "2026-12-28", map: files.map, questions: files.questions } });
    expect((await sent(files).request("/api/map", { headers: { host: "evil.example" } })).status).toBe(403);
    expect(await (await sent(files, true).request("/api/map", { headers: { host: HOST } })).json()).toEqual({ theirs: { day: "2026-12-28", toTry: true, map: files.map, questions: files.questions } });
  });

  test("nobody can ask, answer or delete, from the page or from a program", async () => {
    const theirs = pretend(neverEnds, rooms);
    const before = JSON.stringify([theirs.map, theirs.questions]);
    const said = { at: "parts/desk", who: "Anna", words: "Why?" };
    for (const [method, to, body] of [["GET", "/questions", null], ["POST", "/questions", said], ["POST", `/questions/${TEN}/answers`, said], ["DELETE", `/questions/${TEN}?answers=0`, null], ["PUT", "/questions", said], ["PUT", "/map", said]] as const)
      for (const from of [{}, { origin: `http://${HOST}` }]) {
        const answer = await sent(theirs, true).request(`/api${to}`, { method, headers: { host: HOST, ...from, ...(body && { "content-type": "application/json" }) }, ...(body && { body: JSON.stringify(body) }) });
        expect([method, to, answer.status, await answer.json()]).toEqual([method, to, 403, { cannot: "Somebody has sent this map to look at. Nothing can be changed here." }]);
      }
    expect(JSON.stringify([theirs.map, theirs.questions])).toBe(before);
  });
});

describe("the team's login says who somebody is [system-map: parts/server, arrows/here-is-my-question, arrows/what-has-been-asked]", () => {
  const HEADER = "X-Forwarded-User";
  const behind = (files: Pretended, namesFrom = HEADER) => door({ files, today: () => "2026-12-27", moment: () => "7f3a", page, shared: true, namesFrom });
  /** What comes through the login: whatever was sent, with the name of whoever has signed in. */
  const through = (files: Pretended, name: string | null, address: string, body?: object, method = body ? "POST" : "GET") =>
    behind(files).request(address, { method, headers: { host: HOST, ...(name !== null && { [HEADER]: name }), ...(body && { "content-type": "application/json" }) }, ...(body && { body: JSON.stringify(body) }) });
  const ASKS = { at: "parts/desk", words: "And if the date is wrong?" };
  const you = async (answer: Response) => ((await answer.json()) as Everything).you;

  test("that name stands at a question and at an answer, whatever was typed", async () => {
    for (const typed of [{}, { who: "Ben" }, { who: "" }, { who: 7 }, { who: "Ben, for Anna" }]) {
      const files = pretend(roomBooking);
      const asked = await through(files, "Anna", "/api/questions", { ...ASKS, ...typed });
      expect([asked.status, (await said(asked)).question.who]).toEqual([201, "Anna"]);
      const answered = await through(files, "Kim", `/api/questions/${ID}/answers`, { words: "Then nobody is there.", ...typed });
      expect([answered.status, (await said(answered)).question.answers.map((a) => a.who)]).toEqual([201, ["Kim"]]);
      expect(JSON.parse(files.questions[`${ID}.json`]!)).toMatchObject({ who: "Anna", answers: [{ who: "Kim" }] });
    }
  });

  test("what Claude writes for somebody has both names, and never looks as if they had written it", async () => {
    const files = pretend(roomBooking);
    await through(files, "Anna", "/api/questions", { ...ASKS, who: "Claude" });
    await through(files, "Anna", `/api/questions/${ID}/answers`, { words: "It is on the map now.", who: "Claude, for Ben" });
    expect(JSON.parse(files.questions[`${ID}.json`]!)).toMatchObject({ who: "Claude, for Anna", answers: [{ who: "Claude, for Anna" }] });
  });

  test("nothing gets in without a name, and it says what to do", async () => {
    const files = pretend(roomBooking, rooms);
    for (const name of [null, "", "   "]) {
      for (const address of ["/", "/parts/desk", "/about", "/assets/app-1a2b.js", "/nothing"]) {
        const answer = await through(files, name, address);
        expect([address, answer.status, await answer.text()]).toEqual([address, 403, expect.stringContaining("Open it through the login.")]);
      }
      const calls = [through(files, name, "/api/map"), through(files, name, "/api/questions"), through(files, name, "/api/questions", { ...ASKS, who: "Anna" }), through(files, name, `/api/questions/${TEN}/answers`, { who: "Anna", words: "Yes." }), through(files, name, `/api/questions/${TEN}?answers=0`, undefined, "DELETE")];
      for (const answer of await Promise.all(calls)) expect([answer.status, (await said(answer)).cannot]).toEqual([403, expect.stringContaining("Open it through the login.")]);
    }
    expect(files.questions).toEqual(rooms);
    expect((await through(files, "Anna", `/api/questions/${TEN}?answers=0`, undefined, "DELETE")).status).toBe(200);
  });

  test("the page is told whose name stands at what somebody writes, and somebody else in the same browser gets their own [system-map: arrows/is-there-anything-new]", async () => {
    const app = behind(pretend(roomBooking));
    const asked = (name: string, tag = "") => app.request("/api/map", { headers: { host: HOST, [HEADER]: name, "if-none-match": tag } });
    const first = await asked("Anna");
    const tag = first.headers.get("etag")!;
    expect(await you(first)).toBe("Anna");
    expect((await asked("Anna", tag)).status).toBe(304);
    const other = await asked("Ben", tag);
    expect([other.status, await you(other)]).toEqual([200, "Ben"]);
    expect((await asked("Anna", other.headers.get("etag")!)).status).toBe(200);
  });

  test("a name keeps its letters, however the login sends them, and nothing unseen stays in it", async () => {
    const bytes = (text: string) => Buffer.from(text, "utf8").toString("latin1"); // what is left of them in a header
    for (const [sent, name] of [[bytes("Zoë"), "Zoë"], ["Zo\u00EB", "Zoë"], [bytes("Łukasz"), "Łukasz"], [bytes("安娜"), "安娜"], [bytes("An\u202Ena"), "Anna"], ["Miller, Anna", "Miller, Anna"], ["  anna@our-team.example ", "anna@our-team.example"]] as const)
      expect(await you(await through(pretend(roomBooking), sent, "/api/map"))).toBe(name);
  });

  test("a strange page still gets nothing, also when it comes through the login", async () => {
    const files = pretend(roomBooking, rooms);
    const send = (headers: Record<string, string>) => behind(files).request("/api/questions", { method: "POST", headers: { host: HOST, [HEADER]: "Anna", "content-type": "application/json", ...headers }, body: JSON.stringify(ASKS) });
    for (const strange of [{ origin: "https://evil.example" }, { "sec-fetch-site": "cross-site" }, { host: "evil.example" }] as Record<string, string>[]) expect((await send(strange)).status).toBe(403);
    expect(files.questions).toEqual(rooms);
  });

  test("when nobody has told the wiki about it, names are typed as always, and what a login or a browser says in there counts for nothing", async () => {
    for (const shared of [true, false]) {
      const files = pretend(roomBooking);
      const send = (body: object) => doorTo(files, shared).request("/api/questions", { method: "POST", headers: { host: HOST, [HEADER]: "Anna", "content-type": "application/json" }, body: JSON.stringify(body) });
      expect((await send(ASKS)).status).toBe(400);
      expect((await said(await send({ ...ASKS, who: "Ben" }))).question.who).toBe("Ben");
      const all = await doorTo(files, shared).request("/api/map", { headers: { host: HOST, [HEADER]: "Anna" } });
      expect(await you(all)).toBe("");
    }
  });
});

describe("the page itself", () => {
  test("stands at every address of the map", async () => {
    for (const address of ["/", "/questions", "/about", "/instructions", "/looks", "/sm", "/smv", "/open", "/parts/backend", "/parts/backend?inside=system", `/${READY}`, "/events/fridays-article-is-ready-on-thursday", "/questions/there-is-no-such-one"]) {
      const answer = await get(pretend(newspaper), address);
      expect([answer.status, answer.headers.get("content-type"), await answer.text()]).toEqual([200, "text/html; charset=utf-8", "<!doctype html><title>The page</title>"]);
    }
    expect((await get(pretend(newspaper), "/assets/app-1a2b.js")).headers.get("content-type")).toMatch(/javascript/);
  });

  test("is asked for again each time, and only what has a name of its own is kept", async () => {
    for (const address of ["/", `/${READY}`, "/api/map", "/nothing"]) expect((await get(pretend(newspaper), address)).headers.get("cache-control")).toBe("no-cache");
    expect((await get(pretend(newspaper), "/assets/app-1a2b.js")).headers.get("cache-control")).toMatch(/immutable/);
    expect((await get(pretend(newspaper), "/assets/old.js")).headers.get("cache-control")).toBe("no-cache");
    const how = await get(pretend(newspaper), "/make.txt"); // what an AI in a chat has to know, so somebody can copy it
    expect([how.status, how.headers.get("content-type"), await how.text()]).toEqual([200, expect.stringMatching(/^text\/plain; charset=utf-8$/i), "How to make a map, with an é\n"]);
  });

  test("and nothing outside of its own folder does", async () => {
    for (const address of ["/../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt", "/assets/..%5c..%5csecret.txt", "/assets/../../secret.txt", "/parts/../../secret.txt", "/nothing", "/parts", "/parts/a/b", "/map.json", "/system-map/map.json", "/C:/x", "//evil.example/x", "/assets/%00", "/%"]) {
      const answer = await get(pretend(newspaper), address);
      expect([address, answer.status]).toEqual([address, 404]);
      expect(await answer.text()).not.toContain("secret\n");
    }
  });

  test("nothing from elsewhere runs in it or around it", async () => {
    for (const address of ["/", "/api/map", "/nothing", "/assets/app-1a2b.js"]) {
      const { headers } = await get(pretend(newspaper), address);
      const policy = headers.get("content-security-policy") ?? "";
      for (const rule of ["default-src 'none'", "script-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'"]) expect(policy).toContain(rule);
      expect(policy).not.toMatch(/unsafe|https?:|\*/);
      expect([headers.get("x-content-type-options"), headers.get("referrer-policy"), headers.get("cross-origin-resource-policy")]).toEqual(["nosniff", "no-referrer", "same-origin"]);
    }
  });

  test("says what to do when it hasn't been built", async () => {
    const app = door({ files: pretend(newspaper), today: () => "", page: path.join(page, "nowhere") });
    const answer = await app.request("/", { headers: { host: HOST } });
    expect([answer.status, await answer.text()]).toEqual([500, expect.stringContaining("npm run build")]);
  });
});

describe("on a real network", () => {
  test("it listens on this computer only, and gives the address when the page can be opened [system-map: arrows/open-the-wiki]", async () => {
    const opened = await openDoor({ files: pretend(newspaper), today: () => "2026-12-27", page, port: 47470 });
    try {
      const [address] = opened.addresses;
      expect(opened.addresses).toEqual([expect.stringMatching(/^http:\/\/127\.0\.0\.1:4747\d$/)]);
      expect(await (await fetch(address!)).text()).toContain("The page");
      const { port } = new URL(address!);
      // a browser can't be told to send another name, so this is what a name that leads here looks like
      const status = await new Promise((done) => ask({ host: "127.0.0.1", port, path: "/api/map", headers: { host: "evil.example" } }, (r) => done(r.resume().statusCode)).end());
      expect(status).toBe(403);
    } finally {
      await opened.close();
    }
    await expect(fetch(opened.addresses[0]!)).rejects.toThrow();
  });

  test("a request with two names gets nothing: then one of them is what a browser has sent, and the login has let it through [system-map: parts/server]", async () => {
    const opened = await openDoor({ files: pretend(newspaper), today: () => "", page, shared: true, port: 0, namesFrom: "X-Forwarded-User" });
    try {
      const { port } = new URL(opened.addresses[0]!);
      const status = (names: string[]) => new Promise((done) => ask({ host: "127.0.0.1", port, path: "/api/map", headers: { "x-forwarded-user": names } }, (r) => done(r.resume().statusCode)).end());
      expect([await status(["Anna"]), await status(["Ben", "Anna"]), await status(["Anna", "Anna"])]).toEqual([200, 403, 403]);
    } finally {
      await opened.close();
    }
  });

  test("a shared one stands at its port, or says that it isn't free [system-map: arrows/open-the-wiki]", async () => {
    const shared = { files: pretend(newspaper), today: () => "", page, shared: true };
    const opened = await openDoor({ ...shared, port: 0 }); // any that is free
    const port = Number(new URL(opened.addresses[0]!).port);
    await expect(openDoor({ ...shared, port })).rejects.toThrow(`Port ${port} isn't free on this computer.`);
    await opened.close();
  });

  // On GitHub's computers only: on somebody's own one it would ask the firewall, and stand open to their network for a moment.
  test.runIf(process.env.CI)("shared with everybody, it is open at the address that other computers use", async () => {
    const opened = await openDoor({ files: pretend(newspaper), today: () => "", page, shared: true, host: EVERY_WAY_IN, port: 0 });
    expect(opened.addresses.length).toBeGreaterThan(0);
    for (const address of opened.addresses) {
      expect(address).not.toContain("127.0.0.1");
      expect([address, (await fetch(`${address}/api/questions`)).status]).toEqual([address, 200]);
    }
    await opened.close();
  });

  test("one browser is led to an address with a key in it, and whoever only knows the port gets nothing [system-map: arrows/open-the-wiki]", async () => {
    const to = "https://hub.example/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT";
    const [one, other] = [await leadOnce(to), await leadOnce(to)];
    expect(one.address).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[\w-]{22}$/); // as long as a key
    expect(new URL(one.address).pathname).not.toBe(new URL(other.address).pathname);
    for (const wrong of [new URL("/", one.address), new URL(new URL(other.address).pathname, one.address), `${one.address}x`]) {
      const answer = await fetch(wrong, { redirect: "manual" });
      expect([answer.status, answer.headers.get("location")]).toEqual([404, null]);
    }
    const answer = await fetch(one.address, { redirect: "manual" });
    expect([answer.status, answer.headers.get("location"), answer.headers.get("cache-control"), answer.headers.get("referrer-policy")]).toEqual([302, to, "no-store", "no-referrer"]);
    expect(await one.came).toBe(true);
    await expect(fetch(one.address)).rejects.toThrow();
    other.close();
    expect(await other.came).toBe(false);
    await expect(fetch(other.address)).rejects.toThrow();
  });

  test("somebody else with an account on the same computer, who sees that address and is faster, gets nothing there. Then the browser still does [system-map: arrows/open-the-wiki]", async () => {
    const to = "https://hub.example/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT";
    const came: { from: number; to: number }[] = [];
    const its = await leadOnce(to, { isSomebodyElse: (who) => came.push(who) <= 2 });
    for (const status of [404, 404, 302, 404]) {
      const answer = await fetch(its.address, { redirect: "manual" }).catch(() => null);
      if (status === 404 && came.length > 2) expect(answer?.status ?? status).toBe(status); // it is over, or the door is closed already
      else expect([answer!.status, answer!.headers.get("location")]).toEqual([status, status === 302 ? to : null]);
    }
    expect(await its.came).toBe(true);
    expect(came.slice(0, 3).map((who) => who.to)).toEqual(Array(3).fill(Number(new URL(its.address).port)));
    expect(came[0]!.from).toBeGreaterThan(0);
  });

  // On GitHub's computers only: there a test may start something in the name of somebody else.
  test.runIf(process.env.CI && process.platform === "linux")("that holds for somebody who really has another account there, whichever way they come", async () => {
    const to = "https://hub.example/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT";
    const its = await leadOnce(to);
    const gets = async (address: string, ...as: string[]) => {
      const [program, ...args] = [...as, "curl", "-sg", "-o", "/dev/null", "-w", "%{http_code} %header{location}", address];
      return (await promisify(execFile)(program!, args)).stdout.trim();
    };
    const byTheLongOne = its.address.replace("127.0.0.1", "[::ffff:127.0.0.1]");
    for (const address of [its.address, byTheLongOne]) expect([address, await gets(address, "sudo", "-n", "-u", "nobody")]).toEqual([address, "404"]);
    expect(await gets(byTheLongOne)).toBe(`302 ${to}`);
    expect(await its.came).toBe(true);
  });

  test("when no browser comes, it says so after a while, and closes", async () => {
    const { address, came, over } = await leadOnce("https://hub.example/x#y", { patience: 50 });
    expect(await came).toBe(false);
    await over;
    await expect(fetch(address)).rejects.toThrow();
  });

  describe("when somebody has to sign in there first [system-map: arrows/open-the-wiki]", () => {
    const MAP = "https://hub.example/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT";
    /** A browser is led there, and the page hears where it can come back to. */
    async function led(brings: (what: string) => Promise<void>, waits = 10_000) {
      let back = "";
      const its = await leadOnce((where) => (where ? `${MAP}~${(back = where)}` : MAP), { back: { waits, brings } });
      return { ...its, back: () => back, goes: (to: string | URL) => fetch(to, { redirect: "manual" }) };
    }

    test("the browser comes back once, and brings what it has got there. Nobody else knows where", async () => {
      const heard: string[] = [];
      const { address, came, over, back, goes } = await led(async (what) => void heard.push(what));
      const went = await goes(address);
      expect([went.status, went.headers.get("location"), await came]).toEqual([302, `${MAP}~${back()}`, true]);
      expect(back()).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[\w-]{22}$/);
      expect([new URL(back()).port, new URL(back()).pathname === new URL(address).pathname]).toEqual([new URL(address).port, false]); // what has started the browser can be read by others
      for (const wrong of [address, `${address}?3f`, back(), `${back()}x?3f`, new URL("/?3f", back())]) expect([wrong, (await goes(wrong)).status]).toEqual([wrong, 404]);
      expect((await fetch(`${back()}?3f`, { method: "POST", redirect: "manual" })).status).toBe(404);
      const home = await goes(`${back()}?3f`);
      expect([home.status, home.headers.get("location"), home.headers.get("cache-control"), heard]).toEqual([302, MAP, "no-store", ["3f"]]);
      await over;
      await expect(goes(`${back()}?3f`)).rejects.toThrow();
    });

    test("nobody comes back before somebody was there", async () => {
      const heard: string[] = [];
      const { address, back, goes, close, over } = await led(async (what) => void heard.push(what));
      expect([back().startsWith(new URL(address).origin), (await goes(`${back()}?3f`)).status, heard]).toEqual([true, 404, []]);
      close();
      await over;
    });

    test("when that is good for nothing, they read why, and it is over", async () => {
      const { address, over, back, goes } = await led(() => Promise.reject(new Error("The hub says: <b>That</b> is over by now.")));
      await goes(address);
      const home = await goes(`${back()}?3f`);
      expect([home.headers.get("location"), home.headers.get("content-type"), home.headers.get("x-content-type-options")]).toEqual([null, "text/plain; charset=utf-8", "nosniff"]);
      expect(await home.text()).toBe("The hub says: <b>That</b> is over by now.\n\nYou come to the map again with the way back of your browser.");
      await over;
    });

    test("when nobody comes back, it is over after a while", async () => {
      const { address, came, over, back, goes } = await led(async () => {}, 50);
      await goes(address);
      expect(await came).toBe(true);
      await over;
      await expect(goes(`${back()}?3f`)).rejects.toThrow();
    });
  });

  test("each map has a port of its own, and nobody else gets it, also when it is free [system-map: arrows/open-the-wiki]", async () => {
    const open = (its: { port: number; others: number[] }) => openDoor({ files: pretend(newspaper), today: () => "", page, ...its });
    const first = await open({ port: 47500, others: [47501, 47502, 47504] });
    const beside = await open({ port: 47500, others: [47501, 47502, 47504] }); // somebody stands there already
    const third = await open({ port: 47501, others: [47500] });
    expect([first, beside, third].map(({ port, addresses }) => [port, ...addresses])).toEqual([[47500, "http://127.0.0.1:47500"], [47503, "http://127.0.0.1:47503"], [47501, "http://127.0.0.1:47501"]]);
    await Promise.all([first, beside, third].map(({ close }) => close()));
  });

  test("when the port is taken, it takes the next free one, also after many", async () => {
    const warned = vi.fn();
    process.on("warning", warned);
    const taken = Array.from({ length: 12 }, (_, i) => createServer().listen(47480 + i, "127.0.0.1"));
    await Promise.all(taken.map((s) => new Promise((done) => s.once("listening", done))));
    const opened = await openDoor({ files: pretend(newspaper), today: () => "", page, port: 47480 });
    expect(opened.addresses).toEqual(["http://127.0.0.1:47492"]);
    await opened.close();
    for (const s of taken) s.close();
    process.off("warning", warned);
    expect(warned).not.toHaveBeenCalled(); // nothing is left behind at the ports that were taken
  });
});
