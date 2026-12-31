// Every line under "What `check` says" in docs/format.md: a good map is broken in that way, and the answer has to name the file, the line,
// and what is wrong with it.

import { describe, expect, test } from "vitest";
import { and, but, lineOf, newspaper, ownMap, roomBooking, tiny, webShop } from "../../tests/maps.ts";
import type { Texts } from "./map.ts";
import { read } from "./read.ts";

const MONEY = "arrows/take-the-money.md";
const CLOSED = "arrows/this-parcel-is-closed.md";
const DOOR = "arrows/the-parcel-is-at-the-door.md";
const EVENT = "events/one-of-three-things-is-missing.md";

const wrong = (texts: Texts) => read(texts).wrong;
const without = (texts: Texts, file: string): Texts => Object.fromEntries(Object.entries(texts).filter(([f]) => f !== file));

/** What was changed, in which file it has to be noticed, in the line with these words (or this line), and what it has to say. */
type Broken = [name: string, texts: Texts, file: string, at: string | number, says: RegExp];

const broken: Record<string, Broken[]> = {
  "1. titles, files that are no page, and settings that can't be read": [
    ["no title", but(webShop, MONEY, "# Take the money", ""), MONEY, 7, /no title/],
    ["instructions without a title", and(webShop, "instructions.md", "## What belongs on it\n"), "instructions.md", 1, /no title/],
    ["two titles", and(webShop, MONEY, "\n# Again\n"), MONEY, "# Again", /second title/],
    ["quotes inside each other, as only a program writes them", and(webShop, MONEY, `\n${">".repeat(300)} x\n`), MONEY, ">>>", /inside each other/],
    ["and in the words", { ...webShop, "words.md": `- **van**: x\n\n${">".repeat(300)} x\n` }, "words.md", ">>>", /inside each other/],
    ["a file that is no page", and(webShop, "notes.txt", "x"), "notes.txt", 1, /no page/],
    ["capitals in a page's name", and(webShop, "parts/Van.md", "---\nresponsible for: x\n---\n# Van\n"), "parts/Van.md", 1, /small letters/],
    ["a page that an AI takes for its instructions", and(webShop, "parts/claude.md", "---\nresponsible for: x\n---\n# Claude\n"), "parts/claude.md", 1, /another name/],
    ["and one beside the pages, in capitals", and(webShop, "AGENTS.md", "x"), "AGENTS.md", 1, /another name/],
    ["questions from before, which stand in the wiki now", and(webShop, "questions/who-gets-it.md", "# Who gets it?\n"), "questions/who-gets-it.md", 1, /parts, arrows or events/],
    ["a page in a folder in a folder", and(webShop, "parts/van/door.md", "---\nresponsible for: x\n---\n# Door\n"), "parts/van/door.md", 1, /no page/],
    ["map.json is broken", but(webShop, "map.json", `"format": 1,`, `"format": 1`), "map.json", `"name"`, /can't be read/],
    ["map.json is a list", { ...webShop, "map.json": "[]" }, "map.json", 1, /can't be read/],
    ["there is no map.json", without(webShop, "map.json"), "map.json", 1, /isn't there/],
    ["nobody is responsible for the whole", but(webShop, "map.json", `"responsible": "the lead developer",`, ""), "map.json", 1, /"responsible"/],
    ["a format this app doesn't know", but(webShop, "map.json", `"format": 1`, `"format": 2`), "map.json", `"format"`, /format 2/],
    ["the name of the one who is responsible is empty", but(webShop, "map.json", `"the lead developer"`, `"  "`), "map.json", `"responsible"`, /who is responsible for the whole/],
    ...["map.our-team.example", "ftp://map.our-team.example", "https://our-team.example/map", "https://map.our-team.example?x", "javascript:alert(1)", "https://a@b.example", "http://", " "].map((at): Broken => [`a wiki at "${at}"`, but(webShop, "map.json", `"format": 1,`, `"format": 1,\n  "wiki": ${JSON.stringify(at)},`), "map.json", `"wiki"`, /"wiki" is the address where your team opens its wiki/]),
    ["a wiki that isn't words", but(webShop, "map.json", `"format": 1,`, `"format": 1,\n  "wiki": 4747,`), "map.json", `"wiki"`, /"wiki" is the address where your team opens its wiki/],
    ["places.json is broken", but(webShop, "places.json", "{", ""), "places.json", `"shop"`, /can't be read/],
    ["a place that is no place", but(webShop, "places.json", `"courier": [52, 84]`, `"courier": "left"`), "places.json", `"left"`, /"courier" in "shop"/],
    ...["5", "[1]", "[1, 2, 3]", `["1", 2]`, "[1, 1e999]", "[1, 20000]", "null"].map((at): Broken => [`a place that is ${at}`, but(webShop, "places.json", `"courier": [52, 84]`, `"courier": ${at}`), "places.json", `"courier": ${at}`, /"courier" in "shop" can't be read/]),
    ["a level in places.json that has no boxes", { ...webShop, "places.json": `{\n"shop": 5 }` }, "places.json", 2, /"shop" can't be read/],
    ["a level in places.json that is nothing", { ...webShop, "places.json": `{\n"shop": null }` }, "places.json", 2, /"shop" can't be read/],
    ["letters that nobody can read in the first line", { ...webShop, [DOOR]: `\uFFFD${webShop[DOOR]}` }, DOOR, 1, /UTF-8/],
    ["a file with letters that nobody can read", but(webShop, MONEY, "the money is", "the mon\uFFFDy is"), MONEY, 5, /UTF-8/],
  ],
  "2. facts": [
    ["one that has to be there isn't", but(webShop, MONEY, /^gets:.*\n/m, ""), MONEY, 1, /doesn't say "gets:"/],
    ["one that has to be there is empty", but(webShop, MONEY, /^gets:.*$/m, "gets:"), MONEY, 5, /doesn't say "gets:"/],
    ["one that doesn't exist", but(webShop, MONEY, "when:", "whenever:"), MONEY, "whenever:", /"whenever:" is no fact of an arrow/],
    ["a colon without quotes", but(webShop, MONEY, "gets: the money", "gets: this: the money"), MONEY, 5, /quotes/],
    ["a # cuts one off", but(webShop, MONEY, "gets: the money is", "gets: order #10482 is"), MONEY, 5, /cut/],
    ["something that isn't words", but(webShop, MONEY, /^gets: .*$/m, "gets: { a: b }"), MONEY, 5, /"gets:" takes words/],
    ["the same one twice", but(webShop, MONEY, "gets:", "to: courier\ngets:"), MONEY, 5, /can't be read/],
    ["a list where one name belongs", but(webShop, MONEY, "to: payment-company", "to: [payment-company, courier]"), MONEY, 3, /"to:" takes one/],
    ["an arrow that is neither beside the main way nor on it", but(webShop, DOOR, "aside: yes", "aside: a little"), DOOR, "aside:", /"aside:" is yes for something beside the main way/],
    ["a part that is half an overview", but(webShop, "parts/shop.md", "---\n", "---\noverview: perhaps\n"), "parts/shop.md", 2, /"overview:" is yes for a part that only shows separate systems/],
    ["no end to them", but(webShop, MONEY, /\n---\n# Take/, "\n# Take"), MONEY, 1, /end with a line/],
    ["words in place of them", but(webShop, MONEY, /^---\n[\s\S]*?\n---/, "---\njust words\n---"), MONEY, 2, /can't be read/],
  ],
  "3. names that don't exist": [
    ["a part in a fact", but(webShop, MONEY, "to: payment-company", "to: payment-compny"), MONEY, 3, /"payment-compny".*payment-company/],
    ["a part among several", but(webShop, "arrows/how-many-are-left.md", "from: [shop-front,", "from: [shopfront,"), "arrows/how-many-are-left.md", 2, /"shopfront".*shop-front/],
    ["a part that something stands inside", but(webShop, "parts/pick.md", "inside: warehouse", "inside: warehose"), "parts/pick.md", 2, /"warehose".*warehouse/],
    ["the page of a link", but(webShop, EVENT, "../arrows/this-is-everything.md", "../arrows/this-is-everthing.md"), EVENT, "this-is-everthing.md", /arrows\/this-is-everthing.*this-is-everything/],
    ["the page of a link in the instructions", and(webShop, "instructions.md", "# How\n\n[the desk](parts/dsk.md)\n"), "instructions.md", "dsk", /There is no page parts\/dsk/],
    ["a link without .md", but(webShop, EVENT, "this-is-everything.md)", "this-is-everything)"), EVENT, "this-is-everything)", /\.md/],
    ["the level of an event", but(webShop, EVENT, "inside: shop", "inside: shopp"), EVENT, 2, /"shopp"/],
    ["a box in places.json", but(webShop, "places.json", `"courier": [52`, `"curier": [52`), "places.json", "curier", /"curier"/],
    ["a level in places.json", but(webShop, "places.json", `"warehouse": {`, `"storehouse": {`), "places.json", "storehouse", /"storehouse"/],
  ],
  "4. a part inside itself, and nothing that opens": [
    ["a part inside itself", but(webShop, "parts/pick.md", "inside: warehouse", "inside: pick"), "parts/pick.md", 2, /inside itself: pick, pick/],
    ["opens names no part", but(webShop, "map.json", `"shop"`, `"shp"`), "map.json", "shp", /"shp"/],
  ],
  "5. a promise to nobody": [
    ["a slip of the pen in the heading", but(webShop, CLOSED, "What the hand-over can", "What the hand-ovr can"), CLOSED, "hand-ovr", /"the hand-ovr"/],
    ["somebody who isn't at this arrow", but(webShop, CLOSED, "What the hand-over can", "What the courier can"), CLOSED, "What the courier", /"the courier"/],
    ["a part around both ends", but(webShop, CLOSED, "What the hand-over can", "What the warehouse can"), CLOSED, "What the warehouse", /both ends/],
  ],
  "6. an event without steps, or without a place": [
    ["a step that doesn't say where", but(webShop, EVENT, "The lamp and the shade [go on to pack](../arrows/this-is-everything.md)", "The lamp and the shade go on to pack"), EVENT, "go on to pack", /where/],
    ["one step only", but(webShop, EVENT, /\n2\. [\s\S]*/, "\n"), EVENT, 1, /two steps/],
  ],
  "7. a word that stands twice": [["a word twice", and(webShop, "words.md", "- **Parcel**: anything the courier brings.\n"), "words.md", "anything the courier", /parcel.*twice/i]],
};

describe("the maps in this repository are right", () => {
  test.each(Object.entries({ newspaper, roomBooking, webShop, ownMap }))("%s", (_, texts) => expect(wrong(texts)).toEqual([]));
});

for (const [rule, cases] of Object.entries(broken))
  describe(`check, ${rule} [system-map: arrows/what-does-this-map-mean]`, () => {
    test.each(cases)("%s", (_, texts, file, at, says) => {
      const found = wrong(texts).filter((r) => says.test(r.says));
      expect(found.map((r) => [r.file, r.line])).toEqual([[file, typeof at === "number" ? at : lineOf(texts, file, at)]]);
    });
  });

test("4. two parts inside each other: nobody can tell which line is the slip, so both are named", () => {
  const found = wrong(but(webShop, "parts/shop.md", "---\n", "---\ninside: warehouse\n")).filter((r) => /inside itself/.test(r.says));
  expect(found).toEqual([
    { file: "parts/shop.md", line: 2, says: "The part stands inside itself: shop, warehouse, shop." },
    { file: "parts/warehouse.md", line: 2, says: "The part stands inside itself: warehouse, shop, warehouse." },
  ]);
});

test("3. nothing begins or ends at an overview, because it is no system that somebody could ask", () => {
  const shop = but(webShop, "parts/shop.md", "---\n", "---\noverview: yes\n");
  expect(wrong(shop)).toEqual([]);
  const says = (fact: string) => `"${fact}": "shop" is only an overview, and nothing asks it or is asked by it. Name the part in it that is meant.`;
  expect(wrong(but(shop, MONEY, "to: payment-company", "to: shop"))).toEqual([{ file: MONEY, line: 3, says: says("to") }]);
  expect(wrong(but(shop, MONEY, /^from: .*$/m, "from: [shop, order-service]")).filter((r) => r.line === 2)).toEqual([{ file: MONEY, line: 2, says: says("from") }]);
});

test("one slip is one mistake, and not three", () => {
  expect(wrong(but(webShop, MONEY, "to: payment-company", "to: payment-compny"))).toHaveLength(1);
  expect(wrong(but(webShop, MONEY, /^from: .*\n/m, ""))).toHaveLength(1);
  expect(wrong(but(webShop, MONEY, "gets: the money is", "gets: this: the money is"))).toHaveLength(1);
});

test("several mistakes come in the order of the files, and of the lines in them", () => {
  const texts = but(but(and(webShop, MONEY, "\n[nowhere](nowhere.md)\n\n# Again\n"), MONEY, "to: payment-company", "to: payment-compny"), EVENT, "inside: shop", "inside: shp");
  const found = wrong(texts);
  expect(found.map((r) => r.file)).toEqual([MONEY, MONEY, MONEY, EVENT]);
  expect(found[0]!.line).toBe(3);
  expect(found[1]!.line).toBe(lineOf(texts, MONEY, "nowhere.md"));
  expect(found[2]!.line).toBe(lineOf(texts, MONEY, "# Again"));
});

describe("what is fine", () => {
  const fine: [string, Texts][] = [
    ["the part around one end of the arrow", but(webShop, "arrows/this-order-can-go-out.md", "What pick can", "What the warehouse can")],
    ["a note of one's own among the facts, in a line of its own", but(webShop, MONEY, "from:", "# for the auditors\nfrom:")],
    ["a # in quotes, and one in the middle of a word", but(but(webShop, MONEY, /^gets: .*$/m, `gets: "order #10482"`), MONEY, /^when: .*$/m, "when: the C#-service asks")],
    ["the address of a schema, in both files that are JSON", but(but(webShop, "map.json", "{", `{ "$schema": "https://systemmapwiki.me/format/1/map.json",`), "places.json", "{", `{ "$schema": "https://systemmapwiki.me/format/1/places.json",`)],
    ["no places.json", without(webShop, "places.json")],
    ["no words.md", without(webShop, "words.md")],
    ["an event that says no level", but(webShop, EVENT, "inside: shop\n", "")],
  ];
  test.each(fine)("%s", (_, texts) => expect(wrong(texts)).toEqual([]));

  test("a link that leads out of the map: whether that file is there, the wiki doesn't know [system-map: arrows/what-does-the-map-say-now]", () => {
    expect(wrong(and(webShop, MONEY, "\n[the code](../../src/money.ts), [all of it](/src) and [the other one](../../../elsewhere/README.md)\n"))).toEqual([]);
  });

  test("however the one who counts on something is called: a part around the end, its title or its file's name, with or without a the", () => {
    for (const who of ["Pick", "the pick", "the warehouse", "Our Warehouse", "warehouse", "those who ask"]) expect([who, wrong(but(webShop, "arrows/this-order-can-go-out.md", "What pick can", `What ${who} can`))]).toEqual([who, []]);
    expect(wrong(but(webShop, CLOSED, "What the hand-over can", "What Hand Over can"))).toEqual([]);
  });
});

describe("what is only worth a look", () => {
  const look = (texts: Texts) => read(texts).look;

  test("an arrow where nobody can read what can be counted on, so somebody asks there", () => {
    const nothing = { file: DOOR, line: 1, says: expect.stringMatching(/ask at this arrow/) };
    expect(look(webShop)).toEqual([]);
    expect(look(but(webShop, DOOR, "## What the order service can count on", "## Notes"))).toEqual([nothing]);
    expect(look(but(webShop, DOOR, /(## What the order service can count on\n)[\s\S]*/, "## What the order service can count on\n"))).toEqual([nothing]);
  });

  test("a link to instructions that aren't there, because a map that was fetched comes without them, and can still be sent", () => {
    const its = and(webShop, MONEY, "\n[how](../instructions.md)\n");
    expect(read(its)).toMatchObject({ wrong: [], look: [{ file: MONEY, line: lineOf(its, MONEY, "../instructions.md"), says: expect.stringMatching(/^This leads to the instructions, and there are none here\./) }] });
  });

  // these came after 0.1.0, and what has passed once always passes
  test("something in map.json that nobody reads, and what it could have meant", () => {
    const says = `"responsable" is nothing that this file can say. There are format, name, opens, responsible, keptBy and wiki. Did you mean responsible?`;
    expect(look(but(webShop, "map.json", `"format": 1,`, `"format": 1,\n  "responsable": "Anna",`))).toEqual([{ file: "map.json", line: 3, says }]);
  });

  test("a & or a ! in front of the words, because YAML takes that word for itself", () => {
    const says = (fact: string, sign: string) => `"${fact}:" loses its first word, because of the ${sign} in front. Put its words in quotes.`;
    const [one, list, other] = [but(webShop, MONEY, /^gets: .*$/m, "gets: &co says yes"), but(webShop, "arrows/how-many-are-left.md", "from: [shop-front,", "from: [&x shop-front,"), but(webShop, MONEY, /^gets: .*$/m, "gets: !important a yes")];
    expect(look(one)).toEqual([{ file: MONEY, line: lineOf(one, MONEY, "gets:"), says: says("gets", "&") }]);
    expect(look(list)).toEqual([{ file: "arrows/how-many-are-left.md", line: 2, says: says("from", "&") }]);
    expect(look(other)).toEqual([{ file: MONEY, line: lineOf(other, MONEY, "gets:"), says: says("gets", "!") }]);
  });

  test("a line among the facts that says no fact, because no page shows it", () => {
    const its = but(webShop, MONEY, /^gets: /m, "[draft]: 40 percent for us\ngets: ");
    expect(look(its)).toEqual([{ file: MONEY, line: lineOf(its, MONEY, "[draft]"), says: "This line can't be read as a fact, so no page shows it. A fact begins with its name and a colon." }]);
  });

  test("how somebody knows a sentence, when it stands among the words, because then it goes along with a link", () => {
    const says = `"Known from" stands among the words here, so whoever gets a link to the map reads it, too. In a point of its own it stays with you: "- Known from: ...".`;
    const at = (words: string, file = "parts/desk.md", of: Texts = tiny) => look(and(of, file, `\n${words}\n`)).map((r) => ({ ...r, line: r.line - of[file]!.split("\n").length }));
    for (const words of ["Known from: Dora", "One key.\nKnown from: Dora", "- One key.\n  Known from: Dora", "- One key. Known from: Dora", "- One key (known from Dora)", "- One key.\n\n  **Known from:** Dora", "- known from Dora", "> Known from: Dora", "| a |\n|---|\n| known from: Dora |"])
      expect([words, at(words)]).toEqual([words, [{ file: "parts/desk.md", line: expect.any(Number), says }]]);
    expect(at("- **key**: opens a room. Known from: Dora", "words.md", { ...tiny, "words.md": "# Words\n" })).toEqual([{ file: "words.md", line: 1, says }]);
    for (const words of ["- One key.\n  - Known from: Dora", "- One key.\n  - **Known from:** Dora\n\n    Known from: Ben, too", "It is known from the start that one key is lost.", "Write it as `- Known from: ...`.", "```\nKnown from: x\n```"]) expect([words, at(words)]).toEqual([words, []]);
  });

  test("so many boxes on one level that a small screen can't show them, and whoever draws it decides what to do", () => {
    const boxes = (n: number) => Array.from({ length: n }, (_, i) => i).reduce((t, i) => and(t, `parts/step-${i}.md`, `---\ninside: pick\nresponsible for: step ${i}\n---\n# Step ${i}\n`), webShop);
    const atPick = (n: number) => look(boxes(n)).filter((r) => r.file === "parts/pick.md");
    expect(atPick(20)).toEqual([]);
    expect(atPick(21)).toEqual([{ file: "parts/pick.md", line: 1, says: expect.stringMatching(/^There are 21 parts inside it\. On a small screen nobody can read all of them at once\. .*\?$/) }]);
  });

  test("steps under a heading of the first page, because at the start nobody sees them, and the picture has no numbers", () => {
    const first = "parts/system.md";
    const told = "1. Somebody [asks](../arrows/which-rooms-are-free.md).\n2. And [the calendar](../parts/calendar.md) knows.\n";
    const of = (page: string) => look({ ...roomBooking, [first]: `---\nresponsible for: x\n---\n# Booking\n\n${page}` });
    expect(of(`It is an example.\n\n${told}`)).toEqual([]);
    expect(of(`It is an example.\n\n## How it goes\n\n${told}`)).toEqual([{ file: first, line: 8, says: expect.stringMatching(/^Nobody sees these steps at the start/) }]);
    expect(of(`${told}\n## And how it goes on\n\n${told}`)).toEqual([]); // some of them are seen, so somebody has meant it like this
    expect(of("It is an example.\n\n## Rules\n\n1. Be on time.\n2. Leave it tidy.\n")).toEqual([]); // that is no story
    expect(look(and(roomBooking, "parts/bookings.md", `\n## How it goes\n\n${told}`))).toEqual([]); // that part has a page of its own
  });
});

describe("a mistake never stops it, and doesn't hide the rest [system-map: arrows/what-can-i-count-on-here]", () => {
  test("a part with facts that can't be read is still there, and so is everything else", () => {
    const { map, wrong } = read(but(webShop, "parts/pick.md", "responsible for: finding", "responsible for: this: finding"));
    expect(map.parts).toHaveLength(10);
    expect(map.arrows).toHaveLength(14);
    expect(wrong).toEqual([expect.objectContaining({ file: "parts/pick.md", line: 3 })]);
  });
});
