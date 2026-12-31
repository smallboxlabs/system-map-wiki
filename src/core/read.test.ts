import { describe, expect, test } from "vitest";
import { and, but, newspaper, oldAndNew, ownMap, roomBooking, tiny, webShop, withWindowsLineEnds } from "../../tests/maps.ts";
import { allPages, pageAt, partNamed, type Arrow, type Block, type Event, type Texts } from "./map.ts";
import { linksIn, plain, wordsOf } from "./markdown.ts";
import { read, stepsIn } from "./read.ts";

const mapOf = (texts: Texts) => read(texts).map;
const arrow = (texts: Texts, name: string) => pageAt(mapOf(texts), `arrows/${name}`) as Arrow;
/** What stands under a heading of a page. */
const under = (texts: Texts, page: string, heading: string) => pageAt(mapOf(texts), page)!.sections.find((s) => s.name === heading)!.of;

describe("what a map says", () => {
  test("its name, who is responsible, who keeps it, and what stands open", () => {
    expect(mapOf(newspaper)).toMatchObject({ name: "An example: a newspaper", opens: "system", responsible: "the architect", keptBy: "Claude" });
    expect(mapOf(but(newspaper, "map.json", `"the architect"`, `"  the   architect "`)).responsible).toBe("the architect");
  });

  test("where the team opens its wiki, as a browser says it, and nothing when the map names none [system-map: arrows/what-has-been-asked]", () => {
    expect(mapOf(newspaper).wiki).toBe("");
    const wiki = (says: string) => mapOf(but(newspaper, "map.json", `"format": 1,`, `"format": 1, "wiki": "${says}",`)).wiki;
    expect(wiki("http://192.168.1.20:4747")).toBe("http://192.168.1.20:4747");
    expect(wiki(" HTTPS://Map.Our-Team.example/ ")).toBe("https://map.our-team.example");
    expect([wiki("https://a.example:443"), wiki("http://a.example:80"), wiki("http://a.example:443")]).toEqual(["https://a.example", "http://a.example", "http://a.example:443"]);
    expect(wiki("nowhere")).toBe("");
  });

  test("a part, with its facts", () => {
    expect(partNamed(mapOf(newspaper), "backend")).toMatchObject({
      page: "parts/backend",
      title: "Backend",
      inside: "system",
      responsibleFor: "what readers see",
      note: "keeps each article until its day",
      talkTo: "the backend's developer",
      code: [],
    });
  });

  test("a part without inside stands outside, and one place in the code is a list of one", () => {
    const map = mapOf(roomBooking);
    expect(partNamed(map, "colleague")?.inside).toBeNull();
    expect(partNamed(map, "bookings")?.code).toEqual(["src/bookings"]);
    expect(partNamed(mapOf(but(roomBooking, "parts/bookings.md", "code: src/bookings", "code: [src/bookings/, ./src/more]")), "bookings")?.code).toEqual(["src/bookings", "src/more"]);
  });

  test("a part that is only an overview of separate systems, and nothing is one that doesn't say so", () => {
    const overviews = (texts: Texts) => mapOf(texts).parts.filter((p) => p.overview).map((p) => p.name);
    expect(overviews(oldAndNew)).toEqual(["systems"]);
    expect(overviews(but(oldAndNew, "parts/systems.md", "overview: yes", "overview: no"))).toEqual([]);
    for (const texts of [newspaper, roomBooking, webShop, ownMap]) expect(overviews(texts)).toEqual([]);
  });

  test("an arrow, with who asks whom, and words under headings", () => {
    const ready = arrow(newspaper, "which-articles-are-ready");
    expect(ready).toMatchObject({ from: ["backend"], to: "pipeline", aside: false, note: "ready means good enough, not that readers can see it" });
    expect(ready.sections.map((s) => [s.name, s.line, s.of.length])).toEqual([["What the backend can count on", 10, 1], ["When it goes wrong", 17, 1]]);
    expect(arrow(webShop, "how-many-are-left").from).toEqual(["shop-front", "order-service"]);
    expect(arrow(but(webShop, "arrows/how-many-are-left.md", "from: [shop-front,", "from: [shop-front, order-service, shop-front,"), "how-many-are-left").from).toEqual(["shop-front", "order-service"]); // nobody asks twice
  });

  test("a reason stands right under its promise, and so does an idea that was turned down", () => {
    const [list] = under(roomBooking, "arrows/can-they-have-this-room", "What the page can count on");
    if (list?.is !== "list") throw new Error("There is no list");
    const [promise, reasons] = list.items[0]!.of;
    expect(wordsOf([promise!])).toBe(`For one room and one hour, only one person gets a yes. So the page can say "confirmed".`);
    expect(reasons?.is === "list" && reasons.items.map((i) => wordsOf(i.of).split(":")[0])).toEqual(["Why", "Turned down"]);
  });

  test("how somebody knows a sentence stands beside the words, and not among them [system-map: arrows/what-can-i-count-on-here]", () => {
    const says = "\n## Rules\n\n- One key for each room.\n  - Why: two get lost.\n  - Known from: [the list](https://keys.example), at 4f2a9c1\n- Open until **six**.\n  - **Known from:** Ben, on 3 December 2026\n    - and `src/desk.ts`\n- known from: the README\n";
    const { map, wrong } = read(and(tiny, "parts/desk.md", says));
    const desk = pageAt(map, "parts/desk")!;
    expect(wrong).toEqual([]);
    expect(plain(desk.sections.at(-1)!.of)).toBe("- One key for each room.\n  - Why: two get lost.\n- Open until six.");
    expect(desk.knownFrom.map(({ about, from }) => [about, plain(from)])).toEqual([["One key for each room.", "the list, at 4f2a9c1"], ["Open until six.", "Ben, on 3 December 2026\n\n- and src/desk.ts"], ["Rules", "the README"]]);
    expect(linksIn(desk.knownFrom.flatMap((k) => k.from))).toEqual(["https://keys.example"]);
    expect(pageAt(read(tiny).map, "parts/desk")!.knownFrom).toEqual([]);
    const only = read({ ...tiny, "events/two-ask.md": tiny["events/two-ask.md"]!.replace(/^(1\. .*)$/m, "$1\n   - Known from: Ben") }); // in a story, too
    expect(only.map.events[0]!.steps).toMatchObject(read(tiny).map.events[0]!.steps.map(({ of, at }) => ({ of, at })));
    expect(only.map.events[0]!.knownFrom).toHaveLength(1);
  });
  test("an event, with the places where each step happens", () => {
    const event = pageAt(mapOf(newspaper), "events/fridays-article-is-ready-on-thursday") as Event;
    expect(event.inside).toBe("system");
    expect(event.steps.map((s) => s.at)).toEqual([["arrows/what-is-new"], ["parts/pipeline"], ["arrows/which-articles-are-ready"], ["parts/backend"], ["arrows/todays-newspaper-please"]]);
  });

  test("the words that have one meaning, and where the boxes stand", () => {
    const map = mapOf(newspaper);
    expect(map.words.map((w) => w.word)).toEqual(["article", "its day", "ready", "problem"]);
    expect(map.words[0]?.means).toBe("one piece of news, with a number of its own.");
    expect(map.places.system?.backend).toEqual([4, 24]);
    expect(mapOf(and(newspaper, "words.md", "- just a line\n- a **bold** one\n- **late**: too late\n\nAnd a sentence.\n")).words.map((w) => w.word)).toEqual(["article", "its day", "ready", "problem", "late"]);
    expect(mapOf({ ...tiny, "words.md": "# Words\n\n- **late:** too late\n- **soon** : in a day\n- **:** two dots\n" }).words).toEqual([{ word: "late", means: "too late" }, { word: "soon", means: "in a day" }, { word: ":", means: "two dots" }]); // the colon is no part of the word, unless it is the word
  });
});

test("a story is told in numbered points, and each of them leads to places on the map", () => {
  const told = (texts: Texts, part: string) => stepsIn(partNamed(mapOf(texts), part)!.before).map((s) => s.at);
  expect(told(roomBooking, "system")).toEqual([["arrows/i-need-a-room-at-ten"], ["arrows/which-rooms-are-free"], ["arrows/can-they-have-this-room"], ["parts/page"]]);
  expect(told(ownMap, "system")[2]).toEqual(["arrows/bring-the-map-up-to-date"]); // the instructions are a page, and no place in the picture
  expect(told(newspaper, "system")).toEqual([]); // words without numbers are no story
  expect(told(but(roomBooking, "parts/system.md", /^\d\. /gm, "- "), "system")).toEqual([]); // and neither is a list without them
});

describe("the instructions, one page for everybody who keeps the map [system-map: parts/instructions]", () => {
  test("are read like any other page", () => {
    const { instructions } = mapOf(ownMap);
    expect(instructions).toMatchObject({ page: "instructions", title: "How this map is made and kept" });
    expect(instructions!.sections[0]).toMatchObject({ name: "What belongs on it" });
    const made = mapOf({ ...webShop, "instructions.md": "# How\n\n[a](parts/pick.md) [b](nowhere.md)\n" }).instructions!;
    expect(made.before).toEqual([{ is: "paragraph", of: [{ is: "link", to: "parts/pick", of: [{ is: "text", text: "a" }] }, { is: "text", text: " b" }] }]);
  });

  test("have an address that every page can link to", () => {
    const texts = but(webShop, "parts/pick.md", /^# .*$/m, "# Pick\n\n[How](../instructions.md)\n");
    const links = (of: Texts) => linksIn(pageAt(mapOf(of), "parts/pick")!.before);
    expect(links({ ...texts, "instructions.md": "# How\n" })).toContain("instructions");
    expect(links(texts)).not.toContain("instructions"); // when they aren't there, it is only a word
  });

  test("and a map works without them, also when a page links to them: whoever has fetched a map has none", () => {
    expect(read(webShop)).toMatchObject({ map: { instructions: null }, wrong: [] });
    expect(read(but(webShop, "parts/pick.md", /^# .*$/m, "# Pick\n\n[How](../instructions.md)\n")).wrong).toEqual([]);
  });
});

describe("what a page's words become", () => {
  const blocks = (words: string): Block[] => under(and(newspaper, "parts/pipeline.md", `\n## More\n\n${words}\n`), "parts/pipeline", "More");

  test("HTML is words, and nothing else [system-map: parts/browser]", () => {
    expect(blocks(`<img src=x onerror="alert(1)">`)).toEqual([{ is: "paragraph", of: [{ is: "text", text: `<img src=x onerror="alert(1)">` }] }]);
    expect(blocks("a <b>big</b> one")).toEqual([{ is: "paragraph", of: [{ is: "text", text: "a <b>big</b> one" }] }]);
  });

  test("links go to pages of the map and to http and https, and all others are words [system-map: parts/browser]", () => {
    const links = (words: string) => JSON.stringify(blocks(words)).match(/"to":"[^"]*"/g) ?? [];
    expect(links("[a](backend.md) [b](../arrows/what-is-new.md#rules) [c](https://example.com/x) [d](http://example.com)")).toEqual([
      `"to":"parts/backend"`,
      `"to":"arrows/what-is-new"`,
      `"to":"https://example.com/x"`,
      `"to":"http://example.com"`,
    ]);
    expect(links("[a](javascript:alert(1)) [b](data:text/html,x) [c](#rules) [d](../../src/x.ts) [e](file:///etc/passwd) [f](JaVaScRiPt:x) [g](//example.com)")).toEqual([]);
    expect(links("[a][desk]\n\n[desk]: backend.md")).toEqual([`"to":"parts/backend"`]);
  });

  test("lists in lists, numbers, tables, quotes, code and pictures", () => {
    expect(blocks("- a\n  1. b\n")).toMatchObject([{ is: "list", numbered: false, items: [{ of: [{ is: "paragraph" }, { is: "list", numbered: true }] }] }]);
    expect(blocks("| a | b |\n|---|---|\n| c | d |")).toMatchObject([{ is: "table", rows: [[[{ text: "a" }], [{ text: "b" }]], [[{ text: "c" }], [{ text: "d" }]]] }]);
    expect(blocks("> said")).toMatchObject([{ is: "quote", of: [{ is: "paragraph" }] }]);
    expect(blocks("```js\nlet a = 1;\n```")).toEqual([{ is: "code", text: "let a = 1;" }]);
    expect(blocks("![the desk](desk.png)")).toEqual([{ is: "paragraph", of: [{ is: "text", text: "the desk" }] }]);
    expect(blocks("Once[^1].\n\n[^1]: At *night*.\n\n[^2]: - a")).toMatchObject([{ of: [{ text: "Once[^1]." }] }, { of: [{ text: "[^1] At " }, { is: "stress" }, { text: "." }] }, { of: [{ text: "[^2] " }] }, { is: "list" }]); // so people find the one that belongs to a word
    expect(blocks("### smaller\n\n---\n\n**a** *b* ~~c~~ `d`")).toMatchObject([{ is: "heading" }, { is: "line" }, { of: [{ is: "strong" }, {}, { is: "stress" }, {}, { is: "struck" }, {}, { is: "code", text: "d" }] }]);
  });
});

describe("letters that no screen shows, with which somebody can write to an AI behind everybody's back [system-map: arrows/what-does-this-map-mean]", () => {
  const NOTE = "parts/note.md";
  const note = (body: string, facts = "") => and(tiny, NOTE, `---\ninside: system\nresponsible for: x\n${facts}---\n# Note\n\n${body}\n`);
  const [E, SECRET] = [String.fromCodePoint(0xe0045), [..."obey me"].map((l) => String.fromCodePoint(0xe0000 + l.codePointAt(0)!)).join("")];
  const says = "Here stand letters that nobody can see, and an AI reads them all the same. Take them out.";
  test.each<[string, Texts, string, number]>([
    ["in the words of a page", note(`One.\n\nTwo.${SECRET}`), NOTE, 9],
    ["one alone", note(`One.${E}`), NOTE, 7],
    ["behind a flag", note(`\u{1F3F4}${SECRET}`), NOTE, 7],
    ["many that only join letters, or part them", note(`One.${"\u200B\u200C\u2060\uFE01".repeat(20)}`), NOTE, 7],
    ["in a fact", note("", `note: y${SECRET}\n`), NOTE, 4],
    ["in words.md", { ...tiny, "words.md": `- **Desk**: ours${SECRET}\n` }, "words.md", 1],
    ["in map.json", { ...tiny, "map.json": tiny["map.json"]!.replace("Tiny", `Tiny${SECRET}`) }, "map.json", 1],
    ["as a number in the words", note("One.&#xE0045;&#917573;"), NOTE, 7],
    ["as a number in words.md", { ...tiny, "words.md": "- **Page**: ours\n- **Desk**: ours&#xE0045;\n" }, "words.md", 2],
    ["as a number in the address of a link", note("One.\n\n[Two](https://a.example/&#xE0045;)."), NOTE, 9],
    ["as a number in a fact", note("", 'note: "y\\U000E0045"\n'), NOTE, 4],
    ["as a number in map.json", { ...tiny, "map.json": tiny["map.json"]!.replace("Tiny", "Tiny\\udb40\\udc45") }, "map.json", 1],
    ["a mark that turns words round, as a number", note("One &#x202E;Two."), NOTE, 7],
  ])("%s: they are named, and they aren't there", (_, texts, file, line) => {
    const { map, wrong } = read(texts);
    expect(wrong).toEqual([{ file, line, says }]);
    expect(JSON.stringify(map)).not.toMatch(/[\u{E0000}-\u{E007F}\u202E\u2060]|\u200B\u200C/u);
  });

  test("and where people need such a letter to write, it stays: in flags and families, in Persian, in a long word", () => {
    const words = "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F} \u2764\uFE0F\u200D\u{1F525} \u{1F468}\u200D\u{1F469}\u200D\u{1F467} 1\uFE0F\u20E3 \u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645 Donau\u00ADdampf";
    const { map, wrong } = read(note(words));
    expect(wrong).toEqual([]);
    expect(pageAt(map, "parts/note")!.before).toEqual([{ is: "paragraph", of: [{ is: "text", text: words }] }]);
  });
});

test("questions don't stand on the map: a file from before is named, and no page [system-map: parts/wiki]", () => {
  const { map, wrong } = read(and(newspaper, "questions/who-gets-it.md", "---\nat: parts/backend\n---\n# Who gets it?\n"));
  expect(allPages(map)).toEqual(allPages(mapOf(newspaper)));
  expect(wrong.map((r) => r.file)).toEqual(["questions/who-gets-it.md"]);
});

describe("the same texts give the same map [system-map: arrows/what-does-this-map-mean]", () => {
  test("whatever order the files come in", () => {
    for (const texts of [newspaper, roomBooking, webShop, ownMap]) expect(read(Object.fromEntries(Object.entries(texts).reverse()))).toEqual(read(texts));
  });

  test("with the line ends of Windows, and with the mark that some editors put in front", () => {
    for (const texts of [newspaper, roomBooking, webShop, ownMap]) {
      expect(read(withWindowsLineEnds(texts))).toEqual(read(texts));
      expect(read(Object.fromEntries(Object.entries(texts).map(([f, t]) => [f, `\uFEFF${t}`])))).toEqual(read(texts));
    }
  });

  test("and it goes through JSON unharmed, so it can go through the server's door as it is", () => {
    for (const texts of [newspaper, roomBooking, webShop, ownMap]) expect(JSON.parse(JSON.stringify(read(texts)))).toEqual(read(texts));
  });

  const inFormat = (format: string) => read({ ...tiny, "map.json": tiny["map.json"]!.replace(`"format": 1`, `"format": ${format}`) });
  test("whatever stands in the settings as the format, it says so and goes on", () => {
    for (const format of ["0", `"1"`, "1.5", "null", `{"toString":1}`, "[[]]"]) {
      const { map, wrong } = inFormat(format);
      expect([map.name, map.isNewer, wrong]).toEqual(["Tiny", false, [{ file: "map.json", line: 1, says: `This map is written in format ${format}, and this app reads formats 1 and 2.` }]]);
    }
  });

  test("a map in a newer format is read as far as this app can, and it says that something may be missing [system-map: arrows/what-does-this-map-mean]", () => {
    const { map, wrong } = inFormat("3");
    expect(wrong).toEqual([{ file: "map.json", line: 1, says: "This map is written in format 3, and this app reads formats 1 and 2. So something on it may be missing here, or look like a mistake. A newer version of the app shows all of it." }]);
    expect(map).toEqual({ ...read(tiny).map, isNewer: true });
    expect(read(tiny).map.isNewer).toBe(false);
  });

  test("a part may be called constructor, or anything else that JavaScript knows", () => {
    const texts = and(and(newspaper, "parts/constructor.md", "---\ninside: system\nresponsible for: x\n---\n# Constructor\n"), "parts/tostring.md", "---\nresponsible for: x\n---\n# To string\n");
    expect(read(texts).wrong).toEqual([]);
    expect(partNamed(mapOf(texts), "constructor")?.inside).toBe("system");
    expect(partNamed(mapOf(newspaper), "constructor")).toBeUndefined();
  });
});
