import { describe, expect, test } from "vitest";
import { and, but, newspaper, oldAndNew, ownMap, roomBooking, webShop } from "../../tests/maps.ts";
import { aroundThem, inOneRow, level, numbersIn, openFor, opensAt, type Pictures, picturesFrom, seenIn, wayTo, whereSeen } from "./level.ts";
import { allPages, pageAt, partsIn, type Texts } from "./map.ts";
import { read, stepsIn } from "./read.ts";

const mapOf = (texts: Texts) => read(texts).map;
const seen = (texts: Texts, part: string) => {
  const l = level(mapOf(texts), part);
  return { inside: l.boxes.filter((b) => b.inside).map((b) => b.part), around: l.boxes.filter((b) => !b.inside).map((b) => b.part), arrows: l.arrows.map((a) => `${a.from.join("+")} > ${a.to}: ${a.arrow}`) };
};

test("what stands in a part is what says so itself, and no part stands in itself", () => {
  const inIt = (texts: Texts, part: string) => partsIn(mapOf(texts), part).map((p) => p.name);
  expect(inIt(roomBooking, "bookings")).toEqual(["calendar", "desk"]);
  expect(inIt(roomBooking, "system")).toEqual(["bookings", "page"]); // and not what stands in one of these
  expect(inIt(roomBooking, "desk")).toEqual([]);
  expect(inIt(but(roomBooking, "parts/bookings.md", "inside: system", "inside: bookings"), "bookings")).toEqual(["calendar", "desk"]);
});

describe("the way to a picture", () => {
  const way = (texts: Texts, part: string | null) => wayTo(mapOf(texts), part).map((p) => p.name);

  test("begins at the outermost one, wherever the map opens [system-map: parts/browser]", () => {
    expect(way(oldAndNew, "new-system")).toEqual(["systems", "new-system"]); // here it opens
    expect(way(oldAndNew, "check")).toEqual(["systems", "new-system", "pipeline", "check"]);
    expect(way(oldAndNew, "old-system")).toEqual(["systems", "old-system"]);
    expect(way(oldAndNew, "systems")).toEqual(["systems"]);
    expect(way(newspaper, "system")).toEqual(["system"]);
    expect(way({}, null)).toEqual([]);
  });

  test("goes through the outermost one too when a part stands outside of the system and has something inside", () => {
    const texts = { ...newspaper, "parts/phone.md": "---\ninside: readers\nresponsible for: the app\n---\n# Phone\n" };
    expect(way(texts, "readers")).toEqual(["system", "readers"]); // it is a box in that picture, and there is no other way out of it
  });

  test("ends when somebody has put a part inside itself", () => {
    expect(way(but(oldAndNew, "parts/systems.md", "---\n", "---\ninside: pipeline\n"), "pipeline")).toEqual(["systems", "new-system", "pipeline"]);
  });
});

describe("the pictures from one inwards", () => {
  const names = ({ part, further }: Pictures): unknown[] => [part.name, ...(further.length ? [further.map(names)] : [])];
  const from = (texts: Texts, part: string) => names(picturesFrom(mapOf(texts), part));

  test("are the ones of the boxes that have something inside, as they stand there: row by row, and in a row from the left [system-map: arrows/what-does-this-map-mean]", () => {
    expect(from(oldAndNew, "systems")).toEqual(["systems", [["old-system", [["old-program"]]], ["new-system", [["pipeline", [["check"]]], ["subsystem-2"]]]]]);
    expect(from(oldAndNew, "pipeline")).toEqual(["pipeline", [["check"]]]);
    expect(from(oldAndNew, "check")).toEqual(["check"]);
    const lower = but(oldAndNew, "places.json", '"pipeline": [40, 0]', '"pipeline": [40, 60]');
    expect(from(lower, "new-system")).toEqual(["new-system", [["subsystem-2"], ["pipeline", [["check"]]]]]);
    // whoever places boxes by hand doesn't hit the same line, and still sees one row
    const nearly = (y: number) => from(but(oldAndNew, "places.json", '"old-system": [0, 0]', `"old-system": [0, ${y}]`), "systems");
    expect(nearly(4)).toEqual(from(oldAndNew, "systems"));
    expect(nearly(9)).toEqual(["systems", [["new-system", [["pipeline", [["check"]]], ["subsystem-2"]]], ["old-system", [["old-program"]]]]]);
  });

  test("come one after the other in one row", () => {
    expect(inOneRow(picturesFrom(mapOf(oldAndNew), "new-system")).map((p) => p.name)).toEqual(["new-system", "pipeline", "check", "subsystem-2"]);
  });

  test("have the order of the map's files where nobody has placed the boxes, and one without a place comes after the others", () => {
    const { "places.json": _, ...unplaced } = oldAndNew;
    expect(from(unplaced, "systems")).toEqual(["systems", [["new-system", [["pipeline", [["check"]]], ["subsystem-2"]]], ["old-system", [["old-program"]]]]]);
    expect(from(but(oldAndNew, "places.json", '"old-system": [0, 0],', ""), "systems")).toEqual(["systems", [["new-system", [["pipeline", [["check"]]], ["subsystem-2"]]], ["old-system", [["old-program"]]]]]);
  });

  test("have what stands around the system too, when they begin at the outermost one", () => {
    const texts = { ...newspaper, "parts/phone.md": "---\ninside: readers\nresponsible for: the app\n---\n# Phone\n" };
    expect(from(texts, "system")).toEqual(["system", [["readers"]]]); // its way goes through there
    expect(from(texts, "readers")).toEqual(["readers"]);
  });

  test("end when somebody has put a part inside itself, or two into each other", () => {
    const round = but(oldAndNew, "parts/pipeline.md", "inside: new-system", "inside: check"); // and the check stands in the pipeline
    expect(from(round, "systems")).toEqual(["systems", [["old-system", [["old-program"]]], ["new-system", [["subsystem-2"]]]]]);
    expect(from(round, "pipeline")).toEqual(["pipeline", [["check"]]]);
    expect(from(but(oldAndNew, "parts/check.md", "inside: pipeline", "inside: check"), "check")).toEqual(["check"]);
  });
});

describe("what is seen when a part is open", () => {
  test("the parts inside it, and around them everything it deals with", () => {
    expect(seen(newspaper, "system")).toEqual({
      inside: ["backend", "pipeline"],
      around: ["newspaper", "readers"],
      arrows: ["readers > backend: arrows/todays-newspaper-please", "pipeline > newspaper: arrows/what-is-new", "backend > pipeline: arrows/which-articles-are-ready"],
    });
  });

  test("an arrow ends at the closed box that its part is in, and one that stays in there isn't drawn", () => {
    expect(seen(roomBooking, "system")).toEqual({
      inside: ["bookings", "page"],
      around: ["colleague"],
      arrows: ["page > bookings: arrows/can-they-have-this-room", "colleague > page: arrows/i-need-a-room-at-ten", "page > bookings: arrows/which-rooms-are-free"],
    });
  });

  test("one level further in, only what the open part deals with stands around it, each as its outermost box", () => {
    expect(seen(roomBooking, "bookings")).toEqual({
      inside: ["calendar", "desk"],
      around: ["page"],
      arrows: ["page > desk: arrows/can-they-have-this-room", "page > calendar: arrows/which-rooms-are-free", "desk > calendar: arrows/write-this-name-down"],
    });
    // the money and the courier's news stay between the order service and people outside: they belong one level up
    expect(seen(webShop, "warehouse")).toEqual({
      inside: ["hand-over", "pack", "pick"],
      around: ["courier", "order-service", "shop-front"],
      arrows: [
        "hand-over > courier: arrows/here-are-todays-parcels",
        "shop-front+order-service > warehouse: arrows/how-many-are-left",
        "pick > order-service: arrows/something-is-missing",
        "hand-over > order-service: arrows/the-parcel-is-on-its-way",
        "pick > pack: arrows/this-is-everything",
        "order-service > pick: arrows/this-order-can-go-out",
        "pack > hand-over: arrows/this-parcel-is-closed",
      ],
    });
  });

  test("an arrow between two that stand outside is drawn on the outermost level, where there is no picture further out", () => {
    const texts = and(newspaper, "arrows/read-it.md", "---\nfrom: readers\nto: newspaper\ngets: x\n---\n# Read it\n\n## What readers can count on\n\n- x\n");
    expect(seen(texts, "system").arrows).toContain("readers > newspaper: arrows/read-it");
    expect(seen(and(webShop, "arrows/pay.md", "---\nfrom: customer\nto: payment-company\ngets: x\n---\n# Pay\n\n## What the customer can count on\n\n- x\n"), "warehouse").arrows.join()).not.toContain("pay");
  });

  test("whatever stands outside is seen as its outermost box, also when it is deep in there", () => {
    const front = and(roomBooking, "parts/front.md", "---\ninside: system\nresponsible for: x\n---\n# Front\n");
    const texts = and(but(front, "parts/page.md", "inside: system", "inside: screens"), "parts/screens.md", "---\ninside: front\nresponsible for: x\n---\n# Screens\n");
    expect(seen(texts, "bookings").around).toEqual(["front"]);
    expect(seen(texts, "front").around).toEqual(["bookings", "colleague"]);
  });

  test("a part that nobody deals with yet still stands on the outermost level", () => {
    expect(seen(and(newspaper, "parts/printer.md", "---\nresponsible for: paper\n---\n# The printer\n"), "system").around).toEqual(["newspaper", "printer", "readers"]);
  });

  test("the levels of the app's own map", () => {
    const whole = seen(ownMap, "system");
    expect([whole.inside, whole.around]).toEqual([["claude-code", "map", "people", "wiki"], ["hub"]]);
    expect(whole.arrows).toHaveLength(10);
    const wiki = seen(ownMap, "wiki");
    expect(wiki.inside).toEqual(["browser", "commands", "core", "drawing", "files", "links", "server"]);
    expect(wiki.around).toEqual(["claude-code", "hub", "map", "people"]);
    expect(wiki.arrows).toHaveLength(17);
    expect(wiki.arrows).toContain("server+commands+browser > core: arrows/what-does-this-map-mean");
  });
});

describe("which part stands open", () => {
  test("the one that the map names, and when there is no such part, the outermost one with something inside it", () => {
    expect(opensAt(mapOf(newspaper))).toBe("system");
    expect(opensAt(mapOf(but(newspaper, "map.json", `"system"`, `"sistem"`)))).toBe("system");
    expect(opensAt(mapOf({ "map.json": "{}" }))).toBeNull();
  });

  test("there is always one, as long as there is a part: without levels the first one, and the others stand around it", () => {
    const part = (more = "") => `---\n${more}responsible for: x\n---\n# X\n`;
    const arrow = "---\nfrom: b\nto: c\ngets: x\n---\n# X\n\n## What b can count on\n\n- x\n";
    const flat = { "map.json": "{}", "parts/a.md": part(), "parts/b.md": part(), "parts/c.md": part(), "arrows/x.md": arrow };
    expect(opensAt(mapOf(flat))).toBe("a");
    expect(seen(flat, "a")).toEqual({ inside: [], around: ["b", "c"], arrows: ["b > c: arrows/x"] });
    // two that somebody has put inside each other, beside one that stands alone, and without it
    const loop = { "map.json": "{}", "parts/b.md": part("inside: c\n"), "parts/c.md": part("inside: b\n") };
    expect(opensAt(mapOf({ ...loop, "parts/z.md": part() }))).toBe("z");
    expect(opensAt(mapOf(loop))).toBe("b");
  });

  test("two parts inside each other don't stop it", () => {
    const loop = mapOf(but(newspaper, "parts/system.md", "---\n", "---\ninside: backend\n"));
    expect(() => level(loop, "system")).not.toThrow();
    expect(() => level(loop, "backend")).not.toThrow();
  });
});

describe("which part has to be open to see a page [system-map: arrows/what-can-i-count-on-here]", () => {
  const openAt = (texts: Texts, page: string, now?: string) => openFor(mapOf(texts), pageAt(mapOf(texts), page)!, now);

  test("the outermost one that shows it", () => {
    const parts = { "parts/system": "system", "parts/colleague": "system", "parts/page": "system", "parts/bookings": "system", "parts/desk": "bookings", "parts/calendar": "bookings" };
    const arrows = { "arrows/i-need-a-room-at-ten": "system", "arrows/can-they-have-this-room": "system", "arrows/which-rooms-are-free": "system", "arrows/write-this-name-down": "bookings" };
    for (const [page, part] of Object.entries({ ...parts, ...arrows })) expect([page, openAt(roomBooking, page)]).toEqual([page, part]);
  });

  test("an event is seen where it says", () => {
    expect(openAt(roomBooking, "events/two-colleagues-want-room-4", "bookings")).toBe("system");
    expect(openAt(but(roomBooking, "events/two-colleagues-want-room-4.md", "inside: system", "inside: bookings"), "events/two-colleagues-want-room-4")).toBe("bookings");
  });

  test("the one that is open now, as long as the page is seen there too, so the picture doesn't change under somebody", () => {
    for (const page of ["parts/bookings", "parts/page", "parts/desk", "arrows/can-they-have-this-room"]) expect([page, openAt(roomBooking, page, "bookings")]).toEqual([page, "bookings"]);
    for (const page of ["parts/system", "parts/colleague", "arrows/i-need-a-room-at-ten"]) expect([page, openAt(roomBooking, page, "bookings")]).toEqual([page, "system"]);
    expect(openAt(roomBooking, "parts/desk", "system")).toBe("bookings");
    expect(openAt(roomBooking, "parts/page", "nowhere")).toBe("system");
  });

  test("on every map, every page is seen in the part that is open for it", () => {
    for (const texts of [newspaper, roomBooking, webShop, ownMap]) {
      const map = mapOf(texts);
      for (const page of allPages(map)) {
        const { part, boxes, arrows } = level(map, openFor(map, page)!);
        if (page.kind === "parts") expect([part, ...boxes.map((b) => b.part)]).toContain(page.name);
        if (page.kind === "arrows") expect(arrows.map((a) => a.arrow)).toContain(page.page);
      }
    }
  });

  test("an arrow with several starts is seen where all of them are", () => {
    const from = (starts: string) => and(roomBooking, "arrows/x.md", `---\nfrom: [${starts}]\nto: calendar\ngets: x\n---\n# X\n\n## What they can count on\n\n- x\n`);
    expect(openAt(from("desk, page"), "arrows/x")).toBe("system");
    expect(openAt(from("desk, bookings"), "arrows/x")).toBe("bookings");
  });

  test("a map can open further in, and what stands around that is seen further out", () => {
    const texts = and(but(roomBooking, "parts/system.md", "---\n", "---\ninside: house\n"), "parts/house.md", "---\nresponsible for: x\n---\n# House\n");
    expect([openAt(texts, "parts/page"), openAt(texts, "parts/system"), openAt(texts, "parts/house"), openAt(texts, "parts/colleague")]).toEqual(["system", "house", "house", "house"]);
    expect(openAt(texts, "parts/system", "system")).toBe("system");
  });

  test("what stands inside a part that isn't ours is seen in there", () => {
    const inside = (name: string) => `---\ninside: payment-company\nresponsible for: x\n---\n# ${name}\n`;
    const texts = and(and(and(webShop, "parts/till.md", inside("Till")), "parts/safe.md", inside("Safe")), "arrows/keep-it.md", "---\nfrom: till\nto: safe\ngets: x\n---\n# Keep it\n\n## What the till can count on\n\n- x\n");
    expect([openAt(texts, "parts/payment-company"), openAt(texts, "parts/till"), openAt(texts, "arrows/keep-it")]).toEqual(["shop", "payment-company", "payment-company"]);
  });
});

describe("where a step of a story is seen [system-map: arrows/what-can-i-count-on-here]", () => {
  const at = (texts: Texts, part: string, ...places: string[]) => whereSeen(seenIn(level(mapOf(texts), part)), places);

  test("at one place, so it has one number: the first of its arrows in this picture", () => {
    expect(at(ownMap, "system", "arrows/bring-the-map-up-to-date", "arrows/what-has-been-asked")).toBe("arrows/bring-the-map-up-to-date");
    expect(at(roomBooking, "bookings", "parts/desk", "arrows/write-this-name-down")).toBe("arrows/write-this-name-down");
    expect(at(roomBooking, "bookings", "arrows/i-need-a-room-at-ten", "arrows/which-rooms-are-free")).toBe("arrows/which-rooms-are-free");
  });
  test("at the box where it happens, also when that one is closed", () => {
    expect(at(roomBooking, "bookings", "parts/desk")).toBe("parts/desk");
    expect(at(roomBooking, "system", "parts/desk", "arrows/write-this-name-down")).toBe("parts/bookings");
    expect(at(roomBooking, "system", "arrows/write-this-name-down")).toBe("parts/bookings");
  });
  test("and nowhere, when this picture doesn't show it", () => {
    expect(at(roomBooking, "bookings", "arrows/i-need-a-room-at-ten")).toBeNull();
    expect(at(roomBooking, "system", "parts/system")).toBeNull();
    expect(at(roomBooking, "system", "arrows/nowhere")).toBeNull();
    expect(at(roomBooking, "system")).toBeNull();
  });
  test("so in the picture that opens for a story, no number is missing", () => {
    for (const texts of [newspaper, roomBooking, webShop, ownMap]) {
      const map = mapOf(texts);
      const stories = [...map.events.map((e) => [e.page, openFor(map, e)!, e.steps] as const), ["the first page", opensAt(map)!, stepsIn(map.parts.find((p) => p.name === opensAt(map))!.before)] as const];
      expect(stories.flatMap(([page, part, steps]) => steps.flatMap((s, i) => (whereSeen(seenIn(level(map, part)), s.at) ? [] : [`${page}, step ${i + 1}`])))).toEqual([]);
    }
  });
  test("where a box has the mark for a question, it has the number of the step too", () => {
    for (const map of [newspaper, roomBooking, webShop, ownMap].map(mapOf))
      for (const seen of map.parts.map((p) => level(map, p.name)))
        for (const { part, pages } of seen.boxes) expect(pages.map((page) => whereSeen(seenIn(seen), [page]))).toEqual(pages.map(() => `parts/${part}`));
  });
  test("every place has the numbers of its steps, in their order, and a step that nobody sees here has none", () => {
    const steps = [["parts/desk"], ["arrows/i-need-a-room-at-ten"], ["arrows/write-this-name-down"], [], ["parts/calendar", "parts/desk"], ["parts/desk", "arrows/write-this-name-down"]].map((at) => ({ of: [], at, line: 1 }));
    expect([...numbersIn(level(mapOf(roomBooking), "bookings"), steps)]).toEqual([["parts/desk", [1]], ["arrows/write-this-name-down", [3, 6]], ["parts/calendar", [5]]]);
    expect([...numbersIn(level(mapOf(roomBooking), "system"), steps)]).toEqual([["parts/bookings", [1, 3, 5, 6]], ["arrows/i-need-a-room-at-ten", [2]]]);
  });
});

describe("a closed box stands for everything in it, so a question in there has its mark at the box [system-map: arrows/what-can-i-count-on-here]", () => {
  const pages = (texts: Texts, part: string) => Object.fromEntries(level(mapOf(texts), part).boxes.map((b) => [b.part, b.pages.toSorted()]));

  test("its own page, and those of the parts and the arrows that nobody sees from here", () => {
    expect(pages(roomBooking, "system")).toEqual({ bookings: ["arrows/write-this-name-down", "parts/bookings", "parts/calendar", "parts/desk"], colleague: ["parts/colleague"], page: ["parts/page"] });
    expect(pages(roomBooking, "bookings")).toEqual({ calendar: ["parts/calendar"], desk: ["parts/desk"], page: ["parts/page"] });
  });

  test("also at a closed box outside, when an arrow with two starts is partly in there", () => {
    const inside = (name: string, texts: Texts) => and(texts, `parts/${name}.md`, `---\ninside: order-service\nresponsible for: x\n---\n# ${name}\n`);
    const arrow = "---\nfrom: [basket, shop-front]\nto: bill\ngets: x\n---\n# How much?\n\n## What they can count on\n\n- x\n";
    const texts = and(inside("bill", inside("basket", webShop)), "arrows/how-much.md", arrow);
    expect(pages(texts, "warehouse")["order-service"]).toContain("arrows/how-much");
    expect(pages(texts, "shop")["order-service"]).not.toContain("arrows/how-much"); // here it is drawn
  });

  test("on the outermost level no part and no arrow is missing: each is drawn, or a box stands for it", () => {
    for (const texts of [newspaper, roomBooking, webShop, ownMap]) {
      const map = mapOf(texts);
      const { part, boxes, arrows } = level(map, opensAt(map)!);
      expect([`parts/${part}`, ...boxes.flatMap((b) => b.pages), ...arrows.map((a) => a.arrow)].sort()).toEqual([...map.parts, ...map.arrows].map((p) => p.page).sort());
    }
  });
});

describe("what something deals with in a picture [system-map: arrows/what-does-this-map-mean]", () => {
  const its = (texts: Texts, part: string, page: string) => {
    const map = mapOf(texts);
    const open = pageAt(map, page)!;
    const at = aroundThem(map, level(map, part), [open], stepsIn(open.before));
    return at && [...at].sort();
  };

  test("of a box: every arrow that begins or ends there, and what is at the other ends", () => {
    expect(its(webShop, "shop", "parts/shop-front")).toEqual([
      "arrows/can-we-take-this-order", "arrows/how-many-are-left", "arrows/i-want-to-buy-this", "arrows/what-can-i-buy",
      "parts/customer", "parts/order-service", "parts/shop-front", "parts/warehouse",
    ]);
  });

  test("of an arrow: all of its ends", () => {
    expect(its(webShop, "shop", "arrows/how-many-are-left")).toEqual(["arrows/how-many-are-left", "parts/order-service", "parts/shop-front", "parts/warehouse"]);
  });

  test("what stands in a closed box counts as that box, and only its own arrows do", () => {
    const [all, one] = [its(webShop, "shop", "parts/warehouse")!, its(webShop, "shop", "parts/hand-over")!];
    expect(one).toContain("parts/warehouse");
    expect(one.every((place) => all.includes(place))).toBe(true);
    expect(one.length).toBeLessThan(all.length);
    expect(one.filter((place) => place.startsWith("arrows/"))).toEqual(seen({ ...webShop }, "warehouse").arrows.filter((a) => a.includes("hand-over")).map((a) => a.split(": ")[1]).filter((a) => all.includes(a!)).sort());
  });

  const STORY = "events/one-of-three-things-is-missing";
  test("of a story: its steps, and what is at the ends of their arrows", () => {
    expect(its(webShop, "warehouse", STORY)).toEqual([
      "arrows/here-are-todays-parcels", "arrows/how-many-are-left", "arrows/something-is-missing", "arrows/this-is-everything", "arrows/this-order-can-go-out", "arrows/this-parcel-is-closed",
      "parts/courier", "parts/hand-over", "parts/order-service", "parts/pack", "parts/pick", "parts/shop-front",
    ]);
    expect(its({ ...webShop, "events/nothing-happens.md": "---\ninside: shop\n---\n# Nothing happens\n" }, "shop", "events/nothing-happens")).toBe(null);
  });

  test("a box that tells a story itself has the steps of it, too", () => {
    const tells = { ...webShop, "parts/shop-front.md": webShop["parts/shop-front.md"]!.replace(/(\n# .+\n)/, "$1\n1. First [the courier comes](../arrows/here-are-todays-parcels.md).\n") };
    const [now, before] = [its(tells, "shop", "parts/shop-front")!, its(webShop, "shop", "parts/shop-front")!];
    expect(now.filter((place) => !before.includes(place))).toEqual(["arrows/here-are-todays-parcels", "parts/courier"]);
  });

  test("of a box without any arrow: only itself", () => {
    expect(its({ ...webShop, "parts/office.md": "---\ninside: shop\n---\n# Office\n" }, "shop", "parts/office")).toEqual(["parts/office"]);
  });

  test("in the picture of what stands in it, everything belongs to it. So there is nothing to say, and as little where it isn't seen at all", () => {
    expect(its(webShop, "shop", "parts/shop")).toBe(null);
    expect(its(webShop, "warehouse", "parts/shop")).toBe(null);
    expect(its(oldAndNew, "check", "parts/old-database")).toBe(null);
  });
});
