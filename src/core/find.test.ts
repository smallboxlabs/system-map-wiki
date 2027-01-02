// Finding a word on a large map, and in what people have asked about it.

import { describe, expect, test } from "vitest";
import { and, but, canteen, newspaper, oldAndNew, ownMap, roomBooking, tiny } from "../../tests/maps.ts";
import { findIn, type Found, placesToFind, type Question, questionsToFind, read, type Texts } from "./index.ts";

/** What somebody reads: the name of a place, and the words around what they have typed, with brackets around those themselves. */
const inShort = ({ name, says }: Found<unknown>) => [name, ...(says.length ? [says.map(({ words, isIt }) => (isIt ? `[${words}]` : words)).join(" ")] : [])].join(": ");
const found = (texts: Texts, typed: string) => findIn(placesToFind(read(texts).map), typed).map(inShort);

const DESK = "parts/desk.md";
/** A few places more, which have the same word at different spots. */
const more: Texts = {
  ...tiny,
  "parts/helpdesk.md": "---\ninside: system\nresponsible for: help\n---\n# Helpdesk\n",
  "parts/keys.md": "---\ninside: system\nresponsible for: keys\n---\n# Desk of the keys\n",
  "parts/door.md": "---\ninside: system\nresponsible for: who comes in\n---\n# Door\n\n## Rules\n\n- Whoever has no key asks at the desk first.\n- It closes at ten.\n",
};

describe("finding a word on a map [system-map: parts/core]", () => {
  test("in the name of a place, and in everything that it says, with the words around it", () => {
    expect(found(tiny, "desk")).toEqual(["Desk", "Two ask: The [desk] says no to the other."]);
    expect(found(tiny, "first")).toEqual(["Desk: Why: one has to be the [first.]"]);
    expect(found(tiny, "Anna")).toEqual(["Page: [Anna]"]);
  });

  test("names come first: what is called just like that, and then what has a word that begins like that", () => {
    expect(found(more, "desk")).toEqual(["Desk", "Desk of the keys", "Helpdesk", "Door: Whoever has no key asks at the [desk] first.", "Two ask: The [desk] says no to the other."]);
    expect(found(more, "key")).toEqual(["Desk of the keys", "Door: Whoever has no [key] asks at the desk first."]);
  });

  test("several words: in the name, then in one sentence, and then wherever each of them stands at that place", () => {
    expect(found(more, "key desk")).toEqual(["Desk of the keys", "Door: Whoever has no [key] asks at the [desk] first."]);
    expect(found(more, "desk key")).toEqual(found(more, "key desk"));
    const apart = { ...more, "parts/attic.md": "---\ninside: system\nresponsible for: old things\n---\n# Attic\n\n- A key lies there.\n- Nobody needs the desk.\n" };
    expect(found(apart, "key desk")).toEqual([...found(more, "key desk"), "Attic: A [key] lies there."]);
    expect(found(more, "door ten")).toEqual(["Door: It closes at [ten.]"]);
    expect(found(more, "key ten")).toEqual(["Door: Whoever has no [key] asks at the desk first."]);
    expect(found(more, "key Anna")).toEqual([]);
  });

  test("capitals and signs on letters don't matter, and neither does how much room is between the words", () => {
    const cafe = but(tiny, DESK, "One yes.", "The Café closes at Ärger.");
    for (const typed of ["cafe", "CAFÉ", "  café ", "arger   cafe"]) expect(found(cafe, typed)).toEqual([typed.includes("arger") ? "Desk: The [Café] closes at [Ärger.]" : "Desk: The [Café] closes at Ärger."]);
  });

  test("of a long sentence only what stands around the word", () => {
    const long = but(tiny, DESK, "One yes.", `${"before ".repeat(20)}needle${" behind".repeat(20)}.`);
    expect(found(long, "needle")).toEqual([`Desk: … ${"before ".repeat(7)}[needle] ${"behind ".repeat(14)}…`]);
  });

  test("and of two words that spot where both stand together", () => {
    const twice = but(tiny, DESK, "One yes.", `A key opens it. ${"Then it goes on. ".repeat(6)}The spare key opens it, too.`);
    expect(found(twice, "spare key")).toEqual(["Desk: … goes on. Then it goes on. The [spare key] opens it, too."]);
    expect(found(twice, "key")).toEqual([`Desk: A [key] opens it. ${"Then it goes on. ".repeat(3).trim()} …`]);
  });

  test("what a word of the map means, and it leads to no page", () => {
    const withWords = { ...tiny, "words.md": "- **slot**: one hour in one room.\n" };
    const all = placesToFind(read(withWords).map);
    expect(findIn(all, "slot")).toEqual([{ its: { word: "slot", means: "one hour in one room." }, name: "slot", says: [] }]);
    expect(findIn(all, "hour").map(inShort)).toEqual(["slot: one [hour] in one room."]);
  });

  test("a place isn't found because it only names another one: where it is inside, what it asks, its group, its map, or whoever can count on something", () => {
    expect(found(tiny, "system")).toEqual(["System"]);
    for (const [word, its] of [["page", "Page"], ["desk", "Desk"]] as const) expect(found(but(tiny, "events/two-ask.md", "[The desk](../parts/desk.md)", "It"), word)).toEqual([its]);
    const grouped = but(but(tiny, DESK, "inside: system", "inside: system\ngroup: zebra\nmap: https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa"), "map.json", "{", `{ "groups": { "zebra": "Stripes" },`);
    expect(read(grouped).map.parts.find(({ name }) => name === "desk")).toMatchObject({ groups: ["zebra"], itsMap: { at: "https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa" } });
    for (const word of ["zebra", "systemmapwiki"]) expect(found(grouped, word)).toEqual([]);
    expect(found(canteen, "minus")).toEqual([]);
    expect(found(and(tiny, "arrows/a-room.md", "\n## When the page is closed\n\nNobody hears it.\n"), "page")).toEqual(["Page", "Can they have this room?: When the [page] is closed"]);
  });

  test("the code of a part, by the folder", () => {
    expect(found(ownMap, "src/links").slice(0, 1)).toEqual(["Links: [src/links]"]);
  });

  test("the boxes of a group, by what the group is called, and a page, by how somebody knows what it says. Each says where that stands", () => {
    const guests = read(canteen).map.parts.filter(({ groups }) => groups.includes("guests"));
    expect([guests.length, found(canteen, "guests notice")]).toEqual([3, guests.map(({ title }) => `${title}: In the group "What [guests notice"]`)]);
    const known = and(tiny, DESK, "\n- Nobody gets it twice.\n  - Known from: Marta, 2 January 2027\n");
    expect(read(known).map.parts.find(({ name }) => name === "desk")?.knownFrom).toHaveLength(1);
    expect(found(known, "marta")).toEqual(["Desk: How we know this: [Marta,] 2 January 2027"]);
    for (const word of ["group", "how we know", "in the"]) expect([word, found(known, word), found(canteen, word).filter((its) => /In the group|How we know this/.test(its))]).toEqual([word, [], []]); // these words are ours
  });

  test("a question, by its words, by what somebody has answered, and by who has said it", () => {
    const question = (id: string, words: string, who: string, answers: Question["answers"] = []): Question => ({ id, at: "parts/desk", who, day: "2027-01-02", words, answers });
    const all = questionsToFind([question("a", "Who says no?", "Ben", [{ who: "Nora", day: "2027-01-02", words: "The desk does." }]), question("b", "For how long?", ""), question("c", `${"Nobody knows. ".repeat(20)}It was a long day. And the desk?`, "Ida")]);
    const its = (typed: string) => findIn(all, typed).map(({ its: { id }, says }) => [id, says.filter(({ isIt }) => isIt).map(({ words }) => words)]);
    expect(its("says no")).toEqual([["a", []]]);
    expect(its("desk")).toEqual([["c", []], ["a", ["desk"]]]); // the name of a long one is the sentence that asks
    expect(its("nora")).toEqual([["a", ["Nora"]]]);
    expect(its("long")).toEqual([["b", []], ["c", ["long"]]]);
  });

  test("nothing typed finds nothing, and neither do words that stand nowhere", () => {
    for (const typed of ["", "   ", "nothingofthesort"]) expect(found(oldAndNew, typed)).toEqual([]);
  });

  test("signs that mean something elsewhere are only signs", () => {
    for (const typed of [".*", "(", "[a", "\\", "$&"]) expect(found(roomBooking, typed)).toEqual([]);
    expect(found(but(tiny, DESK, "One yes.", "One (yes) costs $5."), "(yes) $5")).toEqual(["Desk: One [(yes)] costs [$5.]"]);
  });

  test("every place of a real map is found by its own name, and comes first when no other one has that name in it", () => {
    for (const texts of [newspaper, roomBooking, oldAndNew, ownMap]) {
      const all = placesToFind(read(texts).map);
      for (const { its, name } of all) {
        expect(findIn(all, name.words).some((one) => one.its === its && one.name === name.words), name.words).toBe(true);
      }
    }
  });
});
