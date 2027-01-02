import { describe, expect, test } from "vitest";
import { addressIn, addressOf, insideOf, linkTo, pageOnly, whereIs } from "../src/browser/where.ts";
import { level, read, readQuestions, type Texts } from "../src/core/index.ts";
import { askedIn, newspaper, ownMap, roomBooking, webShop } from "./maps.ts";

const mapOf = (texts: Texts) => read(texts).map;
const { questions } = readQuestions(askedIn("examples/room-booking"));
const rooms = { map: mapOf(roomBooking), questions };
const ROOM = "arrows/can-they-have-this-room";
const NOBODY = questions.find((q) => q.id.startsWith("nobody-comes-at-ten"))!;

describe("an address [system-map: arrows/what-can-i-count-on-here]", () => {
  test("opens its page in the outermost picture that shows it, or in the one that it names", () => {
    expect(whereIs(rooms, "/")).toEqual({ page: "", question: "", part: "system" });
    expect(whereIs(rooms, `/${ROOM}`)).toEqual({ page: ROOM, question: "", part: "system" });
    expect(whereIs(rooms, `/${ROOM}/`)).toEqual({ page: ROOM, question: "", part: "system" });
    expect(whereIs(rooms, `/${ROOM}?inside=bookings`)).toEqual({ page: ROOM, question: "", part: "bookings" });
    expect(whereIs(rooms, "/arrows/i-need-a-room-at-ten?inside=bookings").part).toBe("system"); // it isn't seen in there
    expect(whereIs(rooms, `/${ROOM}?inside=nowhere`).part).toBe("system");
  });

  test("of a question opens the page where it was asked", () => {
    expect(whereIs(rooms, `/questions/${NOBODY.id}`)).toEqual({ page: "arrows/i-need-a-room-at-ten", question: NOBODY.id, part: "system" });
    const inside = { ...rooms, questions: [{ id: "who-7f3a", at: "parts/desk", words: "Who?" }] };
    expect(whereIs(inside, "/questions/who-7f3a")).toEqual({ page: "parts/desk", question: "who-7f3a", part: "bookings" });
    expect(whereIs(rooms, "/questions")).toEqual({ page: "questions", question: "", part: "system" });
  });

  test("of a question that has no place, or that nobody knows, says so and leads nowhere else", () => {
    const lost = { ...rooms, questions: [{ id: "who-7f3a", at: "parts/kitchen", words: "Who?" }] };
    expect(whereIs(lost, "/questions/who-7f3a")).toEqual({ page: "questions/who-7f3a", question: "who-7f3a", part: "system" });
    expect(whereIs(rooms, "/questions/who-7f3a", "bookings")).toEqual({ page: "questions/who-7f3a", question: "who-7f3a", part: "bookings" });
  });

  test("can also say how somebody should see the map, and opens the same page then", () => {
    const looks = "junctions=1&signs=lines&green=work";
    for (const address of ["/", `/${ROOM}`, `/${ROOM}?inside=bookings`, `/questions/${NOBODY.id}`, "/looks"]) {
      const its = `${address}${address.includes("?") ? "&" : "?"}${looks}`;
      expect([pageOnly(address), pageOnly(its)]).toEqual([address, address]);
      expect(whereIs(rooms, its)).toEqual(whereIs(rooms, address));
    }
  });

  test("that came with a slash too many on its way opens the map all the same", () => {
    for (const address of ["//", "///", `//${ROOM}//`]) expect(() => whereIs(rooms, pageOnly(address))).not.toThrow();
    expect(whereIs(rooms, "//")).toEqual(whereIs(rooms, "/"));
  });

  test("leaves the picture that is open as it is, when somebody goes on from there", () => {
    expect(whereIs(rooms, `/${ROOM}`, "bookings").part).toBe("bookings");
    expect(whereIs(rooms, "/questions", "bookings")).toEqual({ page: "questions", question: "", part: "bookings" });
    expect(whereIs(rooms, "/parts/no-such-part", "bookings").part).toBe("bookings");
    expect(whereIs(rooms, `/${ROOM}?inside=system`, "bookings").part).toBe("system"); // what the address says comes first
    expect(whereIs(rooms, "/", "bookings").part).toBe("system"); // the map's name leads out
  });

  test("says which part is open only when it has to", () => {
    expect(addressOf(rooms, ROOM, "system")).toBe(`/${ROOM}`);
    expect(addressOf(rooms, ROOM, "bookings")).toBe(`/${ROOM}?inside=bookings`);
    expect(addressOf(rooms, "parts/desk", "bookings")).toBe("/parts/desk");
    expect(addressOf(rooms, `questions/${NOBODY.id}`, "system")).toBe(`/questions/${NOBODY.id}`);
    expect([insideOf(rooms.map, "system"), insideOf(rooms.map, "bookings")]).toEqual(["/", "/parts/bookings?inside=bookings"]);
  });

  test("brings somebody else to the same page in the same picture", () => {
    for (const map of [roomBooking, newspaper, webShop, ownMap].map(mapOf))
      for (const { name: part } of map.parts) {
        const known = { map, questions: [] };
        expect(whereIs(known, insideOf(map, part)).part).toBe(part);
        const seen = level(map, part);
        for (const page of [...seen.boxes.map((b) => `parts/${b.part}`), ...seen.arrows.map((a) => a.arrow)]) expect(whereIs(known, addressOf(known, page, part))).toEqual({ page, question: "", part });
      }
  });

  test("is the same in a folder of a website, and only its link begins with that folder", () => {
    const folder = "/system-map-wiki/example";
    for (const [address, link] of [["/", folder], [`/${ROOM}`, `${folder}/${ROOM}`], [`/${ROOM}?inside=bookings`, `${folder}/${ROOM}?inside=bookings`], ["/?inside=bookings", `${folder}?inside=bookings`]] as const) {
      expect([linkTo(folder, address), linkTo("", address)]).toEqual([link, address]);
      expect([addressIn(folder, link), addressIn("", address)]).toEqual([address, address]);
    }
    expect(addressIn(folder, `${folder}/`)).toBe("/"); // as somebody types it
    for (const elsewhere of ["/", "/system-map-wiki", `${folder}-2/${ROOM}`, "https://example.com/", "#parts/desk", ""]) expect([elsewhere, addressIn(folder, elsewhere)]).toEqual([elsewhere, null]);
    for (const elsewhere of ["https://example.com/", "#parts/desk", ""]) expect([elsewhere, addressIn("", elsewhere)]).toEqual([elsewhere, null]);
  });
});
