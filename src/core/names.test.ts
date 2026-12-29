import { describe, expect, test } from "vitest";
import { and, webShop } from "../../tests/maps.ts";
import { didYouMean, findPage } from "./names.ts";
import { read } from "./read.ts";

const { map } = read(webShop);

describe("what somebody probably meant", () => {
  const names = ["desk", "calendar", "payment-company"];

  test("one letter too few, one too many, another one, or capitals", () => {
    for (const slip of ["dek", "deesk", "desc", "DESK"]) expect(didYouMean(slip, names)).toBe(" Did you mean desk?");
    for (const slip of ["payment-compny", "paymentcompany", "Payment-Company", "payment-companies"]) expect(didYouMean(slip, names)).toBe(" Did you mean payment-company?");
  });

  test("the nearest one, and when none is near, nothing", () => {
    expect(didYouMean("calender", ["calendars", "calendar"])).toBe(" Did you mean calendar?");
    for (const other of ["dish", "browser", ""]) expect(didYouMean(other, names)).toBe("");
  });
});

describe("a page, however somebody says it", () => {
  test("by its address, its file, its file with a folder in front, or its name alone", () => {
    for (const said of ["parts/pick", "parts/pick.md", "system-map/parts/pick.md", "system-map\\parts\\pick.md", "/parts/pick", " parts/pick ", "pick"]) expect(findPage(map, said)).toMatchObject({ page: { page: "parts/pick" } });
  });

  test("a name that two pages have needs more words, and a name that nobody has gets the nearest one", () => {
    const { map } = read(and(webShop, "events/pick.md", "# Pick\n\n1. [It](../parts/pick.md) is picked.\n"));
    expect(findPage(map, "pick")).toEqual({ cannot: "There is more than one pick on this map: parts/pick, events/pick." });
    expect(findPage(map, "events/pick")).toMatchObject({ page: { page: "events/pick" } });
    expect(findPage(map, "pack-")).toEqual({ cannot: "There is no pack- on this map. Did you mean pack?" });
    expect(findPage(map, "parts/pikc")).toEqual({ cannot: "There is no parts/pikc on this map. Did you mean parts/pick?" });
    expect(findPage(map, "")).toEqual({ cannot: "There is no such page on this map." });
  });
});
